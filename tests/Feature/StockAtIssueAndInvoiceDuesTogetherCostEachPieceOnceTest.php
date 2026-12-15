<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * #392 (`invoice_stock`) مع #368 (`boutique_invoice_dues`) مشغّلَين معًا — في الاختبار وحده.
 *
 * الإتاحةُ تُبدَّل في الاختبار (`policyOn`)، فلا يحتاج هذا الملفُّ #368 مدموجًا: يقرأ الشيفرةَ التي في main + #392.
 *
 *   - فاتورةٌ يدويّة: رفُّ المتجر يخرج مرّةً ويُكلَّف (1400 → 5100)؛ صنفُ البوتيك المفرد يخرج من الرفّ بلا تكلفةٍ من المتجر،
 *     وحصّتُه في 4190 لوكيلٍ وفي 5110 لأصيلٍ — الحصّةُ وحدها، لا بطاقتُه فوقها؛ وقطعةُ الباقة تُكلَّف مرّةً: بمستحقّها
 *     إن شُغّل `boutique_invoice_pieces`، وإلّا ببطاقتها.
 *   - فاتورةٌ وُلدت من طلبٍ سابق: لا تُخرج شيئًا ولا تكتب لقطة — الطلبُ أخرج يومَ بيعه.
 *   - الإلغاءُ يُعيد كلَّ ذلك مرّةً ولو تكرّر.
 */
