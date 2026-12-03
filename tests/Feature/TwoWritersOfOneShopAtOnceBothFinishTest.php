<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ عملان على صنفين مختلفين في اللحظة نفسها — ينتهيان كلاهما ═══
 *
 * كلُّ صفٍّ يُكتب بـ`business_id` — الطلبُ والبندُ والحركةُ والمعاملة — يمسك صفَّ المتجر
 * إمساكًا مشتركًا (FOR KEY SHARE) حتى نهاية المعاملة، وقفلُ المتجر الكامل (FOR UPDATE)
 * لا يُعطى ما دام غيرُه ممسكًا. وكانت بيعةُ الصندوق تكتب صفوفَها أوّلًا ولا تقفل المتجر إلّا
 * عند قيدها (`Ledger::post`). فإن فعل بابٌ آخرُ مثلها — إلغاءٌ أعاد رفًّا ثمّ عكس قيده —
 * أمسك كلٌّ منهما المشتركَ وطلب الكامل، فانتظر كلٌّ صاحبَه، وأسقطت قاعدةُ البيانات أحدَهما
 * (40P01): «خطأ خادم». ولا يشتركان في صنف، فلا يحميهما قفلُ الرفّ.
 *
 * والآن تقفل البيعةُ المتجرَ قبل أوّل كتابة (`PosController::completeSale`)، فلا تُرقّي قفلًا:
 * إمّا أن تأخذه أوّلًا فينتظرها الآخرُ عند أوّل كتابته، أو تنتظره ولا تمسك من المتجر شيئًا.
 *
 * والسباقُ لا يُترك للحظّ: اليدُ الأولى تقف بعد أن كتبت صفوفَها، فتدخل الثانيةُ وهي ممسكة.
 */
class TwoWritersOfOneShopAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    /** يُبطئ اليدَ بعد أن كتبت معاملتَها (وقبلها الطلبَ والبنود) — قبل أن تقفل المتجر */
    private const SLOW_AFTER_WRITES = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "transactions"\')) { $done = true; usleep(900000); } });';

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{shop: Business, owner: User, branch: Branch, rose: Product, vase: Product} */
    private function shop(): array
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@two-tills.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $item = fn (string $name, float $price) => Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);

        return ['shop' => $shop, 'owner' => $owner, 'branch' => $branch, 'rose' => $item('وردة', 2), 'vase' => $item('مزهريّة', 10)];
    }

    private function till(Product $item, string $uuid): array
    {
        return ['http', '/pos/checkout', ['items' => [['id' => $item->id, 'name' => $item->name, 'qty' => 1, 'price' => (float) $item->price]], 'payment_method' => 'نقدي', 'client_uuid' => $uuid]];
    }

    /** @return array{0: resource, 1: array<int, resource>, 2: string} */
    private function hand(array $s, array $door, float $at, string $slow): array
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
        $run = $door[0] === 'http'
            ? "\$request = Illuminate\\Http\\Request::create(\$job['uri'], 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
                ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
                ."\$body = (string) \$response->getContent();\n"
                ."echo \$response->getStatusCode().(\$response->getStatusCode() >= 422 ? ' '.(str_contains(\$body, '40P01') || str_contains(\$body, 'deadlock') ? 'deadlock' : mb_substr(strip_tags(\$body), 0, 200)) : '');\n"
            : 'try { '.$door[1]." } catch (Throwable \$e) { echo str_contains(\$e->getMessage(), '40P01') || str_contains(\$e->getMessage(), 'deadlock') ? 'deadlock' : get_class(\$e).': '.mb_substr(\$e->getMessage(), 0, 200); }\n";
        $script = (string) tempnam(sys_get_temp_dir(), 'tills');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-02-10 10:00:00');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .$run);
        $job = ['owner' => $s['owner']->id, 'branch' => $s['branch']->id] + ($door[0] === 'http' ? ['uri' => $door[1], 'payload' => $door[2]] : []);
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function race(array $s, array $first, array $second): array
    {
        $at = microtime(true) + 2.0;
        $running = [$this->hand($s, $first, $at, self::SLOW_AFTER_WRITES), $this->hand($s, $second, $at + 0.3, '')];
        $out = [];
        $errors = '';
        foreach ($running as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $log = (string) @file_get_contents($script.'.err');
            $errors .= preg_match('/(SQLSTATE\[[^\]]+\][^\n]{0,160})/', $log, $m) ? $m[1].' ' : mb_substr($log, 0, 300);
            @unlink($script);
            @unlink($script.'.err');
        }

        return [$out[0], $out[1], $errors];
    }

    /** ما يقوله الدفترُ عن المتجر: الصندوقُ والمبيعاتُ — والقيودُ برقمٍ فريد */
    private function books(array $s): array
    {
        $bid = (int) $s['shop']->id;

        return [
            'cash' => round(Ledger::balance($bid, 'cash'), 3),
            'orders' => Order::where('business_id', $bid)->where('is_held', false)->count(),
            'entries' => DB::table('journal_entries')->where('business_id', $bid)->count(),
            'distinct_numbers' => DB::table('journal_entries')->where('business_id', $bid)->distinct()->count('number'),
            'shelves' => [(float) $s['rose']->fresh()->quantity, (float) $s['vase']->fresh()->quantity],
        ];
    }

    public function test_two_tills_selling_different_items_at_once_both_finish(): void
    {
        $s = $this->shop();

        [$a, $b, $err] = $this->race($s, $this->till($s['rose'], 'till-a'), $this->till($s['vase'], 'till-b'));

        $this->assertSame(['200', '200'], [$a, $b], "صندوقان على صنفين مختلفين: بيعةٌ سقطت ({$err})");
        $books = $this->books($s);
        $this->assertSame(12.0, $books['cash'], 'الصندوقُ لا يقول البيعتين');
        $this->assertSame(2, $books['orders']);
        $this->assertSame($books['entries'], $books['distinct_numbers'], 'رقمُ قيدٍ تكرّر');
        $this->assertSame([99.0, 99.0], $books['shelves']);
    }

    public function test_a_cancel_and_a_till_sale_of_another_item_at_once_both_finish(): void
    {
        $s = $this->shop();
        $this->actingAs($s['owner'])->withSession(['current_branch' => $s['branch']->id])
            ->postJson('/pos/checkout', $this->till($s['rose'], 'earlier')[2])->assertOk();
        $earlier = Order::where('business_id', $s['shop']->id)->firstOrFail();

        $cancel = ['php', 'App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail('.$earlier->id.'), "إلغاءٌ يلتقي بيعًا"); echo "cancelled";'];
        // الإلغاءُ يكتب حركةَ الرفّ قبل أن يقفل المتجر — فيُمهَل بعدها
        $slowCancel = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "inventory_movements"\')) { $done = true; usleep(900000); } });';
        $at = microtime(true) + 2.0;
        $running = [$this->hand($s, $cancel, $at, $slowCancel), $this->hand($s, $this->till($s['vase'], 'till-b'), $at + 0.3, '')];
        $out = [];
        foreach ($running as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $out[] = (string) @file_get_contents($script.'.err');
            @unlink($script);
            @unlink($script.'.err');
        }

        $this->assertSame(['cancelled', '200'], [$out[0], $out[2]], 'إلغاءٌ وبيعٌ لصنفٍ آخر: بابٌ سقط ('.mb_substr(implode(' ‖ ', array_map(fn ($e) => preg_match_all('/SQLSTATE\[[^\]]+\][^\n]{0,140}/', $e, $m) ? implode(' | ', $m[0]) : mb_substr($e, 0, 200), [$out[1], $out[3]])), 0, 900).')');
        $books = $this->books($s);
        $this->assertSame(10.0, $books['cash'], 'الصندوقُ بعد إلغاء الوردة وبيع المزهريّة');
        $this->assertSame($books['entries'], $books['distinct_numbers'], 'رقمُ قيدٍ تكرّر');
        $this->assertSame([100.0, 99.0], $books['shelves']);
    }
}
