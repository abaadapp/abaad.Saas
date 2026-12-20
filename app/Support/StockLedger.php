<?php

namespace App\Support;

use App\Models\BranchStock;
use App\Models\InventoryMovement;
use App\Models\Product;
use Illuminate\Support\Facades\DB;

/**
 * حركةُ مخزونٍ واحدة — أربع كتاباتٍ تقع معًا أو لا تقع.
 *
 * كلّ خصمٍ في هذا النظام يكرّر الرقصة نفسها: يضمن توزيع المنتج على الفروع،
 * ثم يغيّر الكمية الإجمالية، ثم رصيد الفرع، ثم يقيّد الحركة للتدقيق. وكانت
 * مكتوبةً بيدها في ستّة مواضع — ومن نسي سطرًا منها في موضعٍ أخرج الجدولين
 * عن التوازن بلا أثرٍ يُقرأ.
 *
 * والوصفة ضاعفت الحاجة: بيعُ باقةٍ واحدة صار أربع حركاتٍ لا واحدة.
 */
class StockLedger
{
    /**
     * يقفل صفوفَ الأصناف بترتيب الرقم — قبل أيّ قفلٍ على صفّ المتجر.
     *
     * ═══ الترتيبُ الواحد للأقفال في المال والمخزون ═══
     *
     *   صفوفُ الأصناف بترتيب الرقم ← صفُّ المتجر ← المستندُ والعميل.
     *
     * وما بعد المتجر لا يتقاطع لأنّ كلَّ بابٍ يأخذ المتجرَ قبله: الإصدارُ والإلغاءُ يأخذان المستندَ
     * ثمّ العميل (`CustomerInvoices::lockInOrder` ثمّ `spendPoints`)، والتحصيلُ العميلَ ثمّ المستند
     * (`CustomerPayments`). ومسُّ المتجر قد يكون كتابةَ صفٍّ يشير إليه بمفتاحٍ أجنبيّ (ورقة، زبون،
     * قيد) — فتلك تطلب صفَّه كذلك.
     *
     * البيعُ يقفل أصنافَه أوّلًا (`SaleLines::priceItems`) ثمّ يمسّ المتجر بقيده (`Ledger::post`)،
     * وكذلك الإلغاءُ والتصحيح (`OrderCorrection`): يُحرّكان الرفَّ ثمّ يقيّدان. فبابٌ يقيّد أوّلًا —
     * فيمسك صفَّ المتجر — ثمّ يُحرّك رفًّا يمسكه بيعٌ يدخل الآن، يمسك كلٌّ منهما ما ينتظره الآخر:
     * جمود (40P01) تُسقط فيه قاعدةُ البيانات أحدَهما. فمن سيحرّك رفًّا بعد قيدٍ يُناديه أوّلَ
     * معاملته بأصناف ما سيحرّكه، فيأخذ الرفَّ قبل المتجر كما يأخذه البيع.
     *
     * والترتيبُ ترتيبُ `move` نفسُه (`ksort` على رقم الصنف): الأصغرُ أوّلًا، فلا يتقاطع اثنان على صنفين.
     *
     * ═══ العقد ═══
     *
     *   - داخل معاملة (`assertInTransaction`) — قفلٌ خارجها يُفكّ لحظةَ أخذه.
     *   - قبل أيّ قفلٍ على صفّ المتجر (`Ledger::post`، `Ledger::reverse`، أو `Business::lockForUpdate`)،
     *     وقبل أيّ كتابةٍ تشير إليه بمفتاحٍ أجنبيّ.
     *     ويحرس ذلك `TheShelvesAreLockedBeforeTheShopTest` لكلّ من يناديه.
     *
     * ولا يغيّر كمّيّةً ولا يكتب حركة — قفلٌ وحده؛ والحركةُ بعدُ بـ`move` كما كانت.
     *
     * @param  array<int, int|string|null>  $productIds
     */
    public static function lockShelves(int $businessId, array $productIds): void
    {
        self::assertInTransaction();

        $ids = array_values(array_unique(array_filter(array_map('intval', $productIds))));
        if (! $ids) {
            return;
        }
        sort($ids);

        Product::where('business_id', $businessId)->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get(['id']);
    }