class StockAtIssueAndInvoiceDuesTogetherCostEachPieceOnceTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Customer $company;

    private Product $vase;     // للمتجر: 10.000، تكلفته 4.000

    private Product $rose;     // مكوّن: تكلفته 1.000

    private Product $piece;    // قطعةُ وكيلٍ في الباقة: 10.000، بطاقتها 1.000

    private Product $bunch;    // باقة: 3 ورود + القطعة، 20.000

    private Product $agentOne; // صنفُ وكيلٍ مفرد: 10.000، بطاقته 1.000

    private Product $principalOne; // صنفُ أصيلٍ مفرد: 10.000، بطاقته 1.000

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر المفتاحين', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@two-keys.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222229', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $agent = Boutique::create(['business_id' => $this->shop->id, 'name' => 'وكيل', 'commission_rate' => 10, 'active' => true]);
        $principal = Boutique::create(['business_id' => $this->shop->id, 'name' => 'أصيل', 'commission_rate' => 10, 'active' => true, 'presentation' => Boutique::CLASS_PRINCIPAL]);
        $this->assertSame([Boutique::CLASS_AGENT, Boutique::CLASS_PRINCIPAL], [$agent->fresh()->accrual_class, $principal->fresh()->accrual_class], 'الضابط: التصنيف');
        $this->actingAs($this->owner);

        $this->vase = $this->product('مزهريّة', 10, 4);
        $this->rose = $this->product('وردة', 1, 1);
        $this->piece = $this->product('قطعة', 10, 1, $agent);
        $this->bunch = $this->product('باقة', 20, 0);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bunch->id, 'component_product_id' => $this->rose->id, 'quantity' => 3, 'wastage_percent' => 0]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bunch->id, 'component_product_id' => $this->piece->id, 'quantity' => 1, 'wastage_percent' => 0]);
        $this->agentOne = $this->product('صنف وكيل', 10, 1, $agent);
        $this->principalOne = $this->product('صنف أصيل', 10, 1, $principal);

        $this->policyOn((int) $this->shop->id, InvoiceStock::KEY, true, '2027-02-01');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, true, '2027-02-01');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function bal(string $key): float
    {
        return round(Ledger::balance((int) $this->shop->id, $key), 3) + 0.0;
    }

    /** @return list<float> مزهريّة، وردة، قطعة، باقة، وكيل، أصيل */
    private function shelves(): array
    {
        return array_map(fn (Product $p) => (float) $p->fresh()->quantity, [$this->vase, $this->rose, $this->piece, $this->bunch, $this->agentOne, $this->principalOne]);
    }

    /** @return array{0: float, 1: float, 2: float, 3: float, 4: float} 1400 خارجًا، 5100، 4190، 5110، 2160 */
    private function books(): array
    {
        return [round(-$this->bal('inventory'), 3) + 0.0, $this->bal('cogs'), $this->bal('boutique_shares'), $this->bal('consigned_cogs'), $this->bal('boutique_payable')];
    }

    /** @return array<string, array{0: bool}> */
    public static function piecesKey(): array
    {
        return ['pieces off: the bundle piece is costed by its card' => [false], 'pieces on: the bundle piece is costed by its due' => [true]];
    }

    #[DataProvider('piecesKey')]
    public function test_a_manual_invoice_takes_shop_goods_once_costs_each_consigned_piece_once_and_cancel_restores_once(bool $pieces): void
    {
        if ($pieces) {
            $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_PIECES, true, '2027-02-01');
        }
        $line = fn (Product $p, float $q) => ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $q, 'unit_price' => (float) $p->price];
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $this->company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10', 'issue' => true, 'form_token' => 'two-keys',
            'items' => [$line($this->vase, 2), $line($this->bunch, 1), $line($this->agentOne, 1), $line($this->principalOne, 1)],
        ])->assertSessionHasNoErrors();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);

        // الرفُّ مرّةً: كلُّ ما خرج، للمتجر وللبوتيك
        $this->assertSame([98.0, 97.0, 99.0, 100.0, 99.0, 99.0], $this->shelves());

        // لقطةٌ لكلّ بندٍ مفرد، وللقطعة إن شُغّل مفتاحُها
        $this->assertSame($pieces ? 3 : 2, BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->count());

        // 1400: رفُّ المتجر (8 + 3) وبطاقةُ القطعة إن لم يُكتب مستحقُّها — لا بطاقتا المفردَين
        // 5100: ذلك + مستحقُّ القطعة إن كُتب (10.000)؛ 4190: حصّةُ الوكيل المفردة؛ 5110: حصّةُ الأصيل وحدها، لا بطاقتُه
        // 2160: الحصّتان + مستحقُّ القطعة
        $shelf = $pieces ? 11.0 : 12.0;
        $this->assertSame([$shelf, $pieces ? 21.0 : 12.0, 9.0, 9.0, $pieces ? 28.0 : 18.0], $this->books());

        // والإلغاءُ مرّتين يعيد كلَّ شيءٍ مرّةً
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
        CustomerInvoices::cancel($invoice->fresh(), 'مرّةً ثانية', $this->owner->id);
        $this->assertSame([100.0, 100.0, 100.0, 100.0, 100.0, 100.0], $this->shelves());
        $this->assertSame([0.0, 0.0, 0.0, 0.0, 0.0], $this->books());
        $moved = fn (string $event) => InventoryMovement::where('source_type', InvoiceStock::SOURCE)->where('source_event', $event)->get()->sum(fn ($m) => abs((float) $m->quantity));
        $this->assertSame($moved(InvoiceStock::ISSUE), $moved(InvoiceStock::CANCEL), 'ما عاد = ما خرج');
        $this->assertSame(5.0, (float) InventoryMovement::where('source_type', InvoiceStock::SOURCE)->where('source_event', InvoiceStock::CANCEL)->count(), 'حركةُ ردٍّ واحدةٌ لكلّ صنفٍ خرج');
    }

    public function test_an_invoice_born_from_an_earlier_order_takes_nothing_and_owes_nothing_of_its_own(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_PIECES, true, '2027-02-01');
        $this->postJson('/pos/checkout', [
            'items' => [
                ['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 1, 'price' => 10.0],
                ['id' => $this->principalOne->id, 'name' => $this->principalOne->name, 'qty' => 1, 'price' => 10.0],
            ],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => 'two-keys-credit',
        ])->assertOk();

        $order = Order::where('business_id', $this->shop->id)->firstOrFail();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertTrue($invoice->coversOrders(), 'الضابط: البيعُ الآجل كتب فاتورتَه من طلبه');
        $this->assertSame(CustomerInvoice::ISSUED, $invoice->status);

        $this->assertSame([99.0, 100.0, 100.0, 100.0, 100.0, 99.0], $this->shelves(), 'خرج مرّةً بالبيع ولم يخرج بالفاتورة');
        $this->assertSame(0, InventoryMovement::where('source_type', InvoiceStock::SOURCE)->count());
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'الطلبُ يملك المستحقّ');
        $this->assertSame(4.0, $this->bal('cogs'), 'تكلفةُ المزهريّة قيدُ البيع وحده');
        $this->assertSame([0.0, 0.0, 0.0], [$this->bal('boutique_shares'), $this->bal('consigned_cogs'), $this->bal('boutique_payable')], 'ولا حصّةَ من الفاتورة');
        $this->assertNotNull($order);
    }
}
