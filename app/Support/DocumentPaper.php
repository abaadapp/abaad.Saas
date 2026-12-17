<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerDebitNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\GoodsReceiptNote;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SupplierInvoice;
use App\Support\Demo;
use App\Support\FlowerOrder;
use App\Support\Document\Snapshot;
use App\Support\Store\GiftCardProduct;
use App\Support\Store\GiftOrders;
use Illuminate\Database\Eloquent\Model;

/**
 * الورقة كما تُرسم — بيانُ المستند مفصولًا عن رسمه.
 *
 * والقالبُ الواحد يرسم الأنواع كلَّها: أمرُ شراءٍ وسندُ استلامٍ وسندُ نقلٍ
 * وسندُ تسليمٍ أوراقٌ واحدةُ الهيكل — ترويسةٌ فيها هويّة المتجر، وبطاقتا
 * طرفين، وجدولُ أصناف، وتوقيع. وأربعةُ ملفّاتِ رسمٍ لأربعتها تفترق عند أوّل
 * تعديل: يُصلَح سطرٌ في واحدةٍ ويبقى معطوبًا في ثلاث.
 *
 * والأرقامُ تُنسَّق هنا لا في القالب: صيغةُ المال قرارٌ واحد، وتكرارُها في
 * الرسم يجعل ورقةً تكتب ثلاث خانات وأخرى اثنتين للمبلغ نفسه.
 */
class DocumentPaper
{
    /**
     * عملةُ المستند — من متجرِه هو، لا من متجر من يقرأ.
     *
     * ورقةٌ تُرسم حيث لا جلسة: رابطٌ عامٌّ يفتحه زبونٌ لا حساب له، وطابورٌ
     * يعالج متجرين بالتتابع. فـ`Demo::baseCurrency` — وهي تقرأ متجر الداخل
     * — تُخرج فاتورةَ متجرٍ بعملة متجرٍ آخر.
     *
     * @return array<string, mixed>
     */
    private static function currency(mixed $businessId, ?Model $document = null): array
    {
        /*
         * وعملةُ الورقة من لقطتها إن كانت مختومة — لا من المتجر اليوم.
         *
         * تاجرٌ بدّل عملتَه من الريال إلى الدرهم كانت فواتيرُه القديمة
         * تُعاد طباعتُها بالدرهم: الرقمُ في القاعدة ١٢٫٥٠٠ ولم يتغيّر،
         * لكنّه أُعيد وسمُه بعملةٍ أخرى وفقد منزلة — فتقول الورقةُ إنّ
         * الزبون دفع اثني عشر درهمًا وهو دفع ريالًا ونصفًا.
         * انظر `Document\Snapshot`.
         */
        $snap = Snapshot::currency(Snapshot::of($document, (int) $businessId));

        return $snap !== [] ? $snap : Money::of((int) $businessId);
    }

    /**
     * مبلغٌ منسَّق بعملة صاحبه.
     *
     * وكان السطرُ هنا `number_format($value, 3).' '.__('ر.ع')` — ثلاثُ
     * منازلَ وريالٌ عمانيٌّ **مثبَّتان**. فتاجرٌ في دبي عملتُه الدرهم كانت
     * لوحتُه تكتب «5.25 د.إ» وفاتورتُه «5.250 ر.ع»: منزلةٌ زائدة وعملةُ
     * بلدٍ آخر، على الورقة التي يرسلها باسمه.
     *
     * @param  array<string, mixed>  $cur  وصفُ العملة من `currency()`
     */
    private static function money(mixed $value, array $cur): string
    {
        return Money::format((float) $value, $cur);
    }

    /** كميّةٌ بلا كسورٍ زائدة: «3» لا «3.000» */
    /**
     * بنودُ الطلب وإضافاتُها محمَّلةً دفعةً واحدة — لا سؤالَ لكلّ بند.
     *
     * `ItemAddons::of` تقرأ إضافاتِ كلّ بندٍ على حدة، فورقةٌ بأربعين بندًا
     * كانت تسأل القاعدةَ أربعين مرّة. والمقروءُ هو هو: العلاقةُ نفسُها،
     * محمَّلةً قبل الرسم بدل أن تُحمَّل في أثنائه. وطلبُ المعاينة الذي لا صفَّ
     * له (`sample`) يُترك كما هو.
     *
     * @return \Illuminate\Support\Collection<int, OrderItem>
     */
    private static function items(Order $order): \Illuminate\Support\Collection
    {
        $items = $order->items;

        if ($order->exists && $items instanceof \Illuminate\Database\Eloquent\Collection) {
            $items->loadMissing('addons');
        }

        return $items;
    }

    /**
     * إضافاتُ البند على الورقة — بقاعدة `ItemAddons` التي يطبع بها الشريط.
     *
     * كانت فاتورةُ A4 تكتب «باقة ورد 20.000» والمجموعَ الفرعيّ «22.000»،
     * ولا سطرَ يقول من أين الفرق: الإضافةُ مجبيّةٌ ولا اسمَ لها على الورقة.
     * والشريطُ الحراريّ يسمّيها منذ `ItemAddons` — فتفترق ورقتان في بيعٍ واحد.
     *
     * فالقاعدةُ واحدة: المجبيّةُ فوق الثمن سطورٌ بمالها (`priced`)، ولقطاتٌ لا
     * تطابق ما جُبي سطرٌ واحدٌ بما جُبي (`bundled`)، وما داخل الثمن يُسمّى بلا
     * مال (`included`). ومبلغُ البند يبقى ثمنَه وحده، فتجمع أسطرُه إلى ما دُفع
     * فيه — لا يُكتب المالُ مرّتين. ولا يبلغ الورقةَ من اللقطة إلّا الاسمُ
     * والكميّةُ والثمن: لا تكلفة، ولا رفّ، ولا ما للبوتيك.
     *
     * @return array{mode: string, rows: list<array{name: string, qty: string, unit: string, total: string}>, names: string, total: string}
     */
    private static function addons(OrderItem $item, array $cur): array
    {
        $x = ItemAddons::of($item);

        return [
            'mode' => $x['mode'],
            'rows' => array_map(fn (array $r) => [
                'name' => $r['name'],
                'qty' => self::qty($r['qty']),
                'unit' => self::money($r['unit'], $cur),
                'total' => self::money($r['total'], $cur),
            ], $x['rows']),
            'names' => $x['names'],
            'total' => self::money($x['total'], $cur),
        ];
    }

    public static function qty(mixed $value): string
    {
        $n = (float) $value;

        return $n == (int) $n ? (string) (int) $n : rtrim(rtrim(number_format($n, 3, '.', ''), '0'), '.');
    }

