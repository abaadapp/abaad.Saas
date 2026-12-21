<?php

namespace App\Support;

use App\Models\BranchStock;
use App\Models\Business;
use App\Models\GoodsReceiptNote;
use App\Models\GoodsReceiptNoteItem;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\SupplierInvoice;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * استلامُ البضاعة — كتابةً ثمّ اعتمادًا.
 *
 * ═══ من يكتب ليس من يعتمد ═══
 *
 * كان الاستلامُ يزيد المخزونَ لحظةَ كتابته. وفي متجرٍ فيه موظّفان هذا بابٌ
 * مفتوح: كميّةٌ تُكتب أكبر ممّا وصل فتدخل الرفَّ ورقيًّا ولا توجد فيه،
 * ومتوسّطُ التكلفة يُرجَّح بها فيُفسد تسعيرَ كلّ بيعةٍ بعدها. ولا يكشفه
 * إلّا الجرد، بعد شهر.
 *
 * فصار الطريقان مفصولين:
 *
 *  • `record()` — تكتب ما وصل: ورقةٌ بحالة «بانتظار الاعتماد» وبنودُها،
 *    **ولا تمسّ رفًّا ولا أمرَ شراء**. ولو مسّت لما بقي للاعتماد معنى.
 *
 *  • `approve()` — تُحرّك المخزونَ ومتوسّطَ التكلفة و`received_quantity`
 *    وحالةَ الأمر. مرّةً واحدة، تحت قفل.
 *
 *  • `reject()` — تُوسم ولا تُمحى، ولا يتحرّك بها شيء.
 *
 * ═══ ولا ذمّةَ من هنا — لكنّ الأصلَ ينشأ ═══
 *
 * كان هنا: «الاستلامُ حركةُ بضاعة لا حدثٌ ماليّ: لا قيدَ له». والشطرُ
 * الأوّل صوابٌ والثاني خطأ، وكلّفنا مخزونًا برصيدٍ سالب.
 *
 * الذمّةُ لا تنشأ بالاستلام: مبلغُها غيرُ معلومٍ قبل الفاتورة، ولا يُطالب
 * به مورّدٌ لم يُفوتر. أمّا **البضاعة** فقد صارت على الرفّ — وهي أصلٌ
 * يملكه المتجر من لحظة وصولها، ويُباع منها ويُنقص المخزونَ بتكلفته.
 *
 * فالقيدُ هنا: مخزونٌ مدين / «بضاعة مستلمة بلا فاتورة» دائن. والثاني
 * خصمٌ وسيطٌ ينتقل إلى ذمّة المورّد يومَ يصل سندُه بقيمته الحقيقيّة —
 * انظر `SupplierInvoices::approve`. فلا يُحمَّل المورّد مرّتين، ولا يجلس
 * على الرفّ أصلٌ لا يعرفه الدفتر.
 */
final class GoodsReceipts
{
    public const PENDING = 'بانتظار الاعتماد';

    public const APPROVED = 'معتمد';

    public const REJECTED = 'مرفوض';

    /** مصدرُ القيد في الدفتر — يُقرأ في السجلّ وفي الاستدراك */
    public const SOURCE = 'إذن استلام';

    /** مصدرُ قيد فرق التقريب بجانب قيد الاستلام — انظر `roundingOf`؛ ولا يُقرأ في `ledgerSums` */
    public const ROUNDING_SOURCE = 'فرق تقريب استلام';

    /** مصدرُ قيدٍ يعيد ما عُكس مع السند الملغى وبضاعتُه على الرفّ — انظر `rebookAfterCancel` */
    public const REBOOK_SOURCE = 'إعادة قيد استلام';

    /**
     * كتابةُ ما وصل — بلا أثرٍ على الرفّ.
     *
     * `$lines` خريطةُ «معرّف بند الأمر ⇽ الكمية».
     *
     * @param  array<int, int|float>  $lines
     * @param  array<string, mixed>  $data
     *
     * @throws ReceiveRefused
     */
    public static function record(PurchaseOrder $po, array $lines, array $data = [], ?User $by = null): GoodsReceiptNote
    {
        return DB::transaction(function () use ($po, $lines, $data, $by) {
            /*
             * المتجرُ قبل أوّل كتابة — ورقمُ GRN يُحسب تحت القفل.
             *
             * كان «آخرُ رقم + ١» يُقرأ بلا قفل: ورقتان لأمرين مختلفين في اللحظة نفسها تقرآن الرقمَ نفسه،
             * فتسقط الثانية بخرق الفهرس الفريد (٥٠٠). وانظر `approve` لقاعدة ترتيب الأقفال.
             */
            // والرفوفُ قبل المتجر كما يأخذها البيع: بنودُ السند تحمل مفتاحَ الصنف، فلو سبقها المتجر لانتظرت رفًّا يمسكه بيعٌ ينتظر المتجر
            StockLedger::lockShelves((int) $po->business_id, $po->items()->pluck('product_id')->filter()->map(fn ($id) => (int) $id)->all());
            Business::whereKey($po->business_id)->lockForUpdate()->first();

            /*
             * والمتبقّي يُقرأ تحت قفل — ومن المعتمَد وحده.
             *
             * `remaining` مبنيٌّ على `received_quantity`، وهو لا يتحرّك إلّا
             * بالاعتماد. فورقتان معلّقتان على البند نفسه تقرآن المتبقّي
             * نفسَه — ولو اعتُمدتا معًا لتجاوز المستلَمُ المطلوب.
             *
             * فيُحسب المتبقّي هنا ناقصًا ما هو معلّقٌ في أوراقٍ أخرى.
             */
            $locked = PurchaseOrder::where('business_id', $po->business_id)
                ->lockForUpdate()->findOrFail($po->id);
            $items = $locked->items()->lockForUpdate()->get();

            if ($locked->status === 'مستلم') {
                throw new ReceiveRefused(__('أمر الشراء مستلم مسبقًا'), 'info');
            }

            $pending = self::pendingQuantities($locked->id);
            $noteItems = [];
            $over = [];

            foreach ($items as $item) {
                $qty = (int) ($lines[$item->id] ?? 0);

                if ($qty <= 0) {
                    continue;
                }

                $room = (int) $item->remaining - (int) ($pending[$item->id] ?? 0);

                /*
                 * الزائد يُردّ ولا يُقصّ صامتًا: حصرُه في المتاح بلا قولٍ
                 * يترك من كتب الرقم يظنّ أنّ ما كتبه سُجّل.
                 */
                if ($qty > $room) {
                    $over[] = $item->name.' ('.__('المتاح').' '.max(0, $room).')';

                    continue;
                }

                $noteItems[] = [
                    'purchase_order_item_id' => $item->id,
                    'product_id' => $item->product_id,
                    'name' => $item->name,
                    // الكمّيةُ بوحدة الشراء كما في الأمر — والتحويلُ عند الاعتماد وحدَه
                    'quantity' => $qty,
                    /*
                     * ومحتوى الوحدة يُنسخ كما تُنسخ التكلفة.
                     *
                     * `shelve` تحتاجه لحظةَ الاعتماد، وقراءتُه حينها من بند
                     * الأمر تربط الورقةَ ببندٍ قد يُحذف — والورقةُ تبقى ولو
                     * حُذف أمرُها.
                     */
                    'units_per_purchase_unit' => (float) ($item->units_per_purchase_unit ?: 1),
                    // ‏وخصمُ السطر (للمشتريات المخزونية بسند) يدخل تكلفةَ الوحدة هنا فيأتي الاستلامُ والبطاقةُ والدفترُ بالرقم نفسه؛ بلا خصمٍ هي `cost` كما كانت
                    'cost' => PurchaseOrderTotals::netUnitCost((float) $item->cost, (float) $item->quantity, $item->discount !== null ? (float) $item->discount : null),
                ];
            }

            if ($over) {
                throw new ReceiveRefused(
                    __('الكمية المستلمة أكبر من المتاح: :items', ['items' => implode('، ', $over)]),
                );
            }

            if (! $noteItems) {
                throw new ReceiveRefused(__('لا كميةَ لاستلامها — اكتب ما وصلك من كل صنف.'));
            }

            $note = GoodsReceiptNote::create([
                'business_id' => $locked->business_id,
                'branch_id' => $locked->branch_id,
                'supplier_id' => $locked->supplier_id,
                'purchase_order_id' => $locked->id,
                'number' => GoodsReceiptNote::nextNumber($locked->business_id),
                'status' => self::PENDING,
                'received_at' => $data['received_at'] ?? now()->toDateString(),
                'receiver' => $data['receiver'] ?? $by?->name,
                'notes' => $data['notes'] ?? null,
                'attachment' => $data['attachment'] ?? null,
                'attachment_name' => $data['attachment_name'] ?? null,
                'submitted_by' => $by?->id,
            ]);

            foreach ($noteItems as $line) {
                $note->items()->create($line);
            }

            Activity::log('created', 'سجّل استلامًا بانتظار الاعتماد '.$note->number.' على '.$locked->number, [
                'subject_id' => $note->id, 'subject_type' => 'goods_receipt_note',
            ]);

            return $note->fresh('items');
        });
    }

