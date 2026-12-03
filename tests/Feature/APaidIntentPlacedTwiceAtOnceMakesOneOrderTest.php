<?php

namespace Tests\Feature;

use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\StorePaymentIntent;
use App\Support\Books;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\Support\PaymobPayouts;
use Tests\TestCase;

/**
 * ═══ يدان تُعيدان إنشاءَ طلب دفعةٍ واحدة في اللحظة نفسها — طلبٌ واحد ═══
 *
 * دفعةٌ قُبض مالُها وسقط إنشاءُ طلبها بعطبٍ في القاعدة: يعيده الإشعارُ المكرّر، ويعيده
 * `store:fulfil-paid-intents`، وقد يلتقيان. والإنشاءُ تحت قفل صفّ النيّة ورقمُ الطلب يُكتب عليها
 * في المعاملة نفسِها (`PaidIntents::fulfil`): الثانيةُ تنتظر ثمّ تجد الطلب — لا طلبان، ولا
 * باقتان تخرجان، ولا قيدان.
 *
 * على PostgreSQL وحدها: الأولى تقف بعد أن كتبت الطلب وهي ممسكةٌ بالنيّة، فتدخل الثانية.
 */
class APaidIntentPlacedTwiceAtOnceMakesOneOrderTest extends TestCase
{
    use DatabaseTruncation;
    use PaymobPayouts;

    private const SLOW_AFTER_ORDER = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "orders"\')) { $done = true; usleep(900000); } });';

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
        config([
            'storefront.ribbon_english_checkout_businesses' => [],
            'storefront.ribbon_gift_card_product_businesses' => [],
            'storefront.ribbon_free_gift_card_message_businesses' => [],
        ]);
        [$this->shop, $this->owner, $this->rose] = $this->openShop('raceintent', 'race-intent@abaadapp.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array{0: resource, 1: array<int, resource>, 2: string} */
    private function hand(int $intent, float $at, string $slow): array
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
        $script = (string) tempnam(sys_get_temp_dir(), 'intent');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$intent] = \$argv;\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-02-10 10:00:00');\n"
            ."config(['storefront.ribbon_english_checkout_businesses' => [], 'storefront.ribbon_gift_card_product_businesses' => [], 'storefront.ribbon_free_gift_card_message_businesses' => []]);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            ."\$order = App\\Support\\Store\\PaidIntents::fulfil(App\\Models\\StorePaymentIntent::findOrFail((int) \$intent));\n"
            ."echo \$order ? 'order '.\$order->id : 'none '.App\\Models\\StorePaymentIntent::whereKey((int) \$intent)->value('error');\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, (string) $intent], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    public function test_two_hands_placing_one_paid_payment_at_once_make_one_order(): void
    {
        Http::fake(['oman.paymob.com/*' => Http::response(['client_secret' => 'csk_x'], 201)]);
        $this->postJson('/s/'.$this->shop->site_slug.'/checkout', [
            'items' => [['id' => $this->rose->id, 'qty' => 1]],
            'name' => 'زبون', 'phone' => '95000001', 'fulfil' => 'pickup', 'date' => now()->addDays(2)->toDateString(), 'pay' => 'card',
        ])->assertOk();
        $intent = StorePaymentIntent::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        // ثبتت الدفعةُ وسقط إنشاءُ طلبها بانقطاع — كما يتركها الإشعارُ الأوّل
        $intent->forceFill([
            'status' => StorePaymentIntent::PAID, 'provider_transaction_id' => 'TX-RACE', 'paid_at' => now(),
            'error' => 'SQLSTATE[08006]: Connection failure: 7 server closed the connection unexpectedly',
        ])->save();

        $at = microtime(true) + 2.0;
        $running = [$this->hand($intent->id, $at, self::SLOW_AFTER_ORDER), $this->hand($intent->id, $at + 0.3, '')];
        $out = [];
        $errors = '';
        foreach ($running as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $errors .= mb_substr((string) @file_get_contents($script.'.err'), 0, 300);
            @unlink($script);
            @unlink($script.'.err');
        }

        $orderId = (int) Order::where('business_id', $this->shop->id)->value('id');
        $this->assertSame(['order '.$orderId, 'order '.$orderId], $out, "اليدان لم تنتهيا إلى الطلب نفسِه ({$errors})");
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->count(), 'طلبان لدفعةٍ واحدة');
        $this->assertSame($orderId, (int) $intent->fresh()->order_id);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', Books::SALE)->count(), 'قيدان لبيعةٍ واحدة');
        $this->assertSame(49.0, (float) $this->rose->fresh()->quantity);
    }
}