    /**
     * فاتورةُ البيع ورقةً — أكملُ ما يُطبع في النظام.
     *
     * ═══ وحقولُ السداد تُقرأ من الدفتر لا من عمودٍ في `orders` ═══
     *
     * «المسدَّد» و«الباقي» و«تاريخ الاستحقاق» و«شروط الدفع» ليست أعمدةً في
     * `orders`، ولا يجوز أن تكون:
     *
     *  • البيعُ الآجل في نقطة البيع **يُصدر فاتورةَ عميلٍ فعلًا**
     *    (`CustomerInvoices::fromOrder`)، وهي التي تحمل الاستحقاقَ والشروط.
     *  • و«المسدَّد» ليس عمودًا هناك أيضًا: `CustomerInvoice::paidTotal()`
     *    يجمعه من `customer_payment_allocations` — أي من الدفتر نفسِه.
     *
     * فعمودٌ ثانٍ في `orders` يحمل ما دُفع يعني مصدرين للرقم نفسه: كلُّ
     * تحصيلٍ وكلُّ إلغاءٍ وكلُّ إشعارٍ دائن يجب أن يكتب في الاثنين، ونسيانُ
     * أحدها مرّةً واحدة يُخرج ورقةً تقول «الباقي صفر» ودفترًا يقول غير ذلك.
     * وهو الصنفُ الذي لا يُكتشف إلّا عند مراجعةٍ خارجيّة.
     *
     * والبيعُ النقديّ لا استحقاقَ له أصلًا: دُفع عند الصندوق، فلا تُطبع له
     * سطورُ سدادٍ فارغة — انظر `payment()`.
     *
     * @return array<string, mixed>
     */
    public static function forSale(Order $order, array $extra = []): array
    {
        $notesOn = NotesAndEdits::on((int) $order->business_id);

        $cur = self::currency($order->business_id, $order);
        $pay = self::payment($order);

        $vatBase = (float) $order->subtotal - (float) $order->discount;
        $vatRate = $vatBase > 0 ? round((float) $order->tax / $vatBase * 100, 2) : 0.0;

        $totals = [['label' => 'المجموع الفرعي', 'value' => self::money($order->subtotal, $cur)]];

        // وخصمُ النقاط سطرٌ وحده بعدده — والسطران مجموعُهما خصمُ البيعة (`Order::loyaltyDiscount`)
        $loyalty = $order->loyaltyDiscount();
        if (round((float) $order->discount - $loyalty, 3) > 0) {
            $totals[] = ['label' => 'الخصم', 'value' => '− '.self::money((float) $order->discount - $loyalty, $cur)];
        }
        if ($loyalty > 0) {
            $totals[] = ['label' => 'خصم نقاط الولاء', 'value' => '− '.self::money($loyalty, $cur), 'hint' => (int) $order->redeemed_points.' '.__('نقطة')];
        }

        /*
         * والنسبةُ مطبوعةٌ مع القيمة، ومقروءةٌ من الفعل لا من الإعلان.
         *
         * فاتورةٌ تقول «الضريبة ١٫٢٥٠» ولا تقول على أيّ نسبةٍ حُسبت لا
         * تُراجَع. ونسبةٌ معلنةٌ تخالف المحتسبة فاتورةٌ تقول ما لا تفعل.
         */
        if ((float) $order->tax > 0) {
            $totals[] = [
                'label' => 'ضريبة القيمة المضافة',
                'hint' => $vatRate > 0 ? '('.rtrim(rtrim(number_format($vatRate, 2, '.', ''), '0'), '.').'%)' : null,
                'value' => self::money($order->tax, $cur),
            ];
        }

        if ((float) $order->delivery_fee > 0) {
            $totals[] = ['label' => 'رسوم التوصيل', 'value' => self::money($order->delivery_fee, $cur)];
        }

        $totals[] = ['label' => 'الإجمالي', 'value' => self::money($order->total, $cur), 'grand' => true];

        /* ولا سطرَ سدادٍ على بيعةٍ دُفعت كاملةً عند الصندوق: صفرٌ لا يُطبع */
        if ($pay['partial']) {
            $totals[] = ['label' => 'المسدَّد', 'value' => self::money($pay['paid'], $cur)];
            $totals[] = ['label' => 'الباقي', 'value' => self::money($pay['outstanding'], $cur), 'due' => true];
        }

        return [
            'title' => $extra['title'] ?? __('فاتورة'),
            'number' => $order->number,
            /*
             * والحالةُ تُختم على الورقة — و«مكتمل» وحدها لا تُختم.
             *
             * فاتورةٌ ملغاةٌ تخرج من الدرج بعد شهرٍ فلا شيءَ عليها يقول
             * إنّها أُلغيت. و«مكتمل» هي الحالُ الطبيعيّ لكلّ فاتورةٍ في
             * الدرج: ختمُها على كلّ ورقةٍ ضجيجٌ لا خبر.
             */
            'status' => in_array((string) $order->status, ['مكتمل', ''], true) ? '' : (string) $order->status,
            'date' => optional($order->ordered_at)->format('Y-m-d H:i'),
            'branch' => $order->branch,
            'employee' => $order->employee_name,
            'meta' => array_values(array_filter([
                ['label' => 'وسيلة الدفع', 'value' => __((string) ($order->payment_method ?: 'نقدي'))],
                ['label' => 'شروط الدفع', 'value' => $pay['terms']],
                ['label' => 'تاريخ الاستحقاق', 'value' => $pay['due_at']],
                /*
                 * ═══ وأساسيّاتُ الطلب على ورقته ═══
                 *
                 * الفاتورةُ كانت تحمل الرقمَ والتاريخَ والأصنافَ والمجموع —
                 * وتسكت عن **ما طُلب**: أتوصيلٌ هو أم استلام، ومتى، وإلى من.
                 * فمن يحملها لا يعرف من قراءتها ما اتُّفق عليه، ويعود يسأل
                 * صاحبَ المحلّ بالهاتف عمّا كان يجب أن يكون مكتوبًا.
                 *
                 * وكلُّها تُرشَّح: بيعةُ صندوقٍ بلا موعدٍ ولا مستلِم لا تطبع
                 * سطورًا فارغة — ورقةٌ فيها حقولٌ خاوية تُقرأ نموذجًا لم يُملأ.
                 */
                ['label' => 'نوع التسليم', 'value' => match ((string) $order->fulfillment_type) {
                    FlowerOrder::DELIVERY => __('توصيل'),
                    FlowerOrder::PICKUP => __('استلام من المحل'),
                    default => '',
                }],
                ['label' => 'موعد التسليم', 'value' => optional($order->scheduled_for)->format('Y-m-d H:i') ?: ''],
                // باسمها لا بمفتاحها (`birthday`)، و«أخرى» بنصّها — `GiftOrders::occasionLabel`
                ['label' => 'المناسبة', 'value' => (string) (GiftOrders::occasionLabel($order) ?? '')],
            ], fn (array $r) => filled($r['value']))),
            'parties' => array_values(array_filter([
                [
                    'cap' => 'العميل',
                    'lines' => array_values(array_filter([
                        // اسمُ العميل كما كُتب، بأيّ لغةٍ كانت الورقة — انظر Customers::asEntered
                        $order->customer_name ?: __('عميل نقدي'),
                        /*
                         * ═══ ورقمُه هو — لا رقمُ من يستلم ═══
                         *
                         * كان هذا السطرُ `recipient_phone`: **هاتفَ المستلِم**
                         * تحت عنوان «العميل». وفي طلب هديّةٍ هما شخصان دائمًا
                         * — فتخرج الورقةُ باسم مريم ورقمِ من أُرسلت إليه.
                         *
                         * ومن يتّصل بالرقم ليسأل عن فاتورةٍ يقع على المهدى
                         * إليه، فيكشف له هديّةً لم تصله بعد.
                         *
                         * فصار رقمُ العميل من بطاقته، والمستلِمُ في طرفه أدناه.
                         */
                        self::customerPhone($order),
                        filled($extra['customerTax'] ?? null)
                            ? __('الرقم الضريبي').': '.$extra['customerTax']
                            : null,
                    ])),
                ],
                /*
                 * ═══ والمستلِمُ اسمًا وعنوانًا — بلا هاتف ═══
                 *
                 * الفاتورةُ ورقةُ المشتري: هو صاحبُها ودافعُها، وتُرسَل إليه
                 * وتُفتح من رابطها العامّ. ورقمُ المستلِم عليها رقمُ شخصٍ آخر
                 * في يد من لم يُعطه إيّاه. والسائقُ يقرؤه من شاشة التجهيز.
                 *
                 * ولا «بانتظار التواصل مع المستلم» هنا: سيرُ العمل الداخليّ
                 * لا يُطبع، والعنوانُ الفارغ لا سطرَ له.
                 */
                [
                    'cap' => 'المستلِم',
                    'lines' => array_values(array_filter([
                        $order->recipient_name ?: null,
                        $order->delivery_address ?: null,
                    ])),
                ],
            ], fn (array $p) => count(array_filter($p['lines'])) > 0)),
            'items' => self::items($order)->map(fn ($i) => [
                'name' => $i->name,
                // ورسالةُ كرت الهدية لا تُطبع تحت بندها — `GiftCardProduct::paperNote`
                'note' => GiftCardProduct::paperNote($i, $order),
                /*
                 * وملاحظةُ المنتج تُسمّى باسمها لمتجرٍ فُتحت له الميزة
                 * (`NotesAndEdits`) — فلا تُقرأ ملاحظةً عامّة. وسواه كما كان.
                 */
                'note_cap' => $notesOn ? 'ملاحظة المنتج' : null,
                /*
                 * وخياراتُ الطلب المخصَّص تحت اسمه.
                 *
                 * بندٌ مخصَّص اسمُه اسمُ القالب — «باقة» — وسعرُه. وما سُئل
                 * عنه الزبون ودُوِّن (اللون، المقاس، اسم المهدى إليه) كان
                 * يبقى في القاعدة ولا يبلغ ورقتَه.
                 *
                 * والداخليُّ منها لا يُطبع — انظر `CustomArrangement::paperLines`،
                 * وهي القارئُ نفسُه الذي يقرأ للشريط الحراريّ.
                 */
                'custom' => $i->isCustom() ? CustomArrangement::paperLines($i->custom_details) : [],
                'qty' => self::qty($i->quantity),
                'unit' => self::money($i->price, $cur),
                'total' => self::money($i->total ?: $i->price * $i->quantity, $cur),
                'addons' => self::addons($i, $cur),
            ])->all(),
            'totals' => $totals,
            'notes' => (string) ($order->notes ?: ''),
            /*
             * وملاحظاتُ الطلب كما كتبها العميل — قسمٌ مستقلٌّ باسمه، لمتجرٍ
             * فُتحت له الميزة. والداخليّةُ لا تبلغ الورقةَ أبدًا: ليست هنا.
             */
            'order_notes' => $notesOn ? (string) ($order->notes ?: '') : '',
        ];
    }

