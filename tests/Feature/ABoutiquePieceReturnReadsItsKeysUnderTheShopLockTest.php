<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueReturnNetting;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiquePartialReturns;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إرجاعُ قطعة البوتيك يقرأ سياستيه تحت قفل المتجر — على PostgreSQL باتّصالين حقيقيّين.
 *
 * ═══ لمَ ═══
 *
 * إطفاءُ السياسة (`AccountingPolicies::set`) يأخذ قفلَ المتجر ثمّ يكتب. وإشعارٌ يقرأ
 * «أمشغّلة؟» قبل ذلك القفل قد يكتب خصمًا بعد أن أطفأها صاحبُ النشاط. فالقراءةُ التي يُعتدّ
 * بها ما يقع بعد القفل (`CustomerInvoices::creditNote` ← `BoutiquePartialReturns::policy`)،
 * وهي التي تُحفظ على بند الإشعار.
 *
 * ═══ كيف ═══
 *
 * يدٌ أخرى تمسك قفلَ المتجر وتُطفئ سياسةً ثمّ تُثبت بعد ثانيةٍ ونصف. والإشعارُ يبدأ في
 * أثنائها والسياساتُ الثلاث مشغّلة: ينتظر، ثمّ يُردّ بسبب ما أُطفئ — ولا إشعارَ ولا خصمَ ولا
 * رفّ. وSQLite لا تُبقي معاملتين مفتوحتين معًا، فيُتخطّى عليها.
 */
class ABoutiquePieceReturnReadsItsKeysUnderTheShopLockTest extends TestCase
{
    use DatabaseTruncation, TurnsOnAccountingPolicies {
        DatabaseTruncation::truncateDatabaseTables as private truncateForTheRace;
    }

