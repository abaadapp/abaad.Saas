<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ المصروفُ نفسُه يصل مرّتين في اللحظة نفسها — يُكتب مرّةً وينتهي الطلبان ═══
 *
 * عمليّتان حقيقيّتان باتّصالين مستقلّين على PostgreSQL (`RacesInRealProcesses`)، كلٌّ ترسل `POST /admin/expenses`:
 *   1. بالمفتاح نفسِه: واحدةٌ تكتب (toast success) والأخرى تُردّ (toast info) — كلتاهما تنتهي بلا جمودٍ ولا 500،
 *      ومصروفٌ واحد وحركةٌ واحدة وقيدٌ واحد وخصمٌ واحد من الصندوق.
 *   2. بمفتاحين وبياناتٍ متطابقة: مصروفان مستقلّان.
 *   3. بلا مفتاح: مصروفان (كاليوم).
 *   4. خمسُ عمليّاتٍ بمفتاحٍ واحد: واحدٌ يُكتب.
 */
class TheSameManualExpenseSentAtOnceWritesOnceTest extends TestCase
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
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@expense-key.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** يُرسَل بمفتاح `$ids['keys'][$hand]` — ويعود «http رمز toast» */
    private const SEND = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
$input = ['type' => 'إيجار', 'amount' => '12.500', 'method' => 'نقدي', 'spent_at' => '2027-01-05'];
if ($ids['keys'][$hand] !== null) { $input['request_key'] = $ids['keys'][$hand]; }
$request = Illuminate\Http\Request::create('/admin/expenses', 'POST', $input, [], [], ['HTTP_ACCEPT' => 'text/html', 'REMOTE_ADDR' => '127.0.0.1']);
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
$toast = app('session')->get('toast');
$err = app('session')->get('errors');
return 'http '.$response->getStatusCode().' '.($toast['type'] ?? ($err ? 'errors:'.json_encode($err->getBag('default')->all(), JSON_UNESCAPED_UNICODE) : 'none'));
PHP;

    /** @param list<string|null> $keys */
    private function race(array $keys, array $gaps = []): array
    {
        return $this->raceInProcesses(array_fill(0, count($keys), self::SEND), ['owner' => $this->owner->id, 'keys' => $keys], [], $gaps);
    }

    /** @return array{expenses: int, moves: int, entries: int, cash_out: float, refs: int} */
    private function books(): array
    {
        $bid = $this->shop->id;
        $cash = Ledger::account($bid, 'cash');

        return [
            'expenses' => Expense::where('business_id', $bid)->count(),
            'moves' => Transaction::where('business_id', $bid)->count(),
            'entries' => JournalEntry::where('business_id', $bid)->count(),
            'cash_out' => round((float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('credit') - (float) DB::table('journal_lines')->where('account_id', $cash->id)->sum('debit'), 3),
            'refs' => Expense::where('business_id', $bid)->distinct()->count('reference'),
        ];
    }

    public function test_a_double_press_with_one_key_writes_once_and_both_requests_finish(): void
    {
        foreach ([[0.0, 0.0], [0.0, 0.03], [0.03, 0.0]] as $i => $gaps) {
            $key = 'press-twice-000'.$i;
            $outs = $this->race([$key, $key], $gaps);

            $this->assertEqualsCanonicalizing(['http 302 success', 'http 302 info'], $outs, 'ردٌّ غيرُ متوقَّع: '.json_encode($outs, JSON_UNESCAPED_UNICODE));
            $this->assertSame(1, Expense::where('request_key', $key)->count());
        }
        // ثلاثُ جولات = ثلاثةُ مفاتيح مختلفة = ثلاثةُ مصروفات لا أكثر
        $this->assertSame(['expenses' => 3, 'moves' => 3, 'entries' => 3, 'cash_out' => 37.5, 'refs' => 3], $this->books());
    }

    public function test_five_hands_with_one_key_write_one_expense(): void
    {
        $key = 'five-hands-0001';
        $outs = $this->race(array_fill(0, 5, $key));

        $this->assertSame(1, count(array_filter($outs, fn ($o) => $o === 'http 302 success')), json_encode($outs, JSON_UNESCAPED_UNICODE));
        $this->assertSame(4, count(array_filter($outs, fn ($o) => $o === 'http 302 info')), json_encode($outs, JSON_UNESCAPED_UNICODE));
        $this->assertSame(['expenses' => 1, 'moves' => 1, 'entries' => 1, 'cash_out' => 12.5, 'refs' => 1], $this->books());
    }

    public function test_two_hands_with_two_keys_and_identical_data_write_two_expenses(): void
    {
        $outs = $this->race(['independent-0001', 'independent-0002']);

        $this->assertSame(['http 302 success', 'http 302 success'], $outs);
        $this->assertSame(['expenses' => 2, 'moves' => 2, 'entries' => 2, 'cash_out' => 25.0, 'refs' => 2], $this->books());
    }

    public function test_two_hands_without_a_key_write_two_expenses_as_today(): void
    {
        $outs = $this->race([null, null]);

        $this->assertSame(['http 302 success', 'http 302 success'], $outs);
        $this->assertSame(['expenses' => 2, 'moves' => 2, 'entries' => 2, 'cash_out' => 25.0, 'refs' => 2], $this->books());
    }
}