    /**
     * هاتفُ العميل من بطاقته — لا من سطرٍ على الطلب.
     *
     * فالطلبُ لا يحمل عمودَ هاتفٍ للمشتري أصلًا: ما فيه `recipient_phone`
     * وهو لمن يستلم. والرقمُ يُقرأ من `customers` عبر `customer_id`.
     *
     * وبيعةُ صندوقٍ بلا عميلٍ مسجَّل تردّ `null` فلا يُطبع سطر — و«عميل
     * نقدي» لا هاتفَ له يُكتب.
     *
     * وطلبٌ لم يُحفظ (معاينةُ محرّر القوالب) لا يُستعلَم عنه: `customer_id`
     * فيه فارغٌ فلا يقع استعلام.
     */
    private static function customerPhone(Order $order): ?string
    {
        if (! $order->customer_id) {
            return null;
        }

        return optional(Customer::find($order->customer_id))->phone ?: null;
    }

    /**
     * حالُ سداد بيعةٍ — من فاتورتها إن صدرت، وإلّا فهي مدفوعة.
     *
     * والفاتورةُ تُقرأ عبر العلاقة القائمة (`Order::customerInvoices`) لا
     * باستعلامٍ يُكتب هنا: هي التي تعرف أن الملغاةَ لا تُحتسب.
     *
     * @return array{paid: float, outstanding: float, partial: bool, terms: string, due_at: string}
     */
    private static function payment(Order $order): array
    {
        /*
         * وطلبٌ لم يُحفظ لا يُستعلَم عنه.
         *
         * معاينةُ المحرّر ترسم طلبًا مُخترعًا بلا مفتاح، واستعلامُ علاقته
         * يخرج بـ`order_id is null` — فيردّ صفًّا عشوائيًّا أو يسقط. وهو
         * لا يملك فاتورةً بحال: نقديٌّ حتى يُثبت غيرَ ذلك.
         */
        $invoice = ! $order->exists ? null : ($order->relationLoaded('customerInvoices')
            ? $order->customerInvoices->firstWhere('status', '!=', CustomerInvoice::CANCELLED)
            : $order->customerInvoices()->where('status', '!=', CustomerInvoice::CANCELLED)->first());

        if ($invoice === null) {
            /* بيعةٌ نقديّة: دُفعت عند الصندوق، ولا سطرَ سدادٍ يُطبع لها */
            return [
                'paid' => (float) $order->total,
                'outstanding' => 0.0,
                'partial' => false,
                'terms' => '',
                'due_at' => '',
            ];
        }

        $paid = $invoice->paidTotal();
        $outstanding = $invoice->outstanding();

        return [
            'paid' => $paid,
            'outstanding' => $outstanding,
            /* والسطرُ يُطبع حين يبقى شيء — أو حين سُدِّد بعضُه فيُعرف كم */
            'partial' => $outstanding > 0 || ($paid > 0 && $paid < (float) $invoice->total),
            'terms' => self::terms($invoice->payment_terms_days),
            'due_at' => optional($invoice->due_at)->format('Y-m-d') ?: '',
        ];
    }

    /**
     * سندُ تسليمٍ لطلب — من الطلب لا من جدول `delivery_notes`.
     *
     * ذاك جدولٌ لا يكتب فيه شيءٌ في النظام كلّه: نموذجٌ وهجرةٌ بلا متحكّم ولا
     * شاشة. وورقةٌ تُرسم منه تخرج فارغةً أبدًا.
     */
    public static function forDelivery(Order $order): array
    {
        $cur = self::currency($order->business_id, $order);

        return [
            'title' => __('سند تسليم'),
            'number' => $order->number,
            'date' => optional($order->ordered_at)->format('Y-m-d H:i'),
            'branch' => $order->branch,
            'employee' => $order->employee_name,
            /*
             * والمستلِم قبل المشتري: الورقة تمشي مع الشحنة، والسائق يقرأ إلى
             * من يُسلّم لا من دفع. وطلبُ هديّةٍ يفترق فيه الاثنان دائمًا.
             */
            'parties' => [
                [
                    'cap' => 'المستلِم',
                    'lines' => array_values(array_filter([
                        $order->recipient_name ?: ($order->customer_name ?: __('عميل نقدي')),
                        $order->recipient_phone ?: null,
                        $order->delivery_address ?: null,
                        $order->delivery_notes ?: null,
                    ])),
                ],
            ],
            'items' => self::items($order)->map(fn ($i) => [
                'name' => $i->name,
                'qty' => self::qty($i->quantity),
                'unit' => self::money($i->price, $cur),
                'total' => self::money($i->total ?: $i->price * $i->quantity, $cur),
                'addons' => self::addons($i, $cur),
            ])->all(),
            'totals' => [
                ['label' => 'الإجمالي', 'value' => self::money($order->total, $cur), 'grand' => true],
            ],
            'notes' => (string) ($order->delivery_notes ?: $order->notes ?: ''),
        ];
    }

