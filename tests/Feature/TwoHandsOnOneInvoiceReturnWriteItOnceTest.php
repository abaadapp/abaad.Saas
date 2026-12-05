<?php

namespace Tests\Feature;

use App\Support\BoutiqueSwitches;
use App\Support\FinancialCorrections;
use App\Support\Permissions;
use App\Support\InvoiceLoyalty;
use App\Support\BoutiquePartialReturns;
use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\FinancialCorrection;
use App\Models\PointTransaction;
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
 * يدان في اللحظة نفسِها على إرجاعٍ بالبنود وقطع البوتيك وما يتبعه من نقاطٍ وفاتورةٍ واحدة — يقع ما يقع مرّةً واحدة.
 *
 *   - **إشعاران معًا لقطعٍ لا تكفي إلّا لأحدهما:** يأخذ الأوّلُ قفلَ المتجر، فيجد الثاني ما رُدّ فيُردّ.
 *   - **اعتمادان معًا لطلبٍ واحد:** يُبتّ فيه مرّةً، ويصدر إشعارٌ واحد بقطعه.
 *   - **إشعاران معًا على فاتورةٍ من طلب:** ما يُعكس من نقاط البيع مجموعُه ما يخصّ مجموعَ ما رُدّ — لا أكثر، ولا مرّتين.
 */
class TwoHandsOnOneInvoiceReturnWriteItOnceTest extends TestCase
{
    use DatabaseTruncation, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    private Boutique $lama;

    private Product $bag;

    private Product $silver;

    private User $approver;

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
        foreach (['vat_enabled' => '0', 'pay_credit' => '1', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        // إرجاعُ القطع وخصمُها والإرجاعُ بالبنود (#292) — ثلاثُ سياساتٍ مستقلّة، مطفأةٌ افتراضًا
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'netting@race.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111114', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $this->bag = Product::create(['business_id' => $this->shop->id, 'name' => 'حقيبة', 'price' => 50, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $this->bag->id, 'quantity' => 50]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->turnOnPolicy($this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES);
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
foreach ([App\\Support\\InvoiceLoyalty::RETURN_RULES, App\\Support\\BoutiquePartialReturns::POLICY, App\\Support\\BoutiquePartialReturns::NETTING, App\\Support\\BoutiqueSwitches::INVOICE_DUES] as \$key) { \$policies[\$key]['available'] = true; }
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

    /** فاتورةٌ بلا طلب فيها فضّةُ لمى (١٠ × ١٠) */
    private function manual(): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], [
            ['product_id' => $this->silver->id, 'description' => 'قطعة فضّة', 'quantity' => 10, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    public function test_two_notes_for_pieces_that_suffice_one_return_them_once(): void
    {
        $invoice = $this->manual();
        $item = (int) $invoice->items()->value('id');
        $due = Ledger::balance($this->shop->id, 'boutique_payable');

        $note = <<<'PHP'
// كلُّ يدٍ تُرجع ستَّ قطعٍ من عشر — لا يكفي الباقي إلّا لأحدهما
App\Models\CustomerCreditNote::creating(function () { usleep(800000); });
try {
    $invoice = App\Models\CustomerInvoice::findOrFail($ids['invoice']);
    App\Support\CustomerInvoices::creditNote($invoice, 60, 0, 'عادت ستّ قطع', $ids['owner'], basis: 'return',
        items: App\Support\BoutiqueInvoiceDues::noteItems($invoice, [$ids['item'] => ['quantity' => 6, 'sellable' => 6]]));
    echo 'credited';
} catch (Illuminate\Validation\ValidationException|RuntimeException $e) {
    echo 'refused';
} catch (Illuminate\Database\QueryException $e) {
    echo 'db:'.$e->getCode();
}
PHP;

        $outs = $this->race($note, 2, ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'item' => $item]);

        $this->assertSame(['credited', 'refused'], $outs);
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertSame(6.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
        $this->assertEqualsWithDelta($due - 48.0, Ledger::balance($this->shop->id, 'boutique_payable'), 0.0005, 'عُكس مستحقُّ البوتيك أكثرَ من مرّة');
    }

    public function test_two_approvals_of_one_request_decide_it_once_and_issue_one_note_with_its_pieces(): void
    {
        $this->approver = User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسبة', 'email' => 'acc@race.test', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        $second = User::create([
            'business_id' => $this->shop->id, 'name' => 'مراجع', 'email' => 'rev@race.test', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->manual();
        $item = (int) $invoice->items()->value('id');

        $this->actingAs($this->owner)->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت قطعتان', 'basis' => CustomerCreditNote::RETURN, 'token' => 'race-ap', 'amount' => 20, 'tax_amount' => 0,
            'pieces' => [$item => ['quantity' => 2, 'sellable' => 2]],
        ])->assertSessionHasNoErrors();
        $row = FinancialCorrection::sole();

        $approve = <<<'PHP'
App\Models\CustomerCreditNote::creating(function () { usleep(800000); });
try {
    $row = App\Models\FinancialCorrection::findOrFail($ids['row']);
    App\Support\FinancialCorrections::approve($row, App\Models\User::findOrFail($ids['approvers'][(int) getenv('HAND')] ?? $ids['approvers'][0]));
    echo 'approved';
} catch (Illuminate\Validation\ValidationException|RuntimeException|Illuminate\Auth\Access\AuthorizationException $e) {
    echo 'refused';
} catch (Illuminate\Database\QueryException $e) {
    echo 'db:'.$e->getCode();
}
PHP;

        $outs = $this->race($approve, 2, ['row' => $row->id, 'approvers' => [$this->approver->id, $second->id]]);

        $this->assertSame(['approved', 'refused'], $outs);
        $this->assertSame(1, CustomerCreditNote::count());
        $this->assertNotNull(CustomerCreditNote::sole()->items);
        $this->assertSame(2.0, (float) BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole()->returned_quantity);
    }

    public function test_two_returns_at_once_on_an_order_invoice_reverse_its_sale_points_exactly_once_in_total(): void
    {
        $invoice = $this->billed(2);
        $this->assertSame(500, (int) $this->hotel->fresh()->points);

        $note = <<<'PHP'
App\Models\CustomerCreditNote::creating(function () { usleep(800000); });
try {
    App\Support\CustomerInvoices::creditNote(App\Models\CustomerInvoice::findOrFail($ids['invoice']), 0, 0, 'أعاد الفندق حقيبة', $ids['owner'],
        basis: 'return', returnLines: [['key' => $ids['key'], 'quantity' => 1, 'pieces' => [['due' => null, 'back' => 1]]]]);
    echo 'credited';
} catch (Illuminate\Validation\ValidationException|RuntimeException $e) {
    echo 'refused';
} catch (Illuminate\Database\QueryException $e) {
    echo 'db:'.$e->getCode();
}
PHP;

        $outs = $this->race($note, 2, ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'key' => $this->key($invoice)]);

        $this->assertSame(['credited', 'credited'], $outs);
        // رُدّت الحقيبتان كلتاهما: كلُّ ما اكتُسب عند البيع عاد — لا أقلّ ولا أكثر ولا عجز
        $this->assertSame(0, (int) $this->hotel->fresh()->points);
        $this->assertSame(-500, (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', 'cinv:%:earned:cn:%')->sum('points'));
        $this->assertSame(0, PointTransaction::where('source_key', 'like', '%:short')->count());
        $this->assertSame((int) Customer::sum('points'), (int) PointTransaction::sum('points'));
    }
}
