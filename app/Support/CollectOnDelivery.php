<?php

namespace App\Support;

use App\Exceptions\CollectionRefused;
use App\Models\BankAccount;
use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * «قبض عند التسليم» — بابٌ واحدٌ يسجّل مالَ طلبٍ آجلٍ قُبض عند بابه، بخدمة التحصيل نفسِها.
 *
 * ═══ لماذا ═══
 *
 * طلبُ الدفع عند الاستلام يُكتب يومَ يُطلب «غير مدفوع»: دخلُه سُجّل يومَها، وذمّتُه على
 * العميل. ومالُه يُقبض بعدها على فاتورة العميل — خطوتان من شاشتين: فاتورةٌ من «الذمم»،
 * ثمّ تحصيلُها. والمندوبُ عند الباب لا يعرفهما، فيبقى المالُ في جيبه والطلبُ «غير مدفوع».
 *
 * ═══ ما يفعله ═══
 *
 * في معاملةٍ واحدة، وبترتيب الأقفال القائم (المتجر، ثمّ الطلب، ثمّ الفاتورة):
 *
 *   1. يقرأ الطلبَ مقفلًا، ويردّ ما لا يُقبض عند تسليمه: ملغى، أو مدفوعٌ عند بيعه،
 *      أو بلا عميل، أو على فاتورةٍ تجمعه بطلباتٍ أخرى (نصيبُه منها تقدير — تُحصَّل
 *      من صفحتها)، أو على فاتورةٍ لم تُصدر بعد.
 *   2. إن لم تكن له فاتورة: يُصدرها منه كما يُصدرها زرُّ «الذمم» (`consolidate`) —
 *      لمن يملك إصدارَ فاتورة العميل وحده، فلا يصير الزرُّ بابًا لفعلٍ لم يُمنح.
 *      والفاتورةُ لا تكتب دخلًا: الدخلُ كُتب يومَ البيع.
 *   3. يسجّل التحصيلَ بخدمة التحصيل نفسِها (`CustomerPayments::record`) على تلك الفاتورة
 *      بعينها: مفتاحُ المحاولة وبصمتُها، ورفضُ ما فوق الباقي ما لم يُختر صراحةً «اترك
 *      المبلغ الزائد رصيدًا للعميل»، والجزئيُّ مقبول. فما يُكتب: دفعةٌ وتخصيصُها وقيدُ
 *      «نقدٌ أو بنكٌ مقابل الذمم» كأيّ تحصيل — ولا صفَّ دخلٍ ثانٍ.
 *
 * وسقوطُ أيّ خطوةٍ يُرجع المعاملةَ كلَّها: لا فاتورةَ يتيمة بلا تحصيلها.
 *
 * ═══ ومرّةً واحدة ═══
 *
 * وتحصيلٌ مطابقٌ (المبلغ والوسيلة والفاتورة) سُجّل بمفتاحٍ آخر قبل أقلَّ من عشر دقائق يُسأل
 * عنه ولا يُكتب (`CollectionLooksRepeated`) — حتى يختار الموظّف «هذا تحصيل جديد» (`confirm_new`).
 *
 * ضغطةٌ ثانية أو إعادةٌ بعد ردٍّ ضاع تحمل المفتاحَ نفسَه: الأولى أصدرت الفاتورةَ وكتبت
 * التحصيل، والثانيةُ تنتظر قفلَ الطلب ثمّ تجد الفاتورةَ وتجد التحصيلَ بمفتاحه فتردّه
 * (`replayed`) ولا تكتب شيئًا. ومفتاحٌ آخر على طلبٍ سُدّد يُردّ بأنّ الباقي صفر.
 *
 * ═══ وما لا يفعله ═══
 *
 * التسليمُ وحده لا يكتب قبضًا: نقلُ الطلب إلى «تم التسليم» لا يمسّ هذا الباب، ولا يُعدّ
 * الطلبُ مقبوضًا إلّا بتحصيلٍ يسجّله موظّفٌ بمبلغه ووسيلته ويومه. ولا يُمنح أحدٌ صلاحيةً
 * جديدة: صلاحيةُ «تسجيل تحصيل من عميل» القائمة، وصلاحيةُ «إصدار فاتورة عميل» إن لزمت.
 */
