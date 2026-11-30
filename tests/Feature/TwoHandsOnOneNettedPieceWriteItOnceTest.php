<?php

namespace Tests\Feature;

use App\Support\InvoiceLoyalty;
use App\Support\BoutiquePartialReturns;
use App\Models\Boutique;
use App\Models\BoutiqueReturnNetting;
use App\Models\BoutiqueSettlement;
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
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * يدان في اللحظة نفسِها على قطعةٍ رُدّت قبل ورقتها — يقع ما يقع مرّةً واحدة.
 *
 *   - **ورقتان معًا:** تقفل كلٌّ طلباتِها ثمّ المتجر، فتنتظر الثانيةُ الأولى ثمّ تجد بنودها مختومة —
 *     فتُردّ. وصفُّ الخصم تختمه ورقةٌ واحدة (`UPDATE … WHERE boutique_settlement_id IS NULL`).
 *   - **إشعاران معًا:** يقفل كلٌّ الطلبَ ثمّ بندَ القطعة ثمّ رفَّها ثمّ المتجر (`lockShelvesFirst`)، فيقرأ
 *     الثاني ما رُدّ بعد أن يُكتب — فلا يُرجع القطعةَ نفسَها ثانيةً.
 */
class TwoHandsOnOneNettedPieceWriteItOnceTest extends TestCase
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

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Branch $branch;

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

        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'يدان وقطعة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        // إرجاعُ القطع وخصمُها والإرجاعُ بالبنود (#292) — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'netting@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111114', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = Product::create(['business_id' => $this->shop->id, 'name' => 'حقيبة', 'price' => 50, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->bag->id, 'quantity' => 50]);
    }

    /** بيعٌ آجلٌ للفندق — وفاتورتُه صادرة */
    private function billed(int $bags): CustomerInvoice
    {
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->bag->id, 'name' => 'حقيبة', 'qty' => $bags, 'price' => 50.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id, 'client_uuid' => uniqid('race', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        return CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
    }

    private function key(CustomerInvoice $invoice): string
    {
        return (string) collect(CustomerInvoiceEdits::state($invoice)['lines'])->first(fn ($l) => $l['parent_key'] === null)['key'];
    }

    /** عمليّةٌ مستقلّة: تُقلع التطبيق، وتنتظر اللحظة، ثمّ تُنفّذ `$body` — و`$ids` بين يديها */
    private function child(string $body): string
    {
        $script = tempnam(sys_get_temp_dir(), 'netting');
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

    /** @return list<string> ما قالته كلُّ يدٍ — مرتّبًا */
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
        sort($outs);

        return $outs;
    }

    public function test_two_sheets_at_once_stamp_the_netting_once(): void
    {
        $invoice = $this->billed(2);
        CustomerInvoices::creditNote($invoice, 0, 0, 'أعاد الفندق حقيبة', $this->owner->id, basis: CustomerCreditNote::RETURN,
            returnLines: [['key' => $this->key($invoice), 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]);
        $row = BoutiqueReturnNetting::sole();

        $sheet = <<<'PHP'
// كلُّ يدٍ تمسك ما تمسكه ثمّ تتمهّل قبل أن تكتب ورقتها — فتقعان معًا
App\Models\BoutiqueSettlement::creating(function () { usleep(800000); });
try {
    App\Support\Boutiques::settle(App\Models\Business::findOrFail($ids['shop']), App\Models\Boutique::findOrFail($ids['lama']), $ids['period']);
    echo 'issued';
} catch (App\Exceptions\SettlementRefused $e) {
    echo 'refused';
} catch (Illuminate\Database\QueryException $e) {
    echo 'db:'.$e->getCode();
}
PHP;

        $outs = $this->race($sheet, 2, ['shop' => $this->shop->id, 'lama' => $this->lama->id, 'period' => now()->format('Y-m')]);

        $this->assertSame(['issued', 'refused'], $outs);
        $issued = BoutiqueSettlement::sole();
        $this->assertSame(40.0, (float) $issued->net);
        $this->assertSame([BoutiqueReturnNetting::NETTED, (int) $issued->id], [$row->fresh()->status, (int) $row->fresh()->boutique_settlement_id]);
    }

    public function test_two_credit_notes_at_once_return_the_piece_once(): void
    {
        $invoice = $this->billed(1);
        $shelf = (int) BranchStock::where('product_id', $this->bag->id)->value('quantity');

        $note = <<<'PHP'
// كلُّ يدٍ تمسك ما تمسكه ثمّ تتمهّل قبل أن تكتب خصمها — فتقعان معًا
App\Models\BoutiqueReturnNetting::creating(function () { usleep(800000); });
try {
    App\Support\CustomerInvoices::creditNote(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 0, 0, 'أعاد الفندق حقيبة', $ids['owner'],
        basis: 'return', returnLines: [['key' => $ids['key'], 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]);
    echo 'credited';
} catch (Illuminate\Validation\ValidationException $e) {
    echo 'refused';
} catch (Illuminate\Database\QueryException $e) {
    echo 'db:'.$e->getCode();
}
PHP;

        $outs = $this->race($note, 2, ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'key' => $this->key($invoice)]);

        $this->assertSame(['credited', 'refused'], $outs);
        $this->assertSame([1, 1], [CustomerCreditNote::count(), BoutiqueReturnNetting::count()]);
        $this->assertSame(1, (int) BoutiqueReturnNetting::sole()->quantity);
        $this->assertSame($shelf + 1, (int) BranchStock::where('product_id', $this->bag->id)->value('quantity'), 'عادت القطعةُ إلى الرفّ مرّتين');
    }
}