    /**
     * ما هو معلّقٌ في أوراقٍ لم تُعتمد بعد — لكلّ بندٍ من الأمر.
     *
     * @return array<int, float>
     */
    public static function pendingQuantities(int $purchaseOrderId, ?int $exceptNoteId = null): array
    {
        return DB::table('goods_receipt_note_items as i')
            ->join('goods_receipt_notes as n', 'n.id', '=', 'i.goods_receipt_note_id')
            ->where('n.purchase_order_id', $purchaseOrderId)
            ->where('n.status', self::PENDING)
            ->when($exceptNoteId, fn ($q) => $q->where('n.id', '!=', $exceptNoteId))
            ->whereNotNull('i.purchase_order_item_id')
            ->groupBy('i.purchase_order_item_id')
            ->selectRaw('i.purchase_order_item_id as item_id, SUM(i.quantity) as qty')
            ->get()
            ->mapWithKeys(fn ($r) => [(int) $r->item_id => (float) $r->qty])
            ->all();
    }

    /**
     * الاعتماد — وهنا وحدَه يتحرّك الرفّ.
     *
     * ولا يتحرّك مرّتين: الورقةُ تُقفل وتُقرأ حالتُها من القاعدة داخل
     * المعاملة. فمديران يضغطان «اعتماد» في اللحظة نفسها — وهو ما يقع حين
     * يبطؤ الردّ — لا يُدخلان الشحنة مرّتين: الثاني يجدها معتمدةً فيخرج.
     *
     * @throws ReceiveRefused
     */
    public static function approve(GoodsReceiptNote $note, ?User $by = null): GoodsReceiptNote
    {
        return DB::transaction(function () use ($note, $by) {
            /*
             * المتجرُ قبل أوّل كتابة.
             *
             * إدراجُ حركة المخزون يمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ)، ثمّ يطلب `Ledger::post`
             * قفلَه كاملًا: اعتمادان في اللحظة نفسها يمسك كلٌّ منهما المشاركةَ وينتظر الآخر فيسقط أحدهما (40P01).
             * فيؤخذ القفلُ قبل أوّل كتابة — لكن بعد رفوف الأصناف التي ستدخلها: ترتيبُ الأقفال المعتمد في كلّ البيع
             * (`StockLedger::lockShelves`: الرفوف ثمّ المتجر)، وقلبُه يُسقط اعتمادًا وبيعةً للصنف نفسه معًا.
             * ثمّ الورقة ثمّ الأمر.
             */
            StockLedger::lockShelves($note->business_id, $note->items()->pluck('product_id')->all());
            Business::whereKey($note->business_id)->lockForUpdate()->first();

            $locked = GoodsReceiptNote::where('business_id', $note->business_id)
                ->lockForUpdate()->findOrFail($note->id);

            if ($locked->status !== self::PENDING) {
                throw new ReceiveRefused(
                    $locked->status === self::APPROVED
                        ? __('هذا الاستلام معتمدٌ مسبقًا')
                        : __('هذا الاستلام مرفوض — لا يُعتمد'),
                    'info',
                );
            }

            $po = $locked->purchase_order_id
                ? PurchaseOrder::where('business_id', $locked->business_id)
                    ->lockForUpdate()->find($locked->purchase_order_id)
                : null;

            $orderItems = $po ? $po->items()->lockForUpdate()->get()->keyBy('id') : collect();
            $value = 0.0;

            /*
             * ═══ ما قُيِّد سلفًا، وما تحمله هذه الورقةُ من ضريبةٍ في تكلفتها ═══
             *
             * يُقرآن قبل أن تتحرّك `received_quantity` وتحت قفل المتجر (أُخذ في رأس الدالّة): فاعتمادُ سندٍ في اللحظة نفسها
             * ينتظر ولا يقرأ نصفَ الحال. انظر `prebooked` و`taxShares`.
             */
            $lines = $locked->items()->get();
            $taxShares = $po ? self::taxShares($locked, $po, $orderItems, $lines) : [];
            $prebooked = $po ? self::prebooked((int) $locked->business_id, $po, $orderItems) : 0.0;
            $lineNo = 0;
            // فرقُ التقريب الحسابيّ بين ما سيخرج بالبيع وما دُفع — انظر `roundingOf`؛ وما تجاوز سقفَه يُذكر ولا يُحمَّل
            $rounding = 0.0;
            $beyondCap = [];

            foreach ($lines as $line) {
                $qty = (int) $line->quantity;
                $lineNo++;

                if ($qty <= 0) {
                    continue;
                }

                /*
                 * والمتبقّي يُفحص ثانيةً عند الاعتماد لا عند الكتابة وحدها.
                 *
                 * ورقتان كُتبتا وكلٌّ منهما تسع المتبقّي: الأولى تُعتمد فيمتلئ
                 * الأمر، والثانية تبقى معلّقةً بكميّةٍ لم يعد لها موضع. فلو
                 * اعتُمدت لتجاوز المستلَمُ المطلوب ودخل الرفَّ ما لم يُطلب.
                 */
                $item = $line->purchase_order_item_id
                    ? ($orderItems[$line->purchase_order_item_id] ?? null)
                    : null;

                if ($item && $qty > (int) $item->remaining) {
                    throw new ReceiveRefused(__('الكمية المستلمة أكبر من المتبقّي: :items', [
                        'items' => $line->name.' ('.__('المتبقّي').' '.$item->remaining.')',
                    ]));
                }

                /*
                 * وهنا وحدَه تُترجَم وحدةُ الشراء إلى وحدة التخزين.
                 *
                 * ثلاثُ ربطاتٍ في العشرين ستّون حبّة على الرفّ — لا ثلاث.
                 * وكلُّ ما عداه يبقى بوحدة الشراء: `received_quantity`،
                 * والمتبقّي، وقيمةُ ما وصل في المطابقة الثلاثيّة. فلو حُوّل
                 * في موضعين لاختلّ أحدُهما.
                 *
                 * والتكلفةُ تُقسَّم معه: تكلفةُ الربطة ستّة، فتكلفةُ الحبّة
                 * ثلاثُ مئة. ولولا القسمة لدخل الرفَّ ستّون حبّةً بتكلفة
                 * ستّةٍ للحبّة — فيرتفع متوسّطُ التكلفة عشرين ضعفًا ويُفسد
                 * تسعيرَ كلّ بيعةٍ بعده.
                 */
                if ($line->product_id) {
                    $per = (float) ($line->units_per_purchase_unit ?: 1);
                    $per = $per > 0 ? $per : 1.0;

                    /*
                     * ما دُفع فعلًا في هذا السطر — وهو نفسُه ما يقيّده الدفترُ في `$value` أدناه: قيمتُه الصافية بعد خصم البند
                     * تراكميًّا (`lineValue`) وحصّتُه من الضريبة غير المستردّة (متجرٌ غيرُ مسجَّل؛ مجموعُ الحصص = ضريبةُ الأمر بالبيسة،
                     * انظر `taxShares`).
                     *
                     * وتكلفةُ وحدة التخزين الواردة = المدفوعُ ÷ وحداتِها مقرَّبًا **مرّةً واحدة** (لا تكلفةُ وحدة الشراء المقرَّبة ثمّ
                     * قسمتُها ثانيةً): فخطأُ تقريبها لا يتجاوز نصفَ بيسةٍ لكلّ وحدةٍ واردة — انظر `roundingBound`. وبلا خصمٍ ولا حصّةٍ
                     * ولا تحويلٍ هي `cost` كما كانت حرفًا.
                     */
                    $share = (float) ($taxShares[$line->id] ?? 0.0);
                    $paid = round(self::lineValue($line, $orderItems) + $share, 3);

                    $carrying = self::shelve(
                        $locked->business_id,
                        $locked->branch_id,
                        (int) $line->product_id,
                        (int) round($qty * $per),
                        round($paid / $qty / $per, 3),
                        $by,
                    );

                    [$diff, $rest] = self::roundingOf($carrying, $paid);
                    if ($rest != 0.0) {
                        $beyondCap[] = $line->name.' ('.number_format($rest, 3, '.', '').')';
                    }
                    $rounding += $diff;
                }

                /*
                 * وقيمةُ ما دخل الرفَّ تُجمع بوحدة الشراء لا بوحدة التخزين.
                 *
                 * `shelve` تُدوّر الكميّةَ إلى عددٍ صحيحٍ وتُدوّر التكلفةَ إلى
                 * ثلاث خانات، وضربُ المُدوَّرَين يفترق عن القيمة الحقيقيّة في
                 * وحداتٍ كسريّة. والدفترُ يحمل ما دُفع فعلًا: كميّةُ الشراء في
                 * تكلفة وحدته.
                 */
                if ($line->product_id) {
                    $value += self::lineValue($line, $orderItems);
                }

                $item?->increment('received_quantity', $qty);
            }

            /*
             * وبندٌ بلا صنفٍ لا قيمةَ له في المخزون.
             *
             * ورقةُ استلامٍ قد تحمل سطرًا لخدمةٍ أو لصنفٍ خارج الكتالوج — لا
             * يدخل رفًّا فلا يُقيَّد أصلًا. والحلقةُ تجمع ما دخل وحدَه.
             */
            $tax = round(array_sum($taxShares), 3);
            $value = round($value + $tax, 3);

            /*
             * ═══ والقيمةُ تدخل المخزونَ مرّةً واحدة ═══
             *
             * سندٌ اعتُمد بتجاوزٍ قبل وصول بضاعته قيّد المخزونَ مدينًا. فلو قيّد الاستلامُ بعده المخزونَ ثانيةً لَحُسبت الشحنةُ
             * الواحدة مرّتين وبقي «مستلمة بلا فاتورة» دائنًا إلى الأبد. فما اعترف به الدفترُ سلفًا لا يُقيَّد ثانيةً: لا قيدَ
             * مكرّرًا ولا شكليًّا، وتُربط الورقةُ بقيد السند الأصل. وما زاد من قيمة هذا الاستلام عمّا قُيّد سلفًا يُقيَّد وحدَه
             * بالقيد المعتاد (مدين المخزون / دائن الخصم الوسيط) — فهو ما لم يعرفه الدفتر بعد.
             */
            $covered = min($value, $prebooked);
            $booked = round($value - $covered, 3);
            $coveredBy = $covered > 0 && $po ? self::prebookingEntry((int) $locked->business_id, (int) $po->id) : null;

            /*
             * وإقفالُ الفترة يُسأل ولو لم يُكتب قيد: ورقةٌ تاريخُها في فترةٍ مقفلة كانت تُردّ لأنّ قيدَها يقع فيها، ولا يصير
             * ما سبق السندُ فقيّده بابًا يمرّ منه استلامٌ داخل فترةٍ أُقفلت. والردُّ يُرجع المعاملةَ كلَّها فلا يبقى شيءٌ مكتوب.
             */
            if ($booked <= 0 && $value > 0) {
                BooksPeriod::assertOpen((int) $locked->business_id, Carbon::parse($locked->received_at ?? now()));
            }

            if ($booked > 0) {
                Ledger::post(
                    $locked->business_id,
                    __('استلام بضاعة — ').$locked->number,
                    [
                        ['account' => 'inventory', 'debit' => $booked],
                        ['account' => 'goods_received_not_invoiced', 'credit' => $booked,
                            'memo' => $locked->supplier?->name],
                    ],
                    /* بتاريخ وصولها لا تاريخِ اعتمادها: ورقةٌ تُعتمد بعد يومين تخصّ يومَ وصلت */
                    Carbon::parse($locked->received_at ?? now()),
                    self::SOURCE,
                    $locked->branch_id,
                    $by?->id,
                    $locked,
                );
            }

            /*
             * ═══ وفرقُ التقريب قيدٌ مستقلٌّ بجانب قيد الاستلام ═══
             *
             * المخزونُ يُقيَّد بالقيمة التي ستخرج منه بالبيع (الكمّيّة × البطاقة المقرَّبة)، والخصمُ الوسيط وما غطّاه السندُ
             * بما دُفع فعلًا — والفرقُ بالبيسة على «فروق تقريب المشتريات». فلا يبقى في المخزون فتاتٌ بعد آخر وحدة.
             *
             * وقيدٌ مستقلٌّ بمصدره (`ROUNDING_SOURCE`) لا سطرٌ في قيد الاستلام: `ledgerSums` تقرأ ما اعترف به الدفترُ من هذا
             * الأمر بقيمته الفعليّة (`prebooked`، `rebookAfterCancel`، المطابقة) — والتقريبُ ليس من قيمة البضاعة فيُستثنى بمصدره.
             */
            $rounding = round($rounding, 3);

            if ($rounding != 0.0) {
                // يُبنى عند أوّل حاجة وحدَها، تحت قفل المتجر المأخوذ في رأس المعاملة — انظر `Ledger::onDemand`
                $roundingAccount = Ledger::onDemand((int) $locked->business_id, 'purchase_rounding');
                Ledger::post(
                    $locked->business_id,
                    __('فرق تقريب استلام — ').$locked->number,
                    $rounding > 0
                        ? [['account' => 'inventory', 'debit' => $rounding], ['account' => $roundingAccount, 'credit' => $rounding]]
                        : [['account' => $roundingAccount, 'debit' => -$rounding], ['account' => 'inventory', 'credit' => -$rounding]],
                    Carbon::parse($locked->received_at ?? now()),
                    self::ROUNDING_SOURCE,
                    $locked->branch_id,
                    $by?->id,
                    $locked,
                );
            }

            if ($beyondCap) {
                Log::warning('goods-receipt carrying-value difference beyond rounding cap', [
                    'business_id' => $locked->business_id, 'note' => $locked->number, 'lines' => $beyondCap,
                ]);
                Activity::log('updated', 'تنبيه الاستلام '.$locked->number.' — فرقٌ يتجاوز التقريب لم يُحمَّل على فروق التقريب: '.implode('، ', $beyondCap), [
                    'business_id' => $locked->business_id, 'subject_id' => $locked->id, 'subject_type' => 'goods_receipt_note',
                ]);
            }

            $locked->update([
                'status' => self::APPROVED,
                'approved_at' => now(),
                'approved_by' => $by?->id,
                'covered_by_journal_entry_id' => $coveredBy?->id,
                'covered_value' => round($covered, 3),
                'capitalised_tax' => $tax,
            ]);

            /*
             * وحالةُ الأمر تُقرأ من بنوده بعد تحديثها لا تُفترض: بنودٌ قُرئت
             * قبل الزيادة تُبقي أمرًا اكتمل استلامُه «مستلمًا جزئيًّا» أبدًا.
             */
            if ($po) {
                $outstanding = $po->items()->whereColumn('received_quantity', '<', 'quantity')->exists();
                $po->update([
                    'status' => $outstanding ? 'مستلم جزئيًا' : 'مستلم',
                    // تاريخُ الاكتمال لا تاريخُ أوّل دفعة: لكلّ دفعةٍ تاريخُها في إشعارها
                    'received_at' => $outstanding ? null : now(),
                ]);
            }

            Activity::log('updated', 'اعتمد الاستلام '.$locked->number.($covered > 0
                ? ' — قيمتُه '.number_format($covered, 3, '.', '').' قُيّدت سلفًا بسند المورّد '
                    .($coveredBy?->sourceable?->supplier_ref ?? '').' فلا قيدَ مكرّر'
                    .($booked > 0 ? ' (وقُيّد الباقي '.number_format($booked, 3, '.', '').')' : '')
                : ''), [
                    'subject_id' => $locked->id, 'subject_type' => 'goods_receipt_note',
                ]);

            return $locked->fresh('items');
        });
    }

