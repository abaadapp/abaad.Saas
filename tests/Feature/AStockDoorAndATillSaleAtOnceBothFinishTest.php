<?php

namespace Tests\Feature;

use App\Models\BranchStock;
use App\Models\BranchTransfer;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Setting;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\EnterpriseShop;
use Tests\TestCase;

/**
 * ═══ بابٌ يمسّ المتجرَ ثمّ الرفّ، وبيعٌ يمسّ الرفَّ ثمّ المتجر — في اللحظة نفسها ═══
 *
 * البيعُ يقفل رفوفَه ثمّ المتجر (`StockLedger::lockShelves` ثمّ `Ledger::post`). وكلُّ بابٍ
 * يأخذ المتجرَ قبل رفٍّ يعكس الترتيب، فيمسك كلٌّ ما ينتظره الآخر وتُسقط قاعدةُ البيانات
 * أحدَهما (40P01):
 *
 *   - التحويلُ بين الفروع يُنفَّذ لحظتَه: يقفل المتجرَ ليرقّم السند، ثمّ أصنافَه ليُخرجها.
 *   - وتعليقُ السلّة: يكتب الطلبَ (فيمسك صفَّ المتجر بمفتاحه الأجنبيّ) ثمّ بنودَه (فيحتاج
 *     صفَّ كلّ صنفٍ بمفتاحه) — وصنفٌ يقفله بيعٌ ينتظر المتجر.
 *
 * والسباقُ لا يُترك للحظّ: اليدُ الأولى تقف بعد أن تمسك المتجر، فيدخل البيعُ وهي ممسكةٌ به.
 */
class AStockDoorAndATillSaleAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use EnterpriseShop;

    /** يُبطئ اليدَ بعد أن أقفلت صفَّ المتجر */
    private const SLOW_AFTER_SHOP_LOCK = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; $sql = strtolower($q->sql); if (! $done && str_contains($sql, \'from "businesses"\') && str_contains($sql, \'for update\')) { $done = true; usleep(900000); } });';

    /** يُبطئ اليدَ بعد أن كتبت طلبًا يشير إلى المتجر */
    private const SLOW_AFTER_ORDER = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "orders"\')) { $done = true; usleep(900000); } });';

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        app()->setLocale('ar');
        $this->makeEnterpriseShop();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** بيعُ وردةٍ من مسقط في الصندوق */
    private function sale(): array
    {
        return ['http', '/pos/checkout', ['items' => [['id' => $this->rose->id, 'name' => 'ورد أحمر', 'qty' => 1, 'price' => (float) $this->rose->price]],
            'payment_method' => 'نقدي', 'client_uuid' => 'door-sale-'.$this->shop->id]];
    }

    /** @return array{0: resource, 1: array<int, resource>, 2: string} */
    private function hand(array $door, float $at, string $slow): array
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
        $script = (string) tempnam(sys_get_temp_dir(), 'door');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .$run);
        $job = ['owner' => $this->owner->id, 'branch' => $this->muscat->id] + ($door[0] === 'http' ? ['uri' => $door[1], 'payload' => $door[2]] : []);
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function race(array $first, string $slow, array $second): array
    {
        $at = microtime(true) + 2.0;
        $running = [$this->hand($first, $at, $slow), $this->hand($second, $at + 0.3, '')];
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

    public function test_a_transfer_carried_out_at_once_and_a_till_sale_of_its_item_both_finish(): void
    {
        $transfer = ['php', '$t = App\Support\BranchTransfers::create(App\Models\User::findOrFail('.$this->owner->id.'), ['
            .'"from_branch_id" => '.$this->muscat->id.', "to_branch_id" => '.$this->salalah->id.', '
            .'"lines" => [["product_id" => '.$this->rose->id.', "quantity" => 5]], "execute" => true, "self_approve" => true]); echo "transfer ".$t->status;'];

        [$moved, $sold, $err] = $this->race($transfer, self::SLOW_AFTER_SHOP_LOCK, $this->sale());

        $this->assertSame(['transfer '.BranchTransfer::IN_TRANSIT, '200'], [$moved, $sold], "التحويلُ والبيعُ معًا: بابٌ سقط ({$err})");
        // خرجت خمسٌ في الطريق ووردةٌ بيعت — من مسقط وحدها، والفروعُ تساوي الإجمالي
        $this->assertSame(44, (int) BranchStock::where('branch_id', $this->muscat->id)->where('product_id', $this->rose->id)->value('quantity'));
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->where('is_held', false)->count());
        $this->assertBalanced($this->rose);
    }

    public function test_holding_a_basket_and_a_till_sale_of_its_item_both_finish(): void
    {
        $hold = ['http', '/pos/hold', ['items' => [['id' => $this->rose->id, 'name' => 'ورد أحمر', 'qty' => 2, 'price' => (float) $this->rose->price]], 'kind' => 'hold']];

        [$held, $sold, $err] = $this->race($hold, self::SLOW_AFTER_ORDER, $this->sale());

        $this->assertSame(['200', '200'], [preg_replace('/^20[01]$/', '200', $held), $sold], "التعليقُ والبيعُ معًا: بابٌ سقط ({$err})");
        // التعليقُ لا يخصم، والبيعُ خصم وردةً
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->where('is_held', true)->count());
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->where('is_held', false)->count());
        $this->assertSame(49, (int) BranchStock::where('branch_id', $this->muscat->id)->where('product_id', $this->rose->id)->value('quantity'));
        $this->assertBalanced($this->rose);
    }
}
