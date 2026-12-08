<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * إشعارُ الإرجاع نفسُه من يدين معًا يكتب أصلًا واحدًا — والثانيةُ تصطدم بالفهرس الفريد.
 *
 * السباقُ الحقيقيّ — PostgreSQL وحدها (يُتخطّى على SQLite قبل أيّ لمسٍ للقاعدة). والنتيجةُ
 * على القاعدتين في `ABoutiqueReturnSplitNamesItsOriginTest`.
 */
class ABoutiqueReturnOriginRaceOnPostgresTest extends TestCase
{
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }

        parent::tearDown();
    }

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
    }

    /** بيعُ قطعتين لبوتيكٍ حملتهما ورقة — يُعاد البندُ */
    private function settledItem(): OrderItem
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر السباق', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        $main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'عطر لمى', 'price' => 50, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $boutique->id,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $main->id, 'product_id' => $product->id, 'quantity' => 50]);

        $this->withSession(['current_branch' => $main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $product->id, 'name' => $product->name, 'qty' => 2, 'price' => 50.0]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $boutique->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $this->assertNotNull(BoutiqueSettlement::where('business_id', $this->shop->id)->first());

        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return OrderItem::where('order_id', $order->id)->where('product_id', $product->id)->firstOrFail();
    }

    public function test_one_credit_note_replayed_by_two_hands_at_once_writes_one_original_on_postgres(): void
    {
        $item = $this->settledItem();
        $body = <<<'PHP'
// تتمهّل كلُّ يدٍ قبل كتابة الصفّ فتقعان معًا
App\Models\BoutiqueReturn::creating(function () { usleep(800000); });
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
try {
    Illuminate\Support\Facades\DB::transaction(function () use ($ids) {
        $item = App\Models\OrderItem::findOrFail($ids['item']);
        App\Support\BoutiqueReturns::onCreditNote(App\Models\Order::findOrFail($item->order_id), App\Support\BoutiqueReturns::snapshot($item),
            1, 50.0, 'إشعار إرجاع CN-7', 7007, 0, 0);
    });
    echo 'ok';
} catch (Illuminate\Database\UniqueConstraintViolationException $e) {
    echo 'unique';
} catch (Throwable $e) {
    echo 'err:'.get_class($e).':'.$e->getMessage();
}
PHP;

        $outs = $this->race($body, 2, ['owner' => $this->owner->id, 'item' => $item->id]);

        $this->assertSame(['ok', 'unique'], $outs, implode(' | ', $outs));
        $this->assertSame(1, BoutiqueReturn::where('customer_credit_note_id', 7007)->where('order_item_id', $item->id)->count(), 'اليدان كتبتا أصلين');
        $this->assertSame('credit_note:7007:'.$item->id, BoutiqueReturn::where('customer_credit_note_id', 7007)->value('origin_key'));
        $this->assertSame(80.0, Ledger::balance($this->shop->id, 'boutique_payable'));
    }

    /** @return list<string> */
    private function race(string $body, int $hands, array $ids): array
    {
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
        $runs = [];
        foreach (range(1, $hands) as $_) {
            $script = tempnam(sys_get_temp_dir(), 'origin');
            file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
app()->setLocale('ar');
Illuminate\\Support\\Carbon::setTestNow('2027-03-10 12:00:00');
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($ids)],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $outs = [];
        foreach ($runs as [$proc, $pipes, $script]) {
            $out = trim(stream_get_contents($pipes[1]).stream_get_contents($pipes[2]));
            fclose($pipes[1]);
            fclose($pipes[2]);
            $code = proc_close($proc);
            @unlink($script);
            $this->assertSame(0, $code, 'سقطت عمليّة: '.$out);
            $outs[] = $out;
        }
        sort($outs);

        return $outs;
    }
}