    /**
     * أمرُ شراءٍ ورقةً — وهي ما يقرؤه المورّد ليجهّز الشحنة.
     *
     * ═══ وما زِيد عليها ═══
     *
     * كانت تحمل الرقمَ والتاريخَ واسمَ المورّد وسطرَ إجماليٍّ واحد. وثلاثةٌ
     * يسألها المورّدُ هاتفيًّا حين لا يجدها: **متى يريدها**، و**كيف يُسدَّد**،
     * و**ممّ تكوّن الإجمالي**. فمن يجهّز الشحنة لا يعرف موعدَ الوصول
     * المطلوب، ومن يُصدر السند لا يعرف مدّة السداد المتّفق عليها، ومن يراجع
     * المبلغ لا يرى الخصمَ ولا الشحنَ ولا الضريبة — يرى مجموعًا لا يُطابقه
     * بجدوله.
     *
     * ═══ ولا شيءَ يُطبع فارغًا ═══
     *
     * السطورُ تُرشَّح: أمرٌ بلا خصمٍ لا يطبع «الخصم: 0.000»، وبلا شحنٍ كذلك.
     * وورقةٌ فيها أصفارٌ تُقرأ نموذجًا لم يُملأ.
     *
     * ═══ ولا ملاحظاتٍ داخليّة ═══
     *
     * `internal_notes` عمودٌ آخر لا يبلغ ورقةَ المورّد بحال — ولا سطرَ هنا
     * يقرؤه. وما لا يُرسَل لا يُطبع.
     */
    public static function forPurchase(PurchaseOrder $po): array
    {
        $cur = self::currency($po->business_id, $po);

        $meta = array_values(array_filter([
            [
                'label' => 'تاريخ الاستلام المتوقع',
                'value' => optional($po->expected_delivery_at)->format('Y-m-d'),
            ],
            [
                'label' => 'شروط الدفع',
                'value' => self::terms($po->payment_terms_days),
            ],
            [
                'label' => 'طريقة الدفع',
                'value' => PurchaseOrders::methodLabel($po->payment_method),
            ],
            [
                'label' => 'مرجع المورّد',
                'value' => (string) ($po->supplier_reference ?? ''),
            ],
            /*
             * وحالُ الأمر حقلٌ مسمّى لا كلمةٌ عائمة.
             *
             * المورّدُ الذي يفتح الورقة يحتاج أن يعرف: أهي مسوّدةٌ أُرسلت
             * سهوًا، أم أمرٌ قائم، أم أمرٌ استُلمت بضاعتُه؟ وكلمةٌ ملوّنةٌ
             * تحت المبلغ بلا تسمية تُقرأ زينة. فتُكتب باسمها في عمود
             * الحقول حيث يبحث عنها — انظر المواصفة §أمر الشراء.
             */
            [
                'label' => 'الحالة',
                'value' => (string) $po->status,
            ],
        ], fn (array $r) => filled($r['value'])));

        /*
         * وتفصيلُ المبلغ — ما وقع منه فقط.
         *
         * `items_subtotal` قيمةُ الأصناف قبل الخصم والشحن والضريبة، وهي ما
         * يُطابقه المورّدُ بجدول أسعاره. ومجموعٌ وحده لا يُطابَق بشيء.
         */
        $totals = [['label' => 'المجموع الفرعي', 'value' => self::money($po->items_subtotal, $cur)]];

        if ((float) $po->supplier_discount > 0) {
            $totals[] = ['label' => 'الخصم', 'value' => self::money($po->supplier_discount, $cur)];
        }
        if ((float) $po->shipping_cost > 0) {
            $totals[] = ['label' => 'الشحن', 'value' => self::money($po->shipping_cost, $cur)];
        }
        if ((float) $po->tax > 0) {
            $totals[] = ['label' => 'الضريبة', 'value' => self::money($po->tax, $cur)];
        }

        $totals[] = ['label' => 'الإجمالي', 'value' => self::money($po->total, $cur), 'grand' => true];

        return [
            'title' => __('أمر شراء'),
            /* ورقمٌ لم يُقطع بعدُ يُقال «مسودّة» — لا سطرٌ ينتهي عند فراغ */
            'number' => $po->number ?: __('مسودة'),
            /*
             * والحالةُ من حقل الجدول نفسِه لا من اشتقاقٍ في القالب.
             *
             * ورقةُ أمرٍ ملغيٍّ تُطبع وتُرسل إلى المورّد فيجهّز شحنةً لا
             * أحدَ ينتظرها. فتُختم الورقةُ بحالتها — انظر `partials/stamp`.
             * والقيمةُ نصُّ `status` كما هو في النموذج: «مسودة» أو «مُرسل»
             * أو «مستلم» — لا قائمةٌ ثانيةٌ هنا تفترق عنها.
             */
            'status' => (string) $po->status,
            'date' => optional($po->ordered_at)->format('Y-m-d'),
            'meta' => $meta,
            'branch' => null,
            'employee' => null,
            'parties' => [
                [
                    'cap' => 'المورّد',
                    'lines' => array_values(array_filter([
                        $po->supplier_name ?: optional($po->supplier)->name,
                        optional($po->supplier)->phone,
                        optional($po->supplier)->email,
                    ])),
                ],
            ],
            /*
             * ووحدةُ الشراء سطرُ وصفٍ تحت اسم الصنف.
             *
             * «باقة همس الربيع» وحدَها تقول ما يُطلب ولا تقول **كيف**
             * يُشحن. و`purchase_unit` و`units_per_purchase_unit` في صفّ
             * البند أصلًا — يكتبهما التاجرُ عند إنشاء الأمر ولا يراهما
             * المورّدُ على الورقة التي تصله. فيُطبعان حيث يُقرآن:
             * «كرتون × 12» تحت الاسم، بحبرٍ أخفّ.
             */
            'items' => $po->items->map(fn ($i) => [
                'name' => $i->name,
                'note' => self::packing($i->purchase_unit, $i->units_per_purchase_unit),
                'qty' => self::qty($i->quantity),
                'unit' => self::money($i->cost, $cur),
                'total' => self::money($i->cost * $i->quantity, $cur),
            ])->all(),
            'totals' => $totals,
            'notes' => (string) ($po->notes ?? ''),
        ];
    }

    /**
     * وحدةُ الشراء نصًّا — «كرتون» أو «كرتون × ١٢».
     *
     * ولا تُطبع «× ١» : معاملٌ واحدٌ يعني أنّ الوحدة هي الحبّة، والضربُ
     * فيه سطرٌ يشغل مكانًا ولا يقول شيئًا.
     */
    private static function packing(?string $unit, mixed $per): string
    {
        $unit = trim((string) $unit);
        $per = (float) $per;

        if ($unit === '') {
            return '';
        }

        return $per > 1 ? $unit.' × '.self::qty($per) : $unit;
    }

    /**
     * شروطُ السداد نصًّا — «مستحق فورًا» أو «صافي ٣٠ يومًا».
     *
     * و«فورًا» تُقال صراحةً: صفرٌ مطبوعًا «0 يومًا» يُقرأ حقلًا لم يُملأ.
     * وهي الصيغةُ نفسُها في فاتورة العميل — لا صيغتان لشيءٍ واحد.
     */
    private static function terms(mixed $days): string
    {
        if ($days === null || $days === '') {
            return '';
        }

        return (int) $days === 0
            ? __('مستحق فورًا')
            : __('صافي :n يومًا', ['n' => (int) $days]);
    }

