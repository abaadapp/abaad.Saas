<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Books;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use App\Support\Lists\TransactionsList;
use App\Support\OrderStatus;
use App\Support\SalesChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Tests\TestCase;

/**
 * تحصيلُ فاتورةِ عميلٍ دخلٌ في «الحركة المالية» يومَ القبض.
 *
 * ═══ العطب ═══
 * التحصيلُ كان يكتب القيدَ وحدَه؛ فالدخلُ الذي يقرؤه التاجر في الحركة المالية والتقارير
 * لا يعرف فاتورةً آجلةً حصّلها. ويُحرس هنا أيضًا ألّا يتضاعف: فاتورةٌ تغطّي طلبًا
 * دخلُها في صفّ بيعتها، والذمّةُ غيرُ المقبوضة ليست دخلًا، والتحصيلُ الملغى لا يُجمع.
 */
class ACustomerInvoiceCollectionIsIncomeOnItsDayTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Business $other;

    private User $owner;

    private Customer $customer;

    private BankAccount $bank;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = $this->makeBusiness('زهور مسقط');
        $this->other = $this->makeBusiness('متجر آخر');

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password1'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'وزارة التراث', 'phone' => '90000001']);
        $this->bank = BankAccount::create([
            'business_id' => $this->shop->id, 'bank_name' => 'بنك مسقط', 'label' => 'الرئيسي', 'active' => true, 'is_primary' => true,
        ]);

        $this->actingAs($this->owner);
    }

    private function makeBusiness(string $name): Business
    {
        $b = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $b->id, 'name' => 'الرئيسي']);
        Currency::create([
            'business_id' => $b->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($b->id);

        return $b;
    }

    private function invoice(float $total, ?Customer $customer = null, ?Business $shop = null)
    {
        $shop ??= $this->shop;
        $draft = CustomerInvoices::create($shop->id, $customer ?? $this->customer, [],
            [['description' => 'باقة', 'quantity' => 1, 'unit_price' => $total]], $this->owner->id);

        return CustomerInvoices::issue($draft, $this->owner->id);
    }

    private function collect(float $amount, array $alloc, string $method = 'نقدي', array $data = [], ?Customer $customer = null, ?string $key = null): CustomerPayment
    {
        return CustomerPayments::record(
            (int) ($customer ?? $this->customer)->business_id, $customer ?? $this->customer, $amount,
            $data + ['method' => $method, 'occurred_at' => now()->toDateString()],
            $alloc, $this->owner->id, $key,
        );
    }

    private function rows(?Business $shop = null)
    {
        return Transaction::where('business_id', ($shop ?? $this->shop)->id)->where('kind', Transaction::CUSTOMER_COLLECTION)->orderBy('id')->get();
    }

    private function summary(): array
    {
        return TransactionsList::summary(TransactionsList::filtered(Request::create('/finance/transactions')));
    }

    public function test_a_full_collection_shows_as_income_with_its_details(): void
    {
        $invoice = $this->invoice(100);
        $payment = $this->collect(100, [$invoice->id => 100], 'تحويل', ['bank_account_id' => $this->bank->id, 'external_reference' => 'REF-9']);

        $rows = $this->rows();
        $this->assertCount(1, $rows);
        $row = $rows->first();
        $this->assertSame('دخل', $row->type);
        $this->assertSame(100.0, (float) $row->amount);
        $this->assertSame($payment->number, $row->reference);
        $this->assertSame(now()->toDateString(), $row->occurred_at->toDateString());
        $this->assertSame($this->bank->id, (int) $row->bank_account_id);
        $this->assertStringContainsString((string) $invoice->number, $row->description);
        $this->assertStringContainsString('وزارة التراث', $row->description);
        $this->assertStringContainsString('REF-9', $row->description);
        $this->assertSame(100.0, $this->summary()['in']);
        // والصفُّ يشير إلى قيد التحصيل القائم — ولا قيدَ ثانيَ للتحصيل
        $entries = JournalEntry::where('business_id', $this->shop->id)->where('source', CustomerPayments::SOURCE)->get();
        $this->assertCount(1, $entries);
        $this->assertSame($entries->first()->id, (int) $row->journal_entry_id);
    }

    public function test_partial_and_multiple_collections_each_show_and_sum(): void
    {
        $invoice = $this->invoice(100);
        $this->collect(30, [$invoice->id => 30]);
        $this->collect(20.5, [$invoice->id => 20.5], 'بطاقة');

        $this->assertCount(2, $this->rows());
        $this->assertSame(50.5, $this->summary()['in']);
        $this->assertSame(49.5, round($invoice->fresh()->outstanding(), 3));
    }

    public function test_one_payment_over_two_invoices_is_one_row_with_both_numbers(): void
    {
        $a = $this->invoice(40);
        $b = $this->invoice(60);
        $this->collect(100, [$a->id => 40, $b->id => 60]);

        $rows = $this->rows();
        $this->assertCount(1, $rows);
        $this->assertSame(100.0, (float) $rows->first()->amount);
        $this->assertStringContainsString((string) $a->number, $rows->first()->description);
        $this->assertStringContainsString((string) $b->number, $rows->first()->description);
    }

    public function test_an_unpaid_invoice_is_a_receivable_not_income(): void
    {
        $this->invoice(100);

        $this->assertCount(0, $this->rows());
        $this->assertSame(0.0, $this->summary()['in']);
    }

    public function test_the_unallocated_excess_is_a_customer_credit_not_income(): void
    {
        $invoice = $this->invoice(100);
        $this->collect(130, [$invoice->id => 100]);

        $this->assertSame(100.0, (float) $this->rows()->first()->amount);
    }

    public function test_a_replayed_request_writes_one_row(): void
    {
        $invoice = $this->invoice(100);
        $this->collect(100, [$invoice->id => 100], 'نقدي', [], null, 'key-1');
        $this->collect(100, [$invoice->id => 100], 'نقدي', [], null, 'key-1');

        $this->assertCount(1, $this->rows());
        $this->assertSame(100.0, $this->summary()['in']);
    }

    public function test_an_invoice_covering_an_order_adds_no_second_income(): void
    {
        $order = Order::create([
            'business_id' => $this->shop->id, 'number' => 'CR-1', 'customer_name' => $this->customer->name, 'customer_id' => $this->customer->id,
            'employee_name' => 'أحمد', 'branch' => 'الرئيسي', 'channel' => SalesChannel::POS,
            'payment_method' => 'آجل', 'payment_status' => 'غير مدفوع', 'subtotal' => 40, 'discount' => 0, 'tax' => 0, 'total' => 40,
            'is_held' => false, 'ordered_at' => now()->subDays(2), 'status' => OrderStatus::COMPLETED,
        ]);
        Books::recordSale($order);
        // وبيعةُ الصندوق تكتب دخلَها يومَ بيعها ولو كانت آجلة
        Transaction::create([
            'business_id' => $this->shop->id, 'order_id' => $order->id, 'reference' => 'CR-1', 'description' => 'مبيعات',
            'kind' => Transaction::SALE, 'method' => 'آجل', 'type' => 'دخل', 'amount' => 40, 'tax_amount' => 0,
            'occurred_at' => $order->ordered_at,
        ]);
        $monthly = CustomerInvoices::consolidate($this->customer, [$order->id], [], $this->owner->id);

        $this->collect(40, [$monthly->id => 40]);

        $this->assertCount(0, $this->rows(), 'الدخل سُجّل يومَ البيع — صفٌّ ثانٍ مضاعفة');
        $this->assertSame(40.0, $this->summary()['in']);
    }

    public function test_a_cancelled_collection_leaves_the_total_and_stays_marked(): void
    {
        $invoice = $this->invoice(100);
        $payment = $this->collect(100, [$invoice->id => 100]);
        $this->assertSame(100.0, $this->summary()['in']);

        CustomerPayments::cancel($payment, 'خطأ', $this->owner->id);

        $this->assertSame(0.0, $this->summary()['in']);
        $this->assertCount(1, $this->rows());
        $row = TransactionsList::row($this->rows()->first()->load('customerPayment'));
        $this->assertTrue($row['cancelled']);
        $this->assertSame(100.0, round($invoice->fresh()->outstanding(), 3));
    }

    public function test_a_cheque_is_income_only_when_it_clears_and_on_the_clearing_day(): void
    {
        $invoice = $this->invoice(100);
        $cheque = $this->collect(100, [$invoice->id => 100], 'شيك', ['bank_account_id' => $this->bank->id]);

        $this->assertCount(0, $this->rows(), 'شيكٌ تحت التحصيل ليس مالًا');
        $this->assertSame(0.0, $this->summary()['in']);

        $this->post(route('admin.finance.cheques.clear', $cheque->id), ['bank_account_id' => $this->bank->id]);

        $this->assertCount(1, $this->rows());
        $this->assertSame(100.0, $this->summary()['in']);
        $this->assertNotNull($this->rows()->first()->journal_entry_id);
    }

    public function test_the_list_filters_by_period_and_search_and_exports_the_row(): void
    {
        $invoice = $this->invoice(100);
        $this->collect(100, [$invoice->id => 100]);
        $old = $this->invoice(25);
        $this->collect(25, [$old->id => 25], 'نقدي', ['occurred_at' => '2026-01-10']);

        $byPeriod = TransactionsList::summary(TransactionsList::filtered(Request::create('/x', 'GET', ['from' => '2026-01-01', 'to' => '2026-01-31'])));
        $this->assertSame(25.0, $byPeriod['in']);

        $found = TransactionsList::filtered(Request::create('/x', 'GET', ['q' => (string) $invoice->number]))->get();
        $this->assertCount(1, $found);

        $dataset = TransactionsList::export(Request::create('/x', 'GET', ['kind' => Transaction::CUSTOMER_COLLECTION]));
        $cells = collect(iterator_to_array(($dataset->rows)(), false))->pluck('cells');
        $this->assertCount(2, $cells);
        $this->assertSame(125.0, collect($cells)->sum(fn ($c) => (float) $c[5]));
    }

    public function test_other_shops_collections_never_show(): void
    {
        $theirs = Customer::create(['business_id' => $this->other->id, 'name' => 'عميلهم', 'phone' => '90000002']);
        $inv = $this->invoice(70, $theirs, $this->other);
        $this->collect(70, [$inv->id => 70], 'نقدي', [], $theirs);

        $this->assertCount(0, $this->rows());
        $this->assertCount(1, $this->rows($this->other));
        $this->assertSame(0.0, $this->summary()['in']);
    }

    /* ─────────────── الاستدراك ─────────────── */

    private function wipeRows(): void
    {
        Transaction::where('kind', Transaction::CUSTOMER_COLLECTION)->forceDelete();
    }

    public function test_backfill_dry_run_writes_nothing_apply_writes_once_and_rerun_is_idempotent(): void
    {
        $a = $this->invoice(100);
        $this->collect(60, [$a->id => 60]);
        $this->collect(40, [$a->id => 40]);
        $this->wipeRows();
        $this->assertCount(0, $this->rows());
        $entriesBefore = JournalEntry::count();

        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id])->assertSuccessful();
        $this->assertCount(0, $this->rows(), 'التجريب كتب');

        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id, '--apply' => true])->assertSuccessful();
        $this->assertCount(2, $this->rows());
        $this->assertSame(100.0, $this->summary()['in']);

        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id, '--apply' => true])->assertSuccessful();
        $this->assertCount(2, $this->rows(), 'أُعيد التشغيل فتكرّر الدخل');
        $this->assertSame($entriesBefore, JournalEntry::count(), 'الاستدراك كتب قيدًا');
    }

    public function test_backfill_is_scoped_skips_cancelled_and_pending_cheques(): void
    {
        $a = $this->invoice(100);
        $this->collect(100, [$a->id => 100]);
        $b = $this->invoice(50);
        $cancelled = $this->collect(50, [$b->id => 50]);
        CustomerPayments::cancel($cancelled, 'خطأ', $this->owner->id);
        $c = $this->invoice(30);
        $this->collect(30, [$c->id => 30], 'شيك', ['bank_account_id' => $this->bank->id]);

        $theirs = Customer::create(['business_id' => $this->other->id, 'name' => 'عميلهم', 'phone' => '90000002']);
        $inv = $this->invoice(70, $theirs, $this->other);
        $this->collect(70, [$inv->id => 70], 'نقدي', [], $theirs);
        $this->wipeRows();

        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id, '--apply' => true])->assertSuccessful();

        $this->assertCount(1, $this->rows(), 'الملغى والشيكُ المعلّق لا يُكتبان');
        $this->assertCount(0, $this->rows($this->other), 'خرج الأمرُ عن المتجر المحصور');
    }

    /**
     * صفُّ الحركة عرضٌ لقيد التحصيل لا قيدٌ ثانٍ: الصندوقُ والبنكُ يزيدان بما قُبض مرّةً واحدة،
     * والإيرادُ لا يتحرّك بالتحصيل (قُيّد يومَ الإصدار) — ولا يحرّك الاستدراكُ رصيدًا.
     */
    public function test_cash_and_bank_balances_move_once_and_revenue_never_moves_on_collection(): void
    {
        $a = $this->invoice(100);
        $b = $this->invoice(50);
        $balance = fn (string $key) => round((float) Ledger::account($this->shop->id, $key)?->balance(), 3);
        [$cash0, $bank0, $sales0] = [$balance('cash'), \App\Support\Bank::total($this->shop->id), $balance('sales')];

        $this->collect(70, [$a->id => 70]);
        $this->collect(30, [$a->id => 30], 'تحويل', ['bank_account_id' => $this->bank->id]);
        $this->collect(50, [$b->id => 50], 'تحويل', ['bank_account_id' => $this->bank->id]);

        $after = fn () => [$balance('cash') - $cash0, \App\Support\Bank::total($this->shop->id) - $bank0, $balance('sales') - $sales0];
        $this->assertEqualsWithDelta([70.0, 80.0, 0.0], $after(), 0.0005, 'الصندوقُ والبنكُ بما قُبض مرّةً، والإيرادُ لا يتحرّك');
        $this->assertSame(150.0, $this->summary()['in']);
        $this->assertSame(80.0, round((float) $this->rows()->whereNotNull('bank_account_id')->sum('amount'), 3), 'وصفوفُ البنك تطابق رصيدَه');

        // والاستدراكُ بعد ضياع الصفوف لا يحرّك رصيدًا ولا يكتب صفًّا فوق موجود
        $this->wipeRows();
        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id, '--apply' => true])->assertSuccessful();
        $this->artisan('finance:backfill-collections', ['--business' => $this->shop->id, '--apply' => true])->assertSuccessful();
        $this->assertCount(3, $this->rows());
        $this->assertEqualsWithDelta([70.0, 80.0, 0.0], $after(), 0.0005, 'الاستدراكُ حرّك رصيدًا');
        $this->assertSame(150.0, $this->summary()['in']);
    }

    /**
     * إشعارُ دائنٍ بعد التحصيل عكسُ إيرادٍ لا ردُّ مال: الإيرادُ ينقص في الدفتر بقدره، ويصير للعميل
     * رصيدٌ دائن، وصفُّ التحصيل يبقى بما قُبض فعلًا — لا صفَّ ثانٍ ولا صفَّ سالب. وإلغاءُ التحصيل
     * (ردُّ المال) يُخرج صفَّه من المجموع ويُعيد الصندوق — مرّةً واحدة.
     */
    public function test_a_credit_note_reverses_revenue_and_a_cancelled_collection_returns_cash_without_double_counting(): void
    {
        $invoice = $this->invoice(100);
        $balance = fn (string $key) => round((float) Ledger::account($this->shop->id, $key)?->balance(), 3);
        $revenue0 = Ledger::netRevenue($this->shop->id);
        $cash0 = $balance('cash');

        $payment = $this->collect(100, [$invoice->id => 100]);
        $this->assertSame(100.0, $this->summary()['in']);

        \App\Support\CustomerInvoices::creditNote($invoice->fresh(), 30.0, \Tests\Support\ReturnNote::taxOf($invoice->fresh(), 30.0), 'أُعيد صنف', $this->owner->id, basis: 'return');

        $this->assertEqualsWithDelta(-30.0, Ledger::netRevenue($this->shop->id) - $revenue0, 0.0005, 'الإشعارُ لم يعكس صافي الإيراد في الدفتر');
        $this->assertEqualsWithDelta(100.0, $balance('cash') - $cash0, 0.0005, 'الإشعارُ حرّك الصندوق');
        $this->assertCount(1, $this->rows(), 'الإشعارُ كتب صفًّا في الحركة');
        $this->assertSame(100.0, $this->summary()['in'], 'المقبوضُ فعلًا لا يتغيّر بالإشعار');
        $this->assertEqualsWithDelta(30.0, \App\Support\Receivables::credit($this->shop->id), 0.0005, 'الزائدُ بعد الإشعار رصيدٌ للعميل');

        \App\Support\CustomerPayments::cancel($payment->fresh(), 'رُدّ المال للعميل', $this->owner->id);
        $this->assertSame(0.0, $this->summary()['in'], 'التحصيلُ الملغى بقي في المجموع');
        $this->assertCount(1, $this->rows(), 'صفُّ التحصيل الملغى يبقى مقروءًا');
        $this->assertEqualsWithDelta(0.0, $balance('cash') - $cash0, 0.0005, 'المالُ لم يعد من الصندوق مرّةً واحدة');
    }

    public function test_backfill_dry_run_sends_not_one_write_statement(): void
    {
        $a = $this->invoice(100);
        $this->collect(60, [$a->id => 60]);
        $this->collect(40, [$a->id => 40]);
        $this->wipeRows();

        $writes = [];
        \Illuminate\Support\Facades\DB::listen(function ($q) use (&$writes) {
            if (preg_match('/^\s*(insert|update|delete|create|alter|drop)\b/i', $q->sql)) {
                $writes[] = $q->sql;
            }
        });
        $this->artisan('finance:backfill-collections')->assertSuccessful();
        $this->artisan('finance:backfill-collections', ['--dry-run' => true, '--apply' => true])->assertSuccessful();
        $this->assertSame([], $writes, 'التجريب كتب');
        $this->assertCount(0, $this->rows());
    }

    public function test_the_migration_is_not_undone_while_collection_rows_exist(): void
    {
        $a = $this->invoice(100);
        $this->collect(100, [$a->id => 100]);

        try {
            (require database_path('migrations/2026_12_31_090000_a_customer_collection_is_a_row_in_the_financial_movement.php'))->down();
            $this->fail('الرجوع أسقط ربط التحصيل وتحته صفوف');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('collection rows exist', $e->getMessage());
        }
        $this->assertNotNull($this->rows()->sole()->customer_payment_id);
    }
}
