<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\ExpenseType;
use App\Models\JournalEntry;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ═══ المصروفُ من شاشة الماليّة ومن درج نقطة البيع يُكتب مرّةً بمعرّف محاولته ═══
 *
 * البابان يكتبان حركةً وقيدًا ومصروفًا عبر `Books::recordMovement`. والمعرّف (`client_uuid`) يُفحص تحت قفل المتجر داخل
 * المعاملة؛ وللمصروف وحدَه بصمةٌ على صفّه ومفتاحُه فهرسٌ فريد (متجر، مفتاح) خطُّ الدفاع الأخير:
 *   - الإعادةُ بالبصمة نفسِها تُردّ بمعلومةٍ ولا تكتب (حركةً ولا قيدًا ولا مصروفًا ولا خصمًا)،
 *   - وبمعرّفٍ آخر معرّفٌ جديد: مصروفان متطابقان يُكتبان،
 *   - وبمعرّفٍ نفسُه ببصمةٍ أخرى رفضٌ بلا كتابة،
 *   - وبلا معرّفٍ يُكتب كما كان، وغيرُ المصروف (إيداع…) لم يتغيّر سلوكُه.
 * والتزامن على PostgreSQL: `TheSameMovementExpenseSentAtOnceWritesOnceTest`.
 */
class AManualExpenseFromTheFinanceScreenAndTheTillIsWrittenOnceTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->shop = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        $branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        ExpenseType::create(['business_id' => $this->shop->id, 'name' => 'كهرباء', 'account_key' => 'utilities']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@expense-doors.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->activatePosDevice($this->shop->id, $branch->id);
        $this->actingAs($this->owner);
    }

    /** @return array<string, string> البابان بالطريقة نفسِها */
    private function doors(): array
    {
        return ['finance' => 'admin.finance.store', 'till' => 'pos.movements.store'];
    }

    private function send(string $route, array $over = [])
    {
        return $this->post(route($route), $over + [
            'kind' => 'expense', 'amount' => '12.500', 'side' => 'cash', 'description' => 'فاتورة الكهرباء', 'expense_type' => 'كهرباء',
        ]);
    }

    /** @return array{expenses: int, moves: int, entries: int, cash_out: float} */
    private function books(): array
    {
        $cash = Ledger::account($this->shop->id, 'cash');

        return [
            'expenses' => Expense::withTrashed()->count(),
            'moves' => Transaction::count(),
            'entries' => JournalEntry::count(),
            'cash_out' => round((float) \DB::table('journal_lines')->where('account_id', $cash->id)->sum('credit') - (float) \DB::table('journal_lines')->where('account_id', $cash->id)->sum('debit'), 3),
        ];
    }

    public function test_the_same_request_twice_writes_one_movement_one_entry_one_expense_and_one_deduction(): void
    {
        foreach ($this->doors() as $door => $route) {
            $before = $this->books();
            $this->send($route, ['client_uuid' => "key-$door-0001"])->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
            $once = $this->books();
            $this->assertSame($before['expenses'] + 1, $once['expenses'], $door);
            $this->assertSame($before['cash_out'] + 12.5, $once['cash_out'], $door);

            $this->send($route, ['client_uuid' => "key-$door-0001"])->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');

            $this->assertSame($once, $this->books(), "$door: الإعادةُ كتبت شيئًا");
            $this->assertSame("key-$door-0001", Expense::latest('id')->first()->request_key);
        }
    }

    public function test_two_real_identical_expenses_with_two_keys_are_both_written(): void
    {
        foreach ($this->doors() as $door => $route) {
            $before = $this->books();
            $this->send($route, ['client_uuid' => "ident-$door-0001"])->assertSessionHas('toast.type', 'success');
            $this->send($route, ['client_uuid' => "ident-$door-0002"])->assertSessionHas('toast.type', 'success');

            $after = $this->books();
            $this->assertSame($before['expenses'] + 2, $after['expenses'], $door);
            $this->assertSame($before['moves'] + 2, $after['moves'], $door);
            $this->assertSame($before['entries'] + 2, $after['entries'], $door);
            $this->assertSame($before['cash_out'] + 25.0, $after['cash_out'], $door);
        }
    }

    public function test_a_request_without_a_key_works_as_it_always_did(): void
    {
        foreach ($this->doors() as $door => $route) {
            $before = $this->books();
            $this->send($route)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
            $this->send($route)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');

            $this->assertSame($before['expenses'] + 2, $this->books()['expenses'], $door);
        }
        $this->assertSame(0, Expense::whereNotNull('request_key')->count());
    }

    public function test_the_same_key_with_other_details_is_refused_and_writes_nothing(): void
    {
        foreach ($this->doors() as $door => $route) {
            $this->send($route, ['client_uuid' => "other-$door-0001"])->assertSessionHasNoErrors();
            $once = $this->books();

            foreach ([['amount' => '99.000'], ['description' => 'غير ذلك'], ['expense_type' => '']] as $other) {
                $this->send($route, ['client_uuid' => "other-$door-0001"] + $other)->assertSessionHasErrors('amount');
                $this->assertSame($once, $this->books(), $door);
            }
        }
    }

    public function test_a_non_expense_movement_keeps_its_old_behaviour_with_no_key_on_any_row(): void
    {
        foreach ($this->doors() as $door => $route) {
            $payload = ['kind' => 'owner_deposit', 'amount' => '500', 'side' => 'cash', 'client_uuid' => "dep-$door-0001"];
            $this->post(route($route), $payload)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
            // كما كان: إعادةُ المعرّف تُردّ بلا وسمٍ ولا رفض — حتّى ببيانات أخرى
            $this->post(route($route), $payload)->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'success');
            $this->post(route($route), ['amount' => '900'] + $payload)->assertSessionHasNoErrors();
        }
        $this->assertSame(2, Transaction::where('kind', 'owner_deposit')->count());
        $this->assertSame(0, Expense::count());
    }

    public function test_the_same_key_in_two_shops_is_two_independent_expenses(): void
    {
        $this->send('admin.finance.store', ['client_uuid' => 'shared-key-0001'])->assertSessionHas('toast.type', 'success');

        $other = Business::create(['name' => 'آخر', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $other->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $other->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($other->id);
        $b = User::create(['business_id' => $other->id, 'name' => 'ب', 'email' => 'b@expense-doors.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $this->actingAs($b)->send('admin.finance.store', ['client_uuid' => 'shared-key-0001'])->assertSessionHas('toast.type', 'success');

        $this->assertSame(1, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, Expense::where('business_id', $other->id)->count());
    }

    public function test_the_unique_index_alone_stops_a_second_expense_of_one_key(): void
    {
        $this->send('admin.finance.store', ['client_uuid' => 'index-key-0001'])->assertSessionHasNoErrors();

        $this->expectException(UniqueConstraintViolationException::class);
        Expense::create(['business_id' => $this->shop->id, 'type' => 'x', 'amount' => '1.000', 'method' => 'نقدي', 'status' => 'مدفوع', 'spent_at' => '2027-01-05', 'reference' => 'EXP-9', 'request_key' => 'index-key-0001']);
    }

    /**
     * التقاطُ انتهاك الفهرس: مصروفٌ بالمفتاح نفسِه كُتب (وحركتُه) ولا يراه فحصُ المعرّف على الحركات — كطلبٍ سبقنا إلى
     * الكتابة بين الفحص والإدراج. فيصطدم إدراجُ مصروفنا بالفهرس الفريد، ويُردّ الطلبُ إعادةً لا خطأً، ولا تبقى حركتُه
     * ولا قيدُه من المعاملة الساقطة.
     */
    public function test_a_unique_violation_on_the_expense_key_is_a_replay_not_an_error(): void
    {
        $theirs = Transaction::create([
            'business_id' => $this->shop->id, 'reference' => 'TRX-000500', 'description' => 'سبقنا', 'method' => 'نقدي',
            'type' => 'مصروف', 'kind' => 'expense', 'amount' => '12.500', 'occurred_at' => now(),
        ]);
        Expense::create([
            'business_id' => $this->shop->id, 'type' => 'كهرباء', 'amount' => '12.500', 'method' => 'نقدي', 'status' => 'مدفوع',
            'spent_at' => '2027-01-05', 'reference' => 'EXP-7777', 'request_key' => 'race-key-0001', 'transaction_id' => $theirs->id,
        ]);

        foreach ($this->doors() as $route) {
            $this->send($route, ['client_uuid' => 'race-key-0001'])->assertSessionHasNoErrors()->assertSessionHas('toast.type', 'info');
        }

        $this->assertSame(1, Expense::count());
        $this->assertSame(1, Transaction::count());
        $this->assertSame(0, JournalEntry::count());
    }
}
