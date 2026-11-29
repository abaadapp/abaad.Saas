<?php

namespace App\Support;

use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueInvoiceReturn;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueReturnNetting;
use App\Models\Business;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\Product;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * ═══ إرجاعُ قطعة بوتيكٍ من طلبٍ صدرت له فاتورةُ عميل — دون إلغاء الطلب كلِّه ═══
 *
 * قرارُ المالك (الموجز الخامس): لا يُضطرّ الموظّفُ إلى إلغاء الطلب كاملًا ليُرجع الزبونُ قطعةً
 * واحدة. والطلبُ المفوتَر لا تُعدَّل بنودُه (`OrderCorrection::assertLinesMayChange`)، ومالُه على
 * الفاتورة — فالمسارُ إشعارُ إرجاعٍ بالبنود (#292) يسمّي طلبَه (#285)، ومعه لكلّ قطعة بوتيكٍ
 * حالُها: عادت إلى المخزون، أو تلفت، أو لم تعد.
 *
 *   - **المال:** الإشعارُ نفسُه — إيرادُه وضريبتُه من قيم البند المحفوظة، ونقاطُه بالبنود،
 *     واعتمادُه الثنائيّ إن شُغّل (#196). لا شيءَ من سعر اليوم ولا عمولته.
 *   - **قطعةٌ منفردة حملتها ورقة** (`order_items.boutique_*`): إشعارُ مرتجع بوتيك
 *     (`BoutiqueReturns::onCreditNote`)، تُحسم حصّتُه بشرط الاتّفاقية الموثَّق أو تنتظر قرارًا.
 *   - **قطعةٌ منفردة لم تحملها ورقةٌ بعد:** يُكتب ما رُدّ منها صفًّا يُخصم من ورقتها القادمة
 *     (`boutique_return_nettings`) — تطرحه الحاسبةُ الموحّدة من البند (`BoutiqueMoney::netted`)،
 *     وتختمه الورقةُ التي تحمله مرّةً (`Boutiques::write`). ولا مطالبةَ ولا قيد: لم يُدفع شيء.
 *     وقطعةٌ لبندها لقطةٌ في فاتورة العميل (#278) يعكسها #271 بنسبتها المحفوظة، لا تُخصم هنا.
 *   - **قطعةٌ في باقةٍ أو إضافة** (`boutique_component_dues`): ما عاد يُعكس مستحقُّه بسعره يومَ
 *     بيع ويعود إلى الرفّ (`BoutiqueDues::returnPieces`)، وما لم يعد يبقى كما هو.
 *
 * ولا يقع شيءٌ من هذا ما دام المفتاحُ مطفأً (`BoutiquePartialReturnsSwitch`) أو لم يُؤوِ المحلُّ
 * بوتيكات — فتبقى حمايةُ #292 كما هي.
 */
final class BoutiquePartialReturns
{
    public const BACK = 'back';

    public const DAMAGED = 'damaged';

    public const LOST = 'lost';

    /**
     * قطعُ البوتيك في بندٍ من حال الفاتورة — وما يمنع إرجاعَها الآن، إن مُنع.
     *
     * @param  array<string, mixed>  $line  بندٌ من `CustomerInvoiceEdits::state`
     * @return array{pieces: list<array{due: ?int, kind: string, name: string, boutique: ?string, per_unit: float, settled: bool}>, refused: ?string}
     */
    public static function piecesOf(CustomerInvoice $invoice, array $line): array
    {
        /*
         * وبندُ الفاتورة اليدويّة صار له مستحقٌّ لبوتيكٍ في سلسلة البوتيكات (#271، `boutique_invoice_lines`):
         * يُرجَع بقطعه في الإشعار نفسه (`BoutiqueInvoiceDues::noteItems`) فيُسأل عن كلّ قطعةٍ ويُعكس
         * مستحقُّ صاحبها بنسبته المحفوظة — لا بالبنود، فهي تردّ المال للعميل ويبقى المستحقّ (F-04).
         * وهذا مسارُ سلسلة البوتيكات، يسري ولو أُطفئ مفتاحُ هذا المسار.
         */
        $own = (int) ($line['item_id'] ?? 0);
        if ($own > 0 && BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('customer_invoice_item_id', $own)
            ->whereNull('voided_at')->whereRaw('quantity - returned_quantity > 0')->exists()) {
            return ['pieces' => [], 'refused' => __('«:d» قطعة بوتيك على هذه الفاتورة — تُرجَع من «قطع البوتيك» في الإشعار نفسه: يُسأل عن كل قطعة، ويُعكس مستحق صاحبها بنسبته المحفوظة.', [
                'd' => $line['description'],
            ])];
        }

        $itemId = (int) ($line['order_item_id'] ?? 0);
        if ($itemId === 0) {
            return ['pieces' => [], 'refused' => null];
        }

        $item = OrderItem::whereKey($itemId)
            ->whereHas('order', fn ($q) => $q->where('business_id', $invoice->business_id))->first();
        if (! $item) {
            return ['pieces' => [], 'refused' => null];
        }

        $pieces = [];
        $isAddonLine = ($line['parent_key'] ?? null) !== null;

        if (! $isAddonLine) {
            if ($item->boutique_id !== null) {
                $pieces[] = [
                    'due' => null, 'kind' => 'standalone', 'name' => (string) $item->name, 'boutique' => $item->boutique_name,
                    'per_unit' => 1.0, 'settled' => $item->boutique_settlement_id !== null,
                ];
            }
            $rows = self::liveDues($invoice)->where('order_item_id', $item->id)->whereNull('order_item_addon_id')->orderBy('id')->get();
        } else {
            if (empty($line['addon_id'])) {
                // سطرُ إضافاتٍ مجمَّع: لا يُعرف منه أيُّ إضافةٍ رُدّت — فلا تُخمَّن قطعُها
                $any = self::liveDues($invoice)->where('order_item_id', $item->id)->whereNotNull('order_item_addon_id')->exists();

                return ['pieces' => [], 'refused' => $any ? __('«:d» سطر إضافات مجمّع فيه قطع بوتيك — لا يُعرف منه أي إضافة رُدّت. أرجِعه بإلغاء طلبه.', ['d' => $line['description']]) : null];
            }
            $addon = OrderItemAddon::where('order_item_id', $item->id)->where('addon_id', $line['addon_id'])->first();
            $rows = $addon ? self::liveDues($invoice)->where('order_item_addon_id', $addon->id)->orderBy('id')->get() : collect();
        }

        foreach ($rows as $r) {
            $pieces[] = [
                'due' => (int) $r->id, 'kind' => 'component', 'name' => (string) $r->product_name, 'boutique' => $r->boutique_name,
                // قطعُه في الوحدة الواحدة كما كُتبت ساعةَ البيع — لا ما بقي في الصفّ بعد إرجاعٍ سبق
                'per_unit' => round((float) $r->unit_quantity, 3), 'settled' => $r->boutique_settlement_id !== null,
            ];
        }

        if ($pieces === []) {
            return ['pieces' => [], 'refused' => null];
        }

        // والمسارُ مطفأٌ حتى تُعتمد سياستُه — فتبقى حمايةُ #292 كما هي
        if (! BoutiquePartialReturnsSwitch::on() || ! Boutiques::hosts(Business::find($invoice->business_id))) {
            return ['pieces' => $pieces, 'refused' => __('«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.', [
                'd' => $line['description'],
            ])];
        }

        /*
         * والقطعةُ المنفردة التي لم تحملها ورقةٌ بعد تُرجَع أيضًا والمفتاحُ مشغَّل: ما رُدّ منها يُخصم
         * من ورقتها القادمة (`apply`). وكان يُردّ هنا حتى يُبنى ذلك الخصم — والمطفأُ يُردّ أعلاه كما كان.
         */
        return ['pieces' => $pieces, 'refused' => null];
    }

    /**
     * أتُعرض الإرجاعُ بالبنود على هذه الفاتورة لأجل قطع البوتيك؟ — والمفتاحُ مشغَّلٌ والمحلُّ يُؤويها.
     *
     * فاتورةٌ بلا نقاط كانت تُرجَع بالمبلغ وحده: وقطعةُ البوتيك فيها تحتاج حالَها، فيُعرض لها
     * الإرجاعُ بالبنود. والمفتاحُ مطفأ: لا يتغيّر على أحدٍ شيء.
     */
    public static function offered(CustomerInvoice $invoice): bool
    {
        if (! BoutiquePartialReturnsSwitch::on() || ! Boutiques::hosts(Business::find($invoice->business_id))) {
            return false;
        }

        return collect(CustomerInvoiceEdits::state($invoice)['lines'])
            ->contains(fn (array $l) => self::piecesOf($invoice, $l)['pieces'] !== []);
    }

    /**
     * حالُ كلّ قطعةٍ في إرجاع بندٍ — تُسأل وتُحسب قبل أن يصدر شيء.
     *
     * لكلّ قطعةٍ في البند: كم عاد إلى المخزون، وكم تلف، وكم لم يعد — ومجموعُها ما في الكمّيّة
     * المُرجَعة منها بالضبط. ولا قطعةَ تُذكر ليست في البند.
     *
     * @param  array<string, mixed>  $line
     * @param  mixed  $given  ما أرسلته الشاشة: `[['due' => ?int, 'back' => n, 'damaged' => n, 'lost' => n], …]`
     * @return list<array<string, mixed>>|null صفوفٌ تُحفظ في بند الإشعار، أو null لبندٍ بلا قطع بوتيك
     *
     * @throws ValidationException
     */
    public static function plan(CustomerInvoice $invoice, array $line, float $quantity, mixed $given): ?array
    {
        $found = self::piecesOf($invoice, $line);
        if ($found['refused'] !== null) {
            throw ValidationException::withMessages(['lines' => $found['refused']]);
        }
        if ($found['pieces'] === []) {
            return null;
        }

        $given = collect(is_array($given) ? $given : [])->keyBy(fn ($g) => (string) ($g['due'] ?? ''));
        $known = collect($found['pieces'])->map(fn ($p) => (string) ($p['due'] ?? ''))->all();
        if ($given->keys()->diff($known)->isNotEmpty()) {
            throw ValidationException::withMessages(['lines' => __('قطعة ليست في هذا البند.')]);
        }

        $rows = [];
        foreach ($found['pieces'] as $p) {
            $want = $quantity * (float) $p['per_unit'];
            if (abs($want - round($want)) > 0.0005) {
                throw ValidationException::withMessages(['lines' => __('«:n»: الكمية المُرجَعة لا تقابل عددًا صحيحًا من القطع.', ['n' => $p['name']])]);
            }
            $want = (int) round($want);

            $g = $given->get((string) ($p['due'] ?? ''), []);
            $back = (int) ($g['back'] ?? 0);
            $damaged = (int) ($g['damaged'] ?? 0);
            $lost = (int) ($g['lost'] ?? 0);
            if ($back < 0 || $damaged < 0 || $lost < 0 || $back + $damaged + $lost !== $want) {
                throw ValidationException::withMessages(['lines' => __('«:n»: حدّد حال كل قطعة — عادت أو تلفت أو لم تعد — ومجموعها :q.', ['n' => $p['name'], 'q' => $want])]);
            }

            $rows[] = [
                'due' => $p['due'], 'kind' => $p['kind'], 'name' => $p['name'], 'boutique' => $p['boutique'],
                'pieces' => $want, 'back' => $back, 'damaged' => $damaged, 'lost' => $lost,
            ];
        }

        return $rows;
    }

    /**
     * رفوفُ القطع العائدة تُقفل قبل المتجر — ترتيبُ البيع والإلغاء نفسُه.
     *
     * كلُّ قيدٍ يأخذ صفَّ المتجر (`Ledger::post`)، والبيعُ يُنقص الرفَّ ثمّ يقيّد: رفٌّ ثمّ متجر.
     * وإشعارُ الإرجاع يأخذ المتجرَ أوّلًا (`CustomerInvoices::creditNote`) — فلو أدخل القطعةَ
     * الرفَّ بعده لانتظر كلٌّ منهما ما في يد الآخر حين يُباع الصنفُ نفسُه في اللحظة نفسِها
     * (40P01). فتُقفل صفوفُ أصناف القطع العائدة بترتيب معرّفها (كما `StockLedger::move`)
     * قبل المعاملة كلّها، ويُقرأ الباقي تحت قفل المتجر كما كان.
     *
     * @param  list<array<string, mixed>>  $wanted  ما أرسلته الشاشة لكلّ بند
     */
    public static function lockShelvesFirst(CustomerInvoice $invoice, array $wanted): void
    {
        $bid = (int) $invoice->business_id;
        $products = [];
        $items = [];

        foreach ($wanted as $w) {
            foreach ((array) ($w['pieces'] ?? []) as $p) {
                if (! empty($p['due'])) {
                    if ((int) ($p['back'] ?? 0) > 0) {
                        $products[] = (int) BoutiqueComponentDue::where('business_id', $bid)->whereKey((int) $p['due'])->value('product_id');
                    }

                    continue;
                }
                $itemId = (int) CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)
                    ->whereKey((int) ltrim((string) ($w['key'] ?? ''), 'i'))->value('order_item_id');
                $items[] = $itemId;
                if ((int) ($p['back'] ?? 0) > 0) {
                    $products[] = (int) OrderItem::whereKey($itemId)->value('product_id');
                }
            }
        }

        /*
         * وبندُ القطعة المنفردة يُقفل قبل الرفّ — وطلبُه قبله: ما رُدّ منها يُقرأ ويُكتب تحته (`net`)،
         * فلا يُرجعها إشعاران معًا فوق ما بقي منها. وهو ترتيبُ تصحيح الطلب وإلغائه نفسُه
         * (`OrderCorrection`): الطلبُ، ثمّ بندُه، ثمّ الرفّ، ثمّ المتجر. والورقةُ تقفل الطلبَ قبل
         * المتجر كذلك (`Boutiques::write`) — فيقع أحدُهما بعد الآخر كاملًا، ولا ينتظر كلٌّ ما في يد الآخر.
         */
        $items = array_values(array_unique(array_filter($items)));
        sort($items);
        if ($items !== []) {
            $orders = OrderItem::whereIn('id', $items)->distinct()->orderBy('order_id')->pluck('order_id')->all();
            Order::where('business_id', $bid)->whereIn('id', $orders)->orderBy('id')->lockForUpdate()->pluck('id');
            OrderItem::whereIn('id', $items)->whereIn('order_id', $orders)->orderBy('id')->lockForUpdate()->pluck('id');
        }

        $products = array_values(array_unique(array_filter($products)));
        sort($products);
        if ($products !== []) {
            Product::where('business_id', $bid)->whereIn('id', $products)->orderBy('id')->lockForUpdate()->get(['id']);
        }
    }

    /**
     * ما يمنع إلغاءَ الطلب أو تغييرَ بندٍ منه لأجل قطعةٍ رُدّت منه بإشعارٍ قبل ورقتها — أو لا شيء.
     *
     * ما رُدّ خُصم من مستحقّ صاحبها (`net`) وعاد السليمُ منه إلى الرفّ. فإلغاءُ الطلب أو إنقاصُ البند
     * أو استبدالُه يعكسها مرّةً ثانية — مالًا ورفًّا، قبل الورقة وبعدها. ولا يمرّ من بابٍ فُتح بإلغاء
     * فاتورته بعد الإشعار. وما بقي منها يُرَدّ بإشعار إرجاعٍ آخر. ولا يُسأل المفتاح: الصفُّ قائمٌ.
     */
    public static function nettedRefusal(Order $order, ?OrderItem $item = null): ?string
    {
        $row = BoutiqueReturnNetting::where('business_id', $order->business_id)->where('order_id', $order->id)
            ->when($item !== null, fn ($q) => $q->where('order_item_id', $item->id))
            ->orderBy('id')->first(['name', 'customer_credit_note_id']);

        if ($row === null) {
            return null;
        }

        return __('«:n» رُدّ من الطلب :order بإشعار الإرجاع :note قبل ورقة تسويته، وخُصم من مستحق صاحبه — إلغاء الطلب أو تغيير البند يعكسه مرة ثانية. ما بقي منه يُرَدّ بإشعار إرجاع آخر.', [
            'n' => (string) $row->name,
            'order' => (string) $order->number,
            'note' => (string) CustomerCreditNote::whereKey($row->customer_credit_note_id)->value('number'),
        ]);
    }

    /**
     * طلبُ البنود ذوات القطع — وكلُّها من طلبٍ واحد، ليُسمّى الإشعارُ به (#285).
     *
     * فإلغاءُ ذلك الطلب بعده يُردّ (`BilledOrderCancel`: «سُمّي عنه») — فلا يُعكس مستحقُّ قطعةٍ
     * مرّةً بالإشعار ومرّةً بالإلغاء.
     *
     * @param  list<array<string, mixed>>  $items  بنودُ الإشعار من `CustomerInvoices::returnLines`
     */
    public static function orderOf(CustomerInvoice $invoice, array $items): ?int
    {
        $withPieces = array_values(array_filter($items, fn ($i) => ! empty($i['boutique'])));
        if ($withPieces === []) {
            return null;
        }

        $orders = collect($items)->map(fn ($i) => (int) (OrderItem::whereKey((int) ($i['order_item_id'] ?? 0))->value('order_id') ?? 0))->unique()->values();
        if ($orders->count() !== 1 || $orders->first() === 0) {
            throw ValidationException::withMessages(['lines' => __('إرجاع قطع البوتيك من طلب واحد في كل إشعار — افصل بنود كل طلب في إشعارها.')]);
        }

        return (int) $orders->first();
    }

    /**
     * يقع جانبُ البوتيك من إشعار الإرجاع — في معاملة الإشعار نفسِها، مرّةً واحدة.
     */
    public static function apply(CustomerInvoice $invoice, CustomerCreditNote $note): void
    {
        $order = null;
        $done = [];

        foreach ((array) $note->items as $row) {
            if (empty($row['boutique'])) {
                continue;
            }
            // وبندُ فاتورةٍ يدويّةٍ لا طلبَ وراءه ليس من هذا المسار: يعكس #271 مستحقَّه بنفسه (`BoutiqueInvoiceDues::returned`)
            if (empty($row['order_item_id'])) {
                throw new RuntimeException(__('«:d» بند فاتورة لا طلب وراءه — قطع البوتيك فيه تُرجَع من «قطع البوتيك» في الإشعار، لا من هنا.', ['d' => (string) ($row['description'] ?? '')]));
            }
            $item = OrderItem::whereKey((int) $row['order_item_id'])->firstOrFail();
            $order ??= Order::where('business_id', $invoice->business_id)->findOrFail($item->order_id);
            $reason = __('إشعار إرجاع :n — :d', ['n' => $note->number, 'd' => $row['description']]);

            foreach ($row['boutique'] as $p) {
                if ($p['kind'] === 'standalone' && $item->boutique_settlement_id === null) {
                    // لم تحملها ورقةٌ بعد: تُخصم من ورقتها القادمة — أو كُتب خصمُها قبل، فلا يُكتب ثانيةً
                    if (! self::net($invoice, $note, $order, $item, $row, $p)) {
                        continue;
                    }
                } elseif ($p['kind'] === 'standalone') {
                    $qty = (int) $p['pieces'];
                    BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), $qty, self::grossOf($item, self::returnedBefore($item), $qty),
                        $reason, (int) $note->id, (int) $p['back'], (int) $p['damaged']);
                } elseif ($p['kind'] === 'component') {
                    BoutiqueDues::returnPieces($order, (int) $p['due'], (int) $p['back'], $reason);
                } else {
                    throw new RuntimeException(__('قطعة ليست في هذا البند.'));
                }
                $done[] = $p['name'].': '.__('عادت :b، تلفت :d، لم تعد :l', ['b' => $p['back'], 'd' => $p['damaged'], 'l' => $p['lost']]);
            }
        }

        if ($done !== []) {
            Activity::log('created', BooksPeriod::fit('إرجاع قطع بوتيك بإشعار '.$note->number.' من الطلب '.$order?->number, implode(' · ', $done)), [
                'subject_id' => $note->id, 'subject_type' => 'customer_credit_note',
            ]);
        }
    }

    /**
     * قطعةٌ منفردة لم تحملها ورقةٌ بعد رُدّت بالإشعار — تُكتب لتُخصم من ورقتها القادمة.
     *
     * تُكتب صفوفُها في `boutique_return_nettings` بحال كلّ قطعة، وحصّتُها من إجماليّ البند كما
     * بِيع (`grossOf`)، ولقطةُ اسمه ونسبته وسعره. وما عاد سليمًا يدخل الرفّ الآن، وما تلف أو لم
     * يعد لا يدخله. ولا قيدَ ولا مطالبة: الورقةُ لم تصدر، فلا يُنقَص إلّا ما ستحمله.
     *
     * ويُكتب مرّةً لكلّ إشعار: إعادتُه لا تكتب صفًّا ولا تحرّك رفًّا (والفهرسُ الفريد وراءه). ولا
     * يتجاوز ما بقي من البند: ما رُدّ قبلُ بإشعاراتٍ — قبل الورقة وبعدها — يُقرأ تحت قفل البند
     * (`lockShelvesFirst`)، فلا يُرجع إشعاران معًا القطعةَ نفسَها.
     *
     * وبندٌ له لقطةٌ في فاتورة العميل (`boutique_invoice_lines`، سياسةُ #278) ليس من هنا: تعكسه
     * لقطتُه بنسبتها المحفوظة وبالفرق (`BoutiqueInvoiceDues::returned`) — فلا يُخصم مرّتين.
     *
     * @param  array<string, mixed>  $row  بندُ الإشعار
     * @param  array<string, mixed>  $p  القطعةُ فيه بحالها (`plan`)
     * @return bool أكُتب شيءٌ الآن
     *
     * @throws RuntimeException|ValidationException
     */
    private static function net(CustomerInvoice $invoice, CustomerCreditNote $note, Order $order, OrderItem $item, array $row, array $p): bool
    {
        $mirror = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->where('kind', BoutiqueInvoiceLine::LINE)
            ->where('customer_invoice_item_id', (int) ltrim((string) ($row['key'] ?? ''), 'i'))->whereNull('voided_at')->first();
        if ($mirror !== null) {
            if (BoutiqueInvoiceReturn::where('customer_credit_note_id', $note->id)->where('boutique_invoice_line_id', $mirror->id)->exists()) {
                return false;
            }
            BoutiqueInvoiceDues::returned($invoice, $note, [$row + ['sellable' => (int) ($p['back'] ?? 0), 'damaged' => (int) ($p['damaged'] ?? 0)]]);

            return true;
        }

        // والمفتاحُ يحكم الكتابة: مطفأٌ فلا صفَّ يُكتب — والقطعةُ تُردّ قبل هذا (`piecesOf`)
        if (! BoutiquePartialReturnsSwitch::on() || ! Boutiques::hosts(Business::find($invoice->business_id))) {
            throw new RuntimeException(__('«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.', ['d' => (string) $row['description']]));
        }

        // قطعٌ كاملة لا كسورها — كمّيّةُ بند الطلب عددٌ صحيح، والحالُ تجمعها بالضبط
        $whole = fn (mixed $v) => is_int($v) || (is_numeric($v) && (float) $v === floor((float) $v) && (float) $v >= 0);
        foreach (['pieces', 'back', 'damaged', 'lost'] as $k) {
            if (! $whole($p[$k] ?? 0)) {
                throw ValidationException::withMessages(['lines' => __('«:n»: الكمية المُرجَعة لا تقابل عددًا صحيحًا من القطع.', ['n' => (string) $p['name']])]);
            }
        }
        $qty = (int) $p['pieces'];
        $parts = array_filter([
            BoutiqueReturn::SELLABLE => (int) ($p['back'] ?? 0),
            BoutiqueReturn::DAMAGED => (int) ($p['damaged'] ?? 0),
            BoutiqueReturn::PENDING => (int) ($p['lost'] ?? 0),
        ]);
        if ($qty <= 0 || array_sum($parts) !== $qty) {
            throw ValidationException::withMessages(['lines' => __('«:n»: حدّد حال كل قطعة — عادت أو تلفت أو لم تعد — ومجموعها :q.', ['n' => (string) $p['name'], 'q' => $qty])]);
        }

        if (BoutiqueReturnNetting::where('business_id', $invoice->business_id)->where('customer_credit_note_id', $note->id)->where('order_item_id', $item->id)->exists()) {
            return false;
        }

        $locked = OrderItem::whereKey($item->id)->lockForUpdate()->firstOrFail();
        $before = self::returnedBefore($locked);
        if ($before + $qty > (int) $locked->quantity) {
            throw ValidationException::withMessages(['lines' => __('«:n»: رُدّ منها :r من :q بإشعارات قبل — لا يُرجَع أكثر مما بقي منها.', [
                'n' => (string) $locked->name, 'r' => $before, 'q' => (int) $locked->quantity,
            ])]);
        }

        $snap = BoutiqueReturns::snapshot($locked);
        foreach ($parts as $condition => $n) {
            BoutiqueReturnNetting::create([
                'business_id' => $invoice->business_id,
                'boutique_id' => $snap['boutique_id'],
                'order_id' => $order->id,
                'order_item_id' => $locked->id,
                'customer_credit_note_id' => $note->id,
                'quantity' => $n,
                // تراكميًّا: حالٌ بعد حال، والأخيرةُ من البند تأخذ ما بقي منه بالضبط
                'gross' => self::grossOf($locked, $before, $n),
                'name' => $snap['name'],
                'rate' => $snap['rate'],
                'unit_price' => $snap['unit_price'],
                'condition' => $condition,
                'status' => BoutiqueReturnNetting::NETTING,
                'created_by' => PosCashier::id() ?? auth()->id(),
            ]);
            $before += $n;
        }

        // وما عاد سليمًا يدخل الرفّ — صفُّه مقفلٌ قبل المتجر (`lockShelvesFirst`)
        if (($parts[BoutiqueReturn::SELLABLE] ?? 0) > 0 && $locked->product_id) {
            StockLedger::move((int) $order->business_id, $order->branch_id, [(int) $locked->product_id => $parts[BoutiqueReturn::SELLABLE]],
                StockLedger::CORRECTION, PosCashier::name() ?? auth()->user()?->name, $order->number);
        }

        return true;
    }

    /**
     * كم رُدّ من البند بإشعارات إرجاعٍ قبل هذا — ما خُصم قبل ورقته وما كُتب مرتجعًا بعدها.
     *
     * والقسمةُ بالحال تحفظ المجموع (`BoutiqueReturns::split`)، فمجموعُ الكمّيّات ما رُدّ.
     */
    private static function returnedBefore(OrderItem $item): int
    {
        $bid = (int) Order::whereKey($item->order_id)->value('business_id');
        $netted = (int) (BoutiqueMoney::netted($bid, [(int) $item->id])[(int) $item->id]['quantity'] ?? 0);
        $after = (float) BoutiqueReturn::where('business_id', $bid)->where('order_item_id', $item->id)
            ->where('source', BoutiqueReturn::CREDIT_NOTE)->sum('quantity');

        return $netted + (int) round($after);
    }

    /**
     * حصّةُ الكمّيّة المُرجَعة من إجماليّ البند كما بِيع — تراكميًّا مع ما رُدّ منه بإشعاراتٍ قبل.
     *
     * فثلاثةُ أثلاثٍ تجمع البندَ بالبيسة، والأخيرُ يأخذ ما بقي منه بالضبط.
     */
    private static function grossOf(OrderItem $item, int $before, int $qty): float
    {
        $all = (float) $item->quantity;
        $total = (float) $item->total;
        $upTo = fn (float $cum) => abs($cum - $all) < 0.0005 ? round($total, 3) : round($total * $cum / max($all, 0.001), 3);

        return round($upTo($before + $qty) - $upTo($before), 3);
    }

    private static function liveDues(CustomerInvoice $invoice)
    {
        return BoutiqueComponentDue::where('business_id', $invoice->business_id)->whereNotNull('live_key')->whereNull('kept_reason');
    }
}
