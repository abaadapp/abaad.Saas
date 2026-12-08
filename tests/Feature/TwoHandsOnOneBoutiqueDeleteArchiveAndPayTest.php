<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerPayment;
use App\Models\Expense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\CustomerInvoices;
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

    /** يُبطئ الحذفَ وهو ممسكٌ بصفّ البوتيك — ليصل البابُ الآخر وهو في منتصفه */
    private const SLOW_DELETE = 'Illuminate\Support\Facades\DB::listen(function ($q) { if (str_contains($q->sql, \'"boutiques"\') && str_contains(strtolower($q->sql), \'for update\')) { usleep(900000); } });';

    /** يُبطئ البيعَ وهو ممسكٌ بأصنافه */
    private const SLOW_SALE = 'App\Models\Order::creating(function () { usleep(900000); });';

    /**
     * حذفٌ وبيعٌ جديدٌ معًا — بالترتيبين، وكلٌّ يُبطَّأ وهو ممسكٌ بأقفاله.
     *
     * الصنفُ المربوطُ سجلٌّ يمنع الحذف، فلا يُحذف البوتيكُ في الترتيبين ويُنسب البيعُ إليه — بلا
     * جمودٍ ولا خطأ.
     */
    public function test_deleting_and_a_new_sale_at_once_refuse_the_delete_and_the_sale_is_the_boutiques(): void
    {
        foreach (['البيعُ أوّلًا' => true, 'الحذفُ أوّلًا' => false] as $order => $saleFirst) {
            $b = $this->boutique('بوتيك '.$order);
            $p = $this->product('قطعة '.$order, 50, $b);
            $sale = ['POST', '/pos/checkout', $this->sale($p), $saleFirst ? self::SLOW_SALE : ''];
            $delete = ['DELETE', route('admin.boutiques.destroy', $b->id, false), [], $saleFirst ? '' : self::SLOW_DELETE];

            [$x, $y] = $saleFirst ? $this->both($sale, $delete, 0.25) : $this->both($delete, $sale, 0.25);
            [$saleStatus, $deleteStatus] = $saleFirst ? [$x, $y] : [$y, $x];

            $this->assertSame(['200', '302'], [$saleStatus, $deleteStatus], "{$order}: بابٌ سقط (جمودٌ أو خطأ)");
            $this->assertNotNull($b->fresh(), "{$order}: حُذف بوتيكٌ له صنفٌ مربوط");
            $this->assertSame((int) $b->id, (int) OrderItem::where('product_id', $p->id)->sole()->boutique_id, "{$order}: البيعُ لم يُنسب لبوتيكه");
        }
    }

    /** ومثلُه قطعةُ البوتيك في باقةٍ تُباع لحظةَ الحذف: يُرفض الحذف، وقيدُ القطعة لبوتيكها */
    public function test_deleting_and_a_bouquet_sale_at_once_refuse_the_delete_and_the_piece_is_owed(): void
    {
        foreach (['البيعُ أوّلًا' => true, 'الحذفُ أوّلًا' => false] as $order => $saleFirst) {
            $b = $this->boutique('بوتيك القطع '.$order);
            $piece = $this->product('قطعة '.$order, 50, $b);
            $bouquet = $this->product('باقة '.$order, 80);
            RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
            $sale = ['POST', '/pos/checkout', $this->sale($bouquet), $saleFirst ? self::SLOW_SALE : ''];
            $delete = ['DELETE', route('admin.boutiques.destroy', $b->id, false), [], $saleFirst ? '' : self::SLOW_DELETE];

            [$x, $y] = $saleFirst ? $this->both($sale, $delete, 0.25) : $this->both($delete, $sale, 0.25);
            [$saleStatus, $deleteStatus] = $saleFirst ? [$x, $y] : [$y, $x];

            $this->assertSame(['200', '302'], [$saleStatus, $deleteStatus], "{$order}: بابٌ سقط (جمودٌ أو خطأ)");
            $this->assertNotNull($b->fresh(), "{$order}: حُذف بوتيكٌ له قطعةٌ مربوطة");
            $this->assertSame(50.0, round((float) BoutiqueComponentDue::where('boutique_id', $b->id)->sum('amount'), 3), "{$order}: قيدُ القطعة ليس لبوتيكها مرّةً واحدة");
        }
    }

    /** يُبطئ الأرشفةَ وهي ممسكةٌ بصفّ البوتيك */
    private const SLOW_ARCHIVE = 'App\Models\Boutique::updating(function () { usleep(900000); });';

    /** أرشفةٌ وبيعٌ جديدٌ معًا — بالترتيبين: يقعان كلاهما، والبيعُ لبوتيكه، والبوتيكُ مؤرشَف */
    public function test_archiving_and_a_new_sale_at_once_both_happen_and_the_sale_is_the_boutiques(): void
    {
        foreach (['البيعُ أوّلًا' => true, 'الأرشفةُ أوّلًا' => false] as $order => $saleFirst) {
            Carbon::setTestNow('2027-02-10 10:00:00');
            $b = $this->boutique('بوتيك الأرشفة '.$order);
            $p = $this->product('قطعة الأرشفة '.$order, 50, $b);
            $sale = ['POST', '/pos/checkout', $this->sale($p), $saleFirst ? self::SLOW_SALE : ''];
            $archive = ['PUT', route('admin.boutiques.update', $b->id, false), ['name' => $b->name, 'commission_rate' => 20, 'active' => 0], $saleFirst ? '' : self::SLOW_ARCHIVE];

            [$x, $y] = $saleFirst ? $this->both($sale, $archive, 0.25) : $this->both($archive, $sale, 0.25);
            [$saleStatus, $archiveStatus] = $saleFirst ? [$x, $y] : [$y, $x];

            $this->assertSame(['200', '302'], [$saleStatus, $archiveStatus], "{$order}: بابٌ سقط (جمودٌ أو خطأ)");
            $this->assertFalse((bool) $b->fresh()->active, "{$order}: لم يُؤرشَف");
            $this->assertSame((int) $b->id, (int) OrderItem::where('product_id', $p->id)->sole()->boutique_id, "{$order}: البيعُ لم يُنسب لبوتيكه");
            $this->assertSame(99.0, (float) $p->fresh()->quantity, "{$order}: الرفُّ لم ينقص مرّة");
        }
    }

    /** حذفٌ أو أرشفةٌ مع إصدار الورقة: ورقةٌ واحدة، ولا يُحذف — والأرشفةُ تقع */
    public function test_deleting_or_archiving_while_the_sheet_is_issued_makes_one_sheet_and_deletes_nothing(): void
    {
        foreach (['DELETE' => [], 'PUT' => ['commission_rate' => 20, 'active' => 0]] as $method => $form) {
            Carbon::setTestNow('2027-02-10 10:00:00');
            $b = $this->boutique('بوتيك الورقة '.$method);
            $this->sellNow($this->product('قطعة الورقة '.$method, 50, $b));
            $entries = $this->entries();
            $door = [$method, $method === 'DELETE' ? route('admin.boutiques.destroy', $b->id, false) : route('admin.boutiques.update', $b->id, false), $form + ($form ? ['name' => $b->name] : [])];

            [$first, $second] = $this->both($door, ['POST', route('admin.boutiques.settle', $b->id, false), ['period' => self::PERIOD]]);

            $this->assertSame(['302', '302'], [$first, $second], "{$method}: بابٌ سقط");
            $this->assertNotNull($b->fresh(), "{$method}: حُذف بوتيكٌ لحظةَ ورقته");
            $this->assertSame(1, BoutiqueSettlement::where('boutique_id', $b->id)->count(), "{$method}: ليست ورقةً واحدة");
            $this->assertSame(40.0, round((float) BoutiqueSettlement::where('boutique_id', $b->id)->value('net'), 3));
            $this->assertSame($entries + 1, $this->entries(), "{$method}: قيدُ ورقةٍ مكرَّر أو مفقود");
            $this->assertSame($method === 'PUT' ? false : true, (bool) $b->fresh()->active);
        }
        $this->assertSame(80.0, $this->payable(), 'الورقتان ليستا في 2160 بصافيهما');
    }

    /** حذفٌ أو أرشفةٌ مع تحصيل فاتورةٍ فيها قطعتُه: التحصيلُ مرّة، ولا يُحذف */
    public function test_deleting_or_archiving_while_its_invoice_is_collected_collects_once(): void
    {
        foreach (['DELETE' => [], 'PUT' => ['commission_rate' => 20, 'active' => 0]] as $method => $form) {
            $customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة '.$method, 'phone' => $method === 'PUT' ? '92222223' : '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
            $b = $this->boutique('بوتيك التحصيل '.$method);
            $p = $this->product('قطعة التحصيل '.$method, 50, $b);
            $invoice = CustomerInvoices::issue(CustomerInvoices::create((int) $this->shop->id, $customer, ['branch_id' => $this->branch->id], [
                ['product_id' => $p->id, 'description' => $p->name, 'quantity' => 1, 'unit_price' => 50, 'discount' => 0],
            ], $this->owner->id), $this->owner->id);
            $cash = round(Ledger::balance((int) $this->shop->id, 'cash'), 3);
            $door = [$method, $method === 'DELETE' ? route('admin.boutiques.destroy', $b->id, false) : route('admin.boutiques.update', $b->id, false), $form + ($form ? ['name' => $b->name] : [])];

            [$first, $second] = $this->both($door, ['POST', route('admin.customerPayments.store', [], false), [
                'customer_id' => $customer->id, 'customer_invoice_id' => $invoice->id, 'amount' => 50, 'method' => 'نقدي',
                'occurred_at' => '2027-03-02', 'request_key' => 'race-'.$method,
            ]]);

            $this->assertSame(['302', '302'], [$first, $second], "{$method}: بابٌ سقط");
            $this->assertNotNull($b->fresh(), "{$method}: حُذف بوتيكٌ لحظةَ تحصيل فاتورته");
            $this->assertSame(1, CustomerPayment::where('business_id', $this->shop->id)->where('customer_id', $customer->id)->count(), "{$method}: ليس تحصيلًا واحدًا");
            $this->assertSame(round($cash + 50, 3), round(Ledger::balance((int) $this->shop->id, 'cash'), 3), "{$method}: دخل الصندوقَ غيرُ ما حُصّل مرّة");
            $this->assertSame(0.0, round($invoice->fresh()->outstanding(), 3), "{$method}: الفاتورةُ لم تُحصَّل");
        }
    }

    /** حذفٌ أو أرشفةٌ مع إلغاء البيعة (إرجاعها): يُعكس المستحقُّ والمخزونُ مرّة، ولا يُحذف */
    public function test_deleting_or_archiving_while_its_sale_is_returned_reverses_once(): void
    {
        foreach (['DELETE' => [], 'PUT' => ['commission_rate' => 20, 'active' => 0]] as $method => $form) {
            Carbon::setTestNow('2027-02-10 10:00:00');
            $b = $this->boutique('بوتيك الإرجاع '.$method);
            $p = $this->product('قطعة الإرجاع '.$method, 50, $b);
            $this->sellNow($p);
            $order = Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
            $door = [$method, $method === 'DELETE' ? route('admin.boutiques.destroy', $b->id, false) : route('admin.boutiques.update', $b->id, false), $form + ($form ? ['name' => $b->name] : [])];

            // بيعةُ الصندوق خرجت ساعةَ بيعها: حذفُها قبل الورقة يقول حالَ القطعة — عادت سليمةً إلى الرفّ؛
            // وبلا جوابٍ «لم يُتحقَّق منها» ولا تعود (`BoutiqueReturns::onCancelBeforeSheet`، قرار المالك)
            $line = $order->items()->firstOrFail();
            [$first, $second] = $this->both($door, ['DELETE', route('admin.orders.destroy', $order->number, false), ['lines' => [$line->id => ['sellable' => 1]]]]);

            $this->assertSame(['302', '302'], [$first, $second], "{$method}: بابٌ سقط");
            $this->assertNotNull($b->fresh(), "{$method}: حُذف بوتيكٌ لحظةَ إرجاع بيعته");
            $this->assertSame(Order::CANCELLED, $order->fresh()->status);
            $this->assertSame(100.0, (float) $p->fresh()->quantity, "{$method}: المخزونُ لم يعد مرّةً واحدة");
        }
        $this->assertSame(0.0, $this->payable(), 'بقي في 2160 أثرٌ لبيعةٍ أُرجعت');
    }

    /**
     * حذفُ بوتيكٍ لا شيءَ له لحظةَ ربط صنفٍ به — لا يضيع الربط.
     *
     * يُبطَّأ الحذفُ بعد آخر عدٍّ لسجلّه (ووجده فارغًا) وقبل أن يحذف. فإن ربط البابُ الآخر الصنفَ
     * في تلك اللحظة وقال «تمّ» ثمّ حُذف البوتيك، صار الصنفُ للمتجر بصمت (`nullOnDelete`). وقفلُ
     * صفّ البوتيك يمنع ذلك: الربطُ ينتظر بمفتاحه ثمّ يسقط، فلا يقول «تمّ» عن ربطٍ لم يبقَ.
     */
    public function test_deleting_an_empty_boutique_while_a_product_is_attached_never_loses_the_link(): void
    {
        $b = $this->boutique('بوتيك فارغ');
        $p = $this->product('صنفٌ يُربط', 9);
        // يُعدّ السجلُّ مرّتين: في `BoutiqueHistory::destroy` ثمّ في حدث `deleting` قبيل الحذف — والثانيةُ
        // آخرُ ما يُقرأ قبل الحذف، فيُبطَّأ بعدها والربطُ يصل في تلك اللحظة
        $afterCounting = 'Illuminate\Support\Facades\DB::listen(function ($q) { static $n = 0; if (str_contains($q->sql, \'"journal_entries"\') && str_contains(strtolower($q->sql), \'count\') && ++$n === 2) { usleep(900000); } });';

        [$delete, $attach] = $this->both(
            ['DELETE', route('admin.boutiques.destroy', $b->id, false), [], $afterCounting],
            ['POST', route('admin.boutiques.attach', $b->id, false), ['product_ids' => [$p->id]]],
            0.35,
        );

        $gone = Boutique::find($b->id) === null;
        $linked = $p->fresh()->boutique_id !== null;
        fwrite(STDERR, 'delete-vs-attach: delete='.$delete.' attach='.$attach.' gone='.json_encode($gone).' linked='.json_encode($linked).PHP_EOL);
        $this->assertFalse($attach === '302' && ! $linked, 'قال الربطُ «تمّ» وضاع الصنفُ بحذف البوتيك');
        $this->assertSame($gone, ! $linked, 'صنفٌ يشير إلى بوتيكٍ محذوف أو بوتيكٌ باقٍ بلا ربطه');
    }
}
