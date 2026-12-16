<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\JournalLine;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\User;
use App\Support\BusinessTypes;
use App\Support\DemoStore;
use App\Support\InvoiceDeliveries;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ديمو المواد الكيميائية — تاجرٌ يبيع لجهاتٍ بعروض أسعارٍ ومشاريعَ وتسليم.
 *
 *   - موسومٌ تجريبيًّا فلا يدخل قوائم المنصّة ولا إحصاءاتها (`Business::real`).
 *   - كتالوجُه كيماويّاتٌ بعبواتها، وجهاتُه شركات، وضريبتُه مفعّلة.
 *   - عروضُه بكلّ الحالات، ومنها ما صار فواتيرَ صادرةً داخل مشاريع، سُلّمت وحُصّل بعضُها.
 *   - المخزونُ متوازنٌ بين الإجماليّ والفروع، والدفترُ متوازن.
 *   - وإعادةُ البناء تُبقيه كيماويّات.
 */
class AChemicalsDemoTradesWithCompaniesTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_chemicals_demo_is_built_through_the_real_doors(): void
    {
        Plan::create(['name' => 'الباقة الاحترافية', 'monthly_price' => 20, 'yearly_price' => 200, 'max_branches' => 3, 'max_employees' => 20, 'max_products' => 1000]);

        $shop = DemoStore::create('الخليج للكيماويات — تجريبي', 'صغير', 'مواد كيميائية');

        $this->assertTrue($shop->is_demo);
        $this->assertSame(BusinessTypes::CHEMICALS, $shop->type);
        $this->assertSame(0, Business::real()->whereKey($shop->id)->count());

        $this->assertGreaterThanOrEqual(30, Product::where('business_id', $shop->id)->count());
        $this->assertStringContainsString('—', Product::where('business_id', $shop->id)->value('name'));
        $this->assertSame(2, Branch::where('business_id', $shop->id)->count());

        $states = Quotation::where('business_id', $shop->id)->get()->map->state()->unique()->values()->all();
        foreach ([Quotation::INVOICED, Quotation::REJECTED] as $state) {
            $this->assertContains($state, $states);
        }
        $this->assertGreaterThan(0, (float) Quotation::where('business_id', $shop->id)->value('tax_total'));

        $this->assertGreaterThanOrEqual(5, Project::where('business_id', $shop->id)->count());
        $this->assertGreaterThan(0, CustomerInvoice::where('business_id', $shop->id)->whereNotNull('project_id')->where('status', CustomerInvoice::ISSUED)->count());
        $this->assertGreaterThan(0, DeliveryNote::where('business_id', $shop->id)->where('status', InvoiceDeliveries::DELIVERED)->count());

        // الرصيدُ الإجماليّ يساوي مجموعَ الفروع لكلّ صنف
        foreach (Product::where('business_id', $shop->id)->get() as $p) {
            $this->assertSame((int) $p->quantity, (int) BranchStock::where('product_id', $p->id)->sum('quantity'), $p->name);
        }

        // والدفترُ متوازن
        $lines = JournalLine::whereHas('entry', fn ($q) => $q->where('business_id', $shop->id));
        $this->assertEqualsWithDelta((float) (clone $lines)->sum('debit'), (float) (clone $lines)->sum('credit'), 0.01);

        // وصفحاتُ صاحبه تفتح
        $this->actingAs(User::where('business_id', $shop->id)->where('role', 'admin')->firstOrFail());
        $this->get(route('admin.quotations.index'))->assertOk();
        $this->get(route('admin.projects.index'))->assertOk();
        $this->get(route('admin.deliveryNotes.index'))->assertOk();
        $project = Project::where('business_id', $shop->id)->firstOrFail();
        $this->get(route('admin.projects.show', $project->id))->assertOk();

        // وإعادةُ البناء تُبقيه كيماويّات
        $again = DemoStore::reseed($shop->fresh(), 'صغير');
        $this->assertSame(BusinessTypes::CHEMICALS, $again->type);
        $this->assertGreaterThan(0, Quotation::where('business_id', $shop->id)->count());
    }
}
