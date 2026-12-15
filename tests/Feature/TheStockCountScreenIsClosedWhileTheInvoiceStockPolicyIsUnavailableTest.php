<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\StockCount;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\StockCounts;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ثغرةُ مراجعة #392: شاشةُ «الجرد المعتمد» وأبوابُها لا تظهر لتاجرٍ ولا تكتب شيئًا ما دامت `invoice_stock` غيرَ متاحةٍ في السجلّ.
 *
 * (السجلُّ الحقيقيّ يشحنها `available=false`.) لا تبويبَ في `context.hosted`، والشاشةُ و6 أبوابٍ تردّ 404، والخدمةُ تمتنع،
 * ولا صفَّ في stock_counts. وإذا أُتيح المفتاحُ (سجلٌّ بديل في الاختبار وحده) فُتحت.
 */
class TheStockCountScreenIsClosedWhileTheInvoiceStockPolicyIsUnavailableTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        AccountingPolicies::fake(null);
        $this->shop = Business::create(['name' => 'متجر الجرد', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cnt@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        parent::tearDown();
    }

    private function hosted(): array
    {
        $r = $this->get(route('admin.inventory.index'), ['X-Inertia' => 'true', 'X-Requested-With' => 'XMLHttpRequest', 'X-Inertia-Version' => (string) app(\App\Http\Middleware\HandleInertiaRequests::class)->version(request())]);

        return $r->json('props.context.hosted') ?? [];
    }

    public function test_the_real_registry_ships_it_unavailable(): void
    {
        $this->assertFalse(AccountingPolicies::available(InvoiceStock::KEY));
        $this->assertFalse(InvoiceStock::screenOpen());
    }

    public function test_no_tab_no_screen_and_no_door_while_unavailable_and_nothing_is_written(): void
    {
        $this->assertNotContains('stock_count', $this->hosted());

        // جردٌ قائمٌ فعلًا (بدأ والمفتاحُ متاحٌ في سجلّ الاختبار) ثمّ عاد السجلُّ الحقيقيّ: أبوابُه الثلاثة على معرّفه الحقيقيّ تُغلق ولا تتغيّر حالتُه
        $registry = AccountingPolicies::registry();
        $registry[InvoiceStock::KEY]['available'] = true;
        AccountingPolicies::fake($registry);
        $count = StockCounts::start($this->owner, (int) Branch::where('business_id', $this->shop->id)->value('id'));
        AccountingPolicies::fake(null);
        $id = $count->id;

        $this->get(route('admin.inventory.stockCount'))->assertNotFound();
        $this->post(route('admin.inventory.stockCount.start'), [])->assertNotFound();
        $this->post(route('admin.inventory.stockCount.empty'), ['note' => 'جرد'])->assertNotFound();
        $this->post(route('admin.inventory.stockCount.lines', $id), ['rows' => []])->assertNotFound();
        $this->post(route('admin.inventory.stockCount.approve', $id), ['note' => 'س'])->assertNotFound();
        $this->post(route('admin.inventory.stockCount.void', $id))->assertNotFound();

        try {
            StockCounts::start($this->owner, (int) Branch::where('business_id', $this->shop->id)->value('id'));
            $this->fail('الخدمةُ بدأت جردًا والسياسةُ غيرُ متاحة');
        } catch (AuthorizationException) {
        }
        $this->assertSame([1, StockCount::COUNTING, null], [StockCount::count(), StockCount::findOrFail($id)->status, StockCount::findOrFail($id)->retired_at]);
    }

    public function test_when_the_key_is_made_available_in_a_test_registry_the_screen_opens(): void
    {
        $registry = AccountingPolicies::registry();
        $registry[InvoiceStock::KEY]['available'] = true;
        AccountingPolicies::fake($registry);

        $this->assertTrue(InvoiceStock::screenOpen());
        $this->get(route('admin.inventory.stockCount'))->assertOk();
        $this->assertContains('stock_count', $this->hosted());
    }
}
