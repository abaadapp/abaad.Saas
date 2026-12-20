<?php

namespace Tests\Feature;

use App\Models\Account;
use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان تحفظان حسابًا بنكيًّا (برصيدٍ افتتاحيّ) في اللحظة نفسها في متجرٍ واحد — يُكتب الحسابان وقيداهما.
 *
 * ═══ الخلل ═══
 *
 * `BankAccountController::store` يُدرج الحساب أوّلًا — فيمسك صفَّ المتجر بقفل مشاركة (المفتاح الأجنبيّ) —
 * ثمّ يطلب `Bank::syncOpening` ← `Ledger::post` قفلَه كاملًا. يدان معًا: كلٌّ تمسك المشاركةَ وتنتظر الأخرى.
 *
 * ═══ ما يثبته ═══
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة على PostgreSQL، وكلُّ يدٍ تتمهّل بعد إدراج حسابها فتتقاطع اليدان:
 *   1. كلُّ الحسابات تُكتب، ولكلٍّ قيدُ افتتاحٍ متوازن، وأرقامُ JV فريدةٌ ومتّصلة.
 *   2. لكلّ حسابٍ ورقتُه (لا ورقةٌ مشتركة ولا رمزٌ مكرّر) وحسابٌ رئيسيٌّ واحد.
 *   3. تعديلُ حسابين معًا لا يُسقط أحدَهما.
 */
class TwoHandsSavingABankAccountAtOnceBothFinishTest extends TestCase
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
     * يدٌ تعمل `$count` مرّة — عمليّةٌ أخرى بتطبيقها واتّصالها، وتتمهّل (`$holdMs`) بعد كلّ إدراجٍ أو تعديلٍ لحسابٍ بنكيّ.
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
            .' $hold = function () { usleep(%d * 1000); }; App\Models\BankAccount::created($hold); App\Models\BankAccount::updated($hold);'
            .' $post = function (array $input) { $request = Illuminate\Http\Request::create("/finance/banks", "POST", $input);'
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

    /** حفظُ حسابٍ جديد من شاشة الحسابات البنكية */
    private function adding(string $opening): string
    {
        return sprintf('app(App\Http\Controllers\Admin\Finance\BankAccountController::class)->store($post(["label" => "حساب ".$i, "bank_name" => "بنك مسقط", "opening_balance" => %s, "opening_date" => "2027-02-01"]));', var_export($opening, true));
    }

    /** تعديلُ رصيد حسابٍ قائم: اليدُ تعدّل ما في `$ids` واحدًا واحدًا */
    private function editing(array $ids, string $opening): string
    {
        return sprintf('$ids = %s; app(App\Http\Controllers\Admin\Finance\BankAccountController::class)->update($post(["label" => "معدَّل ".$i, "bank_name" => "بنك مسقط", "opening_balance" => %s, "opening_date" => "2027-02-01"]), $ids[$i]);', var_export($ids, true), var_export($opening, true));
    }

    /** @return list<string> */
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

    /** الحسابات والقيود بعد السباق */
    private function assertBooksAreWhole(Business $shop, int $expected, int $milsEach): void
    {
        $banks = BankAccount::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($expected, $banks, 'حسابٌ بنكيٌّ لم يُكتب');
        $this->assertCount($expected, array_unique($banks->pluck('account_id')->all()), 'ورقةٌ واحدةٌ لحسابين: '.$banks->pluck('account_id')->implode(','));
        $this->assertSame(1, $banks->where('is_primary', true)->count(), 'الحسابُ الرئيسيّ ليس واحدًا');

        $codes = Account::where('business_id', $shop->id)->pluck('code')->all();
        $this->assertCount(count($codes), array_unique($codes), 'رمزُ حسابٍ مكرّر');

        $entries = JournalEntry::where('business_id', $shop->id)->orderBy('id')->get();
        $this->assertCount($expected, $entries, 'حسابٌ بلا قيدِ افتتاح، أو قيدٌ زائد');
        $jv = array_map(fn (string $n) => (int) substr($n, 3), $entries->pluck('number')->all());
        sort($jv);
        $this->assertSame(range(1, $expected), $jv, 'أرقامُ القيود مكرّرةٌ أو غيرُ متّصلة');
        $this->assertEqualsCanonicalizing($banks->pluck('id')->all(), $entries->pluck('sourceable_id')->all(), 'قيدٌ لا يتبع حسابَه');

        foreach ($entries as $entry) {
            $lines = JournalLine::where('journal_entry_id', $entry->id)->get();
            $this->assertCount(2, $lines);
            $this->assertSame($milsEach, $this->mils($lines->sum('debit')));
            $this->assertSame($milsEach, $this->mils($lines->sum('credit')));
            $this->assertTrue((bool) $entry->posted);
        }
    }

    public function test_two_hands_adding_a_bank_account_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-bank.test');

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->adding('10.500'), 2, $startAt, 400),
            $this->hand($owner->id, $this->adding('10.500'), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'يدٌ رُفض حسابُها');
        $this->assertBooksAreWhole($shop, 4, 10500);
    }

    public function test_two_hands_editing_two_bank_accounts_at_the_same_moment_both_finish(): void
    {
        [$shop, $owner] = $this->shop('متجر الورد', 'o1@two-hands-bank.test');

        // أربعةُ حساباتٍ تُكتب تباعًا (يدٌ واحدة بلا تمهّل) ثمّ يدان تعدّلان نصفَها كلٌّ
        $this->finish([$this->hand($owner->id, $this->adding('1.000'), 4, microtime(true) + 3, 0)]);
        $ids = BankAccount::where('business_id', $shop->id)->orderBy('id')->pluck('id')->all();
        $this->assertCount(4, $ids);

        $startAt = microtime(true) + 4;
        $said = $this->finish([
            $this->hand($owner->id, $this->editing([$ids[0], $ids[1]], '7.250'), 2, $startAt, 400),
            $this->hand($owner->id, $this->editing([$ids[2], $ids[3]], '7.250'), 2, $startAt, 400),
        ]);

        $this->assertSame(['ok', 'ok', 'ok', 'ok'], $said, 'تعديلٌ رُفض');
        // لكلّ حسابٍ قيدٌ حيٌّ واحدٌ بالرصيد الجديد (والقديمُ معكوسٌ بقيده)
        foreach ($ids as $id) {
            $live = JournalEntry::where('business_id', $shop->id)->where('sourceable_id', $id)->whereNull('reversed_at')->get();
            $this->assertNotEmpty($live);
        }
        foreach (JournalEntry::where('business_id', $shop->id)->get() as $entry) {
            $this->assertSame(
                $this->mils(JournalLine::where('journal_entry_id', $entry->id)->sum('debit')),
                $this->mils(JournalLine::where('journal_entry_id', $entry->id)->sum('credit')),
                'قيدٌ غيرُ متوازن',
            );
        }
        $numbers = JournalEntry::where('business_id', $shop->id)->pluck('number')->all();
        $this->assertCount(count($numbers), array_unique($numbers), 'رقمُ JV مكرّر');
    }
}
