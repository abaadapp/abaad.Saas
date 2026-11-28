<?php

namespace App\Support;

use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueReturn;
use App\Models\Business;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\Product;
use Illuminate\Validation\ValidationException;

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
 *   - **قطعةٌ منفردة لم تحملها ورقةٌ بعد:** تُردّ حتى يُخصم مرتجعُها من الورقة بالحاسبة
 *     الموحّدة (#272) — بلا خصمٍ هنا يبقى مستحقُّها كاملًا في الورقة القادمة.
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

        foreach ($pieces as $p) {
            if ($p['kind'] === 'standalone' && ! $p['settled']) {
                return ['pieces' => $pieces, 'refused' => __('«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — يُنتظر خصم مرتجعها من الورقة بالحساب الموحد، فلا تُرجَع بإشعار الآن.', ['d' => $line['description']])];
            }
        }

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

        foreach ($wanted as $w) {
            foreach ((array) ($w['pieces'] ?? []) as $p) {
                if ((int) ($p['back'] ?? 0) <= 0) {
                    continue;
                }
                if (! empty($p['due'])) {
                    $products[] = (int) BoutiqueComponentDue::where('business_id', $bid)->whereKey((int) $p['due'])->value('product_id');

                    continue;
                }
                $itemId = (int) CustomerInvoiceItem::where('customer_invoice_id', $invoice->id)
                    ->whereKey((int) ltrim((string) ($w['key'] ?? ''), 'i'))->value('order_item_id');
                $products[] = (int) OrderItem::whereKey($itemId)->value('product_id');
            }
        }

        $products = array_values(array_unique(array_filter($products)));
        sort($products);
        if ($products !== []) {
            Product::where('business_id', $bid)->whereIn('id', $products)->orderBy('id')->lockForUpdate()->get(['id']);
        }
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
            $item = OrderItem::whereKey((int) $row['order_item_id'])->firstOrFail();
            $order ??= Order::where('business_id', $invoice->business_id)->findOrFail($item->order_id);
            $reason = __('إشعار إرجاع :n — :d', ['n' => $note->number, 'd' => $row['description']]);

            foreach ($row['boutique'] as $p) {
                if ($p['kind'] === 'standalone') {
                    $qty = (int) $p['pieces'];
                    BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), $qty, self::grossOf($item, $qty, $note),
                        $reason, (int) $note->id, (int) $p['back'], (int) $p['damaged']);
                } else {
                    BoutiqueDues::returnPieces($order, (int) $p['due'], (int) $p['back'], $reason);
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
     * حصّةُ الكمّيّة المُرجَعة من إجماليّ البند كما بِيع — تراكميًّا مع ما رُدّ منه بإشعاراتٍ قبل.
     *
     * فثلاثةُ أثلاثٍ تجمع البندَ بالبيسة، والأخيرُ يأخذ ما بقي منه بالضبط.
     */
    private static function grossOf(OrderItem $item, int $qty, CustomerCreditNote $note): float
    {
        $all = (float) $item->quantity;
        $total = (float) $item->total;
        // والقسمةُ بالحال تحفظ المجموع (`BoutiqueReturns::split`) — فمجموعُ الكمّيّات ما رُدّ قبلُ
        $before = (float) BoutiqueReturn::where('business_id', $note->business_id)->where('order_item_id', $item->id)
            ->where('source', BoutiqueReturn::CREDIT_NOTE)->sum('quantity');
        $upTo = fn (float $cum) => abs($cum - $all) < 0.0005 ? round($total, 3) : round($total * $cum / max($all, 0.001), 3);

        return round($upTo($before + $qty) - $upTo($before), 3);
    }

    private static function liveDues(CustomerInvoice $invoice)
    {
        return BoutiqueComponentDue::where('business_id', $invoice->business_id)->whereNotNull('live_key')->whereNull('kept_reason');
    }
}