final class CollectOnDelivery
{
    /**
     * زرُّ الطلب كما تعرضه صفحتُه أو بطاقةُ التجهيز — أو `null` إن لم يكن له ما يُقبض.
     *
     * `$pay` حالُ سداده كما حُسبت للشاشة (`OrderPaymentState`) — لا تُسأل مرّتين.
     *
     * @return array{may: bool, refusal: ?string, due: ?float, invoice: ?string, issues_invoice: bool}|null
     */
    public static function offer(?Order $order, ?array $pay, ?User $user): ?array
    {
        if ($order === null || $user === null || ! self::deferred($order)) {
            return null;
        }

        $pay = self::facts($order, $pay['state'] ?? null);
        $due = $pay['invoice'] === null ? round((float) $order->total, 3) : $pay['due'];
        if ($pay['state'] === OrderPaymentState::PAID || ($due !== null && $due <= 0.0005)) {
            return null;
        }

        $refusal = self::refusal($order, $user, $pay);

        /*
         * من لا يملك «تسجيل تحصيل من عميل» يُقال له ما ينقصه ولا يُكشف له مالٌ:
         * لا المتبقّي على الفاتورة (يدلّ على ما قُبض) ولا رقمُ فاتورتها. فالمندوبُ يرى الزرَّ
         * مردودًا بسببه، لا حالَ ذمّةِ العميل.
         */
        $mayCollect = $user->may(Permissions::CUSTOMER_PAYMENT_CREATE);

        return [
            'may' => $refusal === null,
            'refusal' => $refusal,
            'due' => $mayCollect ? $due : null,
            'invoice' => $mayCollect ? ($pay['invoice']['number'] ?? null) : null,
            // وطلبٌ بلا فاتورة: الزرُّ يُصدرها — يُقال قبل الضغط لا بعده
            'issues_invoice' => $pay['invoice'] === null,
        ];
    }

    /**
     * ما تسأله النافذة — وسائلُ الدفع وحساباتُ البنك، مرّةً للصفحة كلِّها.
     *
     * والقائمةُ من مالكها (`CustomerPayments::METHODS`): ما يقبله التحصيل هو ما يُعرض.
     */
    public static function options(int $businessId): array
    {
        return [
            'methods' => CustomerPayments::METHODS,
            'bank_methods' => CustomerInvoices::bankMethods(),
            'cheque' => Cheques::METHOD,
            'accounts' => BankAccount::where('business_id', $businessId)->where('active', true)
                ->orderByDesc('is_primary')->orderBy('id')->get()
                ->map(fn (BankAccount $a) => ['id' => $a->id, 'name' => $a->displayName(), 'is_primary' => (bool) $a->is_primary])->all(),
        ];
    }

    /**
     * يسجّل ما قُبض عند التسليم — والنتيجةُ التحصيلُ نفسُه (`replayed` إن كان أُعيد).
     *
     * @param  array<string, mixed>  $data  `amount` `method` `bank_account_id` `cheque_due_at` `notes` `request_key` `leave_excess`
     */
    public static function collect(Order $order, User $user, array $data): CustomerPayment
    {
        $bid = (int) $order->business_id;
        $amount = round((float) ($data['amount'] ?? 0), 3);
        $key = trim((string) ($data['request_key'] ?? ''));
        if ($key === '') {
            throw new CollectionRefused(__('حدّث الصفحة ثم أعد تسجيل التحصيل.'));
        }

        return DB::transaction(function () use ($bid, $order, $user, $data, $amount, $key) {
            // الطلبُ أوّلًا ثمّ المتجر — ترتيبُ الإلغاء والتصحيح وتسمية إشعارٍ الطلبَ نفسُه (`OrderCorrection::cancel`):
            // كان المتجرُ أوّلًا فقبضٌ وإلغاءٌ معًا ينتظر كلٌّ منهما ما في يد الآخر (40P01)
            $order = Order::where('business_id', $bid)->whereKey($order->id)->lockForUpdate()->firstOrFail();
            Business::whereKey($bid)->lockForUpdate()->first();

            if (! self::deferred($order)) {
                throw new CollectionRefused($order->status === Order::CANCELLED
                    ? __('الطلب :n ملغى — لا يُقبض عند تسليمه.', ['n' => $order->number])
                    : __('الطلب :n لم يُبع آجلًا — لا يُقبض عند تسليمه. ما بقي عليه بعد تصحيحٍ يُحصَّل من سطره في صفحة الطلب.', ['n' => $order->number]));
            }
            $customer = Customer::where('business_id', $bid)->whereKey($order->customer_id)->first();
            if ($customer === null) {
                throw new CollectionRefused(__('الطلب :n بلا عميل — لا تُصدر له فاتورةٌ ولا يُحصَّل عليه.', ['n' => $order->number]));
            }

            $pay = self::facts($order);
            $refusal = self::refusal($order, $user, $pay);
            if ($refusal !== null) {
                throw new CollectionRefused($refusal);
            }

            $invoiceId = $pay['invoice']['id'] ?? null;
            if ($invoiceId === null) {
                // يُصدرها كما يُصدرها زرُّ «الذمم» — والفاتورةُ لا تكتب دخلًا: كُتب يومَ البيع
                $invoiceId = (int) CustomerInvoices::consolidate($customer, [$order->id], [], (int) $user->id)->id;
            }

            $payment = CustomerPayments::record(
                $bid, $customer, $amount,
                [
                    'method' => (string) ($data['method'] ?? ''),
                    'bank_account_id' => $data['bank_account_id'] ?? null,
                    'cheque_due_at' => $data['cheque_due_at'] ?? null,
                    'notes' => $data['notes'] ?? null,
                ],
                [$invoiceId => $amount],
                (int) $user->id,
                requestKey: $key,
                exact: true,
                leaveExcess: (bool) ($data['leave_excess'] ?? false),
                // وتحصيلٌ مطابقٌ بمفتاحٍ آخر قبل قليل يُسأل عنه كما في نافذة التحصيل —
                // مندوبٌ وكاشيرٌ يقبضان الطلبَ نفسَه من جهازين يُسأل ثانيهما
                askBeforeRepeat: true,
                confirmedNew: (bool) ($data['confirm_new'] ?? false),
            );

            if (! $payment->replayed) {
                Activity::log('collected', 'سجّل قبضًا عند التسليم للطلب '.$order->number.' بالتحصيل '.$payment->number.' بمبلغ '.$amount, [
                    'subject_id' => $order->id, 'subject_type' => 'order', 'business_id' => $bid,
                ]);
            }

            return $payment;
        });
    }

