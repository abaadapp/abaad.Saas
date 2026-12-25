<?php

namespace Tests\Feature;

use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\StorePaymentIntent;
use App\Support\Books;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * دفعةُ الموقع وخبرُ ردِّها في اللحظة نفسها من عمليّاتٍ مستقلّة.
 *
 * النهايتان الجائزتان لردٍّ كامل: لا طلب (سبق الردُّ إنشاءَه)، أو طلبٌ واحد يُنبَّه أنّ دفعتَه رُدّت.
 * ولا ثالثةَ لهما: لا طلبان، ولا طلبٌ لا يُقال إنّ مالَه عاد، ولا رفٌّ أو قيدٌ بلا طلبه.
 *
 * على PostgreSQL وحدها — انظر `TwoPaymobNoticesAtOnceSellOnceTest`.
 */
class AStoreRefundAndItsPaymentAtOnceTest extends TestCase
{
    use DatabaseTruncation;
    use RibbonShopAtCheckout;

    private const ROUNDS = 8;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->openRibbon();
        Http::fake(['oman.paymob.com/*' => $this->opened()]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** إشعارُ الجولة موقَّعًا */
    private function signed(StorePaymentIntent $intent, int $round, string $kind): array
    {
        $child = ['id' => 6000 + $round, 'has_parent_transaction' => true, 'created_at' => '2027-02-10T10:30:00.000000'];
        $obj = array_replace($this->notice($intent, 5000 + $round), match ($kind) {
            'paid' => [],
            'refund' => $child,
            'part' => ['amount_cents' => 5125] + $child,
            'marked' => ['is_refunded' => true],
        });

        return [$obj, Paymob::signature($obj, 'hmac_secret_value')];
    }

    /** لكلّ إشعارٍ عمليّةٌ تُسلّمه لنيّةٍ بعد نيّة، وتلتقي كلُّها عند كلّ واحدةٍ في لحظة */
    private function race(array $intents, array $kinds): void
    {
        $script = tempnam(sys_get_temp_dir(), 'store');
        file_put_contents($script, <<<'PHP'
<?php
[$self, $root, $file, $at] = $argv;
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
app()->setLocale('ar');
Illuminate\Support\Carbon::setTestNow('2027-02-10 10:00:00');
config(['storefront.ribbon_english_checkout_businesses' => [], 'storefront.ribbon_gift_card_product_businesses' => [], 'storefront.ribbon_free_gift_card_message_businesses' => []]);
$door = app(App\Http\Controllers\Store\PaymobController::class);
foreach (json_decode(file_get_contents($file), true) as $i => [$obj, $hmac]) {
    while (microtime(true) < (float) $at + $i * 0.25) { usleep(100); }
    $request = Illuminate\Http\Request::create('/webhooks/paymob?hmac='.$hmac, 'POST', ['obj' => $obj]);
    app()->instance('request', $request);
    $door->callback($request);
}
echo 'done';
PHP);
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null',
        ];
        $at = microtime(true) + 2.5;
        $files = [$script];
        $runs = [];
        foreach ($kinds as $kind) {
            $files[] = $file = tempnam(sys_get_temp_dir(), 'store');
            file_put_contents($file, json_encode(array_map(fn ($i) => $this->signed($intents[$i], $i, $kind), array_keys($intents))));
            $proc = proc_open([PHP_BINARY, $script, base_path(), $file, (string) $at], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes];
        }
        $out = '';
        foreach ($runs as [$proc, $pipes]) {
            $out .= stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
            fclose($pipes[1]);
            fclose($pipes[2]);
            $this->assertSame(0, proc_close($proc), $out);
        }
        array_map(unlink(...), $files);
        $this->assertSame(count($kinds), substr_count($out, 'done'), $out);
    }

    #[DataProvider('together')]
    public function test_a_payment_and_its_refund_together_end_in_one_of_two_ways(array $kinds, bool $part): void
    {
        $intents = [];
        for ($i = 0; $i < self::ROUNDS; $i++) {
            $this->checkout(['pay' => 'card', 'phone' => '9689911'.(1000 + $i)])->assertOk();
            $intents[] = StorePaymentIntent::latest('id')->firstOrFail();
        }
        $this->race($intents, $kinds);

        $made = 0;
        foreach ($intents as $i => $intent) {
            $intent->refresh();
            $this->assertSame(StorePaymentIntent::PAID, $intent->status, "الجولة {$i}: ".$intent->error);
            $this->assertSame((string) (5000 + $i), $intent->provider_transaction_id, "الجولة {$i}: ثبتت بعمليّة الردّ");
            $this->assertSame(StorePaymentIntent::REFUND_SENT, $intent->refund_status, "الجولة {$i}: مالٌ عاد ولم يُقل");
            $this->assertCount(count(array_unique($kinds)) - 1, Arr::except((array) $intent->gateway_returns, 'payment'), "الجولة {$i}: ضاع إشعارٌ أو تضاعف");
            $made += $intent->order_id !== null ? 1 : 0;
        }
        if ($part) {
            $this->assertSame(self::ROUNDS, $made, 'رُدّ بعضُها فحُجب طلبُها');
        }
        $bid = $this->shop->id;
        $this->assertSame($made, Order::where('business_id', $bid)->count(), 'طلبٌ لا تعرفه نيّتُه');
        $this->assertSame($made, JournalEntry::where('business_id', $bid)->where('source', Books::SALE)->count());
        $this->assertSame(50 - $made, (int) $this->rose->fresh()->quantity);
    }

    public static function together(): array
    {
        return [
            'الدفعةُ وردُّها' => [['paid', 'refund'], false],
            'الدفعةُ مرّتين وردُّها مرّتين' => [['paid', 'refund', 'paid', 'refund'], false],
            'الدفعةُ ووسمُها' => [['paid', 'marked'], false],
            'الدفعةُ وردُّ بعضها' => [['paid', 'part'], true],
        ];
    }
}