    public static function forGrn(GoodsReceiptNote $grn): array
    {
        $cur = self::currency($grn->business_id, $grn);

        return [
            'title' => __('سند استلام بضاعة'),
            'number' => $grn->number,
            /* وحالةُ السند تُختم عليه: «بانتظار الاعتماد» ورقةٌ لا تُصرف بها بضاعة */
            'status' => (string) $grn->status,
            'date' => optional($grn->received_at)->format('Y-m-d'),
            'branch' => optional($grn->branch)->name,
            'employee' => $grn->receiver,
            'parties' => [
                [
                    'cap' => 'المورّد',
                    'lines' => array_values(array_filter([
                        optional($grn->supplier)->name,
                        optional($grn->purchaseOrder)->number
                            ? __('أمر الشراء').': '.$grn->purchaseOrder->number
                            : null,
                    ])),
                ],
            ],
            'items' => $grn->items->map(fn ($i) => [
                'name' => $i->name,
                'qty' => self::qty($i->quantity),
                'unit' => self::money($i->cost, $cur),
                'total' => self::money($i->cost * $i->quantity, $cur),
            ])->all(),
            'totals' => [
                [
                    'label' => 'الإجمالي',
                    'value' => self::money($grn->items->sum(fn ($i) => $i->cost * $i->quantity), $cur),
                    'grand' => true,
                ],
            ],
            'notes' => (string) ($grn->notes ?? ''),
        ];
    }

    /**
     * ورقةٌ بمثالٍ من بضاعة المتجر نفسه — للمعاينة في المحرّر.
     *
     * وبأسماء أصنافه لا بـ«صنف ١» و«صنف ٢»: التاجر يحكم على الورقة بما يراه
     * فيها، وسطرٌ باسمٍ حقيقيّ يُظهر له طولَ السطر واصطفافَ العمود كما سيكون.
     */
    /**
     * فاتورةُ المورّد — سندُ التزامٍ لا ورقةُ بضاعة.
     *
     * ═══ ولمَ لا جدولَ أصنافٍ فيها ═══
     *
     * `supplier_invoices` صفٌّ بلا بنود: مبلغٌ وضريبةٌ ومرجعُ المورّد وتاريخٌ
     * واستحقاق. والبضاعةُ نفسُها في أمر الشراء وسندات الاستلام، ولكلٍّ ورقتُه.
     *
     * وجرّ بنودِ أمر الشراء إلى هنا يخرج ورقةً كاذبة: المطابقةُ قد تقول إنّ
     * الإجماليّين مختلفان — وهو سببُ وجود `SupplierInvoices::match` أصلًا —
     * فتُطبع أصنافٌ بمجموعٍ لا يساوي إجماليَّ الورقة التي هي عليها.
     *
     * فما تحمله هذه الورقة ما في الصفّ: الطرفان، والتواريخ، والمرجع، وأمرُ
     * الشراء الذي تقابله، والمبالغ.
     */
    public static function forSupplierInvoice(SupplierInvoice $invoice): array
    {
        $cur = self::currency($invoice->business_id, $invoice);
        $outstanding = $invoice->outstanding();

        $totals = [['label' => 'المجموع الفرعي', 'value' => self::money($invoice->subtotal, $cur)]];

        if ((float) $invoice->tax > 0) {
            $totals[] = ['label' => 'الضريبة', 'value' => self::money($invoice->tax, $cur)];
        }

        $totals[] = ['label' => 'الإجمالي', 'value' => self::money($invoice->total, $cur), 'grand' => true];

        if ((float) $invoice->paid > 0 || $outstanding > 0) {
            $totals[] = ['label' => 'المسدَّد', 'value' => self::money($invoice->paid, $cur)];
            /*
             * و«الباقي» يُطبع دائمًا، ولا يكون **الرقمَ الأهمّ** إلّا إن بقي.
             *
             * فاتورةٌ سُدِّدت كاملةً باقيها صفر — وصفرٌ بمقاس العنوان في صدر
             * الورقة يُقرأ خبرًا، وليس بخبر. فيعود الرقمُ الأهمّ إجماليَّها،
             * ويبقى الصفرُ في سلّم المجاميع حيث يُقرأ إقرارًا بالسداد.
             */
            $totals[] = ['label' => 'الباقي', 'value' => self::money($outstanding, $cur), 'due' => $outstanding > 0];
        }

        return [
            'title' => __('فاتورة مورّد'),
            'number' => (string) $invoice->supplier_ref,
            /* والختمُ حالُ الاعتماد: هي دورةُ حياة المستند. والسدادُ في المجاميع */
            'status' => (string) ($invoice->approval_status ?: ''),
            'date' => optional($invoice->issued_at)->format('Y-m-d'),
            'branch' => null,
            'employee' => null,
            'meta' => array_values(array_filter([
                ['label' => 'تاريخ الإصدار', 'value' => optional($invoice->issued_at)->format('Y-m-d')],
                ['label' => 'تاريخ الاستحقاق', 'value' => optional($invoice->due_at)->format('Y-m-d')],
                ['label' => 'أمر الشراء', 'value' => (string) (optional($invoice->purchaseOrder)->number ?? '')],
                ['label' => 'حالة السداد', 'value' => (string) ($invoice->status ?: '')],
            ], fn (array $r) => filled($r['value']))),
            'parties' => [[
                'cap' => 'المورّد',
                'lines' => array_values(array_filter([
                    optional($invoice->supplier)->name,
                    optional($invoice->supplier)->phone,
                    optional($invoice->supplier)->email,
                ])),
            ]],
            'items' => [],
            'totals' => $totals,
            'notes' => (string) ($invoice->notes ?? ''),
        ];
    }

    /**
     * إشعارٌ دائن — يُنقص ذمّةَ العميل ولا يُعيد كتابة الفاتورة.
     *
     * و`amount` مبلغٌ شاملٌ للضريبة و`tax_amount` نصيبُها منه — انظر
     * `CustomerInvoices::creditNote`. فالصافي فرقُهما، ولا يُعاد حسابُ شيء
     * هنا: الورقةُ تعرض ما في الصفّ.
     *
     * وبياناتُ العميل من الفاتورة الأصليّة: الإشعارُ لا يحملها، وهو معلَّقٌ
     * بها دائمًا (`customer_invoice_id` غيرُ قابلٍ للفراغ).
     */
    public static function forCreditNote(CustomerCreditNote $note): array
    {
        return self::forNote($note, __('إشعار دائن'), 'credit');
    }

    /**
     * إشعارٌ مدين — يزيد ذمّةَ العميل ولا يُعيد كتابة الفاتورة (م٥٠ من اللائحة).
     *
     * ورقةُ الإشعار الدائن نفسُها بعنوانه: رقمٌ وتاريخٌ وفاتورةٌ أصليّة، وبنودُ
     * ما زاد وضريبتُه، وسببُه.
     */
    public static function forDebitNote(CustomerDebitNote $note): array
    {
        return self::forNote($note, __('إشعار مدين'), 'debit');
    }

