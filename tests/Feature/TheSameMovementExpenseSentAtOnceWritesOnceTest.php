<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ المصروفُ نفسُه من شاشة الماليّة أو الدرج يصل مرّتين في اللحظة نفسها — يُكتب مرّةً ═══
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL. باب الماليّة بطلب HTTP كاملٍ؛ وباب الدرج عبر `Books::recordMovement`
 * بالمعطيات نفسِها التي يمرّرها `Pos\MovementController` (البابان يشتركان فيها، والبابُ نفسُه مُثبَتٌ على SQLite).
 */
class TheSameMovementExpenseSentAtOnceWritesOnceTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();

        $this->shop = Business::create(['name' => 'متجر السباق', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@movement-key.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private const FINANCE = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
$input = ['kind' => 'expense', 'amount' => '12.500', 'side' => 'cash', 'description' => 'إيجار'];
if ($ids['keys'][$hand] !== null) { $input['client_uuid'] = $ids['keys'][$hand]; }
$request = Illuminate\Http\Request::create('/admin/finance/transactions', 'POST', $input, [], [], ['HTTP_ACCEPT' => 'text/html', 'REMOTE_ADDR' => '127.0.0.1']);
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
$toast = app('session')->get('toast');
$err = app('session')->get('errors');
return 'http '.$response->getStatusCode().' '.($toast['type'] ?? ($err ? 'errors:'.json_encode($err->getBag('default')->all(), JSON_UNESCAPED_UNICODE) : 'none'));
PHP;

    private const TILL = <<<'PHP'
$user = App\Models\User::findOrFail($ids['owner']);
$data = ['kind' => 'expense', 'amount' => '12.500', 'side' => 'cash', 'description' => 'إيجار', 'expense_type' => null, 'branch_id' => null];
if ($ids['keys'][$hand] !== null) { $data['client_uuid'] = $ids['keys'][$hand]; }
$t = App\Support\Books::recordMovement((int) $user->business_id, $data, $user->id, $user->name);
return ($t->replayed ?? false) ? 'replayed' : 'written';
PHP;

    /** @param list<string|null> $keys */
    private function race(string $body, array $keys): array
    {
        return $this->raceInProcesses(array_fill(0, count($keys), $body), ['owner' => $this->owner->id, 'keys' => $keys]);
    }

    /** @return array{expenses: int, moves: int, entries: int, cash_out: float, refs: int} */
    private function books(): array
    {
        $cash = Ledger::account($this->shop->id, 'cash');

        return [
            'expenses' => Expense::count(),
            'moves' => Transaction::count(),
            'entries' => JournalEntry::count(),
            'cash_out' => round((float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('credit') - (float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('debit'), 3),
            'refs' => Expense::distinct()->count('reference'),
        ];
    }

    public function test_the_finance_screen_double_press_writes_once_and_both_finish(): void
    {
        $outs = $this->race(self::FINANCE, ['finance-race-0001', 'finance-race-0001', 'finance-race-0001']);

        $this->assertSame(1, count(array_filter($outs, fn ($o) => $o === 'http 302 success')), json_encode($outs, JSON_UNESCAPED_UNICODE));
        $this->assertSame(2, count(array_filter($outs, fn ($o) => $o === 'http 302 info')), json_encode($outs, JSON_UNESCAPED_UNICODE));
        $this->assertSame(['expenses' => 1, 'moves' => 1, 'entries' => 1, 'cash_out' => 12.5, 'refs' => 1], $this->books());
    }

    public function test_the_till_double_press_writes_once_and_both_finish(): void
    {
        $outs = $this->race(self::TILL, ['till-race-000001', 'till-race-000001', 'till-race-000001']);

        $this->assertEqualsCanonicalizing(['written', 'replayed', 'replayed'], $outs, json_encode($outs));
        $this->assertSame(['expenses' => 1, 'moves' => 1, 'entries' => 1, 'cash_out' => 12.5, 'refs' => 1], $this->books());
    }

    public function test_two_keys_with_identical_data_write_two_on_both_doors(): void
    {
        foreach ([self::FINANCE => 'http 302 success', self::TILL => 'written'] as $body => $ok) {
            $outs = $this->race($body, ['indep-key-000001'.md5($body), 'indep-key-000002'.md5($body)]);
            $this->assertSame([$ok, $ok], $outs, json_encode($outs, JSON_UNESCAPED_UNICODE));
        }
        $this->assertSame(['expenses' => 4, 'moves' => 4, 'entries' => 4, 'cash_out' => 50.0, 'refs' => 4], $this->books());
    }

    public function test_without_a_key_two_hands_write_two_as_today(): void
    {
        $this->assertSame(['http 302 success', 'http 302 success'], $this->race(self::FINANCE, [null, null]));
        $this->assertSame(['expenses' => 2, 'moves' => 2, 'entries' => 2, 'cash_out' => 25.0, 'refs' => 2], $this->books());
    }
}