    /** بيعٌ آجلٌ حيّ — ما يُقبض مالُه بعد بيعه */
    private static function deferred(Order $order): bool
    {
        return $order->status !== Order::CANCELLED && (string) $order->payment_status === 'غير مدفوع';
    }

    /**
     * ما يلزم هذا البابَ من حال الطلب: حالُه كما تقوله `OrderPaymentState`، والفاتورةُ التي تغطّيه
     * (رقمُها وكم طلبًا حيًّا تجمع) وباقيها، وباقيه هو حين لا فاتورة له.
     *
     * للقراءة وحدها، وبقاعدة الغطاء نفسِها (`OrderPaymentState::joinCover`): أقدمُ فاتورةٍ غيرِ ملغاة تضمّه.
     *
     * @return array{state: string, invoice: array{id: int, number: string, orders: int}|null, due: ?float}
     */
    private static function facts(Order $order, ?string $state = null): array
    {
        $r = OrderPaymentState::joinCover(DB::table('orders as o'))
            ->where('o.business_id', $order->business_id)->where('o.id', $order->id)
            ->selectRaw(implode(', ', [
                'customer_invoices.id as cover_id',
                'customer_invoices.number as cover_number',
                CustomerInvoice::outstandingSql().' as outstanding',
                '(SELECT COUNT(*) FROM customer_invoice_orders l JOIN orders mo ON mo.id = l.order_id'
                    ." WHERE l.customer_invoice_id = customer_invoices.id AND mo.status <> '".OrderStatus::CANCELLED."') as live_orders",
            ]))->first();

        $state ??= OrderPaymentState::of($order)['state'];
        if ($r === null || $r->cover_id === null) {
            return ['state' => $state, 'invoice' => null, 'due' => null];
        }

        return [
            'state' => $state,
            'invoice' => ['id' => (int) $r->cover_id, 'number' => (string) $r->cover_number, 'orders' => (int) $r->live_orders],
            'due' => round(max(0.0, (float) $r->outstanding), 3),
        ];
    }

    /** لمَ لا يُقبض هذا الطلبُ بيد هذا الموظّف — أو `null` */
    private static function refusal(Order $order, User $user, array $pay): ?string
    {
        if (! $user->may(Permissions::CUSTOMER_PAYMENT_CREATE)) {
            return __('تسجيل التحصيل يحتاج صلاحية «تسجيل تحصيل من عميل».');
        }
        if ($order->customer_id === null) {
            return __('الطلب :n بلا عميل — لا تُصدر له فاتورةٌ ولا يُحصَّل عليه.', ['n' => $order->number]);
        }

        /*
         * والطلبُ على فرعٍ: يقبضه من يعمل فيه — قاعدةُ نافذة التحصيل نفسُها.
         * ومن لم يُقيَّد بفرعٍ يعمل في كلّ فروع متجره، ولو حُذف الفرع.
         */
        $branchId = $order->branch_id ?? ($pay['invoice'] ? CustomerInvoice::whereKey($pay['invoice']['id'])->value('branch_id') : null);
        if ($branchId !== null && $user->branches()->withTrashed()->exists() && ! $user->worksAt((int) $branchId)) {
            return __('هذا الطلب على فرعٍ لست مُسنَدًا إليه — لا يُقبض منك.');
        }

        if ($pay['invoice'] === null) {
            return $user->may(Permissions::CUSTOMER_INVOICE_ISSUE) ? null
                : __('لا فاتورة لهذا الطلب بعد، وإصدارُها يحتاج صلاحية «إصدار فاتورة عميل» — اطلبها ممّن يملكها أو أصدرها من «الذمم».');
        }

        $status = CustomerInvoice::whereKey($pay['invoice']['id'])->value('status');
        if ($status !== CustomerInvoice::ISSUED) {
            return __('فاتورة هذا الطلب :n لم تُصدر بعد — أصدرها ثمّ حصّلها.', ['n' => $pay['invoice']['number']]);
        }

        // فاتورةٌ تجمعه بغيره: لا يُعرف ما يخصّه منها — يُحصَّل عليها من صفحتها
        if (($pay['invoice']['orders'] ?? 1) > 1) {
            return __('هذا الطلب على الفاتورة :n مع طلباتٍ أخرى — حصّلها من صفحة الفاتورة.', ['n' => $pay['invoice']['number']]);
        }

        return null;
    }
}