    /**
     * ما تبقّى من هذا الأمر في الخصم الوسيط — مقروءًا من الدفتر لا مُقدَّرًا.
     *
     * ═══ ولمَ لا يُحسب من الجداول ═══
     *
     * كان يُحسب «قيمةُ ما وصل ناقصًا ما فُوتر» — وهو صوابٌ لأمرٍ عاش كلَّه
     * بعد الإصلاح. أمّا أمرٌ استُلم قبله (فلا قيدَ لاستلامه) ووصل سندُه
     * بعده، فالحسابُ يقول «ينتظر ثلاثون» والخصمُ خالٍ. فيُفرَغ ما لم يُملأ:
     * يصير الخصمُ مدينًا — يقول إنّ للمتجر عند مورّده بضاعةً لم تصل —
     * ويبقى المخزونُ ناقصًا ثلاثين إلى الأبد.
     *
     * فالجوابُ في الدفتر نفسِه: كم قُيّد دائنًا لهذا الأمر وكم أُفرغ منه.
     * والأوراقُ الثلاثُ التي تمسّ الخصمَ تُجمع: إشعاراتُ الاستلام، وسنداتُ
     * المورّد، وقيدُ الاستدراك المعلَّق على الأمر نفسه. وما عداها لا يمسّه.
     *
     * فمن قرأ الدفترَ لا يحتاج أن يفترض تاريخًا: الرقمُ صادقٌ مهما كان
     * الماضي.
     */
    public static function holdingBalance(int $businessId, int $purchaseOrderId): float
    {
        [$debit, $credit] = self::ledgerSums($businessId, $purchaseOrderId, 'goods_received_not_invoiced');

        return round($credit - $debit, 3);
    }

