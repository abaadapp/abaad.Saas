<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * يدان على بوتيكٍ واحد في اللحظة نفسها — حذفٌ وسداد، وأرشفةٌ وسداد، وحذفٌ وبيعٌ جديد.
 *
 * كلُّ يدٍ عمليّةُ PHP مستقلّة تدخل من بابها على الخادم (`Kernel::handle`) بالمالك. وعلى
 * PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا. انظر `BoutiqueHistory::destroy`.
 */
class TwoHandsOnOneBoutiqueDeleteArchiveAndPayTest extends TestCase
{
    use DatabaseTruncation;

    private const PERIOD = '2027-02';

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
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@hands.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    private function boutique(string $name): Boutique
    {
        return Boutique::create(['business_id' => $this->shop->id, 'name' => $name, 'commission_rate' => 20, 'active' => true]);
    }

    private function product(string $name, float $price, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function sale(Product $p): array
    {
        return ['items' => [['id' => $p->id, 'name' => $p->name, 'qty' => 1, 'price' => (float) $p->price]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('h', true)];
    }

    private function sellNow(Product $p): void
    {
        $this->actingAs($this->owner)->postJson('/pos/checkout', $this->sale($p))->assertOk();
    }

    /**
     * يدٌ تطلب بابًا على الخادم بالمالك — و`$slow` ما يُبطئها في موضعه ليتداخل الاثنان.
     *
     * @return array{0: resource, 1: array<int, resource>, 2: string}
     */
    private function hand(string $method, string $uri, array $payload, float $at, string $slow = ''): array
    {
        $c = DB::connection()->getConfig();
        $env = [
            'PATH' => (string) getenv('PATH'), 'HOME' => sys_get_temp_dir(),
            'APP_ENV' => 'testing', 'APP_KEY' => (string) config('app.key'), 'APP_DEBUG' => 'false', 'APP_TIMEZONE' => (string) config('app.timezone'),
            'DB_CONNECTION' => 'pgsql', 'DB_URL' => '', 'DB_HOST' => (string) $c['host'], 'DB_PORT' => (string) ($c['port'] ?? 5432),
            'DB_DATABASE' => (string) $c['database'], 'DB_USERNAME' => (string) $c['username'], 'DB_PASSWORD' => (string) ($c['password'] ?? ''),
            'CACHE_STORE' => 'array', 'QUEUE_CONNECTION' => 'sync', 'MAIL_MAILER' => 'array', 'SESSION_DRIVER' => 'array',
            'BROADCAST_CONNECTION' => 'null', 'LOG_CHANNEL' => 'null', 'PULSE_ENABLED' => 'false', 'TELESCOPE_ENABLED' => 'false', 'NIGHTWATCH_ENABLED' => 'false',
        ];
        $script = (string) tempnam(sys_get_temp_dir(), 'hand');
        file_put_contents($script, "<?php\n[\$self, \$root, \$at, \$job] = \$argv;\n\$job = json_decode(\$job, true);\n"
            ."require \$root.'/vendor/autoload.php';\n\$app = require \$root.'/bootstrap/app.php';\n"
            ."\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();\napp()->setLocale('ar');\n"
            ."Illuminate\\Support\\Carbon::setTestNow('2027-03-02 09:00:00');\n"
            .$slow."\n"
            ."auth()->setUser(App\\Models\\User::findOrFail(\$job['owner']));\napp('session')->put('current_branch', \$job['branch']);\n"
            ."while (microtime(true) < (float) \$at) { usleep(200); }\n"
            ."\$request = Illuminate\\Http\\Request::create(\$job['uri'], \$job['method'], [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'], json_encode(\$job['payload']));\n"
            ."\$response = app(Illuminate\\Contracts\\Http\\Kernel::class)->handle(\$request);\n"
            ."echo \$response->getStatusCode();\n");
        $job = ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'method' => $method, 'uri' => $uri, 'payload' => $payload];
        $proc = proc_open([PHP_BINARY, $script, base_path(), (string) $at, json_encode($job)], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path(), $env);
        $this->assertIsResource($proc, 'تعذّر تشغيل اليد');

        return [$proc, $pipes, $script];
    }

    /**
     * يدان تبدآن معًا — والثانيةُ بعد الأولى بـ`$gap` ثانية.
     *
     * @param  array{0: string, 1: string, 2: array, 3?: string}  $first
     * @param  array{0: string, 1: string, 2: array, 3?: string}  $second
     * @return array{0: string, 1: string}
     */
    private function both(array $first, array $second, float $gap = 0.0): array
    {
        $at = microtime(true) + 2.0;
        $running = [
            $this->hand($first[0], $first[1], $first[2], $at, $first[3] ?? ''),
            $this->hand($second[0], $second[1], $second[2], $at + $gap, $second[3] ?? ''),
        ];
        $out = [];
        foreach ($running as [$proc, $pipes, $script]) {
            $stdout = trim((string) stream_get_contents($pipes[1]));
            $stderr = trim((string) stream_get_contents($pipes[2]));
            fclose($pipes[1]);
            fclose($pipes[2]);
            proc_close($proc);
            @unlink($script);
            $this->assertSame('', $stderr, 'يدٌ انهارت: '.$stderr);
            $out[] = $stdout;
        }

        return $out;
    }

    private function payable(): float
    {
        return round(Ledger::balance((int) $this->shop->id, 'boutique_payable'), 3);
    }

    private function entries(): int
    {
        return DB::table('journal_entries')->where('business_id', $this->shop->id)->count();
    }

    /** بوتيكٌ له ورقةٌ لم تُسدَّد — صافيها 40 */
    private function owedSheet(Boutique $b): BoutiqueSettlement
    {
        $this->sellNow($this->product('قطعة '.$b->name, 50, $b));
        Carbon::setTestNow('2027-03-02 09:00:00');
        $sheet = Boutiques::settle($this->shop->fresh(), $b, self::PERIOD, 'المالك');
        $this->assertSame(40.0, $this->payable(), 'الضابط: الورقةُ في 2160');

        return $sheet;
    }

    /* ═══ حذفٌ وسدادٌ معًا: لا يُحذف، والورقةُ تُسدَّد مرّة ═══ */

    public function test_deleting_and_paying_at_once_pays_once_and_deletes_nothing(): void
    {
        $b = $this->boutique('بوتيك أ');
        $sheet = $this->owedSheet($b);
        $entries = $this->entries();
        $cash = round(Ledger::balance((int) $this->shop->id, 'cash'), 3);

        foreach ([0.0, 0.15] as $i => $gap) {
            [$delete, $pay] = $this->both(
                ['DELETE', route('admin.boutiques.destroy', $b->id, false), []],
                ['POST', route('admin.expenses.paid', $sheet->expense_id, false), ['payment_method' => 'نقدي']],
                $gap,
            );
            $this->assertSame(['302', '302'], [$delete, $pay], "الجولة {$i}: بابٌ سقط");
        }

        $this->assertNotNull($b->fresh(), 'حُذف بوتيكٌ له ورقة');
        $this->assertTrue(DB::table('boutique_settlements')->where('id', $sheet->id)->exists(), 'مُحيت الورقة');
        $this->assertSame(Expense::PAID, $sheet->fresh()->expense->status);
        $this->assertSame($entries + 1, $this->entries(), 'قيدُ سدادٍ مكرَّر');
        $this->assertSame([0.0, round($cash - 40, 3)], [$this->payable(), round(Ledger::balance((int) $this->shop->id, 'cash'), 3)], 'خرج من النقد غيرُ الصافي مرّة');
    }

    /* ═══ أرشفةٌ وسدادٌ معًا: يقعان كلاهما، والسدادُ مرّة ═══ */

    public function test_archiving_and_paying_at_once_both_happen_and_pay_once(): void
    {
        $b = $this->boutique('بوتيك ب');
        $sheet = $this->owedSheet($b);
        $entries = $this->entries();

        [$archive, $pay] = $this->both(
            ['PUT', route('admin.boutiques.update', $b->id, false), ['name' => $b->name, 'commission_rate' => 20, 'active' => 0]],
            ['POST', route('admin.expenses.paid', $sheet->expense_id, false), ['payment_method' => 'نقدي']],
        );
        $again = $this->both(
            ['POST', route('admin.expenses.paid', $sheet->expense_id, false), ['payment_method' => 'نقدي']],
            ['PUT', route('admin.boutiques.update', $b->id, false), ['name' => $b->name, 'commission_rate' => 20, 'active' => 0]],
        );

        $this->assertSame(['302', '302', '302', '302'], [$archive, $pay, ...$again]);
        $this->assertFalse($b->fresh()->active, 'لم يُؤرشَف');
        $this->assertSame(Expense::PAID, $sheet->fresh()->expense->status, 'الأرشفةُ منعت السداد');
        $this->assertSame($entries + 1, $this->entries(), 'قيدُ سدادٍ مكرَّر');
        $this->assertSame(0.0, $this->payable());
    }

    /**
     * حذفٌ وبيعٌ جديدٌ معًا — بالترتيبين، وكلٌّ يُبطَّأ وهو ممسكٌ بأقفاله.
     *
     * لا يقع أبدًا أن يُحذف البوتيك ويُكتب البيعُ باسمه. فإمّا سبق البيعُ فرُفض الحذف،
     * وإمّا سبق الحذفُ فبيع الصنفُ للمتجر.
     */
    public function test_deleting_and_a_new_sale_at_once_never_leave_a_sale_in_a_deleted_boutiques_name(): void
    {
        $outcomes = [];
        foreach ([
            'البيعُ أوّلًا' => ['App\Models\Order::creating(function () { usleep(900000); });', '', 0.25],
            'الحذفُ أوّلًا' => ['', 'App\Models\Boutique::deleting(function () { usleep(900000); });', 0.25],
        ] as $order => [$slowSale, $slowDelete, $gap]) {
            $b = $this->boutique('بوتيك '.$order);
            $p = $this->product('قطعة '.$order, 50, $b);
            $saleFirst = $slowSale !== '';
            $sale = ['POST', '/pos/checkout', $this->sale($p), $slowSale];
            $delete = ['DELETE', route('admin.boutiques.destroy', $b->id, false), [], $slowDelete];

            [$a, $c] = $saleFirst ? $this->both($sale, $delete, $gap) : $this->both($delete, $sale, $gap);
            [$saleStatus, $deleteStatus] = $saleFirst ? [$a, $c] : [$c, $a];

            $this->assertSame(['200', '302'], [$saleStatus, $deleteStatus], "{$order}: بابٌ سقط (جمودٌ أو خطأ)");
            $line = OrderItem::where('product_id', $p->id)->sole();
            $gone = Boutique::find($b->id) === null;
            $this->assertFalse($gone && $line->boutique_id !== null, "{$order}: حُذف البوتيك وكُتب البيعُ باسمه");
            $outcomes[$order] = $gone ? 'حُذف، وبيع الصنفُ للمتجر' : 'رُفض الحذف، والبيعُ للبوتيك';
            $this->assertSame($gone ? null : (int) $b->id, $p->fresh()->boutique_id === null ? null : (int) $p->fresh()->boutique_id);
        }

        $this->assertSame(['البيعُ أوّلًا' => 'رُفض الحذف، والبيعُ للبوتيك', 'الحذفُ أوّلًا' => 'حُذف، وبيع الصنفُ للمتجر'], $outcomes, 'الترتيبان لم يقعا كما أُريد لهما');
    }

    /** ومثلُه قطعةُ البوتيك في باقةٍ تُباع لحظةَ الحذف: لا قيدَ قطعٍ باسم بوتيكٍ لم يعد */
    public function test_deleting_and_a_bouquet_sale_at_once_never_leave_a_piece_due_in_a_deleted_boutiques_name(): void
    {
        $outcomes = [];
        foreach ([
            'البيعُ أوّلًا' => ['App\Models\Order::creating(function () { usleep(900000); });', '', 0.25],
            'الحذفُ أوّلًا' => ['', 'App\Models\Boutique::deleting(function () { usleep(900000); });', 0.25],
        ] as $order => [$slowSale, $slowDelete, $gap]) {
            $b = $this->boutique('بوتيك القطع '.$order);
            $piece = $this->product('قطعة '.$order, 50, $b);
            $bouquet = $this->product('باقة '.$order, 80);
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
            $saleFirst = $slowSale !== '';
            $sale = ['POST', '/pos/checkout', $this->sale($bouquet), $slowSale];
            $delete = ['DELETE', route('admin.boutiques.destroy', $b->id, false), [], $slowDelete];

            [$a, $c] = $saleFirst ? $this->both($sale, $delete, $gap) : $this->both($delete, $sale, $gap);
            [$saleStatus, $deleteStatus] = $saleFirst ? [$a, $c] : [$c, $a];

            $this->assertSame(['200', '302'], [$saleStatus, $deleteStatus], "{$order}: بابٌ سقط (جمودٌ أو خطأ)");
            $gone = Boutique::find($b->id) === null;
            $orphans = BoutiqueComponentDue::where('boutique_id', $b->id)->count();
            $this->assertFalse($gone && $orphans > 0, "{$order}: حُذف البوتيك وبقي له {$orphans} قيدُ قطعٍ لا يُسوّى");
            $outcomes[$order] = $gone ? 'حُذف' : 'رُفض';
        }

        $this->assertSame(['البيعُ أوّلًا' => 'رُفض', 'الحذفُ أوّلًا' => 'حُذف'], $outcomes, 'الترتيبان لم يقعا كما أُريد لهما');
    }

    /** وقفلُ القطعة في البيع لا يُجمِّد بيعتين معًا لباقتين تحملانها — تُكتبان كلتاهما */
    public function test_two_bouquets_sharing_a_boutique_piece_sell_at_once(): void
    {
        $b = $this->boutique('بوتيك مشترك');
        $piece = $this->product('قطعة مشتركة', 50, $b);
        $bouquets = [];
        foreach (['أ', 'ب'] as $n) {
            $bouquets[$n] = $this->product('باقة '.$n, 80);
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquets[$n]->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        }

        $out = $this->both(
            ['POST', '/pos/checkout', $this->sale($bouquets['أ']), 'App\Models\Order::creating(function () { usleep(400000); });'],
            ['POST', '/pos/checkout', $this->sale($bouquets['ب']), 'App\Models\Order::creating(function () { usleep(400000); });'],
        );

        $this->assertSame(['200', '200'], $out, 'بيعةٌ سقطت (جمود)');
        $this->assertSame(2, BoutiqueComponentDue::where('boutique_id', $b->id)->count());
        $this->assertSame(98.0, (float) $piece->fresh()->quantity, 'المخزونُ لم يُخصم مرّةً لكلّ بيعة');
    }
}
