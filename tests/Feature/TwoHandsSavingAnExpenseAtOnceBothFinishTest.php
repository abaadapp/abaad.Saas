<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Setting;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان تسجّلان مصروفًا (أو تسدّدانه، أو تكتبان حركةً في الماليّة) في اللحظة نفسها في متجرٍ واحد — يُكتب العملان، ولكلٍّ مرجعُه.
 *
 * ═══ الخلل ═══
 *
 * `ExpenseController::store` كان يُدرج المصروف أوّلًا — فيمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ) —
 * ثمّ يطلب `Ledger::post` قفلَه كاملًا. يدان معًا: كلٌّ تمسك المشاركةَ وتنتظر الأخرى، فتُسقط PostgreSQL
 * إحداهما (40P01) ويقرأ صاحبُها «تعذّر ترحيل المصروف» ولا يُكتب له شيء. وكان مرجعُ المصروف يُقرأ
 * «آخرُ رقم + ١» قبل المعاملة وبلا قفل.
 *
 * ═══ ما يثبته ═══
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL (SQLite لا تُبقي معاملتين معًا)، وكلُّ يدٍ تتمهّل
 * بعد إدراج مصروفها — فتتقاطع اليدان حتمًا:
 *   1. كلُّ المصروفات تُكتب، ولكلٍّ حركتُه وقيدُه المتوازن — ولا «تعذّر» في سجلّ النشاط.
 *   2. مراجعُ EXP وTRX وأرقامُ JV فريدةٌ ومتّصلة.
 *   3. ما خرج من الصندوق بالبيسة هو مجموعُ المصروفات، لا أكثر ولا أقلّ.
 *   4. متجران في اللحظة نفسها لا ينتظر أحدهما الآخر ولا يختلط ترقيمُهما.
 */
class TwoHandsSavingAnExpenseAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return array{0: Business, 1: User} */
    private function shop(string $name, string $mail): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner];
    }

    /**
     * يدٌ تعمل `$count` مرّة — عمليّةٌ أخرى بتطبيقها واتّصالها. و`$act` ما تفعله في كلّ مرّة (`$i` رقمُها).
     * تتمهّل بعد كلّ إدراجٍ لمصروفٍ أو حركة (`$holdMs`) كي تبقى معاملتُها مفتوحةً حين تصل اليدُ الأخرى.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function hand(int $userId, string $act, int $count, float $startAt, int $holdMs): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'SESSION_DRIVER' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $code = sprintf(
            'require %s; $app = require %s; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'
            .' Illuminate\Support\Carbon::setTestNow("2027-02-10 10:00:00");'
            .' $user = App\Models\User::findOrFail(%d); auth()->setUser($user);'
            .' $hold = function () { usleep(%d * 1000); }; App\Models\Expense::created($hold); App\Models\Transaction::created($hold);'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/admin/expenses", "POST", $input);'
            .'   $request->setLaravelSession(app("session.store")); app()->instance("request", $request); return $request; };'
            .' while (microtime(true) < %F) { usleep(500); }'
            .' $out = []; for ($i = 0; $i < %d; $i++) {'
            .'   try { %s $out[] = "ok"; }'
            .'   catch (Illuminate\Validation\ValidationException $e) { $out[] = "refused: ".json_encode($e->errors(), JSON_UNESCAPED_UNICODE); }'
            .'   catch (Throwable $e) { $out[] = "failed: ".get_class($e).": ".mb_substr($e->getMessage(), 0, 160); }'
            .' } echo json_encode($out, JSON_UNESCAPED_UNICODE);',
            var_export(base_path('vendor/autoload.php'), true), var_export(base_path('bootstrap/app.php'), true),
            $userId, $holdMs, $startAt, $count, $act,
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد الأخرى');

        return [$proc, $pipes];
    }

    /** تسجيلُ مصروفٍ من شاشة المصروفات */
    private function saving(string $amount): string
    {
        return sprintf('app(App\Http\Controllers\Admin\ExpenseController::class)->store($post(["type" => "إيجار", "amount" => %s, "method" => "نقدي", "spent_at" => "2027-02-10"]));', var_export($amount, true));
    }

    /** سدادُ مصروفٍ مستحقّ: اليدُ تسدّد ما في `$ids` واحدًا واحدًا — والسدادُ يُجيب بخطأٍ في الجلسة لا باستثناء */
    private function paying(array $ids): string
    {
        return sprintf('$ids = %s; $r = app(App\Http\Controllers\Admin\ExpenseController::class)->markPaid($post([]), $ids[$i]);'
            .' if ($r->getSession()->has("errors")) { throw new RuntimeException(json_encode($r->getSession()->get("errors")->getMessages(), JSON_UNESCAPED_UNICODE)); }', var_export($ids, true));
    }

    /** حركةُ «مصروف» من شاشة الماليّة */
    private function moving(string $amount): string
    {
        return sprintf('App\Support\Books::recordMovement((int) $user->business_id, ["kind" => "expense", "amount" => %s, "expense_type" => "إيجار", "occurred_at" => "2027-02-10"], $user->id, $user->name);', var_export($amount, true));
    }

    /** @return list<string> ما قالته كلُّ محاولة في كلّ يد */
    private function finish(array $hands): array
    {
        $said = [];
        foreach ($hands as [$proc, $pipes]) {
            $out = stream_get_contents($pipes[1]);
            $err = stream_get_contents($pipes[2]);
            $this->assertSame(0, proc_close($proc), 'سقطت يدٌ: '.mb_substr((string) $err.(string) $out, 0, 800));
            $said = [...$said, ...json_decode((string) $out, true, flags: JSON_THROW_ON_ERROR)];
        }

        return $said;
    }

    private function mils(string|float|null $value): int
    {
        return (int) round(((float) $value) * 1000);
    }

    /** دفترُ المتجر بعد السباق: كلُّ مصروفٍ بحركته وقيده، والمراجعُ فريدةٌ متّصلة، والصندوقُ نقص بمجموعها */
    private function assertBooksAreWhole(Business $shop, int $expected, int $milsEach, bool $entriesFollowMovements = false): void
    {
        $expenses = Expense::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($expected, $expenses, 'مصروفٌ لم يُكتب');

        $refs = $expenses->pluck('reference')->all();
        $this->assertCount($expected, array_unique($refs), 'مرجعُ EXP واحدٌ لمصروفين: '.implode(',', $refs));
        $numbers = array_map(fn (string $r) => (int) substr($r, 4), $refs);
        sort($numbers);
        $this->assertSame(range(1001, 1000 + $expected), $numbers, 'مراجعُ EXP غيرُ متّصلة');

        $moves = Transaction::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($expected, $moves, 'مصروفٌ بلا حركة');
        $this->assertCount($expected, array_unique($moves->pluck('reference')->all()), 'مرجعُ TRX واحدٌ لحركتين: '.$moves->pluck('reference')->implode(','));
        $this->assertEqualsCanonicalizing($moves->pluck('id')->all(), $expenses->pluck('transaction_id')->all(), 'مصروفٌ لا يشير إلى حركته');

        $entries = JournalEntry::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($expected, $entries, 'مصروفٌ بلا قيد');
        $jv = array_map(fn (string $n) => (int) substr($n, 3), $entries->pluck('number')->all());
        sort($jv);
        $this->assertSame(range(1, $expected), $jv, 'أرقامُ القيود مكرّرةٌ أو غيرُ متّصلة');
        // قيدُ شاشة المصروفات على المصروف، وقيدُ شاشة الماليّة على حركته
        $this->assertEqualsCanonicalizing(($entriesFollowMovements ? $moves : $expenses)->pluck('id')->all(), $entries->pluck('sourceable_id')->all(), 'قيدٌ لا يتبع مصدرَه');

        foreach ($entries as $entry) {
            $lines = JournalLine::where('journal_entry_id', $entry->id)->get();
            $this->assertCount(2, $lines);
            $this->assertSame($milsEach, $this->mils($lines->sum('debit')));
            $this->assertSame($milsEach, $this->mils($lines->sum('credit')));
            $this->assertTrue((bool) $entry->posted);
        }

        $cash = Ledger::account($shop->id, 'cash');
        $out = JournalLine::where('account_id', $cash->id)->get();
        $this->assertSame($expected * $milsEach, $this->mils($out->sum('credit')) - $this->mils($out->sum('debit')), 'ما خرج من الصندوق ليس مجموعَ المصروفات');
        $this->assertSame(0, ActivityLog::where('business_id', $shop->id)->where('description', 'like', 'تعذّر%')->count(), 'يدٌ قرأت «تعذّر ترحيل المصروف»');
    }

    public function test_two_hands_saving_at_the_same_moment_both_finish_and_never_share_a_reference(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        // كلُّ يدٍ تتمهّل 400ms بعد إدراج مصروفها: قبل الإصلاح تمسك اليدان صفَّ المتجر معًا فتسقط إحداهما
        $said = $this->finish([
            $this->hand($owner->id, $this->saving('1.001'), 2, $startAt, 400),
            $this->hand($owner->id, $this->saving('1.001'), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'يدٌ رُفض مصروفُها');
        $this->assertBooksAreWhole($shop, 4, 1001);
    }

    public function test_four_hands_in_one_shop_write_twelve_expenses_with_twelve_references(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        $hands = [];
        for ($h = 0; $h < 4; $h++) {
            $hands[] = $this->hand($owner->id, $this->saving('0.335'), 3, $startAt, 60);
        }
        $said = $this->finish($hands);

        $this->assertSame(array_fill(0, 12, 'ok'), $said);
        $this->assertBooksAreWhole($shop, 12, 335);
    }

    public function test_two_shops_at_the_same_moment_keep_their_own_numbering(): void
    {
        [$first, $firstOwner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');
        [$second, $secondOwner] = $this->shop('متجر الياسمين', 'o2@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($firstOwner->id, $this->saving('2.500'), 3, $startAt, 100),
            $this->hand($secondOwner->id, $this->saving('7.125'), 3, $startAt, 100),
            $this->hand($firstOwner->id, $this->saving('2.500'), 2, $startAt, 100),
        ]);

        $this->assertSame(array_fill(0, 8, 'ok'), $said);
        $this->assertBooksAreWhole($first, 5, 2500);
        $this->assertBooksAreWhole($second, 3, 7125);
    }

    public function test_two_hands_paying_two_due_expenses_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');
        $due = [];
        foreach ([1001, 1002, 1003, 1004] as $n) {
            $due[] = Expense::create(['business_id' => $shop->id, 'type' => 'إيجار', 'amount' => '4.250', 'method' => 'نقدي', 'status' => 'غير مدفوع',
                'spent_at' => '2027-02-01', 'due_date' => '2027-02-20', 'reference' => 'EXP-'.$n, 'employee_name' => $owner->name])->id;
        }

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->paying([$due[0], $due[1]]), 2, $startAt, 400),
            $this->hand($owner->id, $this->paying([$due[2], $due[3]]), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'سدادٌ رُفض');
        $this->assertSame(4, Expense::where('business_id', $shop->id)->where('status', Expense::PAID)->count());
        $this->assertBooksAreWhole($shop, 4, 4250);
    }

    public function test_two_hands_on_the_finance_screen_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->moving('3.333'), 2, $startAt, 300),
            $this->hand($owner->id, $this->moving('3.333'), 2, $startAt, 300),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'حركةٌ رُفضت');
        $this->assertBooksAreWhole($shop, 4, 3333, entriesFollowMovements: true);
    }

    public function test_the_expenses_screen_and_the_finance_screen_at_the_same_moment_share_one_numbering(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->saving('1.500'), 3, $startAt, 150),
            $this->hand($owner->id, $this->moving('1.500'), 3, $startAt, 150),
        ]);

        $this->assertSame(array_fill(0, 6, 'ok'), $said);
        $refs = Expense::where('business_id', $shop->id)->pluck('reference')->all();
        $this->assertCount(6, array_unique($refs), 'مرجعُ EXP واحدٌ لمصروفين: '.implode(',', $refs));
        $moves = Transaction::where('business_id', $shop->id)->pluck('reference')->all();
        $this->assertCount(6, array_unique($moves), 'مرجعُ TRX واحدٌ لحركتين: '.implode(',', $moves));
        $this->assertSame(6, JournalEntry::where('business_id', $shop->id)->count());
        $this->assertSame(6, JournalEntry::where('business_id', $shop->id)->distinct()->count('number'));
        $cash = Ledger::account($shop->id, 'cash');
        $out = JournalLine::where('account_id', $cash->id)->get();
        $this->assertSame(9000, $this->mils($out->sum('credit')) - $this->mils($out->sum('debit')));
    }

    /** موظّفٌ جديد ثمّ مزامنةُ رواتب الشهر: صفُّ «رواتب» مستحقّ بمرجع EXP من المولّد نفسه، بلا قيدٍ ولا حركة */
    private function accruing(): string
    {
        return '$s = App\Models\User::create(["business_id" => $user->business_id, "name" => "موظف ".getmypid()."-".$i, "password" => "x", "role" => "cashier", "status" => "نشط", "basic_salary" => 300, "allowances" => 0]);'
            .' App\Support\PayrollAccruals::syncMonth((int) $user->business_id, now(), $s->id);';
    }

    /** نمطُ أبواب البوتيك: القيدُ أوّلًا ثمّ صفُّ المال بـ`BoutiqueMovements::cash` */
    private function boutiqueStyle(string $amount): string
    {
        return sprintf('Illuminate\Support\Facades\DB::transaction(function () use ($user) { $bid = (int) $user->business_id;'
            .' $e = App\Support\Ledger::post($bid, "سداد بوتيك", [["account" => "boutique_payable", "debit" => %1$s], ["account" => "cash", "credit" => %1$s]], now());'
            .' App\Support\BoutiqueMovements::cash($bid, App\Models\Transaction::BOUTIQUE_HELD, %1$s, "نقدي", "سداد بوتيك", now(), $e); });', $amount);
    }

    /** الترتيبُ المعكوس: مرجعُ TRX وصفُّ الحركة أوّلًا ثمّ القيد — كان يمسك المتجرَ بقفل مشاركةٍ قبل طلب قفله كاملًا */
    private function referenceFirst(string $amount): string
    {
        return sprintf('Illuminate\Support\Facades\DB::transaction(function () use ($user) { $bid = (int) $user->business_id;'
            .' App\Models\Transaction::create(["business_id" => $bid, "reference" => App\Models\Transaction::nextReference($bid), "description" => "مرجع أوّلًا", "method" => "نقدي", "type" => "مصروف", "kind" => App\Models\Transaction::BOUTIQUE_HELD, "amount" => %1$s, "occurred_at" => now()]);'
            .' App\Support\Ledger::post($bid, "مرجع أوّلًا", [["account" => "boutique_payable", "debit" => %1$s], ["account" => "cash", "credit" => %1$s]], now()); });', $amount);
    }

    public function test_every_door_that_takes_a_reference_at_the_same_moment_finishes_with_whole_books(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-expense.test');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->saving('1.500'), 3, $startAt, 120),
            $this->hand($owner->id, $this->moving('1.500'), 3, $startAt, 120),
            $this->hand($owner->id, $this->accruing(), 3, $startAt, 120),
            $this->hand($owner->id, $this->boutiqueStyle('1.5'), 3, $startAt, 120),
            $this->hand($owner->id, $this->referenceFirst('1.5'), 3, $startAt, 120),
        ]);

        $this->assertSame(array_fill(0, 15, 'ok'), $said, 'بابٌ سقط أو رُفض');

        // مراجعُ EXP: ٣ من شاشة المصروفات + ٣ من الماليّة + ٣ رواتب — فريدةٌ متّصلة
        $exp = Expense::where('business_id', $shop->id)->pluck('reference')->map(fn (string $r) => (int) substr($r, 4))->sort()->values()->all();
        $this->assertSame(range(1001, 1009), $exp, 'مراجعُ EXP مكرّرةٌ أو غيرُ متّصلة');
        $this->assertSame(3, Expense::where('business_id', $shop->id)->whereNotNull('payroll_key')->count(), 'صفُّ رواتبٍ لم يُكتب');

        // مراجعُ TRX: مصروفات + ماليّة + نمطُ البوتيك + المرجعُ أوّلًا — فريدةٌ متّصلة
        $trx = Transaction::where('business_id', $shop->id)->pluck('reference')->map(fn (string $r) => (int) substr($r, 4))->sort()->values()->all();
        $this->assertSame(range(1, 12), $trx, 'مراجعُ TRX مكرّرةٌ أو غيرُ متّصلة');

        $entries = JournalEntry::where('business_id', $shop->id)->get();
        $jv = $entries->pluck('number')->map(fn (string $n) => (int) substr($n, 3))->sort()->values()->all();
        $this->assertSame(range(1, 12), $jv, 'أرقامُ القيود مكرّرةٌ أو غيرُ متّصلة');
        foreach ($entries as $entry) {
            $lines = JournalLine::where('journal_entry_id', $entry->id)->get();
            $this->assertSame(1500, $this->mils($lines->sum('debit')), 'قيدٌ مدينُه ليس مبلغَه');
            $this->assertSame(1500, $this->mils($lines->sum('credit')), 'قيدٌ غيرُ متوازن');
            $this->assertTrue((bool) $entry->posted);
        }

        $cash = Ledger::account($shop->id, 'cash');
        $out = JournalLine::where('account_id', $cash->id)->get();
        $this->assertSame(18000, $this->mils($out->sum('credit')) - $this->mils($out->sum('debit')), 'ما خرج من الصندوق ليس مجموعَ الاثنتي عشرة حركة');
        $this->assertSame(0, ActivityLog::where('business_id', $shop->id)->where('description', 'like', 'تعذّر%')->count());
    }
}
