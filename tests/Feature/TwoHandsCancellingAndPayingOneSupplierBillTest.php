<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ إلغاءُ سندٍ وسدادُه في اللحظة نفسِها — بيدين حقيقيّتين على PostgreSQL ═══
 *
 * ظهر في تجربة تزامنٍ على الكود الحيّ (6 من 30 بثلاثة طلباتٍ معًا): في الفرع القديم لـ`SupplierInvoiceController::pay`
 * — متجرٌ بلا طريقة، ومتجرٌ اختار التسويةَ الشهريّة — يُسأل «أمعتمَدٌ؟» قبل المعاملة، وبعد قفل المتجر والسند يُسأل المستحقّ
 * والمفتاحُ وحدهما. فإلغاءٌ يُمسك المتجرَ والسندَ وطلبُ سدادٍ قرأ السندَ معتمَدًا قبله يمضي بعد أن يُفلت الإلغاء:
 * يخرج المالُ مقابل سندٍ ملغًى عُكس قيدُه.
 *
 * ═══ التداخلُ مفروضٌ لا مصادفة ═══
 *
 * الاختبارُ يمسك قفلًا استشاريًّا، واليدُ الأولى تطلبه **وهي تمسك المتجرَ والسند** (داخل معاملتها، قبل أن تُثبَّت).
 * ثمّ تنطلق الثانية، ولا يُفلَت القفلُ حتّى يُرى في `pg_stat_activity` أنّها واقفةٌ على قفل صفّ — أي قرأت ما قبله وبلغت
 * القفل. ولا شيءَ من هذا في كود الإنتاج: الوقفةُ تسجّلها اليدُ في عمليّتها.
 */
