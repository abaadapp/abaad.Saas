<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiqueAmountCap;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ثغرةُ مراجعة #369: توافقُه مع #382 (المعالجة «ب» مطفأةٌ وغيرُ متاحة) ومع `boutique_line_rounding` (مشغّلةٌ لمتجر RIBBON).
 *
 * - مع التقريب بالبند: بيعٌ بسعرٍ بنصف بيسة، ثمّ تصحيحُ كمّيّته (عكسٌ ثمّ إعادةُ قيدٍ بالختم) يعطي حصّةً مطابقةً لبيعٍ جديدٍ بتلك الكمّيّة
 *   حرفًا؛ والورقةُ والسدادُ يُنهيان 2160 عند صفر.
 * - مع المعالجة «ب» مطفأة: إشعارُ مبلغٍ على فاتورةِ طلبٍ مقيَّدِ الحصّة يصدر كما في main ولا يمسّ 2160 ولا 4190؛ والورقةُ بعده تحمل الحصّةَ المقيَّدة مرّةً.
 */
class TheSaleAccrualKeepsItsNumbersWithLineRoundingAndWithTheAmountNoteOffTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $hotel;

    private Boutique $lama;

    private Product $odd;

    private Product $bag;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر التقريب', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        foreach (['vat_enabled' => '0', 'pay_credit' => '1'] as $k => $v) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $k, 'value' => $v]);
        }
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'rnd@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111171', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 15, 'active' => true]);
        $this->odd = $this->product('قطعة', 3.335, $this->lama->id);
        $this->bag = $this->product('حقيبة', 50, $this->lama->id);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::SALE_ACCRUAL, true, '2027-02-01');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, ?int $boutique): Product
    {
        $p = Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => 1, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 100]);

        return $p;
    }

    /** @param  list<array{0: Product, 1: int}>  $lines */
    private function sell(array $lines, bool $credit = false): Order
    {
        $this->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => array_map(fn ($l) => ['id' => $l[0]->id, 'name' => $l[0]->name, 'qty' => $l[1], 'price' => (float) $l[0]->price], $lines),
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('r', true),
        ] + ($credit ? ['credit' => true, 'paid_now' => 0, 'customer_id' => $this->hotel->id] : []))->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function accrued(Order $o, Product $p): float
    {
        return (float) OrderItem::where('order_id', $o->id)->where('product_id', $p->id)->value('boutique_accrued');
    }

    private function bal(string $key): float
    {
        return Ledger::balance((int) $this->shop->id, $key);
    }

    private function balanced(): void
    {
        $tb = Ledger::trialBalance((int) $this->shop->id);
        $this->assertTrue($tb['balanced']);
    }

    public function test_a_corrected_line_under_line_rounding_accrues_what_a_fresh_sale_of_that_quantity_accrues(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING, true, '2027-02-01');
        $fresh = $this->sell([[$this->odd, 3]]);
        $reference = $this->accrued($fresh, $this->odd);
        $this->assertGreaterThan(0.0, $reference);

        $order = $this->sell([[$this->odd, 7], [$this->bag, 1]]);
        $item = OrderItem::where('order_id', $order->id)->where('product_id', $this->odd->id)->firstOrFail();
        OrderCorrection::setQuantity($order->fresh(), $item, 3, 'نقص', 'refunded', 'نقدي');

        $this->assertSame($reference, $this->accrued($order, $this->odd), 'إعادةُ القيد بالتقريب نفسِه لا بحسابٍ آخر');
        $totalAccrued = round($reference * 2 + $this->accrued($order, $this->bag), 3);
        $this->assertSame($totalAccrued, round(abs($this->bal('boutique_payable')), 3), 'ما في 2160 = بيعُ المرجع + هذا الطلب مرّةً');
        $this->balanced();

        // الورقةُ والسداد: 2160 عند صفر ولا مصروفَ ثانٍ
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();
    }

    public function test_with_the_order_scoped_note_off_an_amount_note_issues_as_main_and_never_moves_the_accrual_and_the_sheet_carries_the_share_once(): void
    {
        $this->assertFalse(AccountingPolicies::on((int) $this->shop->id, BoutiqueAmountCap::POLICY));
        $rose = $this->product('ورد', 10, null);
        $order = $this->sell([[$this->bag, 2], [$rose, 1]], true);
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();
        $before = [$this->bal('boutique_payable'), $this->bal('boutique_shares'), $this->accrued($order, $this->bag)];
        $this->assertSame(85.0, $before[2], '100 − 15٪');

        // إشعارُ مبلغٍ داخل السقف: يصدر بلا سؤال «ب»، ولا يمسّ قيدَ الحصّة
        CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'خصم', $this->owner->id, basis: CustomerCreditNote::DISCOUNT);
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame($before, [$this->bal('boutique_payable'), $this->bal('boutique_shares'), $this->accrued($order, $this->bag)]);

        // ثمّ الورقةُ والسداد: الحصّةُ المقيَّدة 85 تُحمل مرّةً ولا يُقيَّد غيرُها، و2160 يعود صفرًا
        $this->post(route('admin.boutiques.settle', $this->lama->id), ['period' => '2027-02'])->assertSessionHasNoErrors();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->assertSame(85.0, (float) $sheet->accrued_at_sale);
        $this->assertSame(85.0, abs($this->bal('boutique_payable')));
        $this->post(route('admin.expenses.paid', $sheet->expense_id), ['method' => 'تحويل بنكي'])->assertSessionHasNoErrors();
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->balanced();
    }
}
