<?php
// C7 — بذورُ الذمم والمستحقّات بخدمات Laravel نفسها (كلُّ قيدٍ يكتبه Ledger).  يناديه c7/seed.mjs بعد بذوره؛ آمنُ الإعادة.
require dirname(__DIR__).'/t4/boot.php';

use App\Models\Boutique;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\Expense;
use App\Models\Order;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Books;
use App\Support\Cheques;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\SupplierInvoices;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

app()->setLocale('ar');
if (Customer::where('business_id', 1)->where('name', 'شركة الأفق')->exists()) { require __DIR__.'/seed-paymob.php'; echo "ok seed.php: موجودة\n"; exit; }
DB::beginTransaction();
$login = fn (string $who) => Auth::login(User::where('email', $who.'@poc.test')->firstOrFail());
$login('admin_a'); $u = Auth::id();
$customer = fn (string $name, array $more = [], int $bid = 1) => Customer::create(['business_id' => $bid, 'name' => $name] + $more);
$ufuq = $customer('شركة الأفق', ['customer_type' => 'شركة', 'allow_credit_sales' => true, 'monthly_billing' => true, 'credit_limit' => '500.500', 'payment_terms_days' => 30]);
$sara = $customer('سارة', ['allow_credit_sales' => true]);
$salim = $customer('سالم العامري', ['credit_limit' => '10']);
$gone = $customer('عميل محذوف');
$quiet = $customer('بلا حركة');
$invoice = function (Customer $c, string $on, ?string $due, array $lines, array $more = [], bool $issue = true) use ($u) {
    $i = CustomerInvoices::create((int) $c->business_id, $c, ['issued_at' => $on, 'due_at' => $due] + $more, array_map(fn ($l) => ['description' => $l[0], 'quantity' => $l[1], 'unit_price' => $l[2]], $lines), $u);
    return $issue ? CustomerInvoices::issue($i, $u) : $i;
};
$a = $invoice($ufuq, '2026-10-05', '2026-10-20', [['تنسيق قاعة', 1, '250.500']], ['branch_id' => 1]);
$b = $invoice($ufuq, '2026-11-12', '2026-12-01', [['باقات أسبوعيّة', 4, '22.125']], ['branch_id' => 2]);
$c = $invoice($ufuq, '2026-12-20', '2026-12-28', [['شريط', 3, '0.335']]);
$d = $invoice($sara, '2026-12-01', '2026-12-22', [['باقة', 1, '45']]);
$e = $invoice($sara, '2026-08-01', '2026-08-15', [['قديم', 1, '12.345']]);
$f = $invoice($salim, '2026-12-10', null, [['بلا أجل', 1, '30']], ['branch_id' => 1]);
$g = $invoice($gone, '2026-11-01', '2026-11-20', [['لعميلٍ محذوف', 1, '17.250']]);
$h = $invoice($salim, '2026-12-02', '2026-12-31', [['يغطّيه شيك', 1, '60']], ['branch_id' => 2]);
$paid = $invoice($sara, '2026-12-05', '2026-12-15', [['مسدَّدة', 1, '8']]);
$invoice($quiet, '2026-12-05', '2026-12-15', [['مسودّة', 1, '99']], [], false);
$collect = fn (Customer $c, string $amount, string $method, string $on, array $to = [], array $more = []) => CustomerPayments::record((int) $c->business_id, $c, (float) $amount, ['method' => $method, 'occurred_at' => $on] + $more, $to, $u);
$collect($ufuq, '100.250', 'نقدي', '2026-10-25', [$a->id => 100.25]);
$collect($ufuq, '30', 'تحويل', '2026-12-03', [$b->id => 30], ['external_reference' => 'TT-77']);
$collect($sara, '8', 'بطاقة', '2026-12-06', [$paid->id => 8]);
$collect($sara, '20', 'نقدي', '2026-12-07');
$void = $collect($sara, '5', 'نقدي', '2026-12-08', [$d->id => 5]);
CustomerPayments::cancel($void, 'أُدخلت خطأً', $u);
$cheque = fn (Customer $c, string $amount, string $on, ?string $due, array $to = [], array $more = []) => $collect($c, $amount, 'شيك', $on, $to, ['cheque_due_at' => $due, 'external_reference' => 'CH-'.$amount] + $more);
$cheque($salim, '60', '2026-12-03', '2026-12-18', [$h->id => 60]);
$cheque($ufuq, '50', '2026-12-04', '2026-12-27', [$b->id => 50]);
$cheque($ufuq, '10.500', '2026-12-05', null, [$a->id => 10.5]);
$cheque($sara, '7', '2026-12-09', '2027-02-01');
$ok = $cheque($sara, '11', '2026-11-09', '2026-11-20', [$e->id => 11]);
Cheques::clear($ok, '2026-11-21', null, $u);
$bad = $cheque($salim, '30', '2026-12-11', '2026-12-12', [$f->id => 30]);
Cheques::bounce($bad, 'رصيدٌ غير كافٍ', $u);
CustomerInvoices::creditNote($a->fresh(), 20.125, 0.0, 'خصم لاحق', $u, basis: 'discount');
CustomerInvoices::debitNote($d->fresh(), 3.5, 0.0, 'توصيل', [], basis: 'correction', userId: $u);
$gone->delete();