class TwoHandsCancellingAndPayingOneSupplierBillTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private const GATE = 74662;

    private const WAIT = 'DB::select("select pg_advisory_lock(74662)");';

    private Business $shop;

    private User $owner;

    private ?BankAccount $bank = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::select('select pg_advisory_unlock_all()');
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array<string, array{?string, string}> */
    public static function modes(): array
    {
        return [
            'بلا طريقة (القديم)' => [null, SupplierBillMode::LEGACY],
            'التسوية الشهريّة' => [SupplierBillMode::MONTHLY, SupplierBillMode::MONTHLY],
            'الصرف المباشر' => [SupplierBillMode::DIRECT, SupplierBillMode::DIRECT],
        ];
    }

    private function scene(?string $mode, string $expected): SupplierInvoice
    {
        $this->shop = Business::create(['name' => 'سباق الإلغاء', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        if ($mode !== null) {
            Setting::create(['business_id' => $this->shop->id, 'key' => SupplierBillMode::KEY,
                'value' => json_encode(['mode' => $mode, 'since' => '2020-01-01T00:00:00+04:00'])]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race'.random_int(1, 99999).'@bills.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);

        $this->assertSame($expected, SupplierBillMode::of($this->shop->id), 'الطريقةُ غيرُ المقصودة');

        Ledger::post($this->shop->id, 'رصيد افتتاحي', [
            ['account' => 'cash', 'debit' => 1000],
            ['account' => 'capital', 'credit' => 1000],
        ]);
        $this->bank = null;
        if ($mode === SupplierBillMode::DIRECT) {
            $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2020-01-01'])->assertSessionHasNoErrors();
            $this->bank = BankAccount::where('business_id', $this->shop->id)->firstOrFail();
        }

        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $bill = SupplierInvoice::create(['business_id' => $this->shop->id, 'supplier_id' => $supplier->id,
            'supplier_ref' => 'R-'.random_int(1000, 99999), 'issued_at' => now()->toDateString(),
            'subtotal' => 300, 'tax' => 0, 'total' => 300, 'approval_status' => SupplierInvoices::PENDING,
            'purchase_nature' => $mode === null ? null : 'direct_nonstock']);

        return SupplierInvoices::approve($bill, $this->owner);
    }

    private function ids(SupplierInvoice $bill): array
    {
        return ['owner' => $this->owner->id, 'invoice' => $bill->id, 'bank' => $this->bank?->id,
            'from' => $this->bank ? 'bank' : 'cash', 'day' => now()->toDateString()];
    }

    /** @return array{cash: float, bank: ?float} */
    private function money(): array
    {
        return [
            'cash' => Ledger::balance($this->shop->id, 'cash'),
            'bank' => $this->bank ? round(Bank::leaf($this->shop->id, $this->bank->id)->balance(), 3) : null,
        ];
    }

    /** يدُ الإلغاء: `SupplierInvoices::cancel` بعينه — وفي الوقفة تمسك المتجرَ والسندَ وقد ألغته ولم تُثبَّت */
    private function cancelling(bool $pause): string
    {
        return 'DB::statement("set application_name = \'hand_cancel\'");'."\n"
            .'$by = App\Models\User::findOrFail($ids["owner"]);'."\n"
            .'try {'."\n"
            .'    DB::transaction(function () use ($ids, $by) {'."\n"
            .'        App\Support\SupplierInvoices::cancel(App\Models\SupplierInvoice::findOrFail($ids["invoice"]), "إلغاءٌ في السباق", $by);'."\n"
            .($pause ? '        '.self::WAIT."\n" : '')
            .'    });'."\n"
            .'} catch (RuntimeException $e) { return "refused: ".$e->getMessage(); }'."\n"
            .'return "ok";';
    }

    /** يدُ السداد: طلبٌ حقيقيّ إلى `admin.purchases.invoices.pay` — وفي الوقفة تمسك المتجرَ والسندَ وقد كتبت القيد */
    private function paying(bool $pause): string
    {
        return 'DB::statement("set application_name = \'hand_pay\'");'."\n"
            .($pause ? 'App\Models\JournalEntry::created(function () { '.self::WAIT.' });'."\n" : '')
            .'auth()->setUser(App\Models\User::findOrFail($ids["owner"]));'."\n"
            .'$payload = ["amount" => 300, "paid_at" => $ids["day"], "from" => $ids["from"], "request_key" => "RACE-CANCEL-PAY"] + ($ids["bank"] ? ["bank_account_id" => $ids["bank"]] : []);'."\n"
            .'$request = Illuminate\Http\Request::create("/admin/purchases/invoices/".$ids["invoice"]."/pay", "POST", $payload, [], [], ["HTTP_ACCEPT" => "text/html", "REMOTE_ADDR" => "127.0.0.1"]);'."\n"
            .'$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);'."\n"
            .'$errors = app("session")->get("errors");'."\n"
            .'$errors = is_object($errors) && method_exists($errors, "all") ? $errors->all() : Illuminate\\Support\\Arr::flatten(array_map(fn ($bag) => $bag["messages"] ?? $bag, (array) $errors));'."\n"
            .'return $errors ? "refused: ".implode(" | ", $errors) : "ok:".$response->getStatusCode();';
    }

    #[DataProvider('modes')]
    public function test_a_payment_that_read_the_bill_before_a_cancel_committed_is_refused_under_the_lock(?string $mode, string $expected): void
    {
        $bill = $this->scene($mode, $expected);
        $this->assertSame('/admin/purchases/invoices/'.$bill->id.'/pay', route('admin.purchases.invoices.pay', $bill->id, false));
        $before = $this->money();

        // الإلغاءُ يمسك المتجرَ والسند ويقف؛ والسدادُ يقرأ السندَ معتمَدًا ثمّ يقف على قفل المتجر؛ ثمّ يُفلت
        [$c, $p] = $this->forcedRace($this->cancelling(true), 'hand_cancel', $this->paying(false), 'hand_pay', $this->ids($bill));

        $this->assertSame('ok', $c);
        $this->assertSame('refused: لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.', $p, 'سُجّل سدادٌ على سندٍ ملغًى');

        $fresh = $bill->fresh();
        $this->assertSame(SupplierInvoices::CANCELLED, $fresh->approval_status);
        $this->assertSame(0.0, (float) $fresh->paid);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('request_key', 'RACE-CANCEL-PAY')->count());
        $this->assertSame($before, $this->money(), 'خرج مالٌ مقابل سندٍ ملغًى');

        $posted = JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')
            ->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $bill->id)->whereNull('reverses_id')->sole();
        $this->assertNotNull($posted->reversed_at, 'قيدُ السند لم يُعكس');
        $this->assertSame(1, JournalEntry::where('reverses_id', $posted->id)->count());
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    /** والترتيبُ المعاكس كما هو اليوم حرفًا: السدادُ يُثبَّت، والإلغاءُ يُردّ لأنّ مالًا خرج مقابله */
    #[DataProvider('modes')]
    public function test_a_cancel_that_waited_for_a_committed_payment_is_refused_as_today(?string $mode, string $expected): void
    {
        $bill = $this->scene($mode, $expected);
        $before = $this->money();

        [$p, $c] = $this->forcedRace($this->paying(true), 'hand_pay', $this->cancelling(false), 'hand_cancel', $this->ids($bill));

        $this->assertSame('ok:302', $p);
        $this->assertSame('refused: سُدّد من هذا السند — لا يُلغى بعد أن خرج مقابله مال', $c);

        $fresh = $bill->fresh();
        $this->assertSame(SupplierInvoices::APPROVED, $fresh->approval_status);
        $this->assertSame(300.0, (float) $fresh->paid);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
        $leaf = $this->bank ? 'bank' : 'cash';
        $this->assertEqualsWithDelta($before[$leaf] - 300, $this->money()[$leaf], 0.0005);
        $this->assertNull(JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')
            ->where('sourceable_id', $bill->id)->whereNull('reverses_id')->sole()->reversed_at);
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    private function forcedRace(string $first, string $firstName, string $second, string $secondName, array $ids): array
    {
        DB::select('select pg_advisory_lock(?)', [self::GATE]);
        $a = $this->spawn($first, $ids);
        $this->waitFor("application_name = '{$firstName}' and wait_event_type = 'Lock' and wait_event = 'advisory'", 'اليدُ الأولى لم تبلغ وقفتها');
        $b = $this->spawn($second, $ids);
        $this->waitFor("application_name = '{$secondName}' and wait_event_type = 'Lock' and wait_event in ('transactionid', 'tuple')", 'اليدُ الثانية لم تقف على قفل المتجر');
        DB::select('select pg_advisory_unlock(?)', [self::GATE]);

        return [$this->finish($a), $this->finish($b)];
    }

    private function waitFor(string $where, string $why): void
    {
        $until = microtime(true) + 30;
        while (microtime(true) < $until) {
            if (DB::selectOne("select count(*) as n from pg_stat_activity where datname = current_database() and {$where}")->n > 0) {
                return;
            }
            usleep(20000);
        }
        DB::select('select pg_advisory_unlock_all()');
        $this->fail($why);
    }

    private function spawn(string $body, array $ids): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'stderr', 'LOG_LEVEL' => 'error', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'billrace');
        file_put_contents($script, "<?php\n".'[$self, $root, $ids] = $argv; $ids = json_decode($ids, true);'
            ."\nrequire \$root.'/vendor/autoload.php'; \$app = require \$root.'/bootstrap/app.php';"
            ."\n\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); app()->setLocale('ar');"
            ."\nuse Illuminate\\Support\\Facades\\DB;"
            ."\nfunction __hand(\$ids) {\n{$body}\n}"
            ."\ntry { echo __hand(\$ids); } catch (Throwable \$e) { \$m = \$e->getMessage(); echo (str_contains(\$m, '40P01') || stripos(\$m, 'deadlock') !== false) ? 'deadlock' : get_class(\$e).': '.mb_substr(\$m, 0, 200); }\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), json_encode($ids)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    private function finish(array $run): string
    {
        [$proc, $pipes, $script] = $run;
        $out = trim((string) stream_get_contents($pipes[1]));
        fclose($pipes[1]);
        proc_close($proc);
        $log = (string) @file_get_contents($script.'.err');
        @unlink($script);
        @unlink($script.'.err');
        $this->assertStringNotContainsString('40P01', $log, 'جمودٌ في سجلّ العمليّة: '.mb_substr($log, 0, 300));

        return $out;
    }
}