    /**
     * ورقةُ مستند التصحيح — بنودُه حين وُلد من تصحيح، ومبلغُه وحده حين كُتب بيد.
     *
     * والبندُ يقول ما تغيّر فيه («الكمية ٢ ← ٣»، «السعر ٥٠ ← ٤٥») ومبلغَ الفرق
     * وضريبتَه: ما يُراجَع به المستندُ مقابل الفاتورة التي في يد العميل (م١٥٥:
     * يشير إلى الفاتورة وإلى الضريبة المعدَّلة).
     */
    private static function forNote(CustomerCreditNote|CustomerDebitNote $note, string $title, string $kind): array
    {
        $invoice = $note->invoice;
        $cur = self::currency($note->business_id, $note);

        $net = round((float) $note->amount - (float) $note->tax_amount, 3);

        $totals = [['label' => 'المجموع الفرعي', 'value' => self::money($net, $cur)]];

        if ((float) $note->tax_amount > 0) {
            $totals[] = ['label' => 'ضريبة القيمة المضافة', 'value' => self::money($note->tax_amount, $cur)];
        }

        $totals[] = ['label' => $kind === 'debit' ? 'إجمالي الإشعار المدين' : 'إجمالي الإشعار', 'value' => self::money($note->amount, $cur), 'grand' => true];

        $basis = $note->basis ? __(CustomerInvoiceEdits::BASIS_LABELS[$note->basis] ?? $note->basis) : null;
        /*
         * وسطرا «تاريخ الفاتورة الأصلية» و«أساس التصحيح» لمستندات التصحيح حين تُعرض
         * (`CustomerInvoiceEdits::correctionsShown`) — والإشعارُ اليدويُّ والسياسةُ مطفأة ورقتُه ورقةُ main.
         */
        $corrections = $kind === 'debit' || ($invoice !== null && CustomerInvoiceEdits::correctionsShown($invoice));

        return [
            'title' => $title,
            'kind' => $kind,
            'number' => (string) $note->number,
            'status' => '',
            'date' => optional($note->issued_at)->format('Y-m-d'),
            'branch' => null,
            'employee' => null,
            /*
             * والسببُ ليس في الشريط.
             *
             * خلايا الشريط سطرٌ واحدٌ قصير — تاريخٌ أو رقم. وسببُ الإشعار
             * جملةٌ يكتبها بشر («رُدّت ثلاثُ باقاتٍ لتلفها عند التسليم»)،
             * فتُقصّ في خليّةٍ بعرض خمسة سنتيمترات أو تُقرأ مرّتين: هنا وفي
             * لوحة الملاحظات تحتها. ومكانُها اللوحة.
             */
            'meta' => array_values(array_filter([
                ['label' => 'الفاتورة الأصلية', 'value' => (string) (optional($invoice)->number ?? '')],
                ['label' => 'تاريخ الفاتورة الأصلية', 'value' => $corrections ? (string) (optional(optional($invoice)->issued_at)->format('Y-m-d') ?? '') : ''],
                ['label' => $kind === 'debit' ? 'تاريخ الإشعار المدين' : 'تاريخ الإشعار', 'value' => optional($note->issued_at)->format('Y-m-d')],
                ['label' => 'أساس التصحيح', 'value' => $corrections ? (string) ($basis ?? '') : ''],
                // وإشعارٌ سُمّي عن طلبٍ يقول نوعَه وطلبَه (خصم / تصحيح / إرجاع / إلغاء الطلب) — وبلا طلبٍ ورقتُه ورقةُ main حرفًا
                ['label' => 'نوع الإشعار', 'value' => $note instanceof CustomerCreditNote ? self::orderKind($note) : ''],
            ], fn (array $r) => filled($r['value']))),
            'parties' => [[
                'cap' => 'العميل',
                'lines' => array_values(array_filter([
                    optional($invoice)->customer_name,
                    filled(optional($invoice)->customer_tax_number)
                        ? __('الرقم الضريبي').': '.$invoice->customer_tax_number
                        : null,
                    optional($invoice)->customer_address,
                ])),
            ]],
            'items' => collect($note->items ?? [])->map(fn (array $l) => [
                'name' => (string) ($l['description'] ?? ''),
                'note' => self::noteChange($l, $cur),
                'qty' => self::qty(abs((float) ($l['quantity_after'] ?? 0) - (float) ($l['quantity_before'] ?? 0)) ?: (float) ($l['quantity_after'] ?? $l['quantity_before'] ?? 0)),
                'unit' => self::money((float) ($l['taxable'] ?? 0), $cur),
                'total' => self::money((float) ($l['total'] ?? 0), $cur),
            ])->values()->all(),
            'totals' => $totals,
            'notes' => (string) ($note->reason ?? ''),
        ];
    }

    /** نوعُ إشعارٍ سُمّي عن طلب — أو فراغٌ لما لا طلبَ له */
    private static function orderKind(CustomerCreditNote $note): string
    {
        $orderId = $note->source === CustomerInvoices::NOTE_ORDER_CANCELLED
            ? $note->order_id
            : \Illuminate\Support\Facades\DB::table('customer_credit_note_orders')->where('customer_credit_note_id', $note->id)->value('order_id');
        if (! $orderId) {
            return '';
        }
        $number = (string) \App\Models\Order::where('business_id', $note->business_id)->whereKey($orderId)->value('number');
        if ($number === '') {
            return '';
        }

        return match (true) {
            $note->source === CustomerInvoices::NOTE_ORDER_CANCELLED => __('إلغاء الطلب :order', ['order' => $number]),
            $note->basis === CustomerCreditNote::DISCOUNT => __('خصم على بنود الطلب :order', ['order' => $number]),
            $note->basis === CustomerCreditNote::ERROR => __('تصحيح على بنود الطلب :order', ['order' => $number]),
            default => __('إرجاع من الطلب :order', ['order' => $number]),
        };
    }

    /** ما تغيّر في البند كما يُقرأ تحت اسمه — والضريبةُ بنسبتها ومبلغها */
    private static function noteChange(array $line, array $cur): string
    {
        $parts = [];
        $change = $line['change'] ?? 'changed';

        if ($change === 'added') {
            $parts[] = __('بند مضاف');
        } elseif ($change === 'removed') {
            $parts[] = __('بند محذوف');
        }

        if (($line['quantity_before'] ?? null) !== null && ($line['quantity_after'] ?? null) !== null
            && abs((float) $line['quantity_before'] - (float) $line['quantity_after']) >= 0.0005) {
            $parts[] = __(':what من :before إلى :after', ['what' => __('الكمية'), 'before' => self::qty($line['quantity_before']), 'after' => self::qty($line['quantity_after'])]);
        }
        if (($line['unit_price_before'] ?? null) !== null && ($line['unit_price_after'] ?? null) !== null
            && abs((float) $line['unit_price_before'] - (float) $line['unit_price_after']) >= 0.0005) {
            $parts[] = __(':what من :before إلى :after', ['what' => __('السعر'), 'before' => self::money($line['unit_price_before'], $cur), 'after' => self::money($line['unit_price_after'], $cur)]);
        }
        if (($line['discount_before'] ?? null) !== null && ($line['discount_after'] ?? null) !== null
            && abs((float) $line['discount_before'] - (float) $line['discount_after']) >= 0.0005) {
            $parts[] = __(':what من :before إلى :after', ['what' => __('الخصم'), 'before' => self::money($line['discount_before'], $cur), 'after' => self::money($line['discount_after'], $cur)]);
        }

        $parts[] = __('الضريبة').' '.rtrim(rtrim(number_format((float) ($line['tax_rate'] ?? 0), 3, '.', ''), '0'), '.').'%: '.self::money((float) ($line['tax'] ?? 0), $cur);

        return implode(' · ', $parts);
    }

