<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * سندُ المشتريات المخزونية في الواجهة: أصنافُه تُجلب عند فتحه من المتجر وحده (بلا بوتيك ولا متجرٍ آخر)، والأمرُ المباشر يُوسَم
 * في قائمة الأوامر لمتجرٍ اختار طريقتَه وحده.
 */
class TheStockBillScreenReadsOnlyWhatItsShopOwnsTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Supplier $supplier;

    private Branch $branch;

    private function shop(?string $mode): void
    {
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o'.random_int(1, 99999).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->actingAs($this->owner);

        if ($mode) {
            $this->post(route('admin.purchases.settings.billMode'), ['mode' => $mode, 'confirm' => 1])->assertSessionHasNoErrors();
        }
    }

    private function product(string $name, array $over = []): Product
    {
        return Product::create($over + ['business_id' => $this->shop->id, 'name' => $name, 'price' => 20, 'cost' => 5, 'quantity' => 0, 'alert_qty' => 1, 'active' => true, 'tracks_stock' => true]);
    }

    private function partial(string $route, string $component, string $only): array
    {
        $version = $this->get(route($route))->viewData('page')['version'];

        return $this->get(route($route), ['X-Inertia' => 'true', 'X-Inertia-Version' => (string) $version,
            'X-Inertia-Partial-Component' => $component, 'X-Inertia-Partial-Data' => $only])->assertOk()->json('props');
    }

    public function test_the_products_come_only_on_request_and_only_from_this_shop_without_boutique_goods(): void
    {
        $this->shop('monthly');
        $mine = $this->product('وردة');
        $other = $this->shop;
        $this->shop('monthly');
        $theirs = $this->product('وردة غيري');
        $bq = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->product('بضاعة بوتيك', ['boutique_id' => $bq->id]);

        $this->get(route('admin.purchases.invoices'))->assertInertia(fn (Assert $p) => $p->missing('stockProducts'));

        $props = $this->partial('admin.purchases.invoices', 'Admin/Purchases/Invoices', 'stockProducts');
        $this->assertSame([(string) $theirs->id], array_column($props['stockProducts'], 'value'));
        $this->assertNotSame($other->id, $this->shop->id);
        $this->assertNotContains((string) $mine->id, array_column($props['stockProducts'], 'value'));
    }

    public function test_the_direct_order_is_tagged_in_the_orders_list_for_a_chosen_shop_only(): void
    {
        $this->shop('monthly');
        $p = $this->product('وردة');
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'ST-1', 'issued_at' => '2027-02-01',
            'items' => [['product_id' => $p->id, 'quantity' => 2, 'cost' => 5]],
        ])->assertSessionHasNoErrors();
        $plain = PurchaseOrder::create(['business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => 'PO-X', 'supplier_id' => $this->supplier->id,
            'supplier_name' => 'ورد', 'status' => 'مُرسل', 'items_subtotal' => 0, 'tax' => 0, 'total' => 0, 'payment_method' => 'آجل', 'ordered_at' => '2027-02-01']);
        $direct = PurchaseOrder::where('business_id', $this->shop->id)->where('origin', 'invoice')->firstOrFail();

        $this->get(route('admin.purchases.orders'))->assertOk()->assertInertia(fn (Assert $p) => $p
            ->where('directOrderIds', [$direct->id])->etc());
        $this->assertNotContains($plain->id, $this->get(route('admin.purchases.orders'))->inertiaProps('directOrderIds'));

        $this->shop(null);
        $this->get(route('admin.purchases.orders'))->assertOk()->assertInertia(fn (Assert $p) => $p->missing('directOrderIds'));
    }
}
