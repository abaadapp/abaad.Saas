<?php

namespace App\Support;

use App\Models\Addon;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\StockCount;
use App\Models\StockCountLine;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * فاتورةُ العميل التي هي بيعٌ مباشر تُخرج أصنافَها من الرفّ يومَ إصدارها — الخيار «أ».
 *
 * ═══ خلف سياسةٍ مطفأة ═══
 *
 * `invoice_stock` في سجلّ السياسات (`AccountingPolicies`): غيرُ متاحةٍ في الكود، ومطفأةٌ
 * لكلّ متجر. ومطفأةً لا يتغيّر شيء: الورقةُ لا تُخرج ولا تُفحص ولا تكتب تكلفةً كما في main،
 * والقفلُ في أوّل الكتابة كما وضعه #320 حرفًا (`shelvesOf`).
 *
 * ═══ لا آليّةَ موازية ═══
 *
 * - **البنود** بمحوّل قطع البوتيك نفسِه (`BoutiqueInvoicePieces::saleLines`): الصنفُ ومقاسُه
 *   ووصفتُه وإضافاتُه كما يصلها الصندوق. وبنودُ الطلب (`order_item_id`) خارجها.
 * - **الفحص** فحصُ الصندوق حرفًا (`SaleLines::assertStock`): الكمّيّةُ كلُّها لا «أكبر من صفر»،
 *   ورصيدُ فرع الورقة، وإعدادُ السالب للمتجر.
 * - **الخصم** بتقسيم الصندوق والموقع (`moves`): الصنفُ بلا وصفة، ومكوّناتُ الوصفة مجموعةً
 *   ثمّ مرفوعةً (`Recipe::units`)، وما تأكله الإضافات (`SaleLines::addonConsumption`) —
 *   عبر `StockLedger::move` بمستندها.
 * - **الأقفال** بالدالّة الواحدة (`StockLedger::lockShelves`، #309)، وكلُّ ما سيتحرّك في
 *   نداءٍ واحدٍ بترتيب المعرّف، قبل المتجر.
 * - **التكلفة** لقطةُ المتوسّط المرجّح المتحرّك ساعةَ الإصدار، بصيغة الصندوق (`shelfCost`).
 *
 * ═══ مرّةً واحدة ═══
 *
 * - الحركةُ تحمل مستندَها وحدثَه، وفهرسٌ فريدٌ يمنع ثانيتَها. ويُسأل قبلها تحت قفل الورقة.
 * - الفاتورةُ المولودة من طلب لا تُخرج: طلبُها أخرج يومَ بيعه.
 * - والدفعُ والتحصيلُ ونقلُ اللوحة والتسليمُ لا يناديه أيٌّ منها.
 * - والإلغاءُ يردّ ما خرج فعلًا من الحركات المحفوظة — ولو أُطفئت السياسةُ بعد الإصدار.
 * - وما صدر قبل التشغيل لم يُخرج شيئًا، فلا يُردّ له شيء ولا يُعاد حسابُه.
 *
 * ═══ ما ينتظر قرار المالك والمحاسب (مؤقّتٌ في هذه المسودّة) ═══
 *
 * - ق2: طلبُ واتساب يُخرج عند الإصدار، كأيّ فاتورة. ولا إلغاءَ آليّ.
 * - ق4: الكمّيّةُ الكسريّة لصنفٍ يخرج من الرفّ تُرفض (`assertWhole`).
 * - ق5: الإرجاعُ بإشعار دائن، والتصحيحُ، والإشعارُ المدين لا تُحرّك الرفَّ هنا.
 * - ق8: الجردُ قبل التشغيل عملٌ لا كود.
 */
final class InvoiceStock
{
    /** السياسة — في `AccountingPolicies::REGISTRY` */
    public const KEY = 'invoice_stock';

    /** مصدرُ الحركة في `inventory_movements.source_type` */
    public const SOURCE = 'customer_invoice';

    public const ISSUE = 'issue';

    public const CANCEL = 'cancel';

    /** مصدرُ قيد التكلفة في الدفتر */
    public const COST = 'customer_invoice_cost';

    /** نوعُ حركة البيع كما يكتبه الصندوق والموقع */
    public const SALE = 'بيع';

    public static function on(int $businessId): bool
    {
        return AccountingPolicies::on($businessId, self::KEY);
    }

    /**
     * أتُفتح شاشةُ «الجرد المعتمد» وأبوابُها؟ — السياسةُ متاحةٌ في السجلّ وغيرُ موقوفة.
     *
     * غيرُ متاحةٍ (كما تُشحن): لا تبويبَ ولا شاشةَ ولا بابَ يكتب جردًا — فلا يرى تاجرٌ شيئًا ولا يتغيّر طريقُ أحد.
     */
    public static function screenOpen(): bool
    {
        // سجلٌّ بديلٌ بلا هذا المفتاح (اختبارات): مغلق، لا خطأ
        return array_key_exists(self::KEY, AccountingPolicies::registry()) && AccountingPolicies::available(self::KEY) && ! AccountingPolicies::killed(self::KEY);
    }

    /** أتُخرج هذه الورقةُ من الرفّ؟ — بيعٌ مباشر في متجرٍ شغّل السياسة */
    public static function applies(CustomerInvoice $invoice): bool
    {
        return self::on((int) $invoice->business_id) && ! $invoice->coversOrders();
    }

    /* ═══════════ الأقفال ═══════════ */

    /**
     * ما يُقفل في أوّل كتابة الورقة (`CustomerInvoices::create`، وطلبُ واتساب قبل زبونه).
     *
     * مطفأةً: أصنافُ البنود كما مرّرها #320 حرفًا. ومشغّلةً: ومعها مكوّناتُ وصفاتها بكلّ
     * مقاساتها، وأصنافُ الإضافات المسمّاة فيها — كلُّ ما قد يُخرجه الإصدارُ في المعاملة
     * نفسِها، فلا يُطلب صفٌّ منها بعد أن يُمسّ المتجر.
     *
     * @param  array<int, array<string, mixed>>  $lines  بنودُ الكتابة كما تصل `create`
     * @return array<int, mixed>
     */
    public static function shelvesOf(int $businessId, array $lines): array
    {
        $ids = array_column($lines, 'product_id');

        if (! self::on($businessId)) {
            return $ids;
        }

        $products = array_values(array_unique(array_filter(array_map('intval', $ids))));
        $components = $products === [] ? [] : RecipeItem::where('business_id', $businessId)
            ->whereIn('product_id', $products)->pluck('component_product_id')->all();

        $addonIds = [];
        foreach ($lines as $line) {
            $addonIds[] = (int) ($line['addon_id'] ?? 0);
            foreach ((array) (($line['details'] ?? [])['included'] ?? []) as $included) {
                $addonIds[] = (int) ($included['addon_id'] ?? 0);
            }
        }
        $addonIds = array_values(array_unique(array_filter($addonIds)));
        $stocked = $addonIds === [] ? [] : Addon::where('business_id', $businessId)
            ->whereIn('id', $addonIds)->whereNotNull('inventory_product_id')->pluck('inventory_product_id')->all();

        return array_merge($ids, $components, $stocked);
    }

    /**
     * قبل قفل المتجر في الإصدار: يقفل كلَّ ما ستُخرجه الورقة، ويردّه — أو `null` لورقةٍ
     * لا تُخرج (السياسةُ مطفأة، أو تغطّي طلبًا، أو ليست مسودّة).
     *
     * @return list<int>|null
     */
    public static function lockForIssue(CustomerInvoice $invoice): ?array
    {
        if ($invoice->status !== CustomerInvoice::DRAFT || ! self::applies($invoice)) {
            return null;
        }

        $lines = self::lines($invoice);

        /*
         * بنداءٍ واحدٍ كما يقفل الصندوقُ والموقع سلّتَهما (`SaleLines::lockShelves`): أصنافُ البنود
         * وما تستهلكه معًا، بترتيب الرقم — فلا يمسك أحدٌ صنفًا وينتظر مكوّنَه وهو يمسكه الآخر
         * (`MirroredBasketsAtOnceBothFinishTest`).
         */
        $ids = self::productIds($lines);
        foreach ($lines as $l) {
            if (($l['product'] ?? null) !== null) {
                $ids[] = (int) $l['product']->id;
            }
        }
        $ids = array_values(array_unique($ids));
        sort($ids);
        StockLedger::lockShelves((int) $invoice->business_id, $ids);

        return $ids;
    }

    /**
     * قبل قفل المتجر في الإلغاء: يقفل ما خرج فعلًا بإصدارها — من الحركات المحفوظة — وكلَّ ما قد يُخرجه
     * إصدارٌ لم يُودَع بعد (أصنافُ بنودها ومكوّناتها) إن كانت السياسةُ مشغّلة. فالإلغاءُ الذي يسابق
     * إصدارًا لا يرى حركاتِه بعدُ، ثمّ يراها بعد قفل المتجر فيكتب صفوفَ الأصناف: ترتيبٌ مقلوب.
     */
    public static function lockForCancel(CustomerInvoice $invoice): void
    {
        $ids = self::movements($invoice, self::ISSUE)->pluck('product_id')->map(fn ($id) => (int) $id)->all();

        if (self::applies($invoice)) {
            $lines = self::lines($invoice);
            $ids = array_merge($ids, self::productIds($lines));
            foreach ($lines as $l) {
                if (($l['product'] ?? null) !== null) {
                    $ids[] = (int) $l['product']->id;
                }
            }
        }

        $ids = array_values(array_unique(array_map('intval', $ids)));
        sort($ids);

        if ($ids !== []) {
            StockLedger::lockShelves((int) $invoice->business_id, $ids);
        }
    }

    /* ═══════════ الإصدار ═══════════ */

    /**
     * يُخرج الورقةَ من الرفّ ويقيّد تكلفتَها — داخل معاملة الإصدار، بعد قيد إيرادها.
     *
     * @param  list<int>|null  $locked  ما أقفله `lockForIssue` قبل المتجر
     *
     * @throws RuntimeException بنصّ الصندوق حين لا يكفي الرفّ، أو بكمّيّةٍ كسريّة، أو إن
     *                          تغيّرت البنودُ بين القفل والإصدار
     */
    public static function issued(CustomerInvoice $invoice, ?array $locked, ?int $userId): void
    {
        if (! self::applies($invoice)) {
            return;
        }

        // مرّةً واحدة: ورقةٌ خرجت لا تخرج ثانيةً — والفهرسُ الفريد آخرُ الحرّاس
        if (self::movements($invoice, self::ISSUE)->isNotEmpty()) {
            return;
        }

        $bid = (int) $invoice->business_id;
        $lines = self::withoutExempted($invoice, self::lines($invoice));

        // كلُّ بنودها خرجت قبل الجرد وغطّاها فرقُه: لا حركةَ ولا تكلفة
        if ($lines === []) {
            return;
        }

        try {
            self::assertWhole($lines);

            $needed = self::productIds($lines);
            if ($locked === null || array_diff($needed, $locked) !== []) {
                throw new RuntimeException(__('تغيّرت بنود الفاتورة أثناء إصدارها — أعد الإصدار.'));
            }

            $shelf = self::shelfBranch($invoice);

            // فحصُ الصندوق حرفًا: الكمّيّةُ كلُّها، ورصيدُ الفرع الذي تخرج منه، وإعدادُ السالب
            (new SaleLines($bid))->assertStock($lines, $shelf);
        } catch (ValidationException $e) {
            throw new RuntimeException((string) collect($e->errors())->flatten()->first(), 0, $e);
        }

        $by = $userId !== null ? User::whereKey($userId)->value('name') : null;
        $source = ['type' => self::SOURCE, 'id' => (int) $invoice->id, 'event' => self::ISSUE];

        foreach (self::moves($lines) as $type => $units) {
            StockLedger::move($bid, $shelf, array_map(fn ($n) => -$n, $units), $type, $by, $invoice->number, $source);
        }

        $cost = self::shelfCost($bid, $lines, self::piecesCounted($invoice));

        if ($cost > 0) {
            Ledger::post(
                $bid,
                __('تكلفة بيع — فاتورة عميل ').$invoice->number,
                [
                    ['account' => 'cogs', 'debit' => $cost],
                    ['account' => 'inventory', 'credit' => $cost],
                ],
                self::costDate($invoice),
                self::COST,
                $invoice->branch_id,
                $userId,
                $invoice,
            );
        }
    }

    /**
     * الفرعُ الذي تخرج منه بضاعةُ الورقة: فرعُها، وإلّا الفرعُ الرئيسيّ.
     *
     * ورقةٌ بلا فرع كانت تُنقص إجماليَّ المتجر وحده (`StockLedger::move` بلا فرع)، ورصيدُ
     * الفرع الرئيسيّ — وهو ما وُزّع عليه المخزونُ أوّلَ مرّة (`BranchStock::ensureAllocated`)
     * — يبقى كما هو. فيقرأ الصندوقُ رفَّ فرعه قطعةً خرجت بالفاتورة ويبيعها ثانيةً، فيصير
     * الإجماليُّ ‎−١‎. والرئيسيُّ هنا هو ما يرجع إليه الصندوقُ نفسُه بلا فرعٍ مختار
     * (`Demo::activeBranchId`): الأوّلُ بالمعرّف. ومتجرٌ بلا فروع: الإجماليُّ هو الرفّ.
     */
    public static function shelfBranch(CustomerInvoice $invoice): ?int
    {
        if ($invoice->branch_id !== null) {
            return (int) $invoice->branch_id;
        }

        $main = Branch::where('business_id', $invoice->business_id)->orderBy('id')->value('id');

        return $main !== null ? (int) $main : null;
    }


    /* ═══════════ الانتقال الآمن: القرار والإعفاء والتجميد ═══════════ */

    /**
     * تُنادى من `CustomerInvoices::issue` **بعد** قفل الرفوف والمتجر والورقة — فالأساسُ والقرارُ يُقرآن تحت القفل.
     *
     * - السياسةُ مطفأة: فرعٌ في جردٍ قيد العدّ أو بانتظار التشغيل ⇒ الإصدارُ اليدويّ مجمَّد (لا فجوةَ بين الجرد والتشغيل).
     * - مشغّلة: فرعٌ أُنشئ بعد التشغيل ولا جردَ له ⇒ مرفوض حتى يُجرد.
     * - ومسوّدةٌ كُتبت قبل جرد الفرع، أو بتاريخ يسبق يومَه أو يوافقه ⇒ قرارٌ مكتوب: أيُّ بنودها خرج قبل الجرد؟
     *   الإعفاءُ يُقبل بقدر ما غطّاه سطرُ جردٍ معتمد بسبب «تكلفة مبيعات غير مسجّلة» لهذا الصنف والفرع، ويُنقص من تغطيته.
     *
     * @param  array{note?: mixed, exempt?: array<int|string, mixed>}|null  $input  بندُ الفاتورة => كمّيّةٌ خرجت قبل الجرد
     */
    public static function resolve(CustomerInvoice $locked, ?array $input): void
    {
        if ($locked->coversOrders()) {
            return;
        }
        $bid = (int) $locked->business_id;
        $shelf = self::shelfBranch($locked);

        if (! self::on($bid)) {
            if (StockCounts::frozen($bid, $shelf)) {
                throw ValidationException::withMessages(['stock' => __('الإصدار اليدويّ مجمَّد في هذا الفرع: جردٌ معتمَدٌ بانتظار تشغيل السياسة. شغّلها أو أعد الجرد.')]);
            }

            return;
        }

        $baseline = StockCounts::baseline($bid, $shelf);
        if ($baseline === null) {
            // متجرٌ شُغّلت سياستُه بجردٍ معتمد (له أساسٌ في فرعٍ ما) وهذا الفرعُ بلا أساس: فرعٌ جديد — يُجرد أوّلًا
            if (StockCount::where('business_id', $bid)->whereNotNull('activated_at')->whereNull('retired_at')->exists()) {
                throw ValidationException::withMessages(['stock' => __('هذا الفرع لم يُجرَد بعد تشغيل خصم المخزون — اجرده واعتمد جرده قبل إصدار فواتيره.')]);
            }

            return;
        }

        if ($locked->stock_decided_at !== null) {
            return;
        }

        if (! self::predates($locked, $baseline)) {
            return;
        }

        $note = trim((string) ($input['note'] ?? ''));
        if ($input === null || mb_strlen($note) < 5) {
            throw ValidationException::withMessages(['stock_decision' => __('هذه الفاتورة سبقت جردَ الفرع (:at): اكتب قرارَ المخزون وملاحظته — هل خرج شيءٌ من بنودها قبل الجرد؟', ['at' => $baseline->started_at->format('Y-m-d H:i')])]);
        }

        $lines = collect(self::lines($locked))->keyBy(fn ($l) => (int) $l['item_id']);
        $err = fn (string $m) => ValidationException::withMessages(['stock_decision' => $m]);
        /** @var array<int, array{item: int, qty: int, needs: array<int, int>}> $plans */
        $plans = [];
        $perProduct = [];

        foreach ((array) ($input['exempt'] ?? []) as $itemId => $qty) {
            $qty = (int) $qty;
            if ($qty <= 0) {
                continue;
            }
            $line = $lines->get((int) $itemId);
            $product = $line['product'] ?? null;
            if (! $line || ! $product || ($line['no_stock'] ?? false)) {
                throw $err(__('لا يُعفى هذا البند: لا يخرج من الرفّ أصلًا.'));
            }
            if ($qty > (int) $line['qty']) {
                throw $err(__('كمّيّةُ الإعفاء أكبر من كمّيّة البند.'));
            }
            // بند بإضافاتٍ: لا يُعفى جزئيًّا (إضافاتُه عدٌّ مستقلّ لا تتناسب مع كمّيّته) — يُعفى كلُّه أو يُصدر بخصم
            if (! empty($line['addons']) && $qty !== (int) $line['qty']) {
                throw $err(__('بندٌ بإضافات: يُعفى كلُّه أو لا يُعفى جزئيًّا. أصدره بخصم، أو أعفِ كمّيّته كاملة.'));
            }
            // ما يخرج من الرفّ لهذه الكمّيّة المعفاة: الصنفُ نفسُه، أو مكوّناتُ وصفته وإضافاتُه — لكلٍّ تغطيتُه
            $needs = [];
            foreach (self::moves([['qty' => $qty] + $line]) as $units) {
                foreach ($units as $pid => $n) {
                    $needs[(int) $pid] = ($needs[(int) $pid] ?? 0) + (int) $n;
                }
            }
            if ($needs === []) {
                throw $err(__('لا يُعفى هذا البند: لا يخرج من الرفّ أصلًا.'));
            }
            $plans[] = ['item' => (int) $itemId, 'qty' => $qty, 'needs' => $needs];
            foreach ($needs as $pid => $n) {
                $perProduct[$pid] = ($perProduct[$pid] ?? 0) + $n;
            }
        }

        // لا يُعفى إلّا ما حسبه سقفُ الجرد لهذه الفاتورة بالذات: فاتورةٌ خارج تغطية الجرد لا تُعفى ولو بقي في السطر ما يسعها
        foreach ($perProduct as $productId => $need) {
            $linked = (int) DB::table('stock_count_covered_invoices')->where('stock_count_id', $baseline->id)
                ->where('customer_invoice_id', $locked->id)->where('product_id', $productId)->value('quantity');
            if ($linked < $need) {
                throw $err(__('هذه الفاتورة لم يحسبها الجردُ المعتمد لهذا الصنف (#:p، المطلوب :q، المحسوب :l) — أصدرها بخصم، أو أعد فتح الجرد.', ['p' => $productId, 'q' => $need, 'l' => $linked]));
            }
        }

        // التغطيةُ لكلّ صنفٍ يخرج (مكوّنٌ أو صنفٌ مباع) — تحت قفل السطر
        $cover = [];
        ksort($perProduct);
        foreach ($perProduct as $productId => $need) {
            $cl = StockCountLine::where('stock_count_id', $baseline->id)->where('product_id', $productId)
                ->where('reason', 'unrecorded_cost')->where('kind', 'own')->lockForUpdate()->first();
            if (! $cl || ($cl->covered_qty - $cl->exempted_qty) < $need) {
                throw $err(__('لا يغطّي الجردُ المعتمد هذا الإعفاء (الصنف #:p، المطلوب :q). أصدر الفاتورة بخصم، أو أعد فتح الجرد.', ['p' => $productId, 'q' => $need]));
            }
            $cl->increment('exempted_qty', $need);
            $cover[$productId] = (int) $cl->id;
        }

        foreach ($plans as $plan) {
            foreach ($plan['needs'] as $pid => $n) {
                DB::table('customer_invoice_stock_exemptions')->insert([
                    'business_id' => $bid, 'customer_invoice_id' => (int) $locked->id, 'item_id' => $plan['item'], 'item_quantity' => $plan['qty'],
                    'product_id' => $pid, 'quantity' => $n, 'stock_count_line_id' => $cover[$pid], 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        }

        $locked->forceFill([
            'stock_decision_note' => $note, 'stock_decided_by' => auth()->id(), 'stock_decided_at' => now(),
        ])->save();
    }


    /** أسبقت الفاتورةُ جردَ فرعها: كُتبت قبل بدئه، أو بتاريخٍ يسبق يومَه؟ */
    private static function predates(CustomerInvoice $invoice, StockCount $baseline): bool
    {
        return ($invoice->created_at && $invoice->created_at->lt($baseline->started_at))
            || ($invoice->issued_at && Carbon::parse($invoice->issued_at)->startOfDay()->lt($baseline->started_at->copy()->startOfDay()));
    }

    /**
     * ما تسأله شاشةُ الفاتورة قبل إصدارها — للقراءة وحدها (الخادمُ يعيد السؤالَ تحت القفل في `resolve`).
     *
     * @return array{kind: string, message: string, at?: string, lines?: list<array{item_id: int, description: string, qty: int, max: int}>}|null
     */
    public static function question(CustomerInvoice $invoice): ?array
    {
        if ($invoice->status !== CustomerInvoice::DRAFT || $invoice->coversOrders()) {
            return null;
        }
        $bid = (int) $invoice->business_id;
        $shelf = self::shelfBranch($invoice);

        if (! self::on($bid)) {
            return StockCounts::frozen($bid, $shelf)
                ? ['kind' => 'frozen', 'message' => __('الإصدار اليدويّ مجمَّد في هذا الفرع: جردٌ معتمَدٌ بانتظار تشغيل السياسة. شغّلها أو أعد الجرد.')]
                : null;
        }

        $baseline = StockCounts::baseline($bid, $shelf);
        if ($baseline === null) {
            return StockCount::where('business_id', $bid)->whereNotNull('activated_at')->whereNull('retired_at')->exists()
                ? ['kind' => 'new_branch', 'message' => __('هذا الفرع لم يُجرَد بعد تشغيل خصم المخزون — اجرده واعتمد جرده قبل إصدار فواتيره.')]
                : null;
        }
        if ($invoice->stock_decided_at !== null || ! self::predates($invoice, $baseline)) {
            return null;
        }

        $linked = DB::table('stock_count_covered_invoices')->where('stock_count_id', $baseline->id)->where('customer_invoice_id', $invoice->id)->pluck('quantity', 'product_id');
        $lines = [];
        foreach (self::lines($invoice) as $l) {
            if (! ($l['product'] ?? null) || ($l['no_stock'] ?? false)) {
                continue;
            }
            $lines[] = [
                'item_id' => (int) $l['item_id'], 'description' => (string) ($l['description'] ?? $l['product']->name), 'qty' => (int) $l['qty'],
                // السقفُ الأعلى للصنف المفرد؛ وللوصفة يحسبه الخادمُ لكلّ مكوّن عند الإصدار
                'max' => ($l['has_recipe'] ?? false) || ! empty($l['addons']) ? (int) $l['qty'] : min((int) $l['qty'], (int) ($linked[(int) $l['product']->id] ?? 0)),
            ];
        }

        return ['kind' => 'decision', 'message' => __('هذه الفاتورة سبقت جردَ الفرع (:at): اكتب قرارَ المخزون وملاحظته — هل خرج شيءٌ من بنودها قبل الجرد؟', ['at' => $baseline->started_at->format('Y-m-d H:i')]), 'at' => $baseline->started_at->format('Y-m-d H:i'), 'lines' => $lines];
    }

    /** @return array<int, int> [بند الفاتورة => ما أُعفي] */
    public static function exemptions(CustomerInvoice $invoice): array
    {
        return DB::table('customer_invoice_stock_exemptions')->where('customer_invoice_id', $invoice->id)
            ->selectRaw('item_id, MAX(item_quantity) as q')->groupBy('item_id')->pluck('q', 'item_id')->map(fn ($q) => (int) $q)->all();
    }

    /**
     * البنودُ بعد طرح ما أُعفي — بندٌ أُعفيت كمّيّتُه كلُّها يسقط.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    private static function withoutExempted(CustomerInvoice $invoice, array $lines): array
    {
        $ex = self::exemptions($invoice);
        if ($ex === []) {
            return $lines;
        }
        $out = [];
        foreach ($lines as $l) {
            $left = (int) $l['qty'] - (int) ($ex[(int) $l['item_id']] ?? 0);
            if ($left <= 0) {
                continue;
            }
            $l['qty'] = $left;
            $out[] = $l;
        }

        return $out;
    }

    /** تاريخُ قيد التكلفة: تاريخُ الفاتورة إن وقع بعد جرد فرعها، وإلا يومُ الإصدار الفعليّ (لا قيدَ في فترةٍ حسبها الجرد) */
    private static function costDate(CustomerInvoice $invoice): Carbon
    {
        $baseline = StockCounts::baseline((int) $invoice->business_id, self::shelfBranch($invoice));
        $date = Carbon::parse($invoice->issued_at);

        return $baseline && $date->startOfDay()->lte($baseline->started_at->copy()->startOfDay()) ? now() : $date;
    }

    /* ═══════════ الإلغاء ═══════════ */

    /**
     * يردّ ما خرج بإصدارها إلى الرفّ الذي خرج منه، ويعكس قيدَ تكلفته — مرّةً واحدة.
     *
     * من الحركات المحفوظة لا من بنود اليوم ولا من حال السياسة: ورقةٌ أُطفئت سياستُها بعد
     * إصدارها تُردّ بضاعتُها، وورقةٌ صدرت قبل التشغيل لا يُردّ لها شيء.
     */
    public static function cancelled(CustomerInvoice $invoice, ?int $userId): void
    {
        $out = self::movements($invoice, self::ISSUE);

        if ($out->isEmpty() || self::movements($invoice, self::CANCEL)->isNotEmpty()) {
            return;
        }

        $by = $userId !== null ? User::whereKey($userId)->value('name') : null;
        $source = ['type' => self::SOURCE, 'id' => (int) $invoice->id, 'event' => self::CANCEL];

        foreach ($out->groupBy(fn ($m) => (string) ($m->branch_id ?? '')) as $branch => $rows) {
            $back = [];
            foreach ($rows as $m) {
                $back[(int) $m->product_id] = ($back[(int) $m->product_id] ?? 0) + abs((int) $m->quantity);
            }

            StockLedger::move((int) $invoice->business_id, $branch === '' ? null : (int) $branch, $back, StockLedger::CORRECTION, $by, $invoice->number, $source);
        }

        $entry = JournalEntry::where('business_id', $invoice->business_id)
            ->where('sourceable_type', CustomerInvoice::class)->where('sourceable_id', $invoice->id)
            ->where('source', self::COST)->whereNull('reverses_id')->whereNull('reversed_at')
            ->latest('id')->first();

        if ($entry) {
            Ledger::reverse($entry, now(), $userId, __('إلغاء فاتورة عميل ').$invoice->number);
        }
    }

    /* ═══════════ تقرير الربح ═══════════ */

    /**
     * تكلفةُ ما أخرجته الفواتيرُ في الدفتر — قيدُها وعكسُه — بيوم القيد وفرعه.
     *
     * تقرؤها تقاريرُ التكلفة (`Demo::cogsByBucket`): فاتورةُ العميل لا بندَ طلبٍ لها يحمل
     * لقطتَها. والعكسُ يُعرف بقيده الأصليّ لا باسمه (اسمُه بلغة من ألغى).
     */
    public static function cost(int $businessId, ?Carbon $start, ?Carbon $end, ?int $branchId)
    {
        return DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->leftJoin('journal_entries as cost_original', 'cost_original.id', '=', 'journal_entries.reverses_id')
            ->where('journal_entries.business_id', $businessId)->where('journal_entries.posted', true)
            ->where('accounts.system_key', 'cogs')
            ->where(fn ($q) => $q->where(fn ($own) => $own->whereNull('journal_entries.reverses_id')->where('journal_entries.source', self::COST))
                ->orWhere('cost_original.source', self::COST))
            ->when($start, fn ($q) => $q->where('journal_entries.entry_date', '>=', $start->toDateString()))
            ->when($end, fn ($q) => $q->where('journal_entries.entry_date', '<', $end->toDateString()))
            ->when($branchId, fn ($q) => $q->where('journal_entries.branch_id', $branchId));
    }

    /* ═══════════ الحساب ═══════════ */

    /** @return array<int, array<string, mixed>> */
    public static function lines(CustomerInvoice $invoice): array
    {
        return BoutiqueInvoicePieces::saleLines($invoice);
    }

    /**
     * ما يخرج من الرفّ بنوع حركته — بتقسيم الصندوق والموقع حرفًا.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<string, array<int, int>> [نوع الحركة => [المنتج => العدد]]
     */
    public static function moves(array $lines): array
    {
        $sale = [];
        $recipe = [];

        foreach ($lines as $l) {
            foreach (CustomArrangement::consumption($l['components'] ?? [], (int) $l['qty']) as $pid => $q) {
                $recipe[$pid] = ($recipe[$pid] ?? 0.0) + $q;
            }

            if (! $l['product'] || ($l['no_stock'] ?? false)) {
                continue;
            }

            if (! ($l['has_recipe'] ?? false)) {
                $sale[$l['product']->id] = ($sale[$l['product']->id] ?? 0) + (int) $l['qty'];

                continue;
            }

            foreach (Recipe::consumptionFor($l['product'], $l['variant'] ?? null, (int) $l['qty'], $l['recipe']) as $pid => $q) {
                $recipe[$pid] = ($recipe[$pid] ?? 0.0) + $q;
            }
        }

        return [
            self::SALE => $sale,
            StockLedger::RECIPE => array_map(fn ($q) => Recipe::units($q), $recipe),
            StockLedger::ADDON => AddonStock::units(SaleLines::addonConsumption($lines)),
        ];
    }

    /**
     * تكلفةُ ما خرج من رفّ المتجر — بصيغة الصندوق: «رفُّ المتجر = التكلفة − مستحقُّ القطع».
     *
     * - الصنفُ بلا وصفة: بطاقتُه — وصنفُ البوتيك المفرد صفر (أمانة، `Boutiques::CONSIGNED_COST`).
     * - ذو الوصفة: `Recipe::unitCost` — والقطعةُ المملوكة لبوتيكٍ صفرٌ حين كتب #277 مستحقَّها
     *   لهذه الورقة (قيدُه 5100/2160)، وإلّا فبطاقتُها كما في الصندوق ومفتاحُ القطع مطفأ.
     * - الإضافة: بطاقةُ صنفها × ما تأكله، بالقاعدة نفسها للقطعة.
     * - وما لا يُعدّ على رفٍّ (خدمة، `tracks_stock=false`) لا تكلفةَ رفٍّ له: لم يخرج منه شيء.
     *   وهذا وحده يفترق فيه عن الصندوق، الذي يقيّد بطاقةَ الخدمة إن كُتبت لها تكلفة (سؤالٌ للمحاسب).
     *
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function shelfCost(int $businessId, array $lines, bool $piecesCounted): float
    {
        $ids = self::productIds($lines);
        foreach ($lines as $l) {
            if ($l['product'] ?? null) {
                $ids[] = (int) $l['product']->id;
            }
        }
        $ids = array_values(array_unique($ids));

        $products = $ids === [] ? collect() : Product::withTrashed()->where('business_id', $businessId)
            ->whereIn('id', $ids)->get(['id', 'cost', 'boutique_id', 'tracks_stock'])->keyBy('id');
        $boutiques = Boutique::where('business_id', $businessId)
            ->whereIn('id', $products->pluck('boutique_id')->filter()->unique()->all())->pluck('id')->flip();

        $owned = fn (int $id) => ($b = $products->get($id)?->boutique_id) !== null && $boutiques->has($b);
        $card = fn (int $id) => ($p = $products->get($id)) !== null && $p->tracksStock() ? (float) $p->cost : 0.0;
        $piece = fn (int $id) => $piecesCounted && $owned($id) ? 0.0 : $card($id);
        $costs = $products->keys()->mapWithKeys(fn ($id) => [(int) $id => $piece((int) $id)])->all();

        $total = 0.0;

        foreach ($lines as $l) {
            $qty = (int) $l['qty'];

            if ($l['product'] ?? null) {
                $product = $l['product'];
                $unit = ($l['has_recipe'] ?? false)
                    ? Recipe::unitCost($product, $l['variant'] ?? null, $l['recipe'], $costs)
                    : ($owned((int) $product->id) ? Boutiques::CONSIGNED_COST : $card((int) $product->id));
                $total += $unit * $qty;
            } elseif ($standalone = $l['standalone_addon'] ?? null) {
                if ($standalone->inventory_product_id) {
                    $total += round($piece((int) $standalone->inventory_product_id) * AddonStock::each($standalone), 3) * $qty;
                }

                continue;
            }

            foreach ($l['addons'] ?? [] as $a) {
                if ($pid = $a['inventory_product_id'] ?? null) {
                    $total += round($piece((int) $pid) * (float) $a['each'], 3) * (int) $a['qty'];
                }
            }
        }

        return round($total, 3);
    }

    /**
     * ق4 (مؤقّت حتى قرار المالك): صنفٌ يخرج من الرفّ لا يُباع بكسر — كما يشترط الصندوق.
     *
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function assertWhole(array $lines): void
    {
        $whole = fn ($q) => abs((float) $q - round((float) $q)) < 0.0001;

        foreach ($lines as $l) {
            $product = $l['product'] ?? null;
            $moves = ($product && ($product->tracksStock() || ($l['has_recipe'] ?? false)))
                || (($l['standalone_addon'] ?? null)?->inventory_product_id);

            if ($moves && ! $whole($l['qty'])) {
                throw ValidationException::withMessages(['items' => __('«:name» يخرج من الرفّ — يُباع بعددٍ صحيح لا بكسر.', ['name' => (string) ($l['description'] ?? '')])]);
            }

            foreach ($l['addons'] ?? [] as $a) {
                if (($a['inventory_product_id'] ?? null) && ! $whole($a['qty'])) {
                    throw ValidationException::withMessages(['items' => __('«:name» يخرج من الرفّ — يُباع بعددٍ صحيح لا بكسر.', ['name' => (string) ($a['addon']->name ?? '')])]);
                }
            }
        }
    }

    /**
     * كلُّ صنفٍ قد يتحرّك — ما يُقفل وما يُفحص.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return list<int>
     */
    public static function productIds(array $lines): array
    {
        $ids = [];
        foreach (self::moves($lines) as $units) {
            foreach (array_keys($units) as $pid) {
                $ids[] = (int) $pid;
            }
        }
        $ids = array_values(array_unique($ids));
        sort($ids);

        return $ids;
    }

    /** أكتب #277 مستحقَّ قطع هذه الورقة؟ — فتكلفةُ القطعة قيدُه هو، لا بطاقتُها */
    private static function piecesCounted(CustomerInvoice $invoice): bool
    {
        return BoutiqueInvoiceLine::where('business_id', $invoice->business_id)
            ->where('customer_invoice_id', $invoice->id)
            ->where('kind', BoutiqueInvoiceLine::PIECE)->exists();
    }

    /** حركاتُ الورقة بحدثها */
    private static function movements(CustomerInvoice $invoice, string $event)
    {
        return InventoryMovement::where('business_id', $invoice->business_id)
            ->where('source_type', self::SOURCE)->where('source_id', $invoice->id)
            ->where('source_event', $event)->get(['id', 'product_id', 'branch_id', 'quantity', 'type']);
    }
}