    /**
     * سندُ قبض — إقرارُ المتجر بأنّه استلم مالًا من عميل.
     *
     * وبنودُه **توزيعُ المبلغ على الفواتير** لا أصناف: من دفع بمئةٍ تُسدَّد
     * بها ثلاثُ فواتيرَ يريد أن يعرف أيُّها سُدِّدت وبكم. وما لم يُوزَّع
     * يُقال صراحةً — رصيدٌ عند المتجر لا مبلغٌ ضاع.
     */
    public static function forCustomerReceipt(CustomerPayment $payment): array
    {
        $cur = self::currency($payment->business_id, $payment);

        $allocated = $payment->allocatedTotal();
        $spare = $payment->unallocated();

        $totals = [
            ['label' => 'المبلغ المستلم', 'value' => self::money($payment->amount, $cur), 'grand' => true],
        ];

        if ($allocated > 0 && $spare > 0) {
            $totals[] = ['label' => 'المسدَّد من الفواتير', 'value' => self::money($allocated, $cur)];
        }

        if ($spare > 0) {
            $totals[] = ['label' => 'رصيد لم يُخصَّص بعد', 'value' => self::money($spare, $cur), 'due' => true];
        }

        return [
            'title' => __('سند قبض'),
            'number' => (string) $payment->number,
            /* والملغى يُختم ملغى: سندٌ أُلغي ويُطبع بلا خبرٍ يقول ذلك سندٌ يُصدَّق */
            'status' => $payment->cancelled_at !== null ? __('ملغى') : '',
            'date' => optional($payment->occurred_at)->format('Y-m-d'),
            'branch' => null,
            'employee' => null,
            'meta' => array_values(array_filter([
                ['label' => 'تاريخ القبض', 'value' => optional($payment->occurred_at)->format('Y-m-d')],
                ['label' => 'وسيلة الدفع', 'value' => __((string) ($payment->method ?: 'نقدي'))],
                ['label' => 'الحساب البنكي', 'value' => (string) (optional($payment->bankAccount)->name ?? '')],
                ['label' => 'المرجع', 'value' => (string) ($payment->external_reference ?? '')],
                ['label' => 'حال الشيك', 'value' => (string) ($payment->cheque_status ?? '')],
                [
                    'label' => 'استحقاق الشيك',
                    'value' => $payment->cheque_due_at ? (string) $payment->cheque_due_at : '',
                ],
            ], fn (array $r) => filled($r['value']))),
            'parties' => [[
                'cap' => 'الدافع',
                'lines' => array_values(array_filter([
                    optional($payment->customer)->name,
                    optional($payment->customer)->phone,
                    optional($payment->customer)->tax_number
                        ? __('الرقم الضريبي').': '.$payment->customer->tax_number
                        : null,
                ])),
            ]],
            'items' => $payment->allocations->map(fn ($a) => [
                'name' => __('فاتورة').' '.(optional($a->invoice)->number ?? '—'),
                'note' => optional($a->invoice)->issued_at
                    ? __('صدرت في').' '.$a->invoice->issued_at->format('Y-m-d')
                    : null,
                'qty' => '1',
                'unit' => self::money($a->amount, $cur),
                'total' => self::money($a->amount, $cur),
            ])->all(),
            'totals' => $totals,
            'notes' => (string) ($payment->notes ?? ''),
        ];
    }

    /**
     * عرضُ سعر — ما يُعرض على الجهة قبل أن يصير فاتورة.
     *
     * بنودُه بأسعارها وخصمها وضريبتها كما حُسبت (`Quotations::save`)، وصلاحيتُه
     * في سطور التعريف: عرضٌ بلا تاريخِ انتهاءٍ يُقرأ وعدًا مفتوحًا بسعرٍ لا يتغيّر.
     */
    public static function forQuotation(\App\Models\Quotation $quotation): array
    {
        $cur = self::currency($quotation->business_id, $quotation);
        $customer = $quotation->customer;

        $totals = [['label' => 'المجموع الفرعي', 'value' => self::money($quotation->subtotal, $cur)]];
        if ((float) $quotation->discount_total > 0) {
            $totals[] = ['label' => 'الخصم', 'value' => '− '.self::money($quotation->discount_total, $cur)];
        }
        if ((float) $quotation->tax_total > 0) {
            $totals[] = ['label' => 'ضريبة القيمة المضافة', 'value' => self::money($quotation->tax_total, $cur)];
        }
        $totals[] = ['label' => 'الإجمالي', 'value' => self::money($quotation->total, $cur), 'grand' => true];

        return [
            'title' => __('عرض سعر'),
            'number' => (string) $quotation->number,
            'status' => '',
            'date' => optional($quotation->issued_at)->format('Y-m-d'),
            'branch' => null,
            'employee' => null,
            'meta' => array_values(array_filter([
                ['label' => 'تاريخ العرض', 'value' => (string) optional($quotation->issued_at)->format('Y-m-d')],
                ['label' => 'صالح حتى', 'value' => (string) optional($quotation->valid_until)->format('Y-m-d')],
                ['label' => 'المشروع', 'value' => (string) (optional($quotation->project)->name ?? '')],
                ['label' => 'الموضوع', 'value' => (string) ($quotation->subject ?? '')],
            ], fn (array $r) => filled($r['value']))),
            'parties' => [[
                'cap' => 'مقدَّم إلى',
                'lines' => array_values(array_filter([
                    $quotation->customer_name ?: optional($customer)->name,
                    filled($quotation->attention_to) ? __('عناية').': '.$quotation->attention_to : null,
                    filled(optional($customer)->tax_number) ? __('الرقم الضريبي').': '.$customer->tax_number : null,
                    optional($customer)->billing_address ?: optional($customer)->address,
                ])),
            ]],
            'items' => $quotation->items->map(fn ($i) => [
                'name' => (string) $i->description,
                'note' => filled($i->unit) ? __('الوحدة').': '.$i->unit : '',
                'qty' => self::qty($i->quantity),
                'unit' => self::money($i->unit_price, $cur),
                'total' => self::money($i->line_total, $cur),
            ])->values()->all(),
            'totals' => $totals,
            'notes' => (string) ($quotation->notes ?? ''),
            'terms' => (string) ($quotation->terms ?? ''),
        ];
    }

    /**
     * مذكّرةُ تسليمٍ من فاتورة عميل — أصنافٌ وكمّيّاتٌ بلا أسعار.
     *
     * تمشي مع الشحنة ويوقّعها المستلِم: ما يحمله السائقُ كمٌّ لا ثمن. والفاتورةُ
     * والمشروعُ في سطور التعريف — بهما يطابق المستلِمُ ما وصله بما طُلب.
     */
    public static function forInvoiceDelivery(\App\Models\DeliveryNote $note): array
    {
        $invoice = $note->invoice;

        return [
            'title' => __('مذكرة تسليم'),
            'number' => (string) $note->number,
            'status' => $note->status === InvoiceDeliveries::CANCELLED ? __('ملغى') : '',
            'date' => optional($note->delivered_at)->format('Y-m-d'),
            'branch' => optional($note->branch)->name,
            'employee' => null,
            'meta' => array_values(array_filter([
                ['label' => 'الفاتورة', 'value' => (string) (optional($invoice)->number ?? '')],
                ['label' => 'أمر الشراء', 'value' => (string) (optional($invoice)->po_number ?? '')],
                ['label' => 'المشروع', 'value' => (string) (optional($note->project)->name ?? '')],
                ['label' => 'السائق', 'value' => (string) ($note->driver ?? '')],
            ], fn (array $r) => filled($r['value']))),
            'parties' => [[
                'cap' => 'المستلِم',
                'lines' => array_values(array_filter([
                    optional($invoice)->customer_name ?: optional($note->customer)->name,
                    filled($note->recipient) ? __('عناية').': '.$note->recipient : null,
                    $note->address,
                ])),
            ]],
            'items' => $note->items->map(fn ($i) => [
                'name' => (string) $i->name,
                'qty' => self::qty($i->quantity),
                'unit' => '',
                'total' => '',
            ])->values()->all(),
            'totals' => [],
            'notes' => (string) ($note->notes ?? ''),
        ];
    }

