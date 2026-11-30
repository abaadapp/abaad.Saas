<?php

namespace Tests\Feature;

use App\Support\InvoiceLoyalty;
use App\Support\BoutiquePartialReturns;
use App\Models\Boutique;
use App\Models\BoutiqueComponentDue;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * قطعةُ بوتيكٍ تعود إلى الرفّ بإشعار إرجاع، والصنفُ نفسُه يُباع في اللحظة نفسِها — ينتهيان كلاهما.
 *
 * البيعُ يُنقص الرفَّ ثمّ يقيّد (والقيدُ يأخذ صفَّ المتجر، `Ledger::post`): رفٌّ ثمّ متجر. وإشعارُ
 * الإرجاع يأخذ المتجرَ أوّلًا. فلو أدخل القطعةَ الرفَّ بعده لانتظر كلٌّ ما في يد الآخر فتُسقط القاعدةُ
 * أحدَهما (40P01). والإشعارُ الآن يُقفل رفوفَ القطع العائدة قبل المتجر
 * (`BoutiquePartialReturns::lockShelvesFirst`) — فينتظر البيعُ الإشعارَ ولا يتقاطعان.
 */
class ABoutiquePieceBackOnTheShelfAndASaleAtOnceBothFinishTest extends TestCase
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

    protected function tearDown(): void
    {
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

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'locks');
        file_put_contents($script, <<<PHP
<?php
[\$self, \$root, \$at, \$ids] = \$argv;
\$ids = json_decode(\$ids, true);
require \$root.'/vendor/autoload.php';
\$app = require \$root.'/bootstrap/app.php';
\$app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap();
// والسياساتُ الثلاث متاحةٌ في هذه العمليّة كما في الاختبار — لا ترث سجلَّه البديل
\$policies = App\\Support\\AccountingPolicies::registry();
foreach ([App\\Support\\InvoiceLoyalty::RETURN_RULES, App\\Support\\BoutiquePartialReturns::POLICY, App\\Support\\BoutiquePartialReturns::NETTING] as \$key) { \$policies[\$key]['available'] = true; }
App\\Support\\AccountingPolicies::fake(\$policies);
app()->setLocale('ar');
while (microtime(true) < (float) \$at) { usleep(200); }
{$body}
PHP);

        return $script;
    }

    /** @return array<int, string> */
    private function race(array $bodies, array $ids): array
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

        return $outs;
    }

    public function test_a_piece_coming_back_and_a_sale_of_the_same_product_both_finish(): void
    {
        app()->setLocale('ar');
        $shop = Business::create(['name' => 'رفّ وبيع', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $shop->id, 'key' => $k, 'value' => $v]);
        }
        // إرجاعُ القطع وخصمُها والإرجاعُ بالبنود (#292) — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'shelf@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $hotel = Customer::create(['business_id' => $shop->id, 'name' => 'فندق', 'phone' => '92111112', 'language' => 'ar', 'allow_credit_sales' => true]);
        $lama = Boutique::create(['business_id' => $shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $silver = Product::create(['business_id' => $shop->id, 'name' => 'قطعة فضّة', 'price' => 7, 'cost' => 3, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $lama->id]);
        $bouquet = Product::create(['business_id' => $shop->id, 'name' => 'باقة الفضّة', 'price' => 20, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        foreach ([$silver, $bouquet] as $p) {
            BranchStock::create(['business_id' => $shop->id, 'branch_id' => $branch->id, 'product_id' => $p->id, 'quantity' => 50]);
        }
        RecipeItem::create(['business_id' => $shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $silver->id, 'quantity' => 1, 'wastage_percent' => 0]);

        $this->actingAs($owner)->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $bouquet->id, 'name' => $bouquet->name, 'qty' => 2, 'price' => 20.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $hotel->id, 'client_uuid' => 'race-shelf',
        ])->assertOk();
        $order = Order::where('business_id', $shop->id)->latest('id')->firstOrFail();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $owner->id), $owner->id)->fresh();
        $due = BoutiqueComponentDue::whereNotNull('live_key')->sole();
        $key = collect(CustomerInvoiceEdits::state($invoice)['lines'])->first(fn ($l) => $l['parent_key'] === null)['key'];
        $shelf = (int) Product::whereKey($silver->id)->value('quantity');

        $credit = <<<'PHP'
// يدُ الإرجاع تمسك ما تمسكه ثمّ تتمهّل قبل أن تعكس مستحقَّ القطعة وتدخلها الرفّ
App\Models\BoutiqueComponentDue::creating(function () { usleep(1000000); });
try {
    App\Support\CustomerInvoices::creditNote(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 0, 0, 'أعاد الفندق باقة', $ids['owner'],
        basis: 'return', returnLines: [['key' => $ids['key'], 'quantity' => 1, 'pieces' => [['due' => $ids['due'], 'back' => 1]]]]);
    echo 'credited';
} catch (Illuminate\Database\QueryException $e) {
    echo 'lock-error:'.$e->getCode();
}
PHP;
        $sale = <<<'PHP'
// يدُ البيع بترتيبه هو: تُنقص الرفَّ ثمّ تطلب المتجرَ لقيدها — وقد أمسك الإرجاعُ ما يمسكه
usleep(250000);
$pdo = Illuminate\Support\Facades\DB::connection()->getPdo();
try {
    $pdo->beginTransaction();
    $pdo->prepare('UPDATE products SET quantity = quantity - 1 WHERE id = ?')->execute([$ids['silver']]);
    usleep(1000000);
    $pdo->prepare('SELECT id FROM businesses WHERE id = ? FOR UPDATE')->execute([$ids['shop']]);
    $pdo->commit();
    echo 'sold';
} catch (PDOException $e) {
    echo 'lock-error:'.$e->getCode();
}
PHP;

        $outs = $this->race([$credit, $sale], [
            'invoice' => $invoice->id, 'owner' => $owner->id, 'key' => $key, 'due' => $due->id, 'silver' => $silver->id, 'shop' => $shop->id,
        ]);

        $this->assertSame(['credited', 'sold'], $outs, 'تقاطعُ الرفّ والمتجر أسقط إحدى اليدين');
        $this->assertSame(1, CustomerCreditNote::count());
        // عادت قطعةٌ وبيعت قطعة: الرفُّ كما كان، والمستحقُّ قطعةٌ واحدة
        $this->assertSame($shelf, (int) Product::whereKey($silver->id)->value('quantity'));
        $this->assertSame(1, (int) round((float) BoutiqueComponentDue::whereNotNull('live_key')->sole()->quantity));
    }
}
