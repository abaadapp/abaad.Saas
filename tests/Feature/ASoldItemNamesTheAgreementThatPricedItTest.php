<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiquePriceAgreement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiquePolicy;
use App\Support\BoutiqueSales;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * البندُ المبيع يحفظ أيَّ اتّفاقٍ على سعرٍ سعّره — مرجعٌ للتدقيق فقط (#350).
 *
 * يُكتب ساعةَ البيع من الحلّ نفسِه الذي يختم السعر، ولا يقرؤه حساب، ولا يُعاد حسابه بعدها.
 */
class ASoldItemNamesTheAgreementThatPricedItTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $boutique;

    private Product $ring;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = $this->makeShop();
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'ref@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك أ', 'commission_rate' => 20, 'active' => true]);
        $this->ring = $this->product($this->shop, $this->boutique, 'خاتم');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, since: '2027-01-01');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function makeShop(): Business
    {
        $shop = Business::create(['name' => 'متجر '.(++$this->n), 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        return $shop;
    }

    private function product(Business $shop, Boutique $boutique, string $name): Product
    {
        return Product::create(['business_id' => $shop->id, 'name' => $name, 'price' => 12, 'cost' => 0, 'quantity' => 1000, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $boutique->id]);
    }

    private function line(string $from, ?string $to, float $price): BoutiquePriceAgreement
    {
        return BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => $this->ring->id, 'price' => $price, 'starts_on' => $from, 'ends_on' => $to, 'reference' => 'م'.$price], $this->owner->id);
    }

    /** @return array{0: ?int, 1: ?float, 2: ?string} */
    private function sell(?Product $p = null): array
    {
        $p ??= $this->ring;
        $this->actingAs($this->owner)->postJson('/pos/checkout', ['items' => [['id' => $p->id, 'name' => 'x', 'qty' => 1, 'price' => 12]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('s', true)])->assertOk();
        $i = OrderItem::where('product_id', $p->id)->orderByDesc('id')->firstOrFail();

        return [$i->boutique_price_agreement_id === null ? null : (int) $i->boutique_price_agreement_id, $i->boutique_agreed_price === null ? null : (float) $i->boutique_agreed_price, $i->boutique_policy];
    }

    public function test_the_item_names_the_agreement_that_priced_it(): void
    {
        $a = $this->line('2027-02-01', null, 8);
        $this->assertSame([$a->id, 8.0, 'collected'], $this->sell());
    }

    public function test_a_temporary_offer_over_a_permanent_one_is_the_one_named_and_the_permanent_after_it(): void
    {
        $perm = $this->line('2027-02-01', null, 8);
        $temp = $this->line('2027-02-10', '2027-02-11', 6);
        $this->assertSame([$temp->id, 6.0], array_slice($this->sell(), 0, 2));
        Carbon::setTestNow('2027-02-12 10:00:00');
        $this->assertSame([$perm->id, 8.0], array_slice($this->sell(), 0, 2));
    }

    public function test_no_agreement_an_ended_one_or_the_policy_off_names_none(): void
    {
        // لا اتفاق: بالسياسة وانتظار التحصيل، بلا مرجع
        $this->assertSame([null, null, 'collected'], $this->sell());

        $a = $this->line('2027-02-01', null, 8);
        BoutiquePolicy::end((int) $this->shop->id, $this->boutique, (int) $a->id, '2027-02-11', 'قرار', $this->owner->id);
        Carbon::setTestNow('2027-02-11 10:00:00');
        $this->assertSame([null, null, 'collected'], $this->sell(), 'اتفاقٌ أُنهي لا يُذكر');

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, on: false);
        $this->assertSame([null, null, null], $this->sell());
    }

    public function test_a_later_ending_or_new_price_changes_neither_the_reference_nor_the_price(): void
    {
        $a = $this->line('2027-02-01', null, 8);
        $this->sell();
        $item = OrderItem::firstOrFail();
        $before = $item->getAttributes();

        BoutiquePolicy::end((int) $this->shop->id, $this->boutique, (int) $a->id, '2027-02-20', 'قرار', $this->owner->id);
        $this->line('2027-02-25', null, 9);
        BoutiquePolicy::record((int) $this->shop->id, $this->boutique, ['product_id' => $this->ring->id, 'price' => 5, 'starts_on' => '2027-02-12', 'ends_on' => '2027-02-13', 'reference' => 'ز'], $this->owner->id);
        $this->assertEquals($before, OrderItem::firstOrFail()->getAttributes());
        $this->assertSame($a->id, (int) OrderItem::firstOrFail()->boutique_price_agreement_id);
    }

    public function test_a_reference_never_points_to_another_shops_agreement(): void
    {
        $this->line('2027-02-01', null, 8);
        $other = $this->makeShop();
        $otherBoutique = Boutique::create(['business_id' => $other->id, 'name' => 'بوتيك ب', 'commission_rate' => 20, 'active' => true]);
        $otherRing = $this->product($other, $otherBoutique, 'قرط');
        $this->policyOn((int) $other->id, BoutiqueSwitches::AGREED_PRICE, since: '2027-01-01');
        $theirs = BoutiquePolicy::record((int) $other->id, $otherBoutique, ['product_id' => $otherRing->id, 'price' => 5, 'starts_on' => '2027-02-01', 'reference' => 'غ'], null);
        $this->sell();
        $this->assertSame((int) $this->shop->id, (int) BoutiquePriceAgreement::whereKey(OrderItem::value('boutique_price_agreement_id'))->value('business_id'));

        // وصفٌّ مكتوبٌ بمرجعٍ لمتجرٍ آخر لا يُقرأ عبر شاشة هذا المتجر
        $item = OrderItem::firstOrFail();
        $item->forceFill(['boutique_price_agreement_id' => $theirs->id])->save();
        $data = BoutiqueSales::invoice((int) $this->shop->id, (int) $item->order_id);
        $this->assertArrayNotHasKey('agreement', $data['lines'][0]['boutique']);
    }

    public function test_the_invoice_dialog_data_carries_the_reference_for_the_audit(): void
    {
        $a = $this->line('2027-02-01', null, 8);
        $this->sell();
        $order = Order::latest('id')->firstOrFail();

        $data = $this->actingAs($this->owner)->getJson(route('admin.boutiques.sales.order', $order->id))->assertOk()->json();
        $this->assertEquals(['reference' => 'م8', 'price' => 8.0, 'starts_on' => '2027-02-01', 'ends_on' => null], $data['lines'][0]['boutique']['agreement']);
        $this->assertSame($a->id, (int) OrderItem::value('boutique_price_agreement_id'));
    }

    public function test_a_customer_invoice_line_keeps_the_agreement_that_priced_it(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, since: '2027-01-01');
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::AGREED_PRICE, since: '2027-01-01');
        $a = $this->line('2027-02-01', null, 8);
        $company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $company, [], [
            ['product_id' => $this->ring->id, 'description' => 'خاتم', 'quantity' => 1, 'unit_price' => 12],
        ], $this->owner->id), $this->owner->id);

        $bil = BoutiqueInvoiceLine::where('customer_invoice_id', $invoice->id)->sole();
        $this->assertSame([8.0, $a->id], [(float) $bil->agreed_price, (int) $bil->price_agreement_id]);
    }

    public function test_the_columns_only_add_and_a_row_written_without_them_stays_empty(): void
    {
        $id = DB::table('order_items')->insertGetId(['order_id' => $this->makeOrder(), 'name' => 'قديم', 'price' => 1, 'quantity' => 1, 'total' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $this->assertNull(DB::table('order_items')->where('id', $id)->value('boutique_price_agreement_id'));
    }

    private function makeOrder(): int
    {
        $this->sell();

        return (int) Order::latest('id')->value('id');
    }
}