    /**
     * كم من هذا الأمر اعترف به الدفترُ أصلًا — مهما كان الطريق.
     *
     * قيدُ استلامٍ، أو سندُ مورّدٍ قُيّد بالشفرة القديمة، أو استدراكٌ سابق:
     * ثلاثتُها تُقيّد المخزونَ مدينًا، وثلاثتُها تُقرأ هنا. فمن قاس بها لا
     * يحتاج أن يعرف متى نُشر الإصلاح ولا أيَّ بابٍ سلكت البضاعة — والاستدراكُ
     * يصير غيرَ قابلٍ للتكرار بطبعه لا بحارسٍ ثانٍ يُنسى.
     */
    public static function recognizedStock(int $businessId, int $purchaseOrderId): float
    {
        [$debit, $credit] = self::ledgerSums($businessId, $purchaseOrderId, 'inventory');

        return round($debit - $credit, 3);
    }

    /**
     * قيمةُ ما وصل على الأمر — من بنوده لا من أوراق استلامه.
     *
     * ═══ ولمَ من البنود ═══
     *
     * `received_quantity` لا يتحرّك إلّا باعتماد استلام، فهو مجموعُ ما وصل
     * مهما تعدّدت الأوراق. وهو **أوسع** من جمع أوراق الاستلام: أوامرُ ما
     * قبل هجرة `goods_receipt_notes` استُلمت بلا ورقةٍ أصلًا — فجمعُ الأوراق
     * يقول عنها صفرًا وقد وصلت بضاعتُها ودخلت الرفّ. وقيس على الإنتاج:
     * أمرٌ واحدٌ من هذا النوع يحمل وحدَه ٢٥٠ ر.ع.
     *
     * وبندٌ بلا صنفٍ لا يُحسب: لم يدخل رفًّا فلا يُقيَّد — كما في `approve`.
     */
    public static function receivedOnOrder(int $purchaseOrderId): float
    {
        return self::receivedValueBefore(
            PurchaseOrderItem::where('purchase_order_id', $purchaseOrderId)->get(),
        );
    }

