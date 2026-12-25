<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\CustomerPaymentLink;
use App\Models\JournalEntry;
use App\Models\PaymentGateway;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\Paymob\Amount;
use App\Support\PaymobRefunds;
use App\Support\Store\Paymob;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * الدفعةُ وخبرُ ردِّها في اللحظة نفسها من عمليّتين — تحصيلٌ واحد، وردٌّ لا يضيع ولا يتضاعف.
 *
 * كلُّ عمليّةٍ تُسلّم إشعارَها لرابطٍ بعد رابط، وتلتقيان عند كلِّ واحدٍ في لحظةٍ واحدة. فأيُّهما
 * سبق إلى قفل الرابط فالنهايةُ واحدة (`PaymentLinks::settle` و`PaymobRefunds`).
 *
 * على PostgreSQL وحدها، ولا `RefreshDatabase` — انظر `TwoPaymobNoticesAtOnceEarnOnePointsRowTest`.
 */
class ARefundAndItsPaymentAtOnceEndTheSameTest extends TestCase
{
    use DatabaseTruncation;

    private const ROUNDS = 12;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** @return array{0: Business, 1: array<int, CustomerPaymentLink>} */
    private function scene(): array
    {
        $shop = Business::create(['name' => 'ورود التزامن', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($shop->id);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'race@refund.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $customer = Customer::create(['business_id' => $shop->id, 'name' => 'عميل', 'phone' => '91112222']);
        PaymentGateway::create([
            'business_id' => $shop->id, 'provider' => PaymentGateway::PAYMOB, 'active' => true,
            'public_key' => 'pk', 'secret_key' => 'sk', 'hmac_secret' => 'hmac-race',
            'card_integration_id' => '111', 'api_key' => 'api', 'mode' => PaymentGateway::LIVE,
        ]);

        $links = [];
        for ($i = 0; $i < self::ROUNDS; $i++) {
            $invoice = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer, ['issued_at' => now()->toDateString()], [
                ['description' => 'باقة', 'quantity' => 1, 'unit_price' => 10.125, 'tax_rate' => 0],
            ]));
            $links[] = CustomerPaymentLink::create([
                'business_id' => $shop->id, 'customer_id' => $customer->id, 'customer_invoice_id' => $invoice->id,
                'reference' => 'pay-race-'.$i, 'amount' => 10.125, 'currency' => 'OMR', 'status' => CustomerPaymentLink::PENDING,
                'provider_order_id' => (string) (777000 + $i), 'is_live' => true, 'created_by' => $owner->id,
            ]);
        }

        return [$shop, $links];
    }

    /** إشعارُ الجولة موقَّعًا: الدفعةُ، أو عمليّةُ ردِّها، أو الدفعةُ وقد وُسمت مستردّة */
    private function notice(int $round, string $kind): array
    {
        $obj = array_replace([
            'amount_cents' => Amount::toMinor(10.125, 'OMR'), 'created_at' => '2026-10-25T10:05:00.000000', 'currency' => 'OMR',
            'error_occured' => false, 'has_parent_transaction' => false, 'id' => 5550000 + $round, 'integration_id' => 111,
            'is_3d_secure' => true, 'is_auth' => false, 'is_capture' => false, 'is_refunded' => false,
            'is_standalone_payment' => true, 'is_voided' => false, 'order' => ['id' => 777000 + $round, 'merchant_order_id' => null],
            'owner' => 1, 'pending' => false, 'source_data' => ['pan' => '2346', 'sub_type' => 'Visa', 'type' => 'card'],
            'success' => true, 'is_live' => true,
        ], match ($kind) {
            'paid' => [],
            'refund' => ['id' => 6660000 + $round, 'has_parent_transaction' => true],
            'marked' => ['is_refunded' => true],
        });

        return [$obj, Paymob::signature($obj, 'hmac-race')];
    }

    /** عمليّتان مستقلّتان، لكلٍّ إشعارُها في كلّ جولة، وتبدآن كلَّ جولةٍ في لحظةٍ واحدة */
    private function race(array $kinds): void
    {
        $script = tempnam(sys_get_temp_dir(), 'refund');
        file_put_contents($script, <<<'PHP'
<?php
[$self, $root, $file, $at] = $argv;
require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
foreach (json_decode(file_get_contents($file), true) as $i => [$obj, $hmac]) {
    while (microtime(true) < (float) $at + $i * 0.12) { usleep(100); }
    App\Support\PaymentLinks::callback($obj, $hmac);
}
echo 'done';
PHP);
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false',
            'DB_CONNECTION' => 'pgsql', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null',
        ];
        $at = microtime(true) + 2.0;
        $files = [$script];
        $runs = [];
        foreach ($kinds as $kind) {
            $files[] = $file = tempnam(sys_get_temp_dir(), 'refund');
            file_put_contents($file, json_encode(array_map(fn ($i) => $this->notice($i, $kind), range(0, self::ROUNDS - 1))));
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

    #[DataProvider('pairs')]
    public function test_notices_that_arrive_together_collect_once_and_keep_the_refund(array $kinds, ?float $refunded): void
    {
        [$shop, $links] = $this->scene();
        $before = JournalEntry::where('business_id', $shop->id)->count();
        $this->race($kinds);

        foreach ($links as $i => $link) {
            $link->refresh();
            $this->assertSame(CustomerPaymentLink::PAID, $link->status, "الجولة {$i}");
            $this->assertSame((string) (5550000 + $i), $link->provider_transaction_id, "الجولة {$i}: التحصيلُ بعمليّة الردّ");
            $this->assertArrayNotHasKey('extra_transactions', (array) $link->meta, "الجولة {$i}");
        }

        $all = self::ROUNDS;
        $this->assertSame($all, CustomerPayment::where('business_id', $shop->id)->count(), 'تحصيلٌ لكلّ رابط، لا أكثر');
        $this->assertSame($before + $all, JournalEntry::where('business_id', $shop->id)->count());
        $this->assertSame(round($all * 10.125, 3), round(Ledger::balance($shop->id, 'paymob_clearing'), 3));
        $this->assertSame(0.0, round(Ledger::balance($shop->id, 'receivable'), 3));
        $this->assertSame(
            ['amount' => round($all * ($refunded ?? 0.0), 3), 'cases' => $all, 'unknown' => $refunded === null ? $all : 0],
            PaymobRefunds::awaiting($shop->id)
        );
    }

    public static function pairs(): array
    {
        return [
            'الدفعةُ وردُّها' => [['paid', 'refund'], 10.125],
            'الدفعةُ وردُّها مرّتين' => [['paid', 'refund', 'refund'], 10.125],
            'الدفعةُ ووسمُها' => [['paid', 'marked'], null],
            'الثلاثةُ معًا' => [['paid', 'refund', 'marked'], 10.125],
        ];
    }
}
