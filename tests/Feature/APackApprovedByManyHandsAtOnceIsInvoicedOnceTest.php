<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Business;
use App\Models\Invoice;
use App\Models\JournalEntry;
use App\Models\User;
use App\Models\WhatsAppMessagePack;
use App\Support\Billing;
use App\Support\WhatsAppPacks;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ حزمةٌ تُعتمد من أيدٍ معًا — فاتورةٌ واحدة ═══
 *
 * زرُّ «اعتماد» يُضغط مرّاتٍ في اللحظة نفسها (ضغطةٌ مكرّرة، شبكةٌ بطيئة، شاشتان): كانت كلُّ
 * ضغطةٍ تقرأ الطلب «مطلوبة» قبل أن تكتب أختُها، فتصدر لحزمةٍ واحدة فاتورتان أو ثلاثٌ بالرقم
 * نفسه، ولا يُضاف الرصيدُ إلّا لواحدةٍ منها فتبقى الأخرى دَينًا على متجرٍ لم يطلبها.
 *
 * على PostgreSQL وحدها وبعمليّاتٍ منفصلة: كلُّ يدٍ PHP مستقلّ يمرّ بالمتحكّم نفسِه.
 */
class APackApprovedByManyHandsAtOnceIsInvoicedOnceTest extends TestCase
{
    use DatabaseTruncation;

    /** ممسكًا بمعاملته بعد أن كتب الفاتورة */
    private const SLOW_AFTER_INVOICE = 'insert into "invoices"';

    /** بعد أن قرأ الطلب وقبل أن يقرّر */
    private const SLOW_AFTER_READING = 'select * from "whatsapp_message_packs"';

    private Business $shop;

    private WhatsAppMessagePack $pack;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        $this->shop = Business::create(['name' => 'محل الورد', 'type' => 'محل ورود', 'status' => 'نشط', 'starts_at' => now(), 'ends_at' => now()->addYear()]);
        User::create(['business_id' => null, 'name' => 'مدير المنصة', 'email' => 'root-pack@abaad.om', 'password' => bcrypt('password'), 'role' => 'super_admin', 'status' => 'نشط']);
        $this->pack = WhatsAppPacks::request($this->shop, 'المالك')['pack'];
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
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
        $script = (string) tempnam(sys_get_temp_dir(), 'pack');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$id, \$slow] = \$argv;\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Facades\\Http::preventStrayRequests();\n"
            ."\$session = app('session.store'); \$session->start(); request()->setLaravelSession(\$session);\n"
            ."Illuminate\\Support\\Facades\\Auth::login(App\\Models\\User::where('role', 'super_admin')->firstOrFail());\n"
            ."if (\$slow !== '') { Illuminate\\Support\\Facades\\DB::listen(function (\$q) use (\$slow) { static \$done = false; if (! \$done && str_starts_with(\$q->sql, \$slow)) { \$done = true; usleep(800000); } }); }\n"
            ."\$press = function (string \$action) use (\$id, \$session) { app(App\\Http\\Controllers\\SuperAdmin\\WhatsAppController::class)->{\$action}((int) \$id); return \$session->has('errors') ? 'رُدّ: '.\$session->get('errors')->first('pack') : 'تمّ'; };\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .'echo '.$body.";\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, (string) $this->pack->id, $slow], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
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

    private const DECIDED = 'رُدّ: هذا الطلب حُسم من قبل.';

    private function credits(): int
    {
        return (int) DB::table('businesses')->where('id', $this->shop->id)->value('whatsapp_message_credits');
    }

    public function test_three_presses_at_once_issue_one_invoice(): void
    {
        $out = $this->atOnce(array_fill(0, 3, ["\$press('approvePack')", 0.0, self::SLOW_AFTER_INVOICE]));

        sort($out);
        $this->assertSame(['تمّ', self::DECIDED, self::DECIDED], $out, 'يدٌ واحدة تُصدر، والباقي يُقال لهم إنّه حُسم');
        $this->assertSame(1, Invoice::count(), 'أكثرُ من فاتورةٍ لحزمةٍ واحدة');

        $invoice = Invoice::firstOrFail();
        $pack = $this->pack->fresh();
        $this->assertSame([WhatsAppPacks::INVOICED, $invoice->id], [$pack->status, $pack->invoice_id]);
        $this->assertSame(1, ActivityLog::where('description', 'like', 'أُصدرت فاتورة حزمة رسائل:%')->count());
        $this->assertSame(0, $this->credits(), 'ولا رسالةَ قبل السداد');
    }

    /** أُلغي الطلبُ بين قراءة الاعتماد وقراره: لا فاتورةَ لطلبٍ ملغًى، ولا يعود حيًّا */
    public function test_a_cancel_that_lands_while_an_approval_is_deciding_wins(): void
    {
        $out = $this->atOnce([["\$press('approvePack')", 0.0, self::SLOW_AFTER_READING], ["\$press('cancelPack')", 0.3]]);

        $this->assertSame([self::DECIDED, 'تمّ'], $out);
        $this->assertSame(0, Invoice::count(), 'فاتورةٌ لطلبٍ أُلغي');
        $this->assertSame(WhatsAppPacks::CANCELLED, $this->pack->fresh()->status);
    }

    /** والإلغاءُ بعد أن بدأ الإصدار ينتظره: فاتورةٌ واحدة باقيةٌ في دفترها، كإلغاء طلبٍ صدرت فاتورتُه */
    public function test_a_cancel_that_lands_after_the_invoice_waits_for_it(): void
    {
        $out = $this->atOnce([["\$press('approvePack')", 0.0, self::SLOW_AFTER_INVOICE], ["\$press('cancelPack')", 0.3]]);

        $this->assertSame(['تمّ', 'تمّ'], $out);
        $this->assertSame(1, Invoice::count());
        $this->assertSame([WhatsAppPacks::CANCELLED, Invoice::value('id')], [$this->pack->fresh()->status, $this->pack->fresh()->invoice_id]);
    }

    public function test_approved_by_many_and_paid_by_two_at_once_is_credited_once(): void
    {
        $this->atOnce(array_fill(0, 3, ["\$press('approvePack')", 0.0, self::SLOW_AFTER_INVOICE]));
        $pay = '(function () { foreach (App\Models\Invoice::orderBy("id")->get() as $i) { App\Support\Billing::markPaid($i); } return "سُدّدت"; })()';
        $this->assertSame(['سُدّدت', 'سُدّدت'], $this->atOnce([[$pay, 0.0], [$pay, 0.0]]));

        $this->assertSame((int) $this->pack->messages, $this->credits());
        $this->assertSame(1, Invoice::where('status', Billing::PAID)->count());
        $this->assertSame(WhatsAppPacks::PAID, $this->pack->fresh()->status);
    }

    /** والاعتمادُ المفرد كما كان: المبلغُ ونوعُ الفاتورة وورقتُها، ولا قيدَ في دفتر المتجر */
    public function test_one_approval_writes_what_it_always_wrote(): void
    {
        $this->assertSame(['تمّ'], $this->atOnce([["\$press('approvePack')", 0.0]]));

        $invoice = Invoice::firstOrFail();
        $this->assertSame((float) $this->pack->amount, (float) $invoice->amount);
        $this->assertSame([Billing::KIND_MESSAGES, Billing::UNPAID, null, $this->shop->id, $this->pack->messages.' رسالة واتساب'], [$invoice->kind, $invoice->status, $invoice->plan_id, $invoice->business_id, $invoice->note]);
        $this->assertSame(0, JournalEntry::count());
    }
}