    /**
     * قيمةُ ما وصل من بندٍ إلى كمّيّةٍ معيّنة — **تراكميًّا** لا بسعر وحدةٍ مقرَّب.
     *
     * بلا خصمٍ على البند هي كمّيّةٌ × تكلفةُ الوحدة كما كانت حرفًا. ومع الخصم: صافي السطر (بعد خصمه) × (الواصل ÷ المطلوب)
     * مقرَّبًا إلى البيسة. فتقريبُ إجماليّ السطر لا سعر الوحدة؛ والفرقُ بين الواصل تراكميًّا قبل الورقة وبعدها هو قيمةُ الورقة،
     * فباقي البيسة يقع على آخر استلامٍ جزئيّ ومجموعُ الاستلامات كلِّها = صافي السطر بالبيسة، ويُصفَّر الخصمُ الوسيطُ تمامًا.
     */
    private static function itemValue($item, float $receivedQty): float
    {
        $discount = $item->discount !== null ? (float) $item->discount : 0.0;

        if ($discount <= 0 || (float) $item->quantity <= 0) {
            return round($receivedQty * (float) $item->cost, 3);
        }

        $net = PurchaseOrderTotals::line(['cost' => (float) $item->cost, 'quantity' => (float) $item->quantity, 'discount' => $discount]);

        return round($net * min($receivedQty, (float) $item->quantity) / (float) $item->quantity, 3);
    }

    /**
     * قيمةُ سطر الورقة: الفرقُ التراكميّ على بنده (مع الخصم)، أو كمّيّةٌ × تكلفةُ السطر بلا بند/بلا خصم.
     */
    private static function lineValue($line, $orderItems): float
    {
        $item = $line->purchase_order_item_id ? ($orderItems[$line->purchase_order_item_id] ?? null) : null;

        if ($item && $item->discount !== null && (float) $item->discount > 0) {
            return round(self::itemValue($item, (float) $item->received_quantity + (int) $line->quantity)
                - self::itemValue($item, (float) $item->received_quantity), 3);
        }

        return round((int) $line->quantity * (float) $line->cost, 3);
    }

    /**
     * قيمةُ ما وصل على الأمر قبل هذه الورقة — بتكلفة بنوده (قبل أيّ ضريبةٍ دخلت التكلفة).
     *
     * هي نفسُ ما يَحسبه `approve` لقيمة الورقة (الكمّيّةُ بوحدة الشراء × تكلفة الوحدة)، فيقاسان بمسطرةٍ واحدة.
     *
     * @param  Collection<int, PurchaseOrderItem>  $orderItems
     */
    private static function receivedValueBefore($orderItems): float
    {
        return round((float) $orderItems->filter(fn ($i) => $i->product_id)
            ->sum(fn ($i) => self::itemValue($i, (float) $i->received_quantity)), 3);
    }

    /**
     * ما قيّده الدفترُ مخزونًا لهذا الأمر فوق ما وصل — أي ما سبق بضاعةً لم تصل بعد.
     *
     * ═══ يُقرأ من الدفتر لا من حقول المستندات ═══
     *
     * `recognizedStock` ما قُيّد مدينًا في المخزون لهذا الأمر من أيّ باب (استلام، سند، استدراك) بعد عكس ما عُكس.
     * وما وصل قبل هذه الورقة قيمتُه `receivedValueBefore` وتُضاف إليها ضريبةُ الاستلامات السابقة التي دخلت التكلفة.
     * والفرقُ — إن كان موجبًا — بضاعةٌ قيّدها سندٌ قبل وصولها (أو ارتفاعُ سعرٍ قيّده السند على المخزون): هذا ما لا يُقيَّد ثانيةً.
     *
     * @param  Collection<int, PurchaseOrderItem>  $orderItems
     */
    private static function prebooked(int $businessId, PurchaseOrder $po, $orderItems): float
    {
        $taxBefore = (float) DB::table('goods_receipt_notes')
            ->where('purchase_order_id', $po->id)->where('status', self::APPROVED)->sum('capitalised_tax');

        return max(0.0, round(
            self::recognizedStock($businessId, (int) $po->id) - self::receivedValueBefore($orderItems) - $taxBefore,
            3,
        ));
    }