    /**
     * يطبّق فروقًا على أصنافٍ عدّة — السالب خصمٌ والموجب ردّ.
     *
     * @param  array<int, int>  $deltas  [معرّف المنتج => الفرق]
     * @param  array{type: string, id: int, event: string}|null  $source  مستندُ الحركة — اختياريّ.
     *         يمرّره بابٌ يُخرج مرّةً ويُردّ مرّة (`InvoiceStock`): يُكتب على الحركة مع لقطة تكلفة
     *         الصنف ساعتَها، والفهرسُ الفريد يمنع حركتين للمستند نفسِه بالحدث نفسِه. والأبوابُ
     *         القائمة لا تمرّره، فلا يتغيّر لها شيء.
     */
    public static function move(
        int $businessId,
        ?int $branchId,
        array $deltas,
        string $type,
        ?string $employeeName = null,
        ?string $note = null,
        ?array $source = null,
    ): void {
        $deltas = array_filter($deltas, fn ($d) => (int) $d !== 0);
        if (! $deltas) {
            return;
        }

        /*
         * والحارس يُنادى — لا يُكتب ويُترك.
         *
         * `assertInTransaction` كانت معرَّفةً ولا يستدعيها أحد: تعليقٌ يقول
         * «لا يُستدعى إلا داخل معاملة» وسطرٌ لا يفرضه. وحركةُ مخزونٍ خارج
         * معاملة تعني كتابتين من أربع تنجحان واثنتين تسقطان — رصيدُ فرعٍ
         * نقص وإجماليٌّ لم ينقص، أو حركةٌ مقيَّدة لبضاعةٍ لم تتحرّك.
         */
        self::assertInTransaction();

        // ترتيبٌ ثابت بالمعرّف: قفل الصفوف بترتيبٍ مختلف بين عمليتين
        // متزامنتين يُنتج تعارضًا دائريًّا يوقف الاثنتين
        ksort($deltas);

        $products = Product::where('business_id', $businessId)
            ->whereIn('id', array_keys($deltas))
            ->get()->keyBy('id');

        foreach ($deltas as $productId => $delta) {
            $product = $products->get($productId);
            if (! $product) {
                continue;
            }

            /* وما لا يُعدّ على رفٍّ لا يتحرّك: بيعُ خدمةٍ لا يُنقص شيئًا */
            if (! $product->tracksStock()) {
                continue;
            }

            // التوزيع أوّلًا ثم الخصم — وإلّا بدأ صفّ الفرع من صفر فصار سالبًا
            BranchStock::ensureAllocated($businessId, (int) $product->id, (int) $product->quantity);
            $product->increment('quantity', $delta);
            BranchStock::adjust($businessId, $branchId, (int) $product->id, (int) $delta);

            InventoryMovement::create([
                'business_id' => $businessId,
                'branch_id' => $branchId,
                'product_id' => $product->id,
                'product_name' => $product->name,
                'sku' => $product->sku,
                'type' => $type,
                'quantity' => ($delta > 0 ? '+' : '').$delta,
                'employee_name' => $employeeName,
                'note' => $note,
            ] + ($source === null ? [] : [
                'source_type' => $source['type'],
                'source_id' => $source['id'],
                'source_event' => $source['event'],
                // لقطةُ تكلفة الصنف ساعةَ الحركة — المتوسّطُ المرجّح المتحرّك كما هو الآن
                'unit_cost' => round((float) $product->cost, 3),
            ]));
        }
    }

