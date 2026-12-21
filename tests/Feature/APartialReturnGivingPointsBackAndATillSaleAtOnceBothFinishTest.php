<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Customer;
use App\Models\JobTitle;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesATillTicket;
use Tests\TestCase;

/**
 * يدان على نقاط عميلٍ واحد في اللحظة نفسها — لا خصمَ مرّتين ولا إعادةَ مرّتين،
 * ولا يتجاوز ما رُدّ من الفاتورة قيمتَها، ولا يقف طلبٌ على طلب.
 *
 * عمليّاتٌ مستقلّة باتّصالاتٍ مستقلّة تبدأ عند لحظةٍ واحدة. وحيث يلزم تشابكٌ
 * بعينه يُمسك الطرفُ الأوّل قفلَه برهةً (`usleep` في حدث نموذج) فيصل الثاني
 * وهو ممسوك — فيُختبر ترتيبُ الأقفال لا الحظّ.
 *
 * ═══ ترتيبُ الأقفال ═══
 *
 * المتجرُ قبل العميل. بيعةُ الصندوق تُمسك صفَّ المتجر من أوّل صفٍّ تكتبه
 * (مفتاحُه الأجنبيّ يأخذ FOR KEY SHARE)، ثمّ صفَّ العميل حين تكتب طلبَه.
 * والإشعارُ الدائنُ والإلغاءُ يأخذان المتجرَ (الترقيمُ/عكسُ القيد) ثمّ الورقةَ
 * ثمّ العميل. والإصدارُ كان يُمسك العميلَ (`spendPoints`) ثمّ يطلب المتجر —
 * عكسَ الصندوق، فتُسقط PostgreSQL أحدَهما بـ deadlock. وصار يأخذ المتجرَ أوّلًا.
 *
 * على PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا. ولا
 * `RefreshDatabase`: معاملتُها تُخفي الصفوفَ عن العمليّات، فتُودَع وتُكنَس بعده.
 */
class APartialReturnGivingPointsBackAndATillSaleAtOnceBothFinishTest extends TestCase
{
    use CarriesATillTicket;
    use DatabaseTruncation;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Product $product;