    /**
     * قيدُ السند الحيّ الذي قيّد مخزونَ هذا الأمر — لتشير إليه الورقةُ التي لم تُقيَّد.
     */
    private static function prebookingEntry(int $businessId, int $purchaseOrderId): ?JournalEntry
    {
        $inventory = Ledger::account($businessId, 'inventory');
        $invoices = SupplierInvoice::where('purchase_order_id', $purchaseOrderId)->pluck('id');

        if (! $inventory || $invoices->isEmpty()) {
            return null;
        }

        return JournalEntry::where('business_id', $businessId)
            ->where('sourceable_type', SupplierInvoice::class)->whereIn('sourceable_id', $invoices)
            ->where('source', 'سند مورّد')->whereNull('reversed_at')->whereNull('reverses_id')
            ->whereExists(fn ($q) => $q->selectRaw('1')->from('journal_lines as l')
                ->whereColumn('l.journal_entry_id', 'journal_entries.id')
                ->where('l.account_id', $inventory->id)->where('l.debit', '>', 0))
            ->with('sourceable')->orderBy('id')->first();
    }

    /**
     * حصصُ الضريبة غير المستردّة من تكلفة كلّ سطرٍ في هذه الورقة — `[معرّف سطر الورقة ⇽ حصّته]`.
     *
     * ═══ القاعدة ═══
     *
     * ضريبةُ المشتريات تبقى خارج التكلفة ما دام المتجرُ يستردّها (مسجَّلٌ في الضريبة: `SupplierInvoices::approve` تقيّدها في
     * «ضريبة المدخلات»). وغيرُ المسجَّل لا يستردّ شيئًا فهي جزءٌ من ثمن البضاعة. والسؤالُ هو سؤالُ السند نفسُه —
     * `Vat::enabled` — لكن **لحظةَ اعتماد هذا الاستلام**.
     *
     * والضريبةُ المعلومةُ وقتَها هي ضريبةُ رأس الأمر (`purchase_orders.tax`، بنسبة الأمر على وعائه). تُوزَّع على قيمة البنود
     * بنسبتها (فتشمل أثرَ خصم المورّد والشحن على الوعاء)، تراكميًّا بين الاستلامات الجزئيّة:
     *
     *   الحصّةُ التراكميّة(س) = round3(ضريبةُ الأمر × س ÷ قيمةُ بنود الأمر)  حيث س = قيمةُ ما وصل تراكميًّا
     *   حصّةُ هذه الورقة = الحصّةُ التراكميّة(بعدها) − الحصّةُ التراكميّة(قبلها)
     *
     * فمجموعُ حصص الاستلامات كلِّها = ضريبةُ الأمر بالبيسة مهما تعدّدت. وداخل الورقة تُوزَّع الحصّةُ على سطورها بنسبة قيمها
     * ويقع باقي البيسة على آخر سطر. وما وراء ذلك — ضريبةٌ تظهر على السند فقط، أو فرقٌ بين ضريبة الأمر وضريبة السند —
     * لا تُنسب إلى البطاقة هنا (انظر وصف الطلب).
     *
     * @param  Collection<int, PurchaseOrderItem>  $orderItems
     * @param  Collection<int, GoodsReceiptNoteItem>  $lines
     * @return array<int, float>
     */
    private static function taxShares(GoodsReceiptNote $note, PurchaseOrder $po, $orderItems, $lines): array
    {
        $poTax = round((float) $po->tax, 3);

        if ($poTax <= 0 || Vat::enabled((int) $note->business_id)) {
            return [];
        }

        $base = round((float) $orderItems->sum(fn ($i) => self::itemValue($i, (float) $i->quantity)), 3);
        $mine = $lines->filter(fn ($l) => $l->product_id && (int) $l->quantity > 0)
            ->mapWithKeys(fn ($l) => [$l->id => self::lineValue($l, $orderItems)]);
        $thisValue = round((float) $mine->sum(), 3);

        if ($base <= 0 || $thisValue <= 0) {
            return [];
        }

        $before = self::receivedValueBefore($orderItems);
        $cumulative = fn (float $x): float => round($poTax * min($x, $base) / $base, 3);
        $total = round($cumulative($before + $thisValue) - $cumulative($before), 3);

        if ($total <= 0) {
            return [];
        }

        $shares = [];
        $given = 0.0;
        $last = $mine->keys()->last();

        foreach ($mine as $id => $lineValue) {
            $shares[$id] = $id === $last
                ? round($total - $given, 3)
                : round($total * $lineValue / $thisValue, 3);
            $given = round($given + $shares[$id], 3);
        }

        return $shares;
    }

    /**
     * سندٌ أُلغي وكانت بضاعةٌ استُلمت بلا قيدٍ لأنّ السند قيّدها: يُعاد قيدُها.
     *
     * عكسُ قيد السند يرفع المخزونَ عن البضاعة التي على الرفّ ويبقيها بلا قيد. فيُقاس الفارقُ من الدفتر (ما وصل ناقصًا ما
     * يعرفه المخزون) ولا يتجاوز ما أُعفيت منه ورقاتُ هذا الأمر (`covered_value`) — فلا يمسّ أمرًا قديمًا لم يُعفَ منه شيء.
     * ويُقيَّد بتاريخ الإلغاء (يوم العكس) ليقع القيدان في فترةٍ واحدة.
     */
    public static function rebookAfterCancel(int $businessId, int $purchaseOrderId, ?int $userId = null): void
    {
        $po = PurchaseOrder::where('business_id', $businessId)->find($purchaseOrderId);

        if (! $po) {
            return;
        }

        $covered = (float) DB::table('goods_receipt_notes')
            ->where('purchase_order_id', $po->id)->where('status', self::APPROVED)->sum('covered_value');

        if ($covered <= 0) {
            return;
        }

        $tax = (float) DB::table('goods_receipt_notes')
            ->where('purchase_order_id', $po->id)->where('status', self::APPROVED)->sum('capitalised_tax');

        $gap = min($covered, max(0.0, round(
            self::receivedOnOrder((int) $po->id) + $tax - self::recognizedStock($businessId, (int) $po->id),
            3,
        )));

        if ($gap <= 0) {
            return;
        }

        Ledger::post(
            $businessId,
            __('إعادة قيد استلام بعد إلغاء السند — أمر ').$po->number,
            [
                ['account' => 'inventory', 'debit' => $gap],
                ['account' => 'goods_received_not_invoiced', 'credit' => $gap, 'memo' => $po->supplier_name ?: $po->supplier?->name],
            ],
            now(),
            self::REBOOK_SOURCE,
            $po->branch_id,
            $userId,
            $po,
        );
    }

