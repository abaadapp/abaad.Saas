<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\Profitability;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * «الصرف المباشر»: اعتمادٌ وسدادٌ معًا من حسابٍ ماليٍّ يُختار — مرّةً واحدة، بلا مصروفٍ ثانٍ ولا قيدِ تكلفةٍ ثانٍ.
 *
 * يُحرَس: الخصمُ محاسبيٌّ من البنك أو الصندوق مرّة؛ وإعادةُ الطلب بمفتاحه تُجاب بما كُتب (وكان الاعتمادُ الثاني
 * يُردّ «معتمدٌ مسبقًا» قبل بلوغ المفتاح)؛ والسدادُ الجزئيُّ فالكاملُ؛ وعكسُ الدفعة؛ والصلاحيّاتُ مستقلّة؛
 * والفترةُ المقفلة؛ ومخزونيٌّ لم يُستلم لا يُسدَّد. ومتجرُ سعود في القائمة يمرّ بالباب نفسِه كما كان.
 */
class ADirectSupplierBillIsApprovedAndPaidOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private BankAccount $bank;

    private BankAccount $bank2;

    private int $base = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function shop(?string $mode = 'direct'): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);
        foreach (['بنك مسقط', 'بنك ظفار'] as $name) {
            $this->post(route('admin.finance.banks.store'), ['bank_name' => $name, 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();
        }
        [$this->bank, $this->bank2] = BankAccount::where('business_id', $this->shop->id)->orderBy('id')->get()->all();

        $this->base = JournalEntry::where('business_id', $this->shop->id)->count();

        if ($mode) {
            $this->post(route('admin.purchases.settings.billMode'), ['mode' => $mode, 'confirm' => 1])->assertSessionHasNoErrors();
        }
    }

    private function bal(BankAccount $b): float
    {
        return round(Bank::leaf((int) $b->business_id, $b->id)->balance(), 3);
    }

    private function cash(): float
    {
        return round(Ledger::account($this->shop->id, 'cash')->balance(), 3);
    }

    private function store(array $over = []): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'D-'.random_int(1000, 99999),
            'issued_at' => '2027-02-10', 'subtotal' => 300, 'tax' => 0,
            'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function payments(SupplierInvoice $i)
    {
        return JournalEntry::where('business_id', $i->business_id)->where('sourceable_type', SupplierInvoice::class)
            ->where('sourceable_id', $i->id)->where('source', 'سداد مورّد')->whereNull('reverses_id');
    }

    private function approvePay(SupplierInvoice $i, array $over = [])
    {
        return $this->post(route('admin.purchases.invoices.approve', $i->id), $over + [
            'pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => 'AP-'.$i->id,
        ]);
    }

    public function test_approve_and_pay_from_a_chosen_bank_moves_it_once_without_an_expense(): void
    {
        $this->shop();
        $i = $this->store();
        $before = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));

        $this->approvePay($i, ['bank_account_id' => $this->bank2->id])->assertSessionHasNoErrors();

        $i = $i->fresh();
        $this->assertSame(700.0, $this->bal($this->bank2));
        $this->assertSame(1000.0, $this->bal($this->bank));
        $this->assertSame(300.0, (float) $i->paid);
        $this->assertSame('مدفوع', $i->status);
        $this->assertSame('bank', $i->paid_from);
        $this->assertSame($this->bank2->id, (int) $i->bank_account_id);
        $this->assertSame('direct', $i->settlement_mode);
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, $this->payments($i)->count());
        $this->assertSame(1, Transaction::where('business_id', $this->shop->id)->where('kind', Transaction::SUPPLIER_PAYMENT)->count());
        $this->assertSame(0.0, round(Ledger::account($this->shop->id, 'payable')->balance(), 3));

        // التكلفةُ وصلت الربحَ مرّةً عند الاعتماد، والسدادُ لم يزدها
        $after = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
        $this->assertSame(round($before['net_profit'] - 300, 3), round($after['net_profit'], 3));
    }

    public function test_approve_and_pay_from_cash_leaves_the_cash_box(): void
    {
        $this->shop();
        Ledger::post($this->shop->id, 'رصيد', [['account' => 'cash', 'debit' => 500], ['account' => 'capital', 'credit' => 500]], Carbon::parse('2027-01-02'));
        $i = $this->store();
        $this->approvePay($i, ['pay_from' => 'cash', 'bank_account_id' => null])->assertSessionHasNoErrors();
        $this->assertSame(200.0, $this->cash());
        $this->assertSame('cash', $i->fresh()->paid_from);
    }

    public function test_the_same_key_sent_again_is_answered_with_what_was_written(): void
    {
        $this->shop();
        $i = $this->store();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        // الردُّ ضاع فأُعيد الطلب نفسُه: لا خطأ «معتمدٌ مسبقًا» ولا قيدَ جديد
        $this->approvePay($i)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertSame(700.0, $this->bal($this->bank));
        $this->assertSame(1, $this->payments($i)->count());
    }

    public function test_the_same_key_with_another_bank_or_amount_is_refused_and_writes_nothing_more(): void
    {
        $this->shop();
        $i = $this->store();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        $this->approvePay($i, ['bank_account_id' => $this->bank2->id])->assertSessionHasErrors('approve');
        $this->approvePay($i, ['pay_amount' => 100])->assertSessionHasErrors('approve');
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->assertSame(1000.0, $this->bal($this->bank2));
    }

    public function test_the_retry_gap_is_closed_for_the_config_listed_shop_too(): void
    {
        $this->shop(null);
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);
        $i = $this->store(['purchase_nature' => null]);
        // لم يُختر وضعٌ: السندُ بلا طبيعة كما كان
        $this->approvePay($i)->assertSessionHasNoErrors();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $this->assertSame(1, $this->payments($i)->count());
        $this->assertSame(700.0, $this->bal($this->bank));
    }

    public function test_a_later_partial_then_full_payment_then_no_overpayment(): void
    {
        $this->shop();
        $i = $this->store();
        $this->post(route('admin.purchases.invoices.approve', $i->id), ['bank_account_id' => $this->bank->id])->assertSessionHasNoErrors();
        $this->assertSame(1000.0, $this->bal($this->bank));
        $this->assertSame('غير مدفوع', $i->fresh()->status);

        $pay = fn (float $amount, string $key) => $this->post(route('admin.purchases.invoices.pay', $i->id), [
            'amount' => $amount, 'paid_at' => '2027-02-11', 'from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => $key,
        ]);

        $pay(100, 'k1')->assertSessionHasNoErrors();
        $this->assertSame('جزئي', $i->fresh()->status);
        $this->assertSame(900.0, $this->bal($this->bank));
        $pay(250, 'k2')->assertSessionHasErrors('amount');
        $pay(200, 'k3')->assertSessionHasNoErrors();
        $this->assertSame('مدفوع', $i->fresh()->status);
        $this->assertSame(700.0, $this->bal($this->bank));
        $pay(1, 'k4')->assertSessionHasErrors('amount');
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
    }

    public function test_reversing_a_payment_returns_the_money_and_reopens_the_balance(): void
    {
        $this->shop();
        $i = $this->store();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $entry = $this->payments($i)->firstOrFail();

        $this->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $entry->id]), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->assertSame(1000.0, $this->bal($this->bank));
        $this->assertSame(0.0, (float) $i->fresh()->paid);
        $this->assertSame('غير مدفوع', $i->fresh()->status);

        // وعكسُها ثانيةً مردود
        $this->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $entry->id]), ['reason' => 'خطأ'])->assertSessionHasErrors('amount');
        $this->assertSame(1000.0, $this->bal($this->bank));

        // وبعد العكس يُلغى السند بالباب القائم، والربحُ لا يحمل تكلفتَه
        $this->post(route('admin.purchases.invoices.cancel', $i->id), ['reason' => 'ألغيت'])->assertSessionHasNoErrors();
        $this->assertSame('ملغاة', $i->fresh()->approval_status);
    }

    public function test_a_paid_invoice_is_not_cancelled_until_its_payment_is_reversed(): void
    {
        $this->shop();
        $i = $this->store();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.cancel', $i->id), ['reason' => 'x'])->assertSessionHasErrors();
        $this->assertSame('معتمد', $i->fresh()->approval_status);
    }

    public function test_reversal_works_for_a_monthly_shop_and_is_closed_to_an_unchosen_one(): void
    {
        $this->shop('monthly');
        $i = $this->store();
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.pay', $i->id), ['amount' => 50, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'm1'])->assertSessionHasNoErrors();
        $entry = $this->payments($i)->firstOrFail();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $entry->id]), ['reason' => 'ر'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, (float) $i->fresh()->paid);

        $this->shop(null);
        $j = $this->store(['purchase_nature' => null]);
        $this->post(route('admin.purchases.invoices.approve', $j->id))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.pay', $j->id), ['amount' => 50, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'u1'])->assertSessionHasNoErrors();
        $e = $this->payments($j)->firstOrFail();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$j->id, $e->id]), ['reason' => 'ر'])->assertNotFound();
    }

    public function test_an_unchosen_shop_ignores_the_pay_fields_and_never_touches_a_bank(): void
    {
        $this->shop(null);
        $i = $this->store(['purchase_nature' => null]);
        $this->approvePay($i)->assertSessionHasNoErrors();
        $this->assertSame('معتمد', $i->fresh()->approval_status);
        $this->assertSame(0.0, (float) $i->fresh()->paid);
        $this->assertSame(1000.0, $this->bal($this->bank));
        $this->assertSame(0, $this->payments($i)->count());
    }

    public function test_permissions_are_independent_approve_alone_never_takes_money(): void
    {
        $this->shop();
        $i = $this->store();
        $approver = User::create(['business_id' => $this->shop->id, 'name' => 'المعتمِد', 'email' => 'ap@abaad.om', 'password' => bcrypt('x'),
            'role' => 'custom', 'status' => 'نشط', 'permissions' => ['dashboard', 'purchases', Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE]]);
        $this->actingAs($approver);

        // اعتماد وسداد: يُردّ كلُّه
        $this->approvePay($i)->assertSessionHasErrors('approve');
        $this->assertSame('بانتظار الاعتماد', $i->fresh()->approval_status);
        $this->assertSame($this->base, JournalEntry::where('business_id', $this->shop->id)->count());

        // اعتمادٌ وحده يمرّ
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
        $this->assertSame('معتمد', $i->fresh()->approval_status);
        $this->assertSame(1000.0, $this->bal($this->bank));

        // والسدادُ 403 ولا يُكتب شيء
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();
        $this->post(route('admin.purchases.invoices.pay', $i->id), [
            'amount' => 10, 'paid_at' => '2027-02-10', 'from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => 'z',
        ])->assertForbidden();
        $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count());

        // وصاحبُ السداد دون عكسِ القيد لا يعكس، وصاحبُ العكس دون السداد لا يعكس
        $this->actingAs($this->owner);
        $this->post(route('admin.purchases.invoices.pay', $i->id), [
            'amount' => 10, 'paid_at' => '2027-02-10', 'from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => 'y',
        ])->assertSessionHasNoErrors();
        $entry = $this->payments($i)->firstOrFail();
        foreach ([[Permissions::INVOICE_PAY], [Permissions::JOURNAL_REVERSE]] as $n => $perms) {
            $u = User::create(['business_id' => $this->shop->id, 'name' => 'ع'.$n, 'email' => "r{$n}@abaad.om", 'password' => bcrypt('x'),
                'role' => 'custom', 'status' => 'نشط', 'permissions' => array_merge(['dashboard', 'purchases', Permissions::INVOICE_VIEW], $perms)]);
            $this->actingAs($u)->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $entry->id]), ['reason' => 'ر'])->assertForbidden();
        }
        $this->assertSame(10.0, (float) $i->fresh()->paid);
    }

    public function test_another_shops_bank_or_invoice_is_refused_and_nothing_is_written(): void
    {
        $this->shop();
        $theirs = Business::create(['name' => 'جار', 'type' => 'عام', 'status' => 'نشط']);
        $theirBank = BankAccount::create(['business_id' => $theirs->id, 'bank_name' => 'بنك', 'active' => true, 'opening_balance' => 0]);
        $i = $this->store();
        $this->approvePay($i, ['bank_account_id' => $theirBank->id])->assertSessionHasErrors('approve');
        $this->assertSame('بانتظار الاعتماد', $i->fresh()->approval_status);
        $this->assertSame($this->base, JournalEntry::where('business_id', $this->shop->id)->count());

        $this->shop();
        $this->post(route('admin.purchases.invoices.approve', $i->id), ['pay_now' => 1])->assertNotFound();
    }

    public function test_a_closed_period_refuses_the_whole_approve_and_pay(): void
    {
        $this->shop();
        Setting::create(['business_id' => $this->shop->id, 'key' => 'books_closed_through', 'value' => '2027-02-28']);
        $i = $this->store(['issued_at' => '2027-03-02']);
        // الاعتمادُ في فترةٍ مفتوحة والسدادُ بتاريخٍ مقفل: يُردّ كلُّه ويُسحب الاعتماد معه
        $this->approvePay($i, ['pay_at' => '2027-02-20'])->assertSessionHasErrors('approve');
        $this->assertSame('بانتظار الاعتماد', $i->fresh()->approval_status);
        $this->assertSame($this->base, JournalEntry::where('business_id', $this->shop->id)->count());

        $this->approvePay($i, ['pay_at' => '2027-03-05'])->assertSessionHasNoErrors();
        $this->assertSame('مدفوع', $i->fresh()->status);
    }

    public function test_an_unreceived_stock_bill_is_not_paid_in_either_door(): void
    {
        foreach (['direct', 'monthly'] as $mode) {
            $this->shop($mode);
            $branch = Branch::where('business_id', $this->shop->id)->firstOrFail();
            $i = $this->store(['purchase_nature' => 'stock', 'branch_id' => $branch->id]);
            $this->post(route('admin.purchases.invoices.approve', $i->id), ['override_reason' => 'تجاوز'])->assertSessionHasNoErrors();
            $entries = JournalEntry::where('business_id', $this->shop->id)->count();

            $this->post(route('admin.purchases.invoices.pay', $i->id), [
                'amount' => 10, 'paid_at' => '2027-02-10', 'from' => 'bank', 'bank_account_id' => $this->bank->id, 'request_key' => 'u-'.$mode,
            ])->assertSessionHasErrors('amount');
            $this->assertSame($entries, JournalEntry::where('business_id', $this->shop->id)->count(), $mode);
            $this->assertSame(0.0, (float) $i->fresh()->paid);
        }
    }

    public function test_the_invoice_pages_of_a_direct_shop_carry_banks_and_a_reverse_flag(): void
    {
        $this->shop();
        $i = $this->store();
        $this->approvePay($i)->assertSessionHasNoErrors();
        $this->get(route('admin.purchases.invoices.show', $i->id))->assertOk()
            ->assertInertia(fn ($p) => $p->has('saudPurchases.banks', 2)->has('saudPurchases.payments', 1)->where('can.reverse', true));
        $this->shop(null);
        $j = $this->store(['purchase_nature' => null]);
        $this->get(route('admin.purchases.invoices.show', $j->id))->assertOk()
            ->assertInertia(fn ($p) => $p->missing('saudPurchases')->missing('can.reverse'));
    }
}
