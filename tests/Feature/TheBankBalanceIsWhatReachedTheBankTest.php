<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\BankStatementLine;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Transaction;
use App\Support\Bank;
use App\Support\Cheques;
use App\Support\CustomerPayments;
use App\Support\Demo;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * رصيدُ البنك في الدفتر ما دخله وخرج منه مرّةً — ولا يُقال عنه أكثرُ ممّا يُعرف.
 *
 * ثلاثةٌ أثبتها التدقيق: شيكٌ صُرف ثمّ أُلغي تحصيلُه فبقي مالُه في البنك؛ ورصيدٌ افتتاحيٌّ بعد حركاتٍ سبقته جُمع فوقها فقالت
 * البطاقةُ رقمًا والكشفُ آخر؛ ورصيدٌ سالبٌ يُقرأ كأنّه ما يقوله البنك. ويُحرَس معها: السالبُ الحقيقيّ يبقى سالبًا.
 */
class TheBankBalanceIsWhatReachedTheBankTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function saveBank(array $more = [], ?BankAccount $account = null)
    {
        $data = $more + ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2027-01-01', 'active' => true];

        return $account
            ? $this->put(route('admin.finance.banks.update', $account->id), $data)
            : $this->post(route('admin.finance.banks.store'), $data);
    }

    private function account(): BankAccount
    {
        return BankAccount::where('business_id', $this->shop->id)->sole();
    }

    private function bank(): float
    {
        return Bank::total($this->shop->id);
    }

    private function spend(float $amount, string $on): void
    {
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => $amount, 'method' => 'تحويل بنكي', 'spent_at' => $on])->assertSessionHasNoErrors();
    }

    /* ═══════════ الشيك ═══════════ */

    private function clearedCheque(float $amount = 80.125): CustomerPayment
    {
        $this->openShop(false);
        $this->saveBank()->assertSessionHasNoErrors();
        $c = Customer::create(['business_id' => $this->shop->id, 'name' => 'شركة', 'language' => 'ar', 'customer_type' => 'شركة', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->post(route('admin.customerInvoices.store'), ['customer_id' => $c->id, 'issued_at' => '2027-02-01', 'issue' => true, 'payment_method' => 'شيك',
            'items' => [['description' => 'باقة', 'quantity' => 1, 'unit_price' => $amount]]])->assertSessionHasNoErrors();
        $p = CustomerPayment::where('business_id', $this->shop->id)->sole();
        $this->post(route('admin.finance.cheques.clear', $p->id), ['cleared_on' => '2027-02-05'])->assertSessionHasNoErrors();
        $this->assertSame(round(1000 + $amount, 3), $this->bank());

        return $p->fresh();
    }

    public function test_a_cleared_cheque_leaves_the_bank_before_its_receipt_is_cancelled(): void
    {
        $p = $this->clearedCheque();

        try {
            CustomerPayments::cancel($p, 'خطأ');
            $this->fail('أُلغي التحصيلُ والمالُ في البنك');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('الشيكات', $e->getMessage());
        }
        // ومن الشاشة: رسالةٌ في حقل السبب لا صفحةُ خطأ
        $this->post(route('admin.customerPayments.cancel', $p->id), ['reason' => 'خطأ'])->assertRedirect()->assertSessionHasErrors('reason');
        $this->assertNull($p->fresh()->cancelled_at);
        $this->assertSame(1080.125, $this->bank());

        $this->post(route('admin.finance.cheques.unclear', $p->id), ['reason' => ''])->assertSessionHasErrors('reason');
        $this->post(route('admin.finance.cheques.unclear', $p->id), ['reason' => 'أعاده البنك'])->assertSessionHasNoErrors();
        $this->assertSame([1000.0, 80.125], [$this->bank(), Ledger::balance($this->shop->id, 'cheques_receivable')]);
        $this->assertSame(Cheques::PENDING, $p->fresh()->cheque_status);
        $this->assertSame(0, Transaction::where('customer_payment_id', $p->id)->count(), 'لم يعد دخلًا في الحركة');
        // وضغطةٌ ثانية لا تعكس ثانيةً
        $this->post(route('admin.finance.cheques.unclear', $p->id), ['reason' => 'أعاده البنك'])->assertSessionHasErrors('reason');
        $this->assertSame(1000.0, $this->bank());

        $this->post(route('admin.finance.cheques.bounce', $p->id), ['reason' => 'بلا رصيد'])->assertSessionHasNoErrors();
        $this->assertSame([1000.0, 0.0, 80.125], [$this->bank(), Ledger::balance($this->shop->id, 'cheques_receivable'), Ledger::balance($this->shop->id, 'receivable')]);
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_a_returned_cheque_cleared_again_is_one_deposit_and_one_row(): void
    {
        $p = $this->clearedCheque();
        $this->post(route('admin.finance.cheques.unclear', $p->id), ['reason' => 'تاريخٌ خاطئ'])->assertSessionHasNoErrors();
        $this->post(route('admin.finance.cheques.clear', $p->id), ['cleared_on' => '2027-02-09'])->assertSessionHasNoErrors();

        $this->assertSame(1080.125, $this->bank());
        $row = Transaction::where('customer_payment_id', $p->id)->sole();
        $this->assertSame('2027-02-09', Carbon::parse($row->occurred_at)->toDateString());
        $this->assertSame(Cheques::clearingEntry($p->fresh())->id, (int) $row->journal_entry_id);
    }

    public function test_only_who_may_cancel_a_receipt_returns_a_cheque_and_never_a_neighbours(): void
    {
        $p = $this->clearedCheque();
        $this->openShop(false, null, 'الجار');
        $this->post(route('admin.finance.cheques.unclear', $p->id), ['reason' => 'x'])->assertNotFound();
        $this->assertSame(Cheques::CLEARED, $p->fresh()->cheque_status);
    }

    /* ═══════════ الافتتاحيّ ═══════════ */

    public function test_an_opening_balance_after_entries_is_confirmed_with_both_figures(): void
    {
        $this->openShop(false);
        $this->saveBank(['opening_balance' => 0])->assertSessionHasNoErrors();
        $this->spend(700, '2027-01-15');

        $late = ['opening_balance' => 300, 'opening_date' => '2027-02-10'];
        $res = $this->saveBank($late, $this->account())->assertSessionHasErrors('opening_confirm');
        $said = $res->getSession()->get('errors')->first('opening_confirm');
        foreach (['-700.000', '-400.000', '300.000'] as $figure) {
            $this->assertStringContainsString($figure, $said);
        }
        $this->assertSame([-700.0, '0.000'], [$this->bank(), $this->account()->opening_balance], 'لم يُحفظ شيء');

        // ومن أكّد يُحفظ له كما قيل: الدفترُ والكشفُ بالرقمين المذكورين
        $this->saveBank($late + ['confirm_opening' => 1], $this->account())->assertSessionHasNoErrors();
        $this->assertSame([-400.0, 300.0], [$this->bank(), Demo::bankStatement()['closing']]);

        // وتصحيحُ الآيبان بعدها لا يسأل، وتاريخٌ يسبق الحركات لا يسأل ويتّفق الرقمان
        $this->saveBank($late + ['iban' => 'OM1'], $this->account())->assertSessionHasNoErrors();
        $this->saveBank(['opening_balance' => 300, 'opening_date' => '2027-01-01'], $this->account())->assertSessionHasNoErrors();
        $this->assertSame([-400.0, -400.0], [$this->bank(), Demo::bankStatement()['closing']]);
    }

    public function test_the_first_account_is_asked_about_what_the_bank_leaf_already_holds(): void
    {
        $this->openShop(false);
        $this->spend(50.5, '2027-01-15');
        $this->saveBank(['opening_date' => '2027-02-10'])->assertSessionHasErrors('opening_confirm');
        $this->assertSame(0, BankAccount::where('business_id', $this->shop->id)->count());
        $this->saveBank()->assertSessionHasNoErrors();
        $this->assertSame(949.5, $this->bank());
    }

    public function test_an_opening_date_is_never_in_the_future_and_moving_it_moves_its_entry(): void
    {
        $this->openShop(false);
        $this->saveBank(['opening_date' => '2027-02-11'])->assertSessionHasErrors('opening_date');
        $this->saveBank(['opening_date' => ''])->assertSessionHasErrors('opening_date');
        $this->saveBank(['opening_date' => '', 'opening_balance' => 0])->assertSessionHasNoErrors();
        $this->account()->delete();
        $this->saveBank()->assertSessionHasNoErrors();
        $this->saveBank(['opening_date' => '2026-12-01'], $this->account())->assertSessionHasNoErrors();

        $live = JournalEntry::where('business_id', $this->shop->id)->where('source', Bank::OPENING)->whereNull('reversed_at')->whereNull('reverses_id')->sole();
        $this->assertSame('2026-12-01', Carbon::parse($live->entry_date)->toDateString());
        $this->assertSame(1000.0, $this->bank());
        // ولا يومَ بينهما يُقرأ فيه الافتتاحيُّ مرّتين
        foreach (['2026-12-15', '2027-01-15', '2027-02-10'] as $day) {
            $row = collect(Ledger::trialBalance($this->shop->id, Carbon::parse($day))['accounts'])->firstWhere('code', '1200');
            $this->assertSame(1000.0, round((float) $row['debit'] - (float) $row['credit'], 3), $day);
        }
    }

    public function test_a_closed_period_is_corrected_on_its_first_open_day(): void
    {
        $this->openShop(false);
        $this->saveBank()->assertSessionHasNoErrors();
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'books_closed_through'], ['value' => '2027-01-31']);
        $this->saveBank(['opening_balance' => 900, 'opening_date' => '2027-02-01'], $this->account())->assertSessionHasNoErrors();
        $this->assertSame(900.0, $this->bank());
        $this->assertSame('2027-02-01', Carbon::parse(JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->sole()->entry_date)->toDateString());
    }

    /* ═══════════ ما تقوله الشاشة ═══════════ */

    public function test_the_screen_keeps_a_true_negative_and_says_whether_a_statement_was_matched(): void
    {
        $this->openShop(false);
        $this->saveBank(['opening_balance' => 100])->assertSessionHasNoErrors();
        $this->spend(250.005, '2027-01-15');
        Ledger::post($this->shop->id, 'رابط', [['account' => 'paymob_clearing', 'debit' => 40.5], ['account' => 'sales', 'credit' => 40.5]], now());

        $this->get(route('admin.finance.index'))->assertInertia(fn (Assert $p) => $p
            ->where('accounts.0.balance', -150.005)->where('accounts.0.statement_until', null)
            ->where('summary.balance', -150.005)->where('summary.paymob_waiting', 40.5));

        BankStatementLine::create(['business_id' => $this->shop->id, 'bank_account_id' => $this->account()->id, 'date' => '2027-01-31', 'description' => 'x', 'amount' => -250.005]);
        $this->get(route('admin.finance.index'))->assertInertia(fn (Assert $p) => $p->where('accounts.0.statement_until', '2027-01-31')->where('accounts.0.lines', 1));
    }
}