    /**
     * مجموعا المدين والدائن على حسابٍ، من أوراق هذا الأمر وحدها.
     *
     * والأوراقُ ثلاث: إشعاراتُ استلامه، وسنداتُ مورّده المعلّقةُ به، وقيدُ
     * الاستدراك المعلَّق على الأمر نفسه. وما عداها لا يخصّه.
     *
     * وموضعٌ واحد يحدّد النطاق: `holdingBalance` و`recognizedStock` يسألان
     * عن حسابين ونطاقُهما واحد — ولو كُتب مرّتين لافترقا يومَ يُضاف بابٌ
     * رابع.
     *
     * @return array{0: float, 1: float} [المدين، الدائن]
     */
    private static function ledgerSums(int $businessId, int $purchaseOrderId, string $accountKey): array
    {
        $account = Ledger::account($businessId, $accountKey);

        if (! $account) {
            return [0.0, 0.0];
        }

        $notes = GoodsReceiptNote::where('purchase_order_id', $purchaseOrderId)->pluck('id');
        $invoices = SupplierInvoice::where('purchase_order_id', $purchaseOrderId)->pluck('id');

        $row = DB::table('journal_lines as l')
            ->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')
            ->where('l.account_id', $account->id)
            ->where('j.business_id', $businessId)
            // فرقُ التقريب ليس من قيمة البضاعة: ما يُقرأ هنا ما دُفع وما غُطّي بقيمته الفعليّة
            ->where(fn ($x) => $x->whereNull('j.source')->orWhere('j.source', '<>', self::ROUNDING_SOURCE))
            ->where(function ($w) use ($notes, $invoices, $purchaseOrderId) {
                $w->where(fn ($x) => $x->where('j.sourceable_type', GoodsReceiptNote::class)
                    ->whereIn('j.sourceable_id', $notes))
                    ->orWhere(fn ($x) => $x->where('j.sourceable_type', SupplierInvoice::class)
                        ->whereIn('j.sourceable_id', $invoices))
                    ->orWhere(fn ($x) => $x->where('j.sourceable_type', PurchaseOrder::class)
                        ->where('j.sourceable_id', $purchaseOrderId));
            })
            ->selectRaw('coalesce(sum(l.debit),0) as d, coalesce(sum(l.credit),0) as c')
            ->first();

        return [(float) ($row->d ?? 0), (float) ($row->c ?? 0)];
    }

    /**
     * فرقُ التقريب الحسابيّ لسطرٍ واحد، وما وراءه — `[التقريب، الباقي]`.
     *
     * ما سيخرج من المخزون ببيع الرصيد (الكمّيّة × البطاقة) ناقصًا ما دُفع يتكوّن من:
     *
     *   ١) تقريبُ تكلفة الوحدة الواردة: `Q·u − P` حيث `u = round3(P ÷ Q)` — |…| ≤ 0.0005·Q، وصفرٌ إن انقسم المدفوعُ على
     *      وحداته بالبيسة تمامًا.
     *   ٢) تقريبُ المتوسّط المرجَّح (رصيدٌ موجبٌ فقط): `(q0+Q)·(c1 − المتوسّط الدقيق)` — |…| ≤ 0.0005·(q0+Q).
     *   ٣) ومع رصيدٍ صفرٍ أو سالب (`q0 ≤ 0`): لا متوسّط، والبطاقةُ تصير `u`؛ فيبقى `q0·(u − c0)`: ما بيع بالسالب ببطاقةٍ
     *      قديمة ثمّ أُعيد تسعيرُه — **فرقٌ حقيقيٌّ لا تقريب**، يُحسب بعينه ويبقى في المخزون ظاهرًا مع تنبيه.
     *
     * فالتقريبُ = (١)+(٢) مع رصيدٍ موجب، و(١) وحدَه مع غيره، ولا يتجاوز `roundingBound` (البرهان في
     * `AI_COMMAND_CENTER/specs/purchase-rounding-differences.md`). وما تجاوز الحدَّ — ولا يكون إلا بقيمةٍ لا يعرفها هذا الحساب
     * (كمّيّةُ تخزينٍ كسريّة قُرّبت…) — لا يُحمَّل منه شيءٌ على «فروق التقريب» ويُذكر كلُّه تنبيهًا.
     *
     * والفرقُ لا يمسّ ما قبل هذا الاستلام: يُقاس بالبطاقة القديمة كما هي، فبطاقةٌ عُدّلت بيدٍ أو رصيدٌ افتتاحيٌّ بغير
     * قيمته يبقى فرقُه في المخزون ظاهرًا لا يُخفى هنا.
     *
     * @param  array{on_hand: int, qty: int, unit: float, delta: float}|null  $carrying
     * @return array{0: float, 1: float}
     */
    private static function roundingOf(?array $carrying, float $paid): array
    {
        if ($carrying === null) {
            return [0.0, 0.0];
        }

        $diff = round($carrying['delta'] - $paid, 3);
        $intake = round($carrying['qty'] * $carrying['unit'] - $paid, 3);
        $rounding = $carrying['on_hand'] > 0 ? $diff : $intake;
        $bound = self::roundingBound($carrying['on_hand'], $carrying['qty'], abs($intake) < 0.0005);

        if (abs($rounding) > $bound + 1e-9) {
            return [0.0, $diff];
        }

        return [$rounding, round($diff - $rounding, 3)];
    }

    /**
     * الحدُّ الأعلى المبرهَن لتقريب سطرٍ واحد: 0.0005 لكلّ وحدةٍ على الرفّ بعد الاستلام حين يُعاد حسابُ متوسّطٍ (رصيدٌ موجب)،
     * و0.0005 لكلّ وحدةٍ واردة حين لا ينقسم المدفوعُ على وحداته بالبيسة (تحويلُ وحدة، حصّةُ ضريبة، خصمُ بند). لا هامشَ غيرُهما.
     */
    public static function roundingBound(int $onHand, int $qty, bool $exactIntake): float
    {
        return 0.0005 * ($onHand > 0 ? $onHand + $qty : 0) + ($exactIntake ? 0.0 : 0.0005 * $qty);
    }

