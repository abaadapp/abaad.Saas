<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Coupon;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ إلغاءُ طلبٍ وبيعٌ يشاركه صنفين أو كوبونًا — في اللحظة نفسها، ينتهيان كلاهما ═══
 *
 * كان الإلغاءُ يقفل رفَّ كلِّ بندٍ حين يردّه، بترتيب البنود، ثمّ الكوبون حين يردّ استعماله،
 * ولا يقفل المتجرَ إلّا قبل القيد. والبيعُ يقفل رفوفَه بترتيب الرقم ثمّ كوبونَه. فبيعٌ
 * يدخل والإلغاءُ في منتصفه يمسك ما ينتظره الإلغاء، والإلغاءُ يمسك ما ينتظره البيع
 * (40P01): يسقط أحدُهما بـ«خطأ خادم».
 *
 * والآن يقفل الإلغاءُ رفوفَه كلَّها بنداءٍ واحد بترتيب الرقم، ثمّ كوبونَه، ثمّ المتجر،
 * قبل أوّل كتابة (`OrderCorrection::cancel`) — ترتيبُ البيع نفسُه.
 *
 * والسباقُ لا يُترك للحظّ: الإلغاءُ يقف بعد أوّل حركةٍ يكتبها، فيدخل البيعُ وهو في منتصفه.
 */
class ACancelAndASaleOfItsItemsOrCouponAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    /** يُبطئ الإلغاءَ بعد أوّل حركةِ رفٍّ يكتبها */
    private const SLOW_AFTER_FIRST_RETURN = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; if (! $done && str_starts_with(strtolower($q->sql), \'insert into "inventory_movements"\')) { $done = true; usleep(900000); } });';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@cancel-and-sale.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function product(string $name, float $price): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
    }

    /** @param  list<Product>  $items */
    private function sale(array $items, string $uuid, ?string $coupon = null): array
    {
        return ['items' => array_map(fn (Product $p) => ['id' => $p->id, 'name' => $p->name, 'qty' => 1, 'price' => (float) $p->price], $items),
            'payment_method' => 'نقدي', 'client_uuid' => $uuid] + ($coupon ? ['coupon_code' => $coupon] : []);
    }

    /** بيعٌ يُكتب الآن، قبل السباق — ليُلغى فيه */
    private function sold(array $payload): Order
    {
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', $payload)->assertOk();

        return Order::where('business_id', $this->shop->id)->where('client_uuid', $payload['client_uuid'])->firstOrFail();
    }

    /** @return array{0: resource, 1: array<int, resource>, 2: string} */
    private function hand(string $run, float $at, string $slow): array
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
        $script = (string) tempnam(sys_get_temp_dir(), 'cancel');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$owner, \$branch] = \$argv;\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-02-10 10:00:00');\n"
            ."auth()->setUser(App\\Models\\User::findOrFail((int) \$owner));\napp('session')->put('current_branch', (int) \$branch);\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            .'try { '.$run." } catch (Throwable \$e) { echo str_contains(\$e->getMessage(), '40P01') || str_contains(\$e->getMessage(), 'deadlock') ? 'deadlock' : get_class(\$e).': '.mb_substr(\$e->getMessage(), 0, 200); }\n");
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, (string) $this->owner->id, (string) $this->branch->id], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** الإلغاءُ أوّلًا ويقف في منتصفه، والبيعُ بعده بقليل — @return array{0: string, 1: string, 2: string} */
    private function race(Order $cancelled, array $sale): array
    {
        $cancel = 'App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail('.$cancelled->id.'), "إلغاءٌ يلتقي بيعًا"); echo "cancelled";';
        $till = '$r = Illuminate\Http\Request::create("/pos/checkout", "POST", [], [], [], ["HTTP_ACCEPT" => "application/json", "CONTENT_TYPE" => "application/json", "REMOTE_ADDR" => "127.0.0.1"], '.var_export(json_encode($sale), true).');'
            .' $res = app(Illuminate\Contracts\Http\Kernel::class)->handle($r); $b = (string) $res->getContent();'
            .' echo $res->getStatusCode().($res->getStatusCode() >= 422 ? " ".(str_contains($b, "40P01") || str_contains($b, "deadlock") ? "deadlock" : mb_substr(strip_tags($b), 0, 200)) : "");';
        $at = microtime(true) + 2.0;
        $running = [$this->hand($cancel, $at, self::SLOW_AFTER_FIRST_RETURN), $this->hand($till, $at + 0.3, '')];
        $out = [];
        $errors = '';
        foreach ($running as [$proc, $pipes, $script]) {
            $out[] = trim((string) stream_get_contents($pipes[1]));
            fclose($pipes[1]);
            proc_close($proc);
            $log = (string) @file_get_contents($script.'.err');
            $errors .= preg_match_all('/SQLSTATE\[[^\]]+\][^\n]{0,140}/', $log, $m) ? implode(' | ', array_unique($m[0])).' ' : mb_substr($log, 0, 200);
            @unlink($script);
            @unlink($script.'.err');
        }

        return [$out[0], $out[1], $errors];
    }

    public function test_a_cancel_and_a_sale_of_its_two_items_in_the_other_order_both_finish(): void
    {
        $rose = $this->product('وردة', 2);
        $vase = $this->product('مزهريّة', 10);
        // بنودُ الطلب بعكس الأرقام: المزهريّةُ أوّلًا — فالإلغاءُ كان يقفلها قبل الوردة
        $earlier = $this->sold($this->sale([$vase, $rose], 'earlier'));

        [$cancelled, $sold, $err] = $this->race($earlier, $this->sale([$rose, $vase], 'during'));

        $this->assertSame(['cancelled', '200'], [$cancelled, $sold], "إلغاءٌ وبيعٌ لبنوده: بابٌ سقط ({$err})");
        // عاد ما أُلغي وخرج ما بيع: ١٠٠ − ١ + ١ − ١
        $this->assertSame([99.0, 99.0], [(float) $rose->fresh()->quantity, (float) $vase->fresh()->quantity]);
        $this->assertSame(OrderStatus::CANCELLED, $earlier->fresh()->status);
        $this->assertSame(12.0, round(Ledger::balance((int) $this->shop->id, 'cash'), 3), 'الصندوقُ لا يقول البيعة وحدها');
    }

    public function test_a_cancel_and_a_sale_with_its_coupon_at_once_both_finish(): void
    {
        $rose = $this->product('وردة', 20);
        $vase = $this->product('مزهريّة', 30);
        $coupon = Coupon::create(['business_id' => $this->shop->id, 'code' => 'SAVE5', 'type' => 'مبلغ', 'value' => 5, 'min_order' => 0, 'active' => true, 'used_count' => 0]);
        $earlier = $this->sold($this->sale([$rose], 'earlier', 'SAVE5'));
        $this->assertSame(1, (int) $coupon->fresh()->used_count);

        [$cancelled, $sold, $err] = $this->race($earlier, $this->sale([$vase], 'during', 'SAVE5'));

        $this->assertSame(['cancelled', '200'], [$cancelled, $sold], "إلغاءٌ وبيعٌ بكوبونه: بابٌ سقط ({$err})");
        // رُدّ استعمالُ الملغى وحُسب استعمالُ البيعة
        $this->assertSame(1, (int) $coupon->fresh()->used_count);
        $this->assertSame([100.0, 99.0], [(float) $rose->fresh()->quantity, (float) $vase->fresh()->quantity]);
        $this->assertSame(25.0, round(Ledger::balance((int) $this->shop->id, 'cash'), 3), 'الصندوقُ: المزهريّةُ بخصم الكوبون وحدها');
    }
}
