<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SaudPurchases;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * مشترياتُ الموردين في «المصروفات الشهرية» وسدادُها من بنكٍ يُختار — لمتجر سعود وحده.
 *
 * ما يُحرَس: يُخصم البنكُ المختار مرّةً واحدة وعند السداد وحده؛ والآجلُ مستحقٌّ بلا خصم؛
 * والمعلَّقُ لا أثرَ له؛ وأمرُ الشراء لا يُضاعف شيئًا؛ والعكسُ يُعيد المالَ ويُبقي الأثر؛
 * ولا يدخل شيءٌ منها مصروفاتِ الربح. ومتجرٌ ليس في القائمة يبقى كما كان حرفًا.
 */
class SaudPurchasesShowInMonthlyExpensesAndLeaveTheChosenBankTest extends TestCase
{
    use RefreshDatabase;

    private Business $saud;

    private User $owner;

    private Supplier $supplier;

    private BankAccount $primary;

    private BankAccount $second;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        [$this->saud, $this->owner, $this->supplier, $this->primary, $this->second] = $this->shop('saud@abaad.om');
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->saud->id]]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Supplier, 3: BankAccount, 4: BankAccount} */
    private function shop(string $email): array
    {
        $shop = Business::create(['name' => 'متجر '.$email, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($shop->id);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create([
            'business_id' => $shop->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $supplier = Supplier::create(['business_id' => $shop->id, 'name' => 'ورد الخليج']);

        $this->actingAs($owner);
        $this->post(route('admin.finance.banks.store'), [
            'bank_name' => 'بنك مسقط', 'opening_balance' => 1000, 'opening_date' => '2027-01-01',
        ])->assertSessionHasNoErrors();
        $this->post(route('admin.finance.banks.store'), [
            'bank_name' => 'بنك ظفار', 'opening_balance' => 1000, 'opening_date' => '2027-01-01',
        ])->assertSessionHasNoErrors();

        $banks = BankAccount::where('business_id', $shop->id)->orderBy('id')->get();

        return [$shop, $owner, $supplier, $banks[0], $banks[1]];
    }

    private function balance(BankAccount $bank): float
    {
        return round(Bank::leaf((int) $bank->business_id, $bank->id)->balance(), 3);
    }

    private function invoice(array $over = [], ?Business $shop = null, ?Supplier $supplier = null): SupplierInvoice
    {
        $shop ??= $this->saud;
        $supplier ??= $this->supplier;

        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $supplier->id,
            'supplier_ref' => 'S-'.random_int(10000, 99999),
            'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0,
        ])->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $shop->id)->latest('id')->firstOrFail();
    }

    private function paymentEntries(SupplierInvoice $invoice)
    {
        return JournalEntry::where('business_id', $invoice->business_id)
            ->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $invoice->id)
            ->where('source', 'سداد مورّد');
    }

    /** @return array<string, mixed> */
    private function purchasesOnExpensesScreen(): array
    {
        $props = null;
        $this->get(route('admin.expenses.index'))->assertOk()
            ->assertInertia(function (Assert $page) use (&$props) {
                $page->has('supplierPurchases');
                $props = $page->toArray()['props'];
            });

        return $props;
    }

    /* ---------------------------- الاعتمادُ مع السداد ---------------------------- */

    public function test_approval_paid_now_leaves_the_chosen_bank_once_and_shows_in_monthly_expenses(): void
    {
        $invoice = $this->invoice();

        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasNoErrors();

        $invoice->refresh();
        $this->assertSame(SupplierInvoices::APPROVED, $invoice->approval_status);
        $this->assertSame('مدفوع', $invoice->status);
        $this->assertSame(300.0, (float) $invoice->paid);
        $this->assertSame($this->second->id, (int) $invoice->bank_account_id);

        // البنكُ المختار وحده نقص، ومرّةً واحدة — والرئيسيُّ لم يُمسّ
        $this->assertSame(700.0, $this->balance($this->second));
        $this->assertSame(1000.0, $this->balance($this->primary));
        $this->assertSame(1, $this->paymentEntries($invoice)->count());
        $this->assertSame(0.0, Ledger::balance($this->saud->id, 'payable'));
        $this->assertTrue(Ledger::trialBalance($this->saud->id)['balanced']);

        // ولا مصروفَ مكتوب: الثمنُ مخزونٌ لا مصروفُ تشغيل
        $this->assertSame(0, Expense::withTrashed()->where('business_id', $this->saud->id)->count());
        $this->assertSame(300.0, Ledger::balance($this->saud->id, 'inventory'));

        $props = $this->purchasesOnExpensesScreen();
        // داخل المجاميع المعروضة (قرارُ المالك 2026-12-07): المدفوعُ في «المدفوع» — عرضًا لا قيدًا
        $this->assertSame(300.0, (float) $props['monthTotal'], 'المشترياتُ المدفوعة في مجموع الشهر المعروض');
        $this->assertSame(0.0, (float) $props['monthUnpaid']);
        $this->assertSame(1, $props['monthCount']);
        $p = $props['supplierPurchases'];
        $this->assertSame(SaudPurchases::CATEGORY, $p['category']);
        $this->assertCount(1, $p['rows']);
        $row = $p['rows'][0];
        $this->assertSame('ورد الخليج', $row['supplier']);
        $this->assertSame(300.0, (float) $row['total']);
        $this->assertSame('مدفوع', $row['status']);
        $this->assertSame($this->second->displayName(), $row['bank']);
        $this->assertSame([$this->second->displayName()], $row['paid_from']);
        $this->assertSame($invoice->supplier_ref, $row['reference']);
        $this->assertNotNull($row['entry'], 'بلا رقم قيد الاعتماد');
        $this->assertStringEndsWith('/purchases/invoices/'.$invoice->id, $row['url']);
        $this->assertEquals(['count' => 1, 'total' => 300.0, 'paid' => 300.0, 'outstanding' => 0.0], $p['totals']);
    }

    public function test_approve_now_on_writing_pays_from_the_chosen_bank_in_the_same_step(): void
    {
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'S-NOW',
            'issued_at' => now()->toDateString(), 'subtotal' => 80, 'tax' => 0,
            'approve_now' => 1, 'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasNoErrors();

        $invoice = SupplierInvoice::where('supplier_ref', 'S-NOW')->firstOrFail();
        $this->assertSame('مدفوع', $invoice->status);
        $this->assertSame(920.0, $this->balance($this->second));
        $this->assertSame(1, $this->paymentEntries($invoice)->count());
    }

    public function test_approving_twice_or_paying_in_full_twice_moves_the_money_once(): void
    {
        $invoice = $this->invoice();
        $payload = ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id];

        $this->post(route('admin.purchases.invoices.approve', $invoice->id), $payload)->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), $payload)->assertSessionHasErrors('approve');

        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true),
            'amount' => 300, 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasErrors('amount');

        $this->assertSame(1, $this->paymentEntries($invoice)->count());
        $this->assertSame(700.0, $this->balance($this->second));
        $this->assertSame(300.0, (float) $invoice->fresh()->paid);
    }

    public function test_a_payment_that_fails_takes_the_approval_back_with_it(): void
    {
        $invoice = $this->invoice();

        // أكثرُ من السند — يسقط السدادُ فيسقط الاعتمادُ معه
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id, 'pay_amount' => 999,
        ])->assertSessionHasErrors('approve');

        $this->assertSame(SupplierInvoices::PENDING, $invoice->fresh()->approval_status);
        $this->assertSame(0, JournalEntry::where('business_id', $this->saud->id)
            ->where('sourceable_type', SupplierInvoice::class)->count());
        $this->assertSame(1000.0, $this->balance($this->second));
    }

    public function test_another_shops_bank_is_refused_and_nothing_is_approved(): void
    {
        [, , , $foreignBank] = $this->shop('other@abaad.om');
        $this->actingAs($this->owner);
        $invoice = $this->invoice();

        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $foreignBank->id,
        ])->assertSessionHasErrors('approve');

        $this->assertSame(SupplierInvoices::PENDING, $invoice->fresh()->approval_status);
        $this->assertSame(1000.0, $this->balance($foreignBank));
    }

    /* ---------------------------- الآجلُ والمعلَّق ---------------------------- */

    public function test_a_credit_purchase_shows_as_due_without_touching_any_bank_until_paid(): void
    {
        $invoice = $this->invoice(['due_at' => now()->addDays(30)->toDateString()]);

        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 0, 'bank_account_id' => $this->second->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame(1000.0, $this->balance($this->primary));
        $this->assertSame(0, $this->paymentEntries($invoice)->count());
        $this->assertSame(300.0, Ledger::balance($this->saud->id, 'payable'));

        $row = $this->purchasesOnExpensesScreen()['supplierPurchases']['rows'][0];
        $this->assertSame('غير مدفوع', $row['status']);
        $this->assertSame(300.0, (float) $row['outstanding']);
        $this->assertSame($this->second->displayName(), $row['bank']);
        $this->assertSame([], $row['paid_from']);

        // جزءٌ ثمّ الباقي — من البنك المحفوظ على السند بلا أن يُسمّى ثانيةً
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true),
            'amount' => 100, 'paid_at' => now()->toDateString(), 'from' => 'bank',
        ])->assertSessionHasNoErrors();
        $this->assertSame('جزئي', $invoice->fresh()->status);
        $this->assertSame(900.0, $this->balance($this->second));

        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true),
            'amount' => 200, 'paid_at' => now()->toDateString(), 'from' => 'bank',
        ])->assertSessionHasNoErrors();
        $this->assertSame('مدفوع', $invoice->fresh()->status);
        $this->assertSame(700.0, $this->balance($this->second));
        $this->assertSame(1000.0, $this->balance($this->primary));
        $this->assertSame(0.0, Ledger::balance($this->saud->id, 'payable'));
    }

    public function test_a_draft_has_no_effect_anywhere(): void
    {
        $this->invoice();

        $this->assertSame(0, JournalEntry::where('business_id', $this->saud->id)
            ->where('sourceable_type', SupplierInvoice::class)->count());
        $this->assertSame(1000.0, $this->balance($this->primary));
        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame([], $this->purchasesOnExpensesScreen()['supplierPurchases']['rows']);
    }

    /* ---------------------------- أمرُ الشراء ---------------------------- */

    public function test_an_invoice_on_a_received_order_is_deducted_once_and_inventory_is_not_doubled(): void
    {
        $product = Product::create(['business_id' => $this->saud->id, 'name' => 'باقة', 'price' => 10, 'cost' => 3, 'quantity' => 0]);
        $po = PurchaseOrder::create([
            'business_id' => $this->saud->id,
            'branch_id' => Branch::where('business_id', $this->saud->id)->value('id'),
            'number' => 'PO-7001', 'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => 300, 'ordered_at' => now(),
        ]);
        $po->items()->create(['product_id' => $product->id, 'name' => 'باقة', 'cost' => 3, 'quantity' => 100]);

        $this->post(route('admin.purchases.receive', $po->id), [
            'items' => [['id' => $po->items()->first()->id, 'quantity' => 100]],
        ])->assertSessionHasNoErrors();
        $this->approvePendingReceipts($this->saud->id, $this->owner);

        // الاستلامُ لا يمسّ بنكًا
        $this->assertSame(1000.0, $this->balance($this->primary));
        $this->assertSame(1000.0, $this->balance($this->second));

        $invoice = $this->invoice(['purchase_order_id' => $po->id]);
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->primary->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(700.0, $this->balance($this->primary));
        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame(1, $this->paymentEntries($invoice)->count());
        $this->assertSame(300.0, Ledger::balance($this->saud->id, 'inventory'), 'تضاعف المخزون');
        $this->assertSame(0.0, Ledger::balance($this->saud->id, 'goods_received_not_invoiced'));

        $p = $this->purchasesOnExpensesScreen()['supplierPurchases'];
        $this->assertCount(1, $p['rows'], 'الأمرُ وسندُه صفّان');
        $this->assertSame('PO-7001', $p['rows'][0]['order']);
        $this->assertEquals(300.0, $p['totals']['total']);
    }

    /* ---------------------------- العكسُ والإلغاء ---------------------------- */

    public function test_reversing_the_payment_returns_the_money_and_then_the_invoice_cancels_keeping_its_trail(): void
    {
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasNoErrors();

        // المدفوعُ لا يُلغى قبل عكس سداده
        $this->post(route('admin.purchases.invoices.cancel', $invoice->id), ['reason' => 'خطأ'])
            ->assertSessionHasErrors('approve');

        $entry = $this->paymentEntries($invoice)->firstOrFail();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $entry->id]), ['reason' => 'دُفع خطأً'])
            ->assertSessionHasNoErrors();
        // والعكسُ لا يقع مرّتين
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $entry->id]), ['reason' => 'ثانية'])
            ->assertSessionHasErrors('amount');

        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame(0.0, (float) $invoice->fresh()->paid);
        $this->assertSame('غير مدفوع', $invoice->fresh()->status);
        $this->assertSame(300.0, Ledger::balance($this->saud->id, 'payable'));

        $this->post(route('admin.purchases.invoices.cancel', $invoice->id), ['reason' => 'سندٌ مكرّر'])
            ->assertSessionHasNoErrors();

        $this->assertSame(0.0, Ledger::balance($this->saud->id, 'payable'));
        $this->assertSame(0.0, Ledger::balance($this->saud->id, 'inventory'));
        // الأثرُ باقٍ: اعتمادٌ وعكسُه، وسدادٌ وعكسُه
        $this->assertSame(4, JournalEntry::where('business_id', $this->saud->id)
            ->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $invoice->id)->count());
        $this->assertTrue(Ledger::trialBalance($this->saud->id)['balanced']);

        $p = $this->purchasesOnExpensesScreen()['supplierPurchases'];
        $this->assertSame(SupplierInvoices::CANCELLED, $p['rows'][0]['status']);
        $this->assertEquals(['count' => 0, 'total' => 0.0, 'paid' => 0.0, 'outstanding' => 0.0], $p['totals']);
    }

    public function test_the_invoice_page_lists_each_payment_with_its_bank_and_reversal(): void
    {
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id, 'pay_amount' => 120,
        ])->assertSessionHasNoErrors();

        $this->assertSame(880.0, $this->balance($this->second));
        $this->assertSame('جزئي', $invoice->fresh()->status);

        $this->get(route('admin.purchases.invoices.show', $invoice->id))->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('saudPurchases.bank_account_id', (string) $this->second->id)
                ->has('saudPurchases.banks', 2)
                ->where('saudPurchases.payments.0.amount', 120)
                ->where('saudPurchases.payments.0.from', $this->second->displayName())
                ->where('saudPurchases.payments.0.reversed', false));
    }

    /* ---------------------------- متجرٌ آخر كما كان ---------------------------- */

    public function test_another_merchant_is_untouched_even_when_it_sends_the_new_fields(): void
    {
        [$other, $owner, $supplier, $primary, $second] = $this->shop('plain@abaad.om');
        $this->actingAs($owner);

        $invoice = $this->invoice([], $other, $supplier);

        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $second->id,
        ])->assertSessionHasNoErrors();

        // اعتمادٌ كما كان: لا سداد، ولا بنكٌ محفوظ
        $invoice->refresh();
        $this->assertSame(SupplierInvoices::APPROVED, $invoice->approval_status);
        $this->assertNull($invoice->bank_account_id);
        $this->assertSame(0, $this->paymentEntries($invoice)->count());
        $this->assertSame(1000.0, $this->balance($second));

        // والسدادُ «من البنك» يذهب إلى الرئيسيّ كما كان، ولو سُمّي غيرُه
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true),
            'amount' => 50, 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $second->id,
        ])->assertSessionHasNoErrors();
        $this->assertSame(950.0, $this->balance($primary));
        $this->assertSame(1000.0, $this->balance($second));

        $entry = $this->paymentEntries($invoice)->firstOrFail();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $entry->id]), ['reason' => 'x'])
            ->assertNotFound();

        // ولا صفَّ «سداد سند مورّد» في حركته الماليّة — كما كان
        $this->assertSame(0, \App\Models\Transaction::where('business_id', $other->id)->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->count());

        $this->get(route('admin.expenses.index'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->missing('supplierPurchases'));
        $this->get(route('admin.purchases.invoices.show', $invoice->id))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->missing('saudPurchases')->missing('can.reverse'));
        $this->get(route('admin.purchases.invoices'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->missing('saudPurchases'));
    }

    public function test_the_list_is_by_id_only_and_the_shop_in_it_sees_its_banks_on_the_invoices_screen(): void
    {
        $this->assertTrue(SaudPurchases::allowed($this->saud->id));
        $this->assertFalse(SaudPurchases::allowed($this->saud->id + 1));

        config(['storefront.saud_purchases_expense_link_businesses' => []]);
        $this->assertFalse(SaudPurchases::allowed($this->saud->id));

        config(['storefront.saud_purchases_expense_link_businesses' => [$this->saud->id]]);
        $this->get(route('admin.purchases.invoices'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('saudPurchases.banks', 2));
    }

    /** سدادٌ جزئيٌّ بضغطتين أو بإعادة إرسالٍ بعد ردٍّ ضاع — رمزُ المحاولة نفسُه يُقيَّد مرّة؛ ورمزٌ جديدٌ سدادٌ جديد */
    public function test_a_repeated_partial_payment_with_the_same_attempt_key_moves_the_money_once(): void
    {
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), ['pay_now' => 0, 'bank_account_id' => $this->second->id])->assertSessionHasNoErrors();

        $once = ['amount' => 100, 'paid_at' => now()->toDateString(), 'from' => 'bank', 'request_key' => 'attempt-1'];
        // الأوّلُ يُقال له «سُجّل»، والمعادُ «سُجّل من قبل» — والرمزُ محفوظٌ في القاعدة لا في الكاش
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), $once)->assertSessionHasNoErrors()
            ->assertSessionHas('toast', fn ($t) => $t['msg'] === 'سُجّل السداد');
        \Illuminate\Support\Facades\Cache::flush();
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), $once)->assertSessionHasNoErrors()
            ->assertSessionHas('toast', fn ($t) => str_contains($t['msg'], 'سُجّل من قبل'));
        $this->assertSame(1, $this->paymentEntries($invoice)->count(), 'الرمزُ نفسُه قُيّد مرّتين');
        $this->assertSame(900.0, $this->balance($this->second));

        // والرمزُ نفسُه بمبلغٍ آخر طلبٌ آخر: يُردّ ولا يُكتب شيء
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['amount' => 40] + $once)->assertSessionHasErrors('amount');
        $this->assertSame(1, $this->paymentEntries($invoice)->count());
        // وببنكٍ آخر كذلك — البنكُ داخلَ البصمة
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['bank_account_id' => $this->primary->id] + $once)->assertSessionHasErrors('amount');
        $this->assertSame(1, $this->paymentEntries($invoice)->count());
        // والمفتاحُ على القيد بآليّة main الواحدة (#380)، لا في صفّ الحركة
        $this->assertSame('attempt-1', $this->paymentEntries($invoice)->sole()->request_key);
        $this->assertSame(0, \App\Models\Transaction::whereNotNull('client_uuid')->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->count());

        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => 'attempt-2'] + $once)->assertSessionHasNoErrors();
        $this->assertSame(2, $this->paymentEntries($invoice)->count(), 'سدادٌ جديدٌ برمزٍ جديد');
        $this->assertSame(800.0, $this->balance($this->second));

        // وفشلٌ يفكّ الرمز: يُعاد به فيُقيَّد
        $over = ['amount' => 5000, 'request_key' => 'attempt-3'] + $once;
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), $over)->assertSessionHasErrors('amount');
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['amount' => 50] + $over)->assertSessionHasNoErrors();
        $this->assertSame(3, $this->paymentEntries($invoice)->count());
        $this->assertSame(750.0, $this->balance($this->second));
    }

    /** السدادُ عند الاعتماد وبعده يظهر في «الحركة الماليّة» خارجًا مرّةً — ويخرج من مجموعها إن عُكس ويبقى صفُّه */
    public function test_every_payment_shows_once_in_the_financial_movement_and_a_reversal_leaves_the_total(): void
    {
        $finance = fn () => \App\Support\Lists\TransactionsList::filtered(\Illuminate\Http\Request::create('/finance/transactions'));
        $rows = fn () => \App\Models\Transaction::where('business_id', $this->saud->id)->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->orderBy('id')->get();

        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id, 'pay_amount' => 100])
            ->assertSessionHasNoErrors();
        // اعتمادٌ ثانٍ لا يكتب صفًّا
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id]);
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true), 'amount' => 50, 'paid_at' => now()->toDateString(), 'from' => 'cash'])->assertSessionHasNoErrors();

        $this->assertCount(2, $rows());
        [$bankRow, $cashRow] = $rows()->all();
        $paid = (float) $invoice->fresh()->paid;
        $this->assertSame('مصروف', $bankRow->type);
        $this->assertSame($this->second->id, (int) $bankRow->bank_account_id);
        $this->assertSame(\App\Support\PaymentMethods::TRANSFER, $bankRow->method);
        $this->assertSame(\App\Support\PaymentMethods::CASH, $cashRow->method);
        $this->assertNull($cashRow->bank_account_id);
        $this->assertEqualsWithDelta($paid, (float) $bankRow->amount + (float) $cashRow->amount, 0.0005, 'صفوفُ الحركة = ما سُدّد على السند');
        $this->assertStringContainsString($invoice->supplier_ref, $bankRow->description);
        $this->assertStringContainsString('ورد الخليج', $bankRow->description);
        $this->assertSame($this->paymentEntries($invoice)->pluck('id')->sort()->values()->all(), $rows()->pluck('journal_entry_id')->sort()->values()->all(), 'كلُّ صفٍّ لقيد سداده — لا قيدَ ثانٍ');
        $this->assertEqualsWithDelta($paid, (float) $finance()->notCancelled()->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->sum('amount'), 0.0005);
        $this->assertEqualsWithDelta(1000.0 - (float) $bankRow->amount, $this->balance($this->second), 0.0005, 'البنكُ نقص بالقيد وحده — الصفُّ لا يحرّكه');
        // ولا مصروفَ ولا تكلفة
        $this->assertSame(0, Expense::withTrashed()->where('business_id', $this->saud->id)->count());

        // والعكسُ يُخرجه من المجموع ويبقيه موسومًا
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $bankRow->journal_entry_id]), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->assertCount(2, $rows());
        $this->assertTrue($bankRow->fresh()->isCancelled());
        $this->assertFalse($cashRow->fresh()->isCancelled());
        $this->assertEqualsWithDelta((float) $cashRow->amount, (float) $finance()->notCancelled()->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->sum('amount'), 0.0005);
    }

    /**
     * المشترياتُ في مجاميع المصروفات المعروضة — المدفوعُ والمستحقّ والباقي — ولا تتضاعف بها القيود
     * ولا تكلفةُ البضاعة ولا الربح. وتاجرٌ آخر بسنداتٍ مثلها مجاميعُه كما كانت.
     */
    public function test_purchases_enter_the_shown_monthly_totals_without_a_second_entry_or_cost(): void
    {
        Expense::create(['business_id' => $this->saud->id, 'type' => 'إيجار', 'amount' => 40, 'spent_at' => now()->startOfMonth()->addDay(), 'status' => Expense::PAID]);
        $paidNow = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $paidNow->id), ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id])->assertSessionHasNoErrors();
        $credit = $this->invoice(['supplier_ref' => 'INV-CREDIT']);
        $this->post(route('admin.purchases.invoices.approve', $credit->id), ['pay_now' => 0])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.pay', $credit->id), ['request_key' => uniqid('pay', true), 'amount' => 100, 'paid_at' => now()->toDateString(), 'from' => 'cash'])->assertSessionHasNoErrors();
        $draft = $this->invoice(['supplier_ref' => 'INV-DRAFT']);

        $entries = JournalEntry::where('business_id', $this->saud->id)->count();
        $props = $this->purchasesOnExpensesScreen();
        $this->assertSame(440.0, (float) $props['monthTotal'], 'المدفوع = الإيجار + ٣٠٠ + ١٠٠');
        $this->assertSame(200.0, (float) $props['monthUnpaid'], 'المستحقّ = باقي الآجل وحده — لا المسودّة');
        $this->assertSame(3, $props['monthCount']);
        $this->assertSame(440.0, (float) $props['totalAmount']);
        $this->assertSame(200.0, (float) $props['unpaidAmount']);
        $this->assertEquals(['count' => 2, 'total' => 600.0, 'paid' => 400.0, 'outstanding' => 200.0], $props['supplierPurchases']['totals']);

        // ولا قيدَ ولا مصروفَ يولد من العرض، والمخزونُ مرّةً، ولا تكلفةَ قبل البيع، والربحُ لا يقرأ المشتريات
        $this->assertSame($entries, JournalEntry::where('business_id', $this->saud->id)->count(), 'فتحُ الشاشة كتب قيدًا');
        $this->assertSame(1, Expense::where('business_id', $this->saud->id)->count(), 'الإيجارُ وحده مصروفٌ مكتوب');
        $this->assertSame(600.0, Ledger::balance($this->saud->id, 'inventory'));
        $this->assertSame(0.0, (float) Ledger::balance($this->saud->id, 'cogs'));
        $this->assertSame(1, \App\Support\Profitability::expenses($this->saud->id, null)->count());
        $this->assertTrue(Ledger::trialBalance($this->saud->id)['balanced']);
        $this->assertNotNull($draft->fresh());

        // وتاجرٌ آخر: سندٌ معتمدٌ مثلُه لا يدخل مجاميعَه
        [$other, $owner, $supplier] = $this->shop('plain2@abaad.om');
        $this->actingAs($owner);
        $theirs = $this->invoice([], $other, $supplier);
        $this->post(route('admin.purchases.invoices.approve', $theirs->id), ['pay_now' => 1, 'pay_from' => 'bank'])->assertSessionHasNoErrors();
        $this->get(route('admin.expenses.index'))->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('monthTotal', fn ($v) => (float) $v === 0.0)->where('monthUnpaid', fn ($v) => (float) $v === 0.0)
            ->where('totalAmount', fn ($v) => (float) $v === 0.0)->missing('supplierPurchases'));
    }

    /**
     * عكسُ الدفعة فعلٌ غيرُ السداد: من يسدّد وحدَه لا يعكس ولا يُرسم له الزرّ؛ ومن يملك معه
     * عكسَ القيد (`journal.reverse`) يعكس — والعكسُ مسجَّلٌ في سجلّ النشاط بسببه وقيدَيه.
     */
    public function test_a_payer_without_the_reversal_permission_cannot_reverse_a_payment(): void
    {
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id, 'pay_amount' => 100,
        ])->assertSessionHasNoErrors();
        $entry = $this->paymentEntries($invoice)->sole();

        $payer = User::create(['business_id' => $this->saud->id, 'name' => 'المحاسب', 'email' => 'payer@saud.om', 'password' => bcrypt('x'),
            'role' => 'custom', 'status' => 'نشط', 'permissions' => ['dashboard', 'purchases', \App\Support\Permissions::INVOICE_VIEW, \App\Support\Permissions::INVOICE_PAY]]);
        $this->actingAs($payer);
        $this->get(route('admin.purchases.invoices.show', $invoice->id))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('can.pay', true)->where('can.reverse', false));
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $entry->id]), ['reason' => 'محاولة'])->assertForbidden();
        $this->assertSame(0, JournalEntry::where('reverses_id', $entry->id)->count());
        $this->assertSame(900.0, $this->balance($this->second));

        $reverser = User::create(['business_id' => $this->saud->id, 'name' => 'المدير المالي', 'email' => 'cfo@saud.om', 'password' => bcrypt('x'),
            'role' => 'custom', 'status' => 'نشط', 'permissions' => ['dashboard', 'purchases', 'finance', \App\Support\Permissions::INVOICE_VIEW, \App\Support\Permissions::INVOICE_PAY, \App\Support\Permissions::JOURNAL_REVERSE]]);
        $this->actingAs($reverser);
        $this->get(route('admin.purchases.invoices.show', $invoice->id))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('can.reverse', true));
        $this->post(route('admin.purchases.invoices.payments.reverse', [$invoice->id, $entry->id]), ['reason' => 'دُفع خطأً'])->assertSessionHasNoErrors();
        $this->assertSame(1, JournalEntry::where('reverses_id', $entry->id)->count());
        $this->assertSame(1000.0, $this->balance($this->second));

        // وأثرُه في سجلّ النشاط: من عكس، وسببُه، والقيدان
        $log = \App\Models\ActivityLog::where('business_id', $this->saud->id)->where('subject_type', 'supplier_invoice')
            ->where('subject_id', $invoice->id)->where('description', 'like', 'عكس دفعة%')->sole();
        $this->assertSame('المدير المالي', $log->user_name);
        $this->assertStringContainsString('دُفع خطأً', $log->description);
        $this->assertStringContainsString($entry->number, $log->description);
    }

    /**
     * الشاشةُ وملفُّ Excel وملفُّ PDF رقمٌ واحدٌ للفترة نفسِها — المصروفاتُ والرواتبُ ومشترياتُ سعود من
     * مصدرٍ واحد (`ExpenseTotals`). ومتجرٌ غيرُ سعود: لا سطرَ مشترياتٍ في ملفّه ولا في شاشته.
     */
    public function test_the_screen_the_workbook_and_the_pdf_say_one_total_for_the_period(): void
    {
        Expense::create(['business_id' => $this->saud->id, 'type' => 'إيجار', 'description' => 'إيجار', 'amount' => 50, 'method' => 'نقدي', 'status' => Expense::PAID, 'spent_at' => now()->toDateString()]);
        Expense::create(['business_id' => $this->saud->id, 'type' => 'كهرباء', 'description' => 'كهرباء', 'amount' => 20, 'method' => 'نقدي', 'status' => Expense::UNPAID, 'spent_at' => now()->toDateString()]);
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id, 'pay_amount' => 100,
        ])->assertSessionHasNoErrors();
        User::create(['business_id' => $this->saud->id, 'name' => 'سارة', 'email' => 'sara@saud.om', 'password' => bcrypt('x'),
            'role' => 'cashier', 'status' => 'نشط', 'basic_salary' => 400, 'allowances' => 0]);
        \App\Support\PayrollAccruals::syncMonth($this->saud->id, now());

        $month = now()->format('Y-m');
        $screen = null;
        $this->get(route('admin.expenses.index', ['month' => $month]))->assertOk()
            ->assertInertia(function (Assert $page) use (&$screen) {
                $screen = $page->toArray()['props'];
            });
        // مصروفاتٌ 50 مدفوعة و20 مستحقّة، وسندٌ بثلاثمئة سُدّد منه مئة، وراتبٌ بأربعمئة لم يُصرف
        $this->assertSame(150.0, (float) $screen['monthTotal']);
        $this->assertSame(620.0, (float) $screen['monthUnpaid']);
        $this->assertSame(4, $screen['monthCount']);

        $res = $this->get($this->exportRoute('admin.expenses.xlsx', ['month' => $month]))->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'xlsx');
        file_put_contents($path, $res->streamedContent());
        $rows = \PhpOffice\PhpSpreadsheet\IOFactory::load($path)->getActiveSheet()->toArray(null, false, false);
        @unlink($path);
        $line = function (string $label) use ($rows): ?float {
            foreach ($rows as $row) {
                foreach ($row as $i => $cell) {
                    if (is_string($cell) && str_starts_with($cell, $label)) {
                        return (float) $row[$i + 1];
                    }
                }
            }

            return null;
        };
        $this->assertSame((float) $screen['monthTotal'], $line('إجمالي المدفوع في الفترة'));
        $this->assertSame((float) $screen['monthUnpaid'], $line('إجمالي المستحق في الفترة'));
        $this->assertSame((float) $screen['monthCount'], $line('عدد السجلات في الفترة'));
        $this->assertSame(100.0, $line('مشتريات الموردين: المدفوع'));
        $this->assertSame(200.0, $line('مشتريات الموردين: المتبقي'));
        $this->assertSame(400.0, $line('رواتب الموظفين: المتبقي'));
        $this->assertSame(50.0, $line('المصروفات المسجلة: المدفوع'));

        $pdf = null;
        \Illuminate\Support\Facades\View::composer('pdf.expenses-report', function ($view) use (&$pdf) {
            $pdf = $view->getData()['periodTotals'];
        });
        $this->get($this->exportRoute('admin.expenses.exportPdf', ['month' => $month]))->assertOk();
        $this->assertSame(\App\Support\ExpenseTotals::exportLines(\App\Support\ExpenseTotals::of(
            $this->saud->id, \App\Support\ListFilters::expensePeriod(\Illuminate\Http\Request::create('/', 'GET', ['month' => $month])), $this->owner)), $pdf);
        $totalPaid = collect($pdf)->first(fn ($l) => str_starts_with($l[0], 'إجمالي المدفوع في الفترة'))[1];
        $this->assertSame((float) $screen['monthTotal'], $totalPaid);

        // ومتجرٌ غيرُ سعود: لا سطرَ مشترياتٍ في ملفّه
        [$other, $otherOwner] = $this->shop('plain@abaad.om');
        $this->actingAs($otherOwner);
        $res = $this->get($this->exportRoute('admin.expenses.xlsx', ['month' => $month], $other->id))->assertOk();
        $this->assertStringNotContainsString('مشتريات الموردين', (string) json_encode(
            \PhpOffice\PhpSpreadsheet\IOFactory::load(tap(tempnam(sys_get_temp_dir(), 'xlsx'), fn ($p) => file_put_contents($p, $res->streamedContent())))
                ->getActiveSheet()->toArray(null, false, false), JSON_UNESCAPED_UNICODE));
    }

    /** أمرُ شراءٍ أُرسل — ولو استُلم — بلا سند مورّد: ليس مصروفًا ولا يدخل المجاميع؛ يُعترف بالشراء بسنده */
    public function test_a_purchase_order_without_its_supplier_invoice_is_not_an_expense(): void
    {
        $product = Product::create(['business_id' => $this->saud->id, 'name' => 'باقة', 'price' => 10, 'cost' => 3, 'quantity' => 0]);
        $po = PurchaseOrder::create([
            'business_id' => $this->saud->id, 'branch_id' => Branch::where('business_id', $this->saud->id)->value('id'),
            'number' => 'PO-7002', 'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => 300, 'ordered_at' => now(),
        ]);
        $po->items()->create(['product_id' => $product->id, 'name' => 'باقة', 'cost' => 3, 'quantity' => 100]);

        $props = $this->purchasesOnExpensesScreen();
        $this->assertSame([], $props['supplierPurchases']['rows']);
        $this->assertEquals(0.0, $props['monthTotal']);
        $this->assertEquals(0.0, $props['monthUnpaid']);

        $this->post(route('admin.purchases.receive', $po->id), ['items' => [['id' => $po->items()->first()->id, 'quantity' => 100]]])->assertSessionHasNoErrors();
        $this->approvePendingReceipts($this->saud->id, $this->owner);
        $props = $this->purchasesOnExpensesScreen();
        $this->assertSame([], $props['supplierPurchases']['rows'], 'الاستلامُ بلا سندٍ ليس مصروفًا');
        $this->assertEquals(0.0, $props['monthUnpaid']);
        $this->assertSame(1000.0, $this->balance($this->primary));
    }

    /**
     * يومُ الاعتراف غيرُ يوم الدفع: السندُ في شهر إصداره على شاشة المصروفات، والسدادُ في «الحركة
     * الماليّة» وفي البنك يومَ سداده — ولا يظهر السندُ في شهر سداده مصروفًا ثانيًا.
     */
    public function test_a_purchase_is_recognised_on_its_issue_day_and_its_payment_moves_money_on_its_own_day(): void
    {
        $invoice = $this->invoice(['issued_at' => '2027-01-20']);
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), ['pay_now' => 0, 'bank_account_id' => $this->second->id])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), ['request_key' => uniqid('pay', true),
            'amount' => 100, 'paid_at' => '2027-02-10', 'from' => 'bank', 'request_key' => 'rec-1',
        ])->assertSessionHasNoErrors();

        $january = null;
        $this->get(route('admin.expenses.index', ['month' => '2027-01']))->assertOk()
            ->assertInertia(function (Assert $page) use (&$january) { $january = $page->toArray()['props']; });
        $this->assertCount(1, $january['supplierPurchases']['rows']);
        $this->assertEquals(100.0, $january['monthTotal']);
        $this->assertEquals(200.0, $january['monthUnpaid']);

        $february = null;
        $this->get(route('admin.expenses.index', ['month' => '2027-02']))->assertOk()
            ->assertInertia(function (Assert $page) use (&$february) { $february = $page->toArray()['props']; });
        $this->assertSame([], $february['supplierPurchases']['rows'], 'السندُ ظهر في شهر سداده مصروفًا ثانيًا');
        $this->assertEquals(0.0, $february['monthTotal']);

        $row = \App\Models\Transaction::where('business_id', $this->saud->id)->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->sole();
        $this->assertSame('2027-02-10', $row->occurred_at->toDateString());
        $this->assertSame('2027-02-10', $this->paymentEntries($invoice)->sole()->entry_date->toDateString());
        $this->assertSame(900.0, $this->balance($this->second));
    }

    public function test_the_migration_is_not_undone_while_an_invoice_carries_its_bank(): void
    {
        $invoice = $this->invoice();
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasNoErrors();

        try {
            (require database_path('migrations/2026_12_31_090100_a_supplier_invoice_remembers_the_bank_it_is_paid_from.php'))->down();
            $this->fail('الرجوع أسقط البنك المختار وتحته سندات');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('invoices already carry it', $e->getMessage());
        }
        $this->assertSame($this->second->id, (int) $invoice->fresh()->bank_account_id);
    }

    public function test_the_purchases_doors_open_for_shop_five_alone_never_for_a_new_shop_or_a_namesake(): void
    {
        // الملفُّ نفسُه لا ما ضبطه هذا الاختبار في setUp
        $this->assertSame([5], (require config_path('storefront.php'))['saud_purchases_expense_link_businesses']);
        config(['storefront.saud_purchases_expense_link_businesses' => [5]]);
        $this->assertTrue(\App\Support\SaudPurchases::allowed(5));
        foreach ([1, 4, 6, 999999] as $id) {
            $this->assertFalse(\App\Support\SaudPurchases::allowed($id), "المتجر {$id} فُتح له باب المشتريات");
        }
        // تاجرٌ جديد باسم سعود نفسه لا يرث شيئًا: البابُ بالرقم لا بالاسم
        $namesake = \App\Models\Business::create(['name' => 'RIBBON', 'type' => 'عام', 'status' => 'نشط']);
        $this->assertNotSame(5, (int) $namesake->id);
        $this->assertFalse(\App\Support\SaudPurchases::allowed((int) $namesake->id));
    }

    public function test_an_approver_without_the_pay_permission_cannot_take_money_from_a_bank_at_approval(): void
    {
        $invoice = $this->invoice();
        $approver = User::create(['business_id' => $this->saud->id, 'name' => 'المعتمِد', 'email' => 'approver@saud.om', 'password' => bcrypt('x'),
            'role' => 'custom', 'status' => 'نشط', 'permissions' => ['dashboard', 'purchases', \App\Support\Permissions::INVOICE_VIEW, \App\Support\Permissions::INVOICE_CREATE, \App\Support\Permissions::INVOICE_APPROVE]]);
        $this->actingAs($approver);

        // اعتمادٌ مع سداد: يُردّ كلُّه — لا اعتمادَ ولا قيدَ ولا خصم
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasErrors('approve');
        $this->assertNotSame(SupplierInvoices::APPROVED, $invoice->fresh()->approval_status);
        $this->assertSame(0, $this->paymentEntries($invoice)->count());
        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame(0, \App\Models\Transaction::where('business_id', $this->saud->id)->where('kind', \App\Models\Transaction::SUPPLIER_PAYMENT)->count());

        // وسندٌ يُكتب ويُعتمد ويُسدَّد في خطوةٍ واحدة: يُردّ كذلك ولا يُكتب شيء
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'S-NOPAY',
            'issued_at' => now()->toDateString(), 'subtotal' => 80, 'tax' => 0,
            'approve_now' => 1, 'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertSessionHasErrors();
        $this->assertNull(SupplierInvoice::where('supplier_ref', 'S-NOPAY')->first());
        $this->assertSame(1000.0, $this->balance($this->second));

        // وبلا سداد: يُعتمد آجلًا كما كان، ولا يمسّ بنكًا
        $this->post(route('admin.purchases.invoices.approve', $invoice->id), ['pay_now' => 0])->assertSessionHasNoErrors();
        $this->assertSame(SupplierInvoices::APPROVED, $invoice->fresh()->approval_status);
        $this->assertSame(0, $this->paymentEntries($invoice)->count());
        $this->assertSame(1000.0, $this->balance($this->second));
        $this->assertSame(1000.0, $this->balance($this->primary));

        // وبابُ السداد نفسُه مغلقٌ عليه
        $this->post(route('admin.purchases.invoices.pay', $invoice->id), [
            'request_key' => 'no-pay', 'amount' => 100, 'paid_at' => now()->toDateString(), 'from' => 'bank', 'bank_account_id' => $this->second->id,
        ])->assertForbidden();
        $this->assertSame(1000.0, $this->balance($this->second));
    }
}