    /**
     * البطاقةُ الجديدة والقيمةُ الحاملة لاستلام `qty` وحدةً بتكلفة `unit` فوق `onHand` بالبطاقة `oldCost` — حسابٌ خالصٌ
     * تستعمله `shelve` ويُمسح به الحدُّ في الاختبارات.
     *
     * @return array{on_hand: int, qty: int, unit: float, new_cost: float, delta: float}
     */
    public static function carryingOf(int $onHand, float $oldCost, int $qty, float $unit): array
    {
        $oldCost = round($oldCost, 3);
        $unit = round($unit, 3);
        // ورصيدٌ صفرٌ أو سالب بدايةٌ جديدة: لا معنى لمتوسّطٍ على لا شيء
        $newCost = round($onHand > 0 ? (($onHand * $oldCost) + ($qty * $unit)) / ($onHand + $qty) : $unit, 3);

        return [
            'on_hand' => $onHand,
            'qty' => $qty,
            'unit' => $unit,
            'new_cost' => $newCost,
            'delta' => round(($onHand + $qty) * $newCost - $onHand * $oldCost, 3),
        ];
    }

    /**
     * الرفض — بسببٍ مكتوب، ولا يتحرّك به شيء.
     *
     * والورقةُ تبقى: مستندُ استلامٍ رُفض يُقرأ ويُسأل عنه، ومحوُه يجعل
     * الشحنةَ التي وصلت ورُدّت كأنّها لم تصل.
     *
     * ولا تُعاد إلى «بانتظار الاعتماد»: ورقةٌ رُفضت تبقى على رفضها، ومن
     * أراد التصحيح يكتب ورقةً جديدة — فيبقى في السجلّ ما كُتب أوّلًا وما
     * صُحّح، لا آخرُ نسخةٍ وحدها.
     *
     * @throws ReceiveRefused
     */
    public static function reject(GoodsReceiptNote $note, string $reason, ?User $by = null): GoodsReceiptNote
    {
        return DB::transaction(function () use ($note, $reason, $by) {
            $locked = GoodsReceiptNote::where('business_id', $note->business_id)
                ->lockForUpdate()->findOrFail($note->id);

            if ($locked->status !== self::PENDING) {
                throw new ReceiveRefused(
                    $locked->status === self::APPROVED
                        ? __('هذا الاستلام معتمَد — دخلت بضاعتُه الرفّ، ولا يُرفض بعدها')
                        : __('هذا الاستلام مرفوضٌ مسبقًا'),
                    'info',
                );
            }

            $locked->update([
                'status' => self::REJECTED,
                'rejected_at' => now(),
                'rejected_by' => $by?->id,
                'rejection_reason' => $reason,
            ]);

            Activity::log('updated', 'رفض الاستلام '.$locked->number.' — '.$reason, [
                'subject_id' => $locked->id, 'subject_type' => 'goods_receipt_note',
            ]);

            return $locked->fresh();
        });
    }

    /**
     * وضعُ الكمية على الرفّ — ومتوسّطٌ مرجّح للتكلفة.
     *
     * منقولةٌ كما كانت من `PurchaseOrderController::receive`: مئةُ قطعةٍ
     * اشتُريت بأربعة ثمّ عشرٌ بستّة تجعل المئة والعشر كلَّها بستّة لو كُتبت
     * التكلفةُ فوق القديمة — فتقفز قيمة المخزون بمئتين لم تُدفع، وينقص
     * الربح المحسوب على كلّ بيعةٍ قادمة.
     */
    private static function shelve(int $bid, ?int $branchId, int $productId, int $qty, float $cost, ?User $by): ?array
    {
        $product = Product::where('business_id', $bid)->find($productId);

        if (! $product) {
            return null;
        }

        /*
         * منتجٌ لا يُعدّ على رفّ (`tracksStock()=false`): لا كمّيّةَ ولا رفَّ ولا حركةَ، ولا يُفرض عليه تتبّع.
         *
         * البيعُ لا يُنقص كمّيّتَه — فلو زادها الاستلامُ بقيت إلى الأبد بعد بيعها كلِّها. ويُخزَّن عليه «آخرُ تكلفة شراءٍ فعليّة»
         * (لا متوسّطَ بلا كمّيّة) فيلتقطها البيعُ لقطةً في بنده، ويقيّد الدفترُ تكلفتَه مقابل المخزون الذي قيّده الاستلام.
         * وأثرُ الاستلام يبقى في ورقته المعتمَدة وفي `received_quantity` على بند الأمر.
         */
        if (! $product->tracksStock()) {
            $product->update(['cost' => round($cost, 3)]);

            /*
             * وما لا يُعدّ على رفٍّ لا رصيدَ له يُعاد تسعيرُه: قيمتُه الحاملة ما سيخرج لو بيع ما استُلم بهذه البطاقة
             * (الكمّيّة × البطاقة)، فتقريبُ البطاقة وحدَه يُقاس (`roundingOf`، رصيدٌ صفر). ولا ضمانَ لتصفير مخزونه الدفتريّ
             * عمومًا: قد يُباع منه أكثرُ أو أقلُّ ممّا استُلم — وذلك ليس تقريبًا ولا يدخل «فروق التقريب».
             */
            return self::carryingOf(0, 0.0, $qty, $cost);
        }

        BranchStock::ensureAllocated($bid, $product->id, (int) $product->quantity);
        $onHand = (int) $product->quantity;
        $oldCost = round((float) $product->cost, 3);
        $product->increment('quantity', $qty);
        BranchStock::adjust($bid, $branchId, $product->id, $qty);

        /*
         * والقيمةُ الحاملة للرفّ قبل الاستلام وبعده: الكمّيّةُ × البطاقة. وهي ما سيخرج من المخزون فعلًا ببيع الرصيد كلِّه
         * (`Books::costOf`: لقطةُ البطاقة × الكمّيّة) — انظر `carryingOf` و`roundingOf`.
         */
        $carrying = self::carryingOf($onHand, $oldCost, $qty, $cost);
        $product->update(['cost' => $carrying['new_cost']]);

        InventoryMovement::create([
            'business_id' => $bid,
            'branch_id' => $branchId,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'sku' => $product->sku,
            'type' => 'إضافة كمية',
            'quantity' => '+'.$qty,
            'employee_name' => $by?->name ?? auth()->user()?->name,
        ]);

        return $carrying;
    }
}
