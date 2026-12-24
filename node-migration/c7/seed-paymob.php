<?php
// C7 — مدفوعاتُ Paymob المقبوضة وتحويلٌ قديم: القيودُ من Books وCustomerPayments وLedger، وصفوفُ المدفوعات (لا قيدَ فيها) من نماذجها. يستورده seed.php
use App\Models\Customer;
use App\Models\CustomerPaymentLink;
use App\Models\Order;
use App\Models\PaymobSettlement;
use App\Models\StorePaymentIntent;
use App\Models\User;
use App\Support\Books;
use App\Support\CustomerPayments;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

if (StorePaymentIntent::where('reference', 'C7I-1')->exists()) { return; }
DB::transaction(function () {
    Auth::login(User::where('email', 'admin_a@poc.test')->firstOrFail());
    $sara = Customer::where('business_id', 1)->where('name', 'سارة')->firstOrFail();
    $intent = function (int $n, string $amount, string $paid, array $order = [], array $more = []) use ($sara) {
        $row = null;
        if ($order !== ['none']) {
            $row = Order::create($order + ['business_id' => 1, 'number' => 'C7W-'.$n, 'customer_id' => $sara->id, 'customer_name' => 'سارة', 'status' => 'مكتمل', 'payment_method' => 'بطاقة', 'payment_status' => 'مدفوع',
                'subtotal' => $amount, 'total' => $amount, 'channel' => 'website', 'ordered_at' => $paid, 'branch_id' => 1]);
            Books::recordSale($row->fresh());
        }
        StorePaymentIntent::create($more + ['business_id' => 1, 'reference' => 'C7I-'.$n, 'payload' => [], 'amount' => $amount, 'status' => 'paid', 'order_id' => $row?->id, 'paid_at' => $paid]);
        return $row;
    };
    $intent(1, '20.500', '2026-12-10 09:00:00'); $intent(2, '35', '2026-12-11 10:00:00'); $intent(3, '12.345', '2026-12-12 11:00:00');
    $intent(4, '9', '2026-12-12 11:00:00', ['none']); $intent(5, '18', '2026-12-13 12:00:00', [], ['refund_status' => 'sent']);
    $intent(6, '27.750', '2026-10-20 08:00:00'); $intent(7, '14', '2026-10-21 08:00:00');
    $intent(8, '50', '2026-12-14 08:00:00')->update(['status' => 'ملغي']);
    $link = function (int $n, string $amount, string $paid, bool $live = true, bool $collect = true, bool $cancel = false) use ($sara) {
        $p = $collect ? CustomerPayments::record(1, $sara, (float) $amount, ['method' => CustomerPayments::PAYMOB, 'occurred_at' => substr($paid, 0, 10)], [], Auth::id()) : null;
        CustomerPaymentLink::create(['business_id' => 1, 'customer_id' => $sara->id, 'reference' => 'C7P-'.$n, 'amount' => $amount, 'currency' => 'OMR', 'status' => 'paid', 'is_live' => $live, 'paid_at' => $paid, 'customer_payment_id' => $p?->id]);
        if ($cancel) CustomerPayments::cancel($p, 'خطأ', Auth::id());
    };
    $link(1, '15.250', '2026-12-10 09:00:00'); $link(2, '40', '2026-12-15 09:00:00'); $link(3, '5', '2026-12-15 10:00:00', false); $link(4, '6.500', '2026-12-16 10:00:00', true, false); $link(5, '7', '2026-12-16 11:00:00', true, true, true);
    // تحويلٌ من قبل التحديث لا يسمّي مدفوعاته، وتاريخُه قبل مدفوعات ديسمبر
    $old = PaymobSettlement::create(['business_id' => 1, 'gross' => '30', 'fee' => '1', 'net' => '29', 'status' => 'legacy', 'settled_on' => '2026-11-01', 'reference' => 'OLD-1', 'created_by' => Auth::id()]);
    DB::table('paymob_settlements')->where('id', $old->id)->update(['created_at' => '2026-11-01 09:00:00']);
});