    /**
     * والتفريغُ على PostgreSQL وحدها — وعلى SQLite يُتخطّى الاختبارُ قبل أن يمسّ القاعدة.
     *
     * فإن كان أوّلَ ما يجري في عمليّةٍ على SQLite في الذاكرة هاجرَ قاعدةً لا تُحفظ، وأعلنها
     * مهاجَرةً (`RefreshDatabaseState::$migrated`) — فيبدأ كلُّ اختبار `RefreshDatabase` بعده
     * في العمليّة نفسِها بقاعدةٍ فارغة: «no such table».
     */
    protected function truncateDatabaseTables(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateForTheRace();
        }
    }

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Customer $hotel;

    private Product $bag;

    protected function setUp(): void
    {
        parent::setUp();

        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — SQLite لا تُبقي معاملتين مفتوحتين معًا');
        }

        app()->setLocale('ar');
        $this->shop = Business::create([
            'name' => 'متجر القفل والقطع', 'type' => 'محل ورد', 'status' => 'نشط',
            'boutiques_enabled' => true, 'boutique_components_enabled' => true,
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'pieces@under-lock.test',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111141', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);

        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = Product::create([
            'business_id' => $this->shop->id, 'name' => 'حقيبة لمى', 'price' => 50, 'cost' => 1,
            'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->bag->id, 'quantity' => 50]);

        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
    }

    /** والتفريغُ يمحو بذورَ الهجرات — فتُبنى القاعدةُ من جديد لما بعده في القسم نفسِه */
    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }

        parent::tearDown();
    }

    private function billed(): CustomerInvoice
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->bag->id, 'name' => $this->bag->name, 'qty' => 2, 'price' => 50.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('l', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    /**
     * يدُ صاحب النشاط في عمليّةٍ أخرى: تمسك قفلَ المتجر وتُطفئ `$key`، وتُثبت بعد `$hold` ثانية.
     *
     * @return array{0: resource, 1: array<int, resource>}
     */
    private function turningOff(string $key, float $hold = 1.5): array
    {
        $c = DB::connection()->getConfig();
        $dsn = sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']);
        $bid = (int) $this->shop->id;
        $code = sprintf(
            '$p = new PDO(%s, %s, %s); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);'
            .' $p->beginTransaction(); $p->query("SELECT id FROM businesses WHERE id = %d FOR UPDATE")->fetchAll();'
            .' $p->exec("UPDATE settings SET value = NULL WHERE business_id = %d AND key = %s");'
            .' fwrite(STDOUT, "locked\n"); fflush(STDOUT); usleep(%d); $p->commit();',
            var_export($dsn, true), var_export((string) $c['username'], true), var_export((string) ($c['password'] ?? ''), true),
            $bid, $bid, "'".AccountingPolicies::PREFIX.$key."'", (int) ($hold * 1_000_000),
        );

        $proc = proc_open([PHP_BINARY, '-r', $code], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        $this->assertIsResource($proc);
        // ورسالةُ الفشل تُقرأ عند الفشل وحده: قراءةُ خطأ العمليّة تنتظر انتهاءها — فتُلغي السباقَ كلَّه
        if (fgets($pipes[1]) !== "locked\n") {
            $this->fail('لم تأخذ اليدُ الأخرى قفلَ المتجر: '.stream_get_contents($pipes[2]));
        }

        return [$proc, $pipes];
    }

    private function finish($proc, array $pipes): void
    {
        stream_get_contents($pipes[1]);
        $err = stream_get_contents($pipes[2]);
        proc_close($proc);
        $this->assertSame('', trim((string) $err), 'سقطت اليدُ الأخرى');
    }

    /** إرجاعُ حقيبةٍ عادت سليمة — والسياساتُ الثلاث مشغّلةٌ حين يبدأ */
    private function giveBackWhile(string $key): array
    {
        $invoice = $this->billed();
        $line = collect(CustomerInvoiceEdits::state($invoice)['lines'])->first(fn ($l) => $l['parent_key'] === null);
        $this->assertTrue(AccountingPolicies::on($this->shop->id, $key), 'مطفأةٌ قبل السباق');
        $stock = (int) BranchStock::where('product_id', $this->bag->id)->value('quantity');

        [$proc, $pipes] = $this->turningOff($key);
        $t = microtime(true);
        try {
            CustomerInvoices::creditNote($invoice, 0, 0, 'أعاد الفندق حقيبة', $this->owner->id, basis: CustomerCreditNote::RETURN,
                returnLines: [['key' => $line['key'], 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]);
            $refused = null;
        } catch (ValidationException $e) {
            $refused = (string) collect($e->errors())->flatten()->first();
        }
        $waited = microtime(true) - $t;
        $this->finish($proc, $pipes);

        $this->assertGreaterThan(1.0, $waited, 'لم ينتظر الإشعارُ قفلَ المتجر');
        $this->assertSame([0, 0, $stock], [CustomerCreditNote::count(), BoutiqueReturnNetting::count(), (int) BranchStock::where('product_id', $this->bag->id)->value('quantity')], 'كُتب شيءٌ بعد الإطفاء');

        return [$refused];
    }

    public function test_a_return_waits_for_turning_the_piece_returns_off_and_is_refused_by_it(): void
    {
        [$refused] = $this->giveBackWhile(BoutiquePartialReturns::POLICY);

        $this->assertSame(__('«:d» فيه قطعة بوتيك من طلب — لا تُرجَع بإشعار: الإشعار لا يسأل أعادت القطعة إلى الرف، ولا يعكس مستحق صاحبها. أرجِعها بإلغاء طلبها فيُسأل عن كل قطعة.', ['d' => 'حقيبة لمى']), $refused);
    }

    public function test_a_return_waits_for_turning_the_netting_off_and_is_refused_by_it(): void
    {
        [$refused] = $this->giveBackWhile(BoutiquePartialReturns::NETTING);

        $this->assertSame(__('«:d» قطعة بوتيك لم تحملها ورقة تسوية بعد — وخصم مرتجعها من ورقتها القادمة سياسة محاسبية مطفأة لهذا المتجر، فلا تُرجَع بإشعار الآن. أرجِعها بإلغاء طلبها، أو بعد صدور ورقتها.', ['d' => 'حقيبة لمى']), $refused);
    }
}
