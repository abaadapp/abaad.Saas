<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\DeliveryNote;
use App\Models\FixedAsset;
use App\Models\GoodsReceiptNote;
use App\Models\InventoryMovement;
use App\Models\JournalLine;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\User;
use App\Support\BusinessTypes;
use App\Support\DemoStore;
use App\Support\InvoiceDeliveries;
use App\Support\Ledger;
use App\Support\Receivables;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * ديمو المواد الكيميائية — تاجرٌ يبيع لجهاتٍ بعروض أسعارٍ ومشاريعَ وتسليم.
 *
 *   - موسومٌ تجريبيًّا فلا يدخل قوائم المنصّة ولا إحصاءاتها (`Business::real`).
 *   - كتالوجُه كيماويّاتٌ بعبواتها، وجهاتُه شركات، وضريبتُه مفعّلة.
 *   - عروضُه بكلّ الحالات، ومنها ما صار فواتيرَ صادرةً داخل مشاريع، سُلّمت وحُصّل بعضُها.
 *   - المخزونُ متوازنٌ بين الإجماليّ والفروع، والدفترُ متوازن.
 *   - وإعادةُ البناء تُبقيه كيماويّات.
 *   - ودفاترُه تطابق رفوفَه ومستنداته: كلُّ حسابٍ يساوي دفترَه المساعد.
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
        $this->assertStringContainsString('—', Product::where('business_id', $shop->id)->orderBy('id')->value('name'));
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

    /**
     * الماليّةُ صادقةٌ لا متوازنةٌ فقط.
     *
     * ميزانٌ متوازن يقبل مخزونًا سالبًا في الدفتر ورفوفًا ملأى — وكذلك كان. فكلُّ
     * حسابٍ هنا يُطابَق بما يقوله دفترُه المساعد: المخزونُ بالكميّة والتكلفة،
     * والذممُ بالفواتير، والموردون بسنداتهم، والضريبتان بمستنداتهما، والبنكُ
     * والصندوقُ لا ينكشفان آخرَ أيّ شهر.
     */
    public function test_its_books_agree_with_its_shelves_and_documents(): void
    {
        Plan::create(['name' => 'الباقة الاحترافية', 'monthly_price' => 20, 'yearly_price' => 200, 'max_branches' => 3, 'max_employees' => 20, 'max_products' => 1000]);

        $shop = DemoStore::create('الخليج للكيماويات — تجريبي', 'صغير', 'مواد كيميائية', 'Client.Demo@Example.com', 'secret-123');
        $bid = $shop->id;
        $bal = fn (string $key, $through = null) => Ledger::balance($bid, $key, $through);

        // المخزون: الدفترُ قيمةُ الرفوف، وكلُّ كميّةٍ مجموعُ حركاتها
        $products = Product::where('business_id', $bid)->get();
        $this->assertEqualsWithDelta($products->sum(fn ($p) => (int) $p->quantity * (float) $p->cost), $bal('inventory'), 0.01);
        $this->assertGreaterThan(0, $bal('inventory'));
        foreach ($products as $p) {
            $moved = InventoryMovement::where('product_id', $p->id)->get()->sum(fn ($m) => (int) $m->quantity);
            $this->assertSame((int) $p->quantity, $moved, $p->name);
        }

        // الذمم والموردون والضريبتان
        $r = Receivables::reconcile($bid);
        $this->assertEqualsWithDelta($r['operational'], $r['ledger'], 0.01);
        $open = DB::table('supplier_invoices')->where('business_id', $bid)->whereNotIn('status', ['ملغاة', 'مرفوضة']);
        $this->assertEqualsWithDelta((float) (clone $open)->sum(DB::raw('total - paid')), $bal('payable'), 0.01);
        $this->assertEqualsWithDelta((float) (clone $open)->sum('tax'), $bal('tax_input'), 0.01);
        $this->assertGreaterThan(0, $bal('tax_input'));
        $this->assertGreaterThan(0, GoodsReceiptNote::where('business_id', $bid)->count());

        // الأصولُ تُهلَك، والإهلاكُ في الدفتر هو المجمَّعُ على بطاقاتها
        $this->assertGreaterThan(0, $bal('accumulated_depreciation'));
        $this->assertEqualsWithDelta((float) FixedAsset::where('business_id', $bid)->sum('accumulated'), $bal('accumulated_depreciation'), 0.01);
        $this->assertEqualsWithDelta(0.0, $bal('salaries_payable'), 0.01);

        // ولا ينكشف البنكُ ولا الصندوقُ آخرَ أيّ شهر
        for ($m = $shop->starts_at->copy()->endOfMonth(); $m->lte(now()->endOfMonth()); $m->addMonthNoOverflow()->endOfMonth()) {
            $this->assertGreaterThanOrEqual(0, $bal('bank', $m), 'البنك '.$m->format('Y-m'));
            $this->assertGreaterThanOrEqual(0, $bal('cash', $m), 'الصندوق '.$m->format('Y-m'));
        }

        // ولا قيدَ بعد اليوم — «من الغد» لا «أكبر من اليوم»: SQLite تقارن التاريخ نصًّا، فـ«اليوم 00:00:00» أكبرُ من «اليوم»
        $ahead = DB::table('journal_entries')->where('business_id', $bid)->where('entry_date', '>=', now()->addDay()->toDateString())
            ->get(['entry_date', 'description', 'source', 'created_at']);
        $this->assertCount(0, $ahead, 'قيدٌ بعد اليوم '.now().': '.$ahead->toJson(JSON_UNESCAPED_UNICODE));

        // ودخولُ صاحبه كما أُعطي — وإعادةُ البناء لا تغيّره
        foreach ([$shop, DemoStore::reseed($shop->fresh(), 'صغير')] as $built) {
            $owner = User::where('business_id', $built->id)->where('role', 'admin')->firstOrFail();
            $this->assertSame('client.demo@example.com', $owner->email);
            $this->assertTrue(Hash::check('secret-123', $owner->password));
        }
    }
}
