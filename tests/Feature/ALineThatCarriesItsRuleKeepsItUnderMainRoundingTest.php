<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Boutiques;
use App\Support\BoutiqueSales;
use App\Support\BoutiqueSwitches;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ‏التبعيّة (ج): العمولةُ قبل الضريبة مشغّلة، والتقريبُ على البند مطفأ — قاعدةُ main للتقريب.
 *
 * لا يُربط مفتاحٌ بمفتاح. والبندُ الذي بيع والعمولةُ قبل الضريبة مشغّلة حفظ قاعدتَه
 * (`order_items.boutique_vat_rate`)، فيُحسب بها بندًا بندًا في كلّ باب — الكشفِ والورقةِ
 * والتقريرِ وقسمِ المبيعات — ولا تُسقطه قاعدةُ main للتقريب. وما بيع قبلها بندٌ عاديّ:
 * يُجمع صنفُه ثمّ يُقرَّب كما في main.
 *
 * مثالٌ بالبيسة: صنفٌ بـ 10.500 شاملًا ضريبةً 5% وعمولةُ البوتيك 20%:
 * - قاعدةُ main (قبل التشغيل): عمولة 2.100، وصافٍ 8.400.
 * - قبل الضريبة (بعده): ضريبة 0.500، وأساس 10.000، وعمولة 2.000، وصافٍ 8.000.
 */
class ALineThatCarriesItsRuleKeepsItUnderMainRoundingTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $vase;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '1', 'vat_rate' => '5', 'tax_mode' => 'inclusive'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@rule.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهرية', 'price' => 10.5, 'cost' => 1, 'quantity' => 999, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function sell(): Order
    {
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 1, 'price' => 10.5]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('s', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->orderByDesc('id')->firstOrFail();
    }

    public function test_a_line_sold_before_vat_is_read_by_its_rule_and_the_plain_line_by_mains(): void
    {
        $this->sell();
        Carbon::setTestNow('2027-02-11 10:00:00');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::COMMISSION_BEFORE_VAT);
        Carbon::setTestNow('2027-02-12 10:00:00');
        $this->sell();

        $this->assertFalse(BoutiqueSwitches::on((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING), 'التقريبُ على البند مطفأ');

        // الكشف: 8.400 (main) + 8.000 (قبل الضريبة) — وضريبةُ البند الثاني خارجُ الصافي
        $s = Boutiques::statement($this->shop->id, $this->boutique->id, '2027-02');
        $this->assertSame([21.0, 4.1, 0.5, 16.4], [$s['gross'] + 0.0, $s['commission'] + 0.0, $s['vat'] + 0.0, $s['net'] + 0.0]);

        // والتقريرُ وقسمُ المبيعات والورقةُ الرقمُ نفسُه
        $report = Boutiques::soldTotals($this->shop->id, $this->boutique);
        $this->assertSame([21.0, 4.1, 16.4], [$report['gross'] + 0.0, $report['commission'] + 0.0, $report['net'] + 0.0]);
        $summary = BoutiqueSales::summary($this->shop->id, BoutiqueSales::filters(request()->duplicate(['period' => '2027-02']), $this->shop->id));
        $this->assertSame([21.0, 4.1, 16.4], [$summary['standalone']['gross'] + 0.0, $summary['standalone']['commission'] + 0.0, $summary['standalone']['net'] + 0.0]);

        Carbon::setTestNow('2027-03-02 10:00:00');
        $sheet = Boutiques::settle($this->shop->fresh(), $this->boutique, '2027-02');
        $this->assertSame([21.0, 0.5, 4.1, 16.4], [(float) $sheet->gross, (float) $sheet->vat, (float) $sheet->commission, (float) $sheet->net]);
    }

    public function test_with_both_keys_off_no_line_carries_a_rule_and_the_statement_has_mains_shape(): void
    {
        $this->sell();
        $this->sell();

        $s = Boutiques::statement($this->shop->id, $this->boutique->id, '2027-02');
        // قاعدةُ main: الصنفُ يُجمع ثمّ يُقرَّب — ولا مفتاحَ «ضريبة» في كشفها
        $this->assertSame([21.0, 4.2, 16.8], [$s['gross'] + 0.0, $s['commission'] + 0.0, $s['net'] + 0.0]);
        $this->assertArrayNotHasKey('vat', $s);
    }
}