    /**
     * أثرُ المكوّنات المستهلَكة في وصفةٍ خلال مدّة — بالكمية والتكلفة.
     *
     * يقرأ حركات المخزون من نوع «استهلاك وصفة» لا بنودَ الطلبات: بيعُ باقةٍ
     * ليس بيعَ وردة، وحسابُ الاستهلاك من كميّة الباقات يخلط وحداتٍ لا
     * تُخلط. وهذا المقام هو المقارن الصحيح لمقدار الهالك.
     *
     * @return array<int, float> [معرّف المنتج => الكمية المستهلَكة]
     */
    public static function consumedBetween(int $businessId, ?int $branchId, ?string $from, ?string $to): array
    {
        // وحدٌّ `null` بلا قيد — «كل الفترات» في تحليلات الهالك
        return InventoryMovement::where('business_id', $businessId)
            ->where('type', self::RECIPE)
            ->when($branchId, fn ($q) => $q->where('branch_id', $branchId))
            ->when($from !== null, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to !== null, fn ($q) => $q->where('created_at', '<=', $to))
            ->get(['product_id', 'quantity'])
            ->groupBy('product_id')
            ->map(fn ($rows) => round($rows->sum(fn ($r) => abs((float) $r->quantity)), 3))
            ->all();
    }

    /** رصيدٌ كُتب مع إنشاء الصنف — لا شحنةَ وردٍ دخلت، بل رقمٌ بدأ به صاحبُه */
    public const OPENING = 'رصيد افتتاحي';

    /** كميةٌ غُيّرت بيدٍ من شاشة المنتج — لا بيعٌ ولا جردٌ ولا شحنة */
    public const MANUAL = 'تعديل يدوي';