    public static function sample(int $businessId, string $type): array
    {
        $cur = self::currency($businessId);
        $names = Product::where('business_id', $businessId)
            ->where('active', true)->orderBy('id')->limit(3)->pluck('name')->all();

        if ($names === []) {
            $names = [__('باقة ورد'), __('صندوق هدايا'), __('بطاقة معايدة')];
        }

        $items = [];
        $total = 0.0;

        foreach (array_values($names) as $i => $name) {
            $qty = $i + 1;
            $price = 4.5 * ($i + 1);
            $total += $price * $qty;

            $items[] = [
                'name' => $name,
                'qty' => self::qty($qty),
                'unit' => self::money($price, $cur),
                'total' => self::money($price * $qty, $cur),
            ];
        }

        $titles = [
            'delivery' => 'سند تسليم',
            'purchase' => 'أمر شراء',
            'grn' => 'سند استلام بضاعة',
            'supplier_invoice' => 'فاتورة مورّد',
            'credit_note' => 'إشعار دائن',
            'customer_receipt' => 'سند قبض',
            'quotation' => 'عرض سعر',
        ];

        $parties = match ($type) {
            'purchase', 'grn', 'supplier_invoice' => [['cap' => 'المورّد', 'lines' => [__('مورّد الورود'), '91234567']]],
            'credit_note' => [['cap' => 'العميل', 'lines' => [__('زبون تجريبي'), __('مسقط — الخوير')]]],
            'quotation' => [['cap' => 'مقدَّم إلى', 'lines' => [__('زبون تجريبي'), __('مسقط — الخوير')]]],
            'customer_receipt' => [['cap' => 'الدافع', 'lines' => [__('زبون تجريبي'), '91234567']]],
            default => [['cap' => 'المستلِم', 'lines' => [__('زبون تجريبي'), '91234567', __('مسقط — الخوير')]]],
        };

        $stamps = [
            'purchase' => 'مُرسل',
            'grn' => 'معتمد',
            'supplier_invoice' => 'معتمد',
        ];

        /*
         * وورقتان بلا بنود — ومثالٌ يخترع لهما أصنافًا يُري التاجرَ ما لن يراه.
         *
         * فاتورةُ المورّد وإشعارُ الدائن صفّان بمبلغٍ لا بجدول — انظر
         * `forSupplierInvoice`. وسندُ القبض بنودُه فواتيرُ سُدِّدت لا أصناف.
         */
        if (in_array($type, ['supplier_invoice', 'credit_note'], true)) {
            $items = [];
        }

        if ($type === 'customer_receipt') {
            $items = [[
                'name' => __('فاتورة').' INV-000101',
                'qty' => '1',
                'unit' => self::money($total, $cur),
                'total' => self::money($total, $cur),
            ]];
        }

        /*
         * ═══ ومثالٌ ناقصٌ يُري التاجرَ ورقةً لن تخرج ═══
         *
         * كان المثالُ بندًا أو ثلاثةً وسطرَ إجماليٍّ واحدًا، بلا حقولِ
         * مستندٍ البتّة: لا تاريخَ استحقاقٍ ولا مرجعَ ولا حالةَ سداد. فيرى
         * التاجرُ في «قوالب الأوراق» ورقةً نصفُها خالٍ، ويضبط عليها
         * مقاسَ خطّه وتذييلَه — ثمّ تخرج الورقةُ الحقيقيّةُ غيرَها.
         *
         * وحقولُ المثال هي حقولُ الباني الحقيقيّ لكلّ نوع بأسمائها — انظر
         * `forSale` و`forPurchase` و`forSupplierInvoice` — فما يُضبط على
         * المعاينة يقع على الورقة.
         *
         * ولا حسابَ هنا يخصّ متجرًا: أرقامُ المثال مثالٌ، وضريبتُه خمسةٌ
         * في المئة عرضًا لا احتسابًا. والحسابُ الحقيقيُّ في `Support\Vat`
         * وحدَه.
         */
        $day = fn (int $plus) => now()->addDays($plus)->format('Y-m-d');

        $meta = match ($type) {
            'purchase' => [
                ['label' => 'تاريخ الاستلام المتوقع', 'value' => $day(7)],
                ['label' => 'شروط الدفع', 'value' => self::terms(30)],
                ['label' => 'الحالة', 'value' => __('مُرسل')],
            ],
            /* ولا تاريخَ استلامٍ هنا: القالبُ يضعه من `date` — فيُطبع مرّتين */
            'grn' => [
                ['label' => 'أمر الشراء', 'value' => 'PU-000123'],
            ],
            'supplier_invoice' => [
                ['label' => 'تاريخ الإصدار', 'value' => $day(0)],
                ['label' => 'تاريخ الاستحقاق', 'value' => $day(30)],
                ['label' => 'أمر الشراء', 'value' => 'PU-000123'],
                ['label' => 'حالة السداد', 'value' => __('غير مدفوع')],
            ],
            'credit_note' => [
                ['label' => 'الفاتورة الأصلية', 'value' => 'INV-000101'],
                ['label' => 'تاريخ الإشعار', 'value' => $day(0)],
            ],
            'quotation' => [
                ['label' => 'تاريخ العرض', 'value' => $day(0)],
                ['label' => 'صالح حتى', 'value' => $day(15)],
            ],
            'customer_receipt' => [
                ['label' => 'تاريخ القبض', 'value' => $day(0)],
                ['label' => 'وسيلة الدفع', 'value' => __('تحويل بنكي')],
            ],
            default => [
                ['label' => 'وسيلة الدفع', 'value' => __('نقدي')],
            ],
        };

        /* وسلّمُ المجاميع كسلّم الورقة الحقيقيّة: فرعيٌّ ثمّ ضريبةٌ ثمّ إجمالي */
        $tax = round($total * 0.05, 3);

        $totals = match (true) {
            $type === 'customer_receipt' => [
                ['label' => 'المبلغ المستلم', 'value' => self::money($total, $cur), 'grand' => true],
            ],
            $type === 'credit_note' => [
                ['label' => 'المجموع الفرعي', 'value' => self::money($total, $cur)],
                ['label' => 'ضريبة القيمة المضافة', 'hint' => '(5%)', 'value' => self::money($tax, $cur)],
                ['label' => 'إجمالي الإشعار', 'value' => self::money($total + $tax, $cur), 'grand' => true],
            ],
            $type === 'supplier_invoice' => [
                ['label' => 'المجموع الفرعي', 'value' => self::money($total, $cur)],
                ['label' => 'الضريبة', 'value' => self::money($tax, $cur)],
                ['label' => 'الإجمالي', 'value' => self::money($total + $tax, $cur), 'grand' => true],
                ['label' => 'المسدَّد', 'value' => self::money(0, $cur)],
                ['label' => 'الباقي', 'value' => self::money($total + $tax, $cur), 'due' => true],
            ],
            default => [
                ['label' => 'المجموع الفرعي', 'value' => self::money($total, $cur)],
                ['label' => 'ضريبة القيمة المضافة', 'hint' => '(5%)', 'value' => self::money($tax, $cur)],
                ['label' => 'الإجمالي', 'value' => self::money($total + $tax, $cur), 'grand' => true],
            ],
        };

        return [
            'title' => __($titles[$type] ?? 'مستند'),
            'number' => strtoupper(substr($type, 0, 2)).'-000123',
            /* وخَتمٌ في المعاينة: التاجر يضبط قالبَه على ما سيخرج فعلًا */
            'status' => __($stamps[$type] ?? ''),
            'date' => now()->format('Y-m-d H:i'),
            'branch' => __('الفرع الرئيسي'),
            'employee' => __('موظف المبيعات'),
            'meta' => $meta,
            'parties' => $parties,
            'items' => $items,
            'totals' => $totals,
            'notes' => __('ملاحظة تجريبية تظهر هنا إن كانت على المستند.'),
        ];
    }

    /** بياناتُ المتجر التي تُطبع في الترويسة */
    public static function business(int $businessId): ?Business
    {
        return Business::find($businessId);
    }
}