// طلباتٌ آجلةٌ بلا فاتورة، وباقٍ على طلبٍ مدفوع، ودفعٌ عند الاستلام
$order = function (array $o) use ($u) {
    static $n = 0; $n++;
    $row = Order::create($o + ['business_id' => 1, 'number' => 'C7-'.str_pad((string) $n, 4, '0', STR_PAD_LEFT), 'user_id' => $u, 'status' => 'مكتمل', 'payment_method' => 'نقدي', 'payment_status' => 'غير مدفوع', 'subtotal' => $o['total'], 'channel' => 'pos', 'ordered_at' => '2026-12-14 10:00:00', 'branch_id' => 1]);
    Books::recordSale($row->fresh());
    return $row;
};
$order(['customer_id' => $sara->id, 'customer_name' => 'سارة', 'total' => '14.505']);
$order(['customer_id' => $ufuq->id, 'customer_name' => 'شركة الأفق', 'total' => '33', 'branch_id' => 2, 'ordered_at' => '2026-11-14 23:30:00', 'channel' => 'website', 'payment_method' => 'تحويل بنكي']);
$order(['customer_id' => $salim->id, 'customer_name' => 'سالم', 'total' => '9.750', 'channel' => 'website']);
$order(['customer_id' => $sara->id, 'customer_name' => 'سارة', 'total' => '25', 'payment_status' => 'مدفوع', 'balance_due' => '4.250']);
$order(['customer_name' => 'عميل نقدي', 'total' => '6', 'payment_status' => 'مدفوع', 'balance_due' => '1.500', 'channel' => 'unknown']);
$order(['customer_id' => $sara->id, 'customer_name' => 'سارة', 'total' => '77', 'status' => 'ملغي']);

// روابطُ دفع: مفتوحٌ على فاتورةٍ قائمة، ومفتوحٌ على مسدَّدة
$link = fn ($i, array $more) => CustomerPaymentLink::create($more + ['business_id' => 1, 'customer_invoice_id' => $i->id, 'customer_id' => $i->customer_id, 'amount' => $i->total, 'currency' => 'OMR', 'status' => 'pending', 'is_live' => true]);
foreach ([[$c, 'C7L-1', []], [$paid, 'C7L-2', []], [$d, 'C7L-3', ['expires_at' => '2026-12-01 00:00:00']]] as [$i, $ref, $more]) {
    $link($i, $more + ['reference' => $ref]);
}

// المورّدون ومستحقّاتهم، ومصروفاتٌ لم تُدفع
$supplier = Supplier::create(['business_id' => 1, 'name' => 'مشتل الوادي']);
$by = Auth::user();
$bill = function (string $ref, string $total, ?string $due, string $act = 'approve') use ($supplier, $by) {
    $i = SupplierInvoices::create(1, ['supplier_id' => $supplier->id, 'supplier_ref' => $ref, 'issued_at' => '2026-12-01', 'due_at' => $due, 'subtotal' => $total, 'tax' => 0, 'total' => $total], $by);
    return $act === 'approve' ? SupplierInvoices::approve($i, $by, 'بذور') : $i;
};
$bill('S-1', '120.500', '2026-12-05'); $bill('S-2', '44', '2026-12-23'); $bill('S-3', '18.250', '2026-12-29'); $bill('S-4', '9', null); $bill('S-5', '70', '2026-12-30', 'wait');
$login('admin_b');
$other = $customer('عميل المتجر الثاني', ['allow_credit_sales' => true], 2);
$invoice($other, '2026-12-01', '2026-12-10', [['شيء', 1, '40']]);
DB::commit();
require __DIR__.'/seed-paymob.php';
echo 'ok seed.php: '.json_encode(['invoices' => DB::table('customer_invoices')->count(), 'payments' => CustomerPayment::count(), 'orders' => Order::count(), 'bills' => DB::table('supplier_invoices')->count()])."\n";