    /**
     * تقييدُ حركةٍ وقعت بيدِ مُنادٍ حرّك الرصيدَ بنفسه.
     *
     * ═══ ولمَ بابٌ ثانٍ إلى جانب `move` ═══
     *
     * `move` تفعل الرقصةَ كاملةً: توزّع، وتزيد الإجماليّ، وتُعدّل رصيدَ
     * الفرع، ثمّ تُقيّد. وشاشةُ المنتج تكتب **كميةً مطلقة** لا فرقًا، وتقفل
     * الصفَّ بنفسها لتحسب الفرق. فلو نادت `move` لَزِيد الرصيدُ مرّتين.
     *
     * فهذه تُقيّد وحدَها — ولا تمسّ رصيدًا. ومن يناديها قد حرّكه قبلها.
     *
     * ═══ والعطبُ الذي فتحه غيابُها ═══
     *
     * كانت شاشةُ المنتج تُغيّر الكمية في ثلاثة مواضع بلا سطرٍ في
     * `inventory_movements`: عند الإنشاء، وعند التعديل، وفي التعديل السريع.
     * فيرى التاجرُ رصيدَه تغيّر ولا يجد في «حركات المخزون» ما يقول متى ولا
     * بيدِ من. ومخزونٌ يتغيّر بلا أثرٍ يُقرأ بابٌ مفتوحٌ على سرقةٍ لا تُكتشف.
     *
     * ═══ والدفترُ الثاني كان ما يزال مفتوحًا ═══
     *
     * سُدّ الأثرُ في `inventory_movements` وبقي الأستاذُ لا يعلم: بضاعةٌ
     * تدخل الرفَّ بقيمتها ولا تُقيَّد أصلًا، ثمّ تخرج بالبيع فتُنقص المخزونَ
     * بتكلفتها. وقيس على الإنتاج: رصيدُ حساب المخزون سالب.
     *
     * فصار التقييدُ هنا — في المضيق الذي تمرّ منه الأبواب الخمسة (إنشاءُ
     * صنفٍ، وتعديلُه، والتعديلُ السريع، والاستيراد، والتراجعُ عنه) لا في
     * خمسة مواضعَ تُنسى السادسة:
     *
     *  • **رصيدٌ افتتاحيّ** → مخزونٌ مدين / **رأس المال** دائن. بضاعةٌ
     *    يملكها صاحبُها قبل النظام، لا ربحٌ حقّقه هذا الشهر — ولو قُيّدت
     *    إيرادًا لَقرأ متجرٌ يُدخل أصنافَه أوّلَ يومٍ أنّه ربح ثمنَ مخزونه.
     *
     *  • **تعديلٌ يدويّ** → تسويةُ مخزونٍ كما في شاشة التسويات، بوصفة
     *    `StockLosses` نفسِها: نقصٌ يُكتب خسارةً وصفَّ مصروف، وزيادةٌ تُردّ.
     *    ولا قاعدةٌ ثانيةٌ للشاشة الثانية.
     *
     * ومرجعُ القيد صفُّ الحركة لا الصنف: لصنفٍ واحد حركاتٌ كثيرة، ومرجعٌ
     * يشير إليه يجعل تعديلَ اليوم وتعديلَ أمسٍ قيدًا واحدًا في عين من
     * يستدرك أو يبحث عن تكرار.
     */
    public static function note(
        int $businessId,
        ?int $branchId,
        Product $product,
        int $delta,
        string $type,
        ?string $employeeName = null,
        ?string $note = null,
        bool $post = true,
    ): ?InventoryMovement {
        // وصفرٌ ليس حركة: من حفظ الشاشة بلا تغيير لا يُقيَّد له شيء
        if ($delta === 0 || ! $product->tracksStock()) {
            return null;
        }

        $movement = InventoryMovement::create([
            'business_id' => $businessId,
            'branch_id' => $branchId,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'sku' => $product->sku,
            'type' => $type,
            /* والإشارةُ تُكتب كما في كلّ حركةٍ هنا — انظر `move` */
            'quantity' => ($delta > 0 ? '+' : '').$delta,
            'employee_name' => $employeeName,
            'note' => $note,
        ]);

        /*
         * `$post = false`: الحركةُ تُكتب ولا قيدَ لها — لمن يعكس قيودَ حركاتٍ سابقةٍ بأعيانها
         * (`Ledger::reverse`) فلا يُقيَّد العكسُ مرّتين ولا بتكلفةٍ غير تكلفة يومه.
         */
        if (! $post) {
            return $movement;
        }

        // وقطعةُ الأمانة كميةٌ لا مخزونُ المحلّ — فلا قيدَ 1400 لها، ولو حملت بطاقتُها تكلفةً (`StockLosses::consigned`)
        if ($type === self::MANUAL && StockLosses::consigned($product, $delta, null, __('تعديل يدوي: ').$product->name.($note !== null && trim($note) !== '' ? ' — '.$note : ''), now(), $branchId, auth()->id(), $employeeName, $movement)) {
            return $movement;
        }

        $value = round(abs($delta) * (float) $product->cost, 3);

        /* وصنفٌ بلا تكلفةٍ لا قيدَ له: لا مبلغَ يُقيَّد — كما في شاشة التسويات */
        if ($value <= 0) {
            return $movement;
        }

        $label = $product->name.($note !== null && trim($note) !== '' ? ' — '.$note : '');

        if ($type === self::OPENING) {
            Ledger::post(
                $businessId,
                __('رصيد افتتاحي: ').$label,
                [
                    ['account' => 'inventory', 'debit' => $value],
                    ['account' => 'capital', 'credit' => $value],
                ],
                now(),
                self::OPENING,
                $branchId,
                auth()->id(),
                $movement,
            );

            return $movement;
        }

        if ($type === self::MANUAL) {
            StockLosses::record(
                $businessId,
                $value,
                $delta < 0,
                __('تعديل يدوي: ').$label,
                now(),
                $branchId,
                auth()->id(),
                $employeeName,
                self::MANUAL,
                $movement,
            );
        }

        return $movement;
    }

    /** نوع الحركة حين تُستهلك مكوّناتٌ لصنع باقة */
    public const RECIPE = 'استهلاك وصفة';

    /** نوع الحركة حين تُباع إضافةٌ لها رصيدٌ في الرفّ */
    public const ADDON = 'بيع إضافة';

    /** ردُّ ما لم يُبَع بعد تصحيح فاتورة */
    public const CORRECTION = 'تعديل فاتورة';

    /** يجمع فرقين على الصنف نفسه بدل أن يطمس أحدهما الآخر */
    public static function merge(array $a, array $b): array
    {
        foreach ($b as $id => $delta) {
            $a[$id] = ($a[$id] ?? 0) + $delta;
        }

        return $a;
    }

    /** لا يُستدعى إلا داخل معاملة — يُبقي الفحص والخصم على رقمٍ لا يتغيّر تحتهما */
    public static function assertInTransaction(): void
    {
        if (DB::transactionLevel() === 0) {
            throw new \RuntimeException('حركة المخزون تُكتب داخل معاملة أو لا تُكتب.');
        }
    }
}