    private Product $other;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'ورود التزامن', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        // الاكتسابُ صفر: النقاطُ هنا استبدالٌ وإعادةٌ لا غير، فيُقرأ الرصيدُ بلا ضجيج
        foreach (['loyalty_enabled' => '1', 'loyalty_earn_rate' => '0', 'vat_enabled' => '0'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        JobTitle::create(['business_id' => $this->shop->id, 'name' => 'مدير', 'role' => 'admin']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@loyalty.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->customer = Customer::create([
            'business_id' => $this->shop->id, 'name' => 'مريم', 'phone' => '91111111',
            'points' => 1000, 'language' => 'ar', 'allow_credit_sales' => true,
        ]);
        $this->product = Product::create([
            'business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 100, 'cost' => 40,
            'quantity' => 1000, 'alert_qty' => 1, 'active' => true,
        ]);
        $this->other = Product::create([
            'business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 50, 'cost' => 20,
            'quantity' => 1000, 'alert_qty' => 1, 'active' => true,
        ]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'points');
        file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
app()->setLocale('ar');
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);

        return $script;
    }

    /**
     * يُشغّل العمليّاتِ معًا — وما في `$meanwhile` يجري هنا بعد اللحظة بنصف ثانية.
     *
     * عمليّةٌ تسقط بخطأٍ غير متوقَّع (ومنه deadlock) تُسقط الاختبار بنصّها.
     *
     * @return array{0: array<int, string>, 1: mixed}
     */
    private function race(array $bodies, array $ids, ?\Closure $meanwhile = null): array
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
        foreach ($bodies as $body) {
            $script = $this->child($body);
            $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($ids)],
                [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
            $this->assertIsResource($proc);
            $runs[] = [$proc, $pipes, $script];
        }

        $result = null;
        if ($meanwhile) {
            while (microtime(true) < $at + 0.5) {
                usleep(1000);
            }
            $result = $meanwhile();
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

        return [$outs, $result];
    }

    private function sell(int $redeem, ?Product $product = null, int $qty = 1): TestResponse
    {
        $product ??= $this->product;

        return $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])
            ->postJson(route('pos.checkout'), [
                'items' => [['id' => $product->id, 'name' => $product->name, 'qty' => $qty]],
                'payment_method' => 'نقدي',
                'customer_id' => $this->customer->id,
                'client_uuid' => uniqid('race', true),
                'redeem_points' => $redeem,
                'redeem_discount' => round($redeem / 100, 3),
            ]);
    }

    private function points(): int
    {
        return (int) DB::table('customers')->where('id', $this->customer->id)->value('points');
    }

    /**
     * إرجاعُ بعض البنود من بيعةٍ خُصمت نقاطُها وبيعةٌ لعميلها نفسِه في اللحظة نفسِها — تنتهيان كلتاهما.
     *
     * الإرجاعُ يردّ النقاطَ (`TillRedemption::giveBack`) فيقفل صفَّ العميل، ثمّ يرحّل قيدَه فيطلب المتجر.
     * والبيعةُ تأخذ المتجرَ ثمّ العميل. وبلا أن يأخذ الإرجاعُ المتجرَ قبل العميل يمسك كلٌّ منهما ما ينتظره الآخر.
     */
    #[DataProvider('lines')]
    public function test_a_partial_return_giving_points_back_and_a_till_sale_for_one_customer_both_finish(bool $tracksStock): void
    {
        $this->product->update(['tracks_stock' => $tracksStock]);
        $this->sell(500, $this->product, 2)->assertOk();
        $order = Order::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertGreaterThan(0, (int) $order->redeemed_points, 'بيعةٌ بنقاط');
        $item = $order->items()->firstOrFail();
        $before = $this->points();

        $return = <<<'PHP'
// يُمسك صفَّ العميل برهةً بعد قفله وقبل أن يكتب حركةَ ردّ النقاط
App\Models\PointTransaction::creating(function () { usleep(1500000); });
$order = App\Models\Order::findOrFail($ids['order']);
App\Support\OrderCorrection::setQuantity($order, $order->items()->findOrFail($ids['item']), 1, 'إرجاع');
echo 'returned';
PHP;

        [$outs, $sale] = $this->race([$return], ['order' => $order->id, 'item' => $item->id], fn () => $this->sell(300, $this->other));

        $this->assertSame(['returned'], $outs);
        $sale->assertOk();
        $this->assertSame(1, (int) $order->items()->firstOrFail()->quantity);
        $this->assertSame(2, Order::where('business_id', $this->shop->id)->count());
        $this->assertGreaterThan($before - 300, $this->points(), 'ردُّ النقاط وصل إلى الرصيد');
    }

    /**
     * وترتيبُ الأقفال نفسُه يُقرأ من الأسئلة: صفُّ المتجر يُقفل قبل صفّ العميل في ردّ النقاط (يعمل على كلّ قاعدة).
     */
    public function test_giving_points_back_asks_for_the_shop_before_the_customer(): void
    {
        $this->product->update(['tracks_stock' => false]);
        $this->sell(500, $this->product, 2)->assertOk();
        $order = Order::where('business_id', $this->shop->id)->firstOrFail();

        $asked = [];
        DB::listen(function ($q) use (&$asked) {
            if (str_contains($q->sql, 'for update') && preg_match('/from "(businesses|customers)"/', $q->sql, $m)) {
                $asked[] = $m[1];
            }
        });
        $this->actingAs($this->owner);
        OrderCorrection::setQuantity($order, $order->items()->firstOrFail(), 1, 'إرجاع');

        $this->assertContains('customers', $asked, 'ردُّ النقاط قفل العميل');
        $this->assertSame('businesses', $asked[0], 'المتجرُ أوّل ما يُقفل — قبل العميل');
        $this->assertLessThan(array_search('customers', $asked, true), array_search('businesses', $asked, true));
    }

    /** @return array<string, array{bool}> سلعةٌ تُنقص رفًّا (تكتب حركةَ مخزونٍ قبل العميل)، وخدمةٌ لا رفَّ لها (لا تكتب شيئًا قبله) */
    public static function lines(): array
    {
        return ['a stocked line' => [true], 'a service line' => [false]];
    }
}
