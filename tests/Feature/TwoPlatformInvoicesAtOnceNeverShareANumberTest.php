<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Invoice;
use App\Models\JournalEntry;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Models\WhatsAppMessagePack;
use App\Support\Billing;
use App\Support\WhatsAppPacks;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ فاتورتان للمنصّة في لحظةٍ واحدة — رقمان ═══
 *
 * سلسلةُ `INV-P-` واحدةٌ لكلّ المتاجر، وكان أعلاها يُقرأ بلا قفل: تجديدان لمتجرَين، أو حزمةٌ
 * لهذا وترقيةٌ لذاك، يقرآن الرقمَ نفسَه فتصدر فاتورتان برقمٍ واحد ومبلغين — ولا يُعرف بعدها
 * أيُّهما حوّل العميلُ ثمنَها.
 *
 * على PostgreSQL وحدها وبعمليّاتٍ منفصلة (كأختها في اعتماد الحزمة).
 */
class TwoPlatformInvoicesAtOnceNeverShareANumberTest extends TestCase
{
    use DatabaseTruncation;

    /** ممسكًا بمعاملته بعد أن كتب الفاتورة: من لا ينتظره يقرأ الأعلى القديم */
    private const SLOW = 'insert into "invoices"';

    private Plan $plan;

    private Plan $bigger;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        User::create(['business_id' => null, 'name' => 'مدير المنصة', 'email' => 'root-number@abaad.om', 'password' => bcrypt('password'), 'role' => 'super_admin', 'status' => 'نشط']);
        $this->plan = Plan::create(['name' => 'الأساسية', 'monthly_price' => 9.875, 'yearly_price' => 99, 'max_branches' => 1, 'max_employees' => 3]);
        $this->bigger = Plan::create(['name' => 'الاحترافية', 'monthly_price' => 25.5, 'yearly_price' => 255, 'max_branches' => 3, 'max_employees' => 9]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function shop(string $name): Business
    {
        return Business::create(['name' => $name, 'type' => 'محل ورود', 'status' => 'نشط', 'plan_id' => $this->plan->id, 'starts_at' => now(), 'ends_at' => now()->addYear()]);
    }

    private function renew(Business $shop): string
    {
        return "App\\Support\\Billing::renew(App\\Models\\Business::findOrFail({$shop->id}), 'monthly')['invoice']->number";
    }

    private function approve(WhatsAppMessagePack $pack): string
    {
        return "App\\Support\\WhatsAppPacks::approve(App\\Models\\WhatsAppMessagePack::findOrFail({$pack->id}))->invoice->number";
    }

    /** يدٌ في عمليّةٍ مستقلّة. `$slow` أوّلُ جملةٍ تبدأ به تُبطئها 0.8 ثانية */
    private function hand(string $body, float $at, string $slow = ''): array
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
        $script = (string) tempnam(sys_get_temp_dir(), 'inv');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$slow] = \$argv;\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Facades\\Http::preventStrayRequests();\n"
            ."\$session = app('session.store'); \$session->start(); request()->setLaravelSession(\$session);\n"
            ."Illuminate\\Support\\Facades\\Auth::login(App\\Models\\User::where('role', 'super_admin')->firstOrFail());\n"
            ."if (\$slow !== '') { Illuminate\\Support\\Facades\\DB::listen(function (\$q) use (\$slow) { static \$done = false; if (! \$done && str_starts_with(\$q->sql, \$slow)) { \$done = true; usleep(800000); } }); }\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .'echo '.$body.";\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, $slow], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /**
     * @param  list<array{0: string, 1: float, 2?: string}>  $hands  الفعلُ، وبعد كم ثانيةٍ من البداية، وما يُبطئه
     * @return list<string> ما انتهت إليه كلُّ يدٍ بترتيبها
     */
    private function atOnce(array $hands): array
    {
        $start = microtime(true) + 2.5;
        $running = array_map(fn ($h) => $this->hand($h[0], $start + $h[1], $h[2] ?? ''), $hands);
        $out = [];
        foreach ($running as [$proc, $pipes, $script]) {
            $said = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $out[] = $said !== '' ? $said : 'سقطت: '.mb_substr((string) @file_get_contents($script.'.err'), 0, 400);
            @unlink($script);
            @unlink($script.'.err');
        }

        return $out;
    }

    /** @param  list<string>  $numbers */
    private function assertSeries(array $numbers): void
    {
        sort($numbers);
        $this->assertSame(array_map(fn (int $i) => sprintf('INV-P-%04d', $i), range(1, count($numbers))), $numbers, 'أرقامٌ متتابعةٌ لا مكرَّرَ فيها ولا فجوة');
        $this->assertSame($numbers, Invoice::orderBy('number')->pluck('number')->all());
    }

    public function test_renewals_of_different_shops_at_once_take_different_numbers(): void
    {
        $this->assertSeries($this->atOnce(array_map(fn (int $i) => [$this->renew($this->shop("متجر $i")), 0.0, self::SLOW], range(1, 4))));

        $this->assertSame([9.875], Invoice::pluck('amount')->map(fn ($a) => (float) $a)->unique()->values()->all());
        $this->assertSame(4, Subscription::where('status', Billing::SUB_PENDING)->whereNotNull('invoice_id')->distinct()->count('invoice_id'));
        $this->assertSame(0, JournalEntry::count(), 'فاتورةُ المنصّة لا قيدَ لها في دفتر متجر');
    }

    /** السلسلةُ واحدةٌ أيًّا كان بابُها: تجديدٌ وترقيةٌ وحزمتان */
    public function test_every_door_shares_the_one_series(): void
    {
        [$a, $b, $c, $d] = array_map(fn (string $n) => $this->shop($n), ['أ', 'ب', 'ج', 'د']);
        $packs = [WhatsAppPacks::request($c)['pack'], WhatsAppPacks::request($d)['pack']];

        $this->assertSeries($this->atOnce([
            [$this->renew($a), 0.0, self::SLOW],
            ["App\\Support\\Billing::upgrade(App\\Models\\Business::findOrFail({$b->id}), App\\Models\\Plan::findOrFail({$this->bigger->id}), 'monthly')['invoice']->number", 0.0, self::SLOW],
            [$this->approve($packs[0]), 0.0, self::SLOW],
            [$this->approve($packs[1]), 0.0, self::SLOW],
        ]));

        foreach ($packs as $pack) {
            $this->assertSame((float) $pack->amount, (float) $pack->fresh()->invoice->amount);
        }
        $this->assertSame(25.5, (float) Invoice::where('business_id', $b->id)->value('amount'));
    }

    /** لمتجرٍ واحد: التجديدُ يمسك صفَّ المتجر والحزمةُ تحتاجه — ينتظر أحدُهما الآخر ولا يسقط بقفلين متعاكسين */
    public function test_a_renewal_and_a_pack_of_one_shop_both_finish(): void
    {
        $shop = $this->shop('متجر');
        $pack = WhatsAppPacks::request($shop)['pack'];

        foreach ([[0.0, 0.2], [0.2, 0.0]] as $round => [$first, $second]) {
            if ($round === 1) {
                Subscription::query()->delete();
                WhatsAppMessagePack::query()->update(['status' => WhatsAppPacks::REQUESTED, 'invoice_id' => null]);
                Invoice::query()->delete();
            }
            $this->assertSeries($this->atOnce([[$this->renew($shop), $first, self::SLOW], [$this->approve($pack), $second, self::SLOW]]));
        }
    }

    /** ومعاملةٌ رُدّت لا تحجز رقمًا ولا تُمسك من بعدها */
    public function test_an_invoice_that_is_rolled_back_gives_its_number_back(): void
    {
        [$a, $b] = [$this->shop('أ'), $this->shop('ب')];
        $out = $this->atOnce([
            ["(function () { try { Illuminate\\Support\\Facades\\DB::transaction(function () { App\\Support\\Billing::renew(App\\Models\\Business::findOrFail({$a->id})); throw new RuntimeException('رُدّت'); }); } catch (RuntimeException \$e) { return \$e->getMessage(); } })()", 0.0, self::SLOW],
            [$this->renew($b), 0.3],
        ]);

        $this->assertSame(['رُدّت', 'INV-P-0001'], $out);
        $this->assertSame(1, Invoice::count());
    }
}
