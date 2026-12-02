<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ سلّتان متعاكستان في اللحظة نفسها — تمرّان كلتاهما ═══
 *
 * مزهريّةٌ بإضافةِ شوكولاتة، وشوكولاتةٌ بإضافةِ مزهريّة: كلُّ صنفٍ بندٌ في سلّة ومستهلَكٌ
 * في الأخرى. وكان الصندوقُ والموقع يقفلان أصنافَ البنود عند التسعير ثمّ ما تستهلكه عند
 * الفحص — فتقفل الأولى المزهريّةَ ثمّ تنتظر الشوكولاتة، والثانيةُ الشوكولاتةَ ثمّ تنتظر
 * المزهريّة، وتُسقط قاعدةُ البيانات إحداهما (40P01): «خطأ خادم» للكاشير، أو «تعذّر فتحُ
 * صفحة الدفع» للزبون. جمدتا 12 جولةً من 12 على main (صندوقين، وموقعًا وصندوقًا).
 *
 * والآن يقفل كلُّ بابٍ رفوفَ سلّته كلَّها بنداءٍ واحد بترتيب الرقم (`SaleLines::lockShelves`)،
 * فتنتظر الثانيةُ الأولى ثمّ تمضي — وينتهي المتجرُ إلى ما تنتهي إليه السلّتان متتاليتين.
 *
 * والسباقُ لا يُترك للحظّ: اليدُ الأولى تقف بعد أوّل قفلٍ على الرفّ (`SLOW_AT_SHELF`)، فتدخل
 * الثانيةُ وهي ممسكةٌ به — حيث كان الجمود.
 */
class MirroredBasketsAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;

    /** يُبطئ اليدَ بعد أوّل قفلٍ على رفّ */
    private const SLOW_AT_SHELF = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $done = false; $sql = strtolower($q->sql); if (! $done && str_contains($q->sql, \'"products"\') && str_contains($sql, \'for update\')) { $done = true; usleep(900000); } });';

    private int $n = 0;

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

    /** @return array{shop: Business, owner: User, branch: Branch, vase: Product, choc: Product, vaseAddon: Addon, chocAddon: Addon} */
    private function shop(): array
    {
        $this->n++;
        Carbon::setTestNow('2027-02-10 10:00:00');
        $shop = Business::create(['name' => 'متجر '.$this->n, 'type' => 'عام', 'status' => 'نشط']);
        $shop->forceFill(['site_slug' => 'mirrored-'.$this->n, 'storefront_theme' => Business::THEME_RIBBON, 'tier' => 'gold'])->save();
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        MarketingSettings::save($shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner'.$this->n.'@mirrored.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $vase = Product::create(['business_id' => $shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $choc = Product::create(['business_id' => $shop->id, 'name' => 'شوكولاتة', 'price' => 3, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $addon = fn (string $name, Product $goods, float $price) => Addon::create(['business_id' => $shop->id, 'name' => $name, 'price' => $price, 'active' => true, 'scope' => Addon::SCOPE_ALL,
            'pos_enabled' => true, 'web_enabled' => true, 'inventory_product_id' => $goods->id, 'inventory_quantity' => 1]);

        return ['shop' => $shop, 'owner' => $owner, 'branch' => $branch, 'vase' => $vase, 'choc' => $choc,
            'vaseAddon' => $addon('أضف مزهريّة', $vase, 10), 'chocAddon' => $addon('أضف شوكولاتة', $choc, 3)];
    }

    /** السلّتان: مزهريّةٌ بإضافةِ شوكولاتة (من الصندوق أو الموقع)، وشوكولاتةٌ بإضافةِ مزهريّة من الصندوق */
    private function doors(array $s, string $first): array
    {
        $till = fn (Product $item, Addon $addon, string $uuid) => ['POST', '/pos/checkout', ['items' => [['id' => $item->id, 'name' => $item->name, 'qty' => 1, 'price' => (float) $item->price,
            'addons' => [['addon_id' => $addon->id, 'qty' => 1]]]], 'payment_method' => 'نقدي', 'client_uuid' => $uuid.'-'.$s['shop']->id]];

        return [
            match ($first) {
                'till' => $till($s['vase'], $s['chocAddon'], 'mirror-a'),
                'website' => ['POST', '/s/'.$s['shop']->site_slug.'/checkout', ['items' => [['id' => $s['vase']->id, 'variant_id' => null, 'qty' => 1, 'addons' => [['id' => $s['chocAddon']->id, 'qty' => 1]]]],
                    'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899'.str_pad((string) (110000 + $this->n), 6, '0', STR_PAD_LEFT), 'date' => '2027-02-12', 'slot' => '9 ص – 12 م']],
            },
            $till($s['choc'], $s['vaseAddon'], 'mirror-b'),
        ];
    }

    /** ما انتهى إليه المتجر: الرفّان، والطلباتُ بمبالغها، والدفترُ حسابًا حسابًا */
    private function state(array $s): array
    {
        $bid = (int) $s['shop']->id;

        return [
            'shelves' => [(float) $s['vase']->fresh()->quantity, (float) $s['choc']->fresh()->quantity],
            'orders' => Order::where('business_id', $bid)->orderBy('total')->get(['status', 'total'])->map(fn ($o) => [$o->status, number_format((float) $o->total, 3, '.', '')])->all(),
            'books' => DB::table('journal_lines as l')->join('journal_entries as e', 'e.id', '=', 'l.journal_entry_id')
                ->join('accounts as a', 'a.id', '=', 'l.account_id')->where('e.business_id', $bid)
                ->groupBy('a.code')->orderBy('a.code')->selectRaw('a.code, ROUND(SUM(l.debit) - SUM(l.credit), 3) AS bal')
                ->pluck('bal', 'code')->map(fn ($v) => number_format((float) $v, 3, '.', ''))->filter(fn ($v) => $v !== '0.000')->all(),
            'movements' => DB::table('inventory_movements')->where('business_id', $bid)->count(),
        ];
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
        $script = (string) tempnam(sys_get_temp_dir(), 'mirror');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-02-10 10:00:00');\n"
            ."if (\$job['as_owner']) { auth()->setUser(App\\Models\\User::findOrFail(\$job['owner'])); app('session')->put('current_branch', \$job['branch']); }\n"
            .$slow."\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            ."\$request = Illuminate\\Http\\Request::create(\$job['uri'], \$job['method'], [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
            ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
            ."\$body = (string) \$response->getContent();\n"
            // والموقعُ يبتلع الجمودَ في 422 «تعذّر فتحُ صفحة الدفع» — فيُسمّى جمودًا حيث ظهر
            ."echo \$response->getStatusCode().(\$response->getStatusCode() >= 422 ? ' '.(str_contains(\$body, '40P01') || str_contains(\$body, 'deadlock') || str_contains(\$body, 'تعذّر فتحُ صفحة الدفع') ? 'deadlock' : mb_substr(strip_tags(\$body), 0, 200)) : '');\n");
        $job = ['owner' => $s['owner']->id, 'branch' => $s['branch']->id, 'as_owner' => $door[1] === '/pos/checkout', 'method' => $door[0], 'uri' => $door[1], 'payload' => $door[2]];
        // والخطأُ إلى ملفٍّ لا إلى أنبوب: أثرُ استثناءٍ طويلٌ يملأ الأنبوبَ فتقف اليدُ على الكتابة والأبُ على القراءة
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['file', $script.'.err', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc);

        return [$proc, $pipes, $script];
    }

    /** @return array{0: string, 1: string, 2: string} */
    private function race(array $s, array $first, array $second): array
    {
        $at = microtime(true) + 2.0;
        $running = [$this->hand($s, $first, $at, self::SLOW_AT_SHELF), $this->hand($s, $second, $at + 0.3, '')];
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

    /** السلّتان متتاليتين في متجرٍ توأم — ما يجب أن ينتهي إليه السباق */
    private function inTurn(array $s, array $doors): array
    {
        foreach ($doors as [$method, $uri, $payload]) {
            if ($uri === '/pos/checkout') {
                $this->actingAs($s['owner'])->withSession(['current_branch' => $s['branch']->id]);
            }
            $status = $this->json($method, $uri, $payload)->status();
            $this->assertContains($status, [200, 201], 'الضابط: السلّةُ متتاليةً لم تمرّ — '.$uri);
        }

        return $this->state($s);
    }

    private function bothFinish(string $first): void
    {
        $twin = $this->shop();
        $expected = $this->inTurn($twin, $this->doors($twin, $first));
        $this->assertSame([98.0, 98.0], $expected['shelves'], 'الضابط: كلُّ سلّةٍ أخرجت مزهريّةً وشوكولاتة');
        $this->assertCount(2, $expected['orders'], 'الضابط: سلّتان = طلبان');

        $s = $this->shop();
        [$a, $b, $err] = $this->race($s, ...$this->doors($s, $first));

        $this->assertSame(['200', '200'], [$a === '201' ? '200' : $a, $b], "{$first} والصندوق: سلّةٌ سقطت ({$err})");
        $this->assertEquals($expected, $this->state($s), "{$first} والصندوق: انتهى السباقُ إلى غير ما تنتهي إليه السلّتان متتاليتين");
    }

    public function test_two_tills_selling_each_others_item_as_an_add_on_at_once_both_finish(): void
    {
        $this->bothFinish('till');
    }

    public function test_the_website_and_a_till_selling_each_others_item_as_an_add_on_at_once_both_finish(): void
    {
        $this->bothFinish('website');
    }
}
