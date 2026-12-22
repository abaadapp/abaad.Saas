<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\CustomOrderTemplate;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemComponent;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomArrangement;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * موادُّ الطلب المخصَّص: تكلفتُها تُقرأ بعد قفل رفوفها، ولا يغيّرها تصحيحُ فاتورتها.
 *
 * تكلفةُ المادّة تُلتقط في `CustomArrangement::components` عند التسعير (لقطةُ `order_item_components` وأساسُ تكلفة البند)،
 * وقبل القفل — فاستلامٌ يقع بينهما يترك لقطةً بالبطاقة القديمة. و`SaleLines::recost` تُعيد قراءتها بعد القفل.
 * ومادّةُ بوتيكٍ لا تدخل طلبًا مخصَّصًا (`BoutiqueDues::price`) — يُردّ الطلبُ ولا يُكتب شيء.
 */
class ACustomOrderReadsItsMaterialCostUnderTheShelfLockTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $cashier;

    private Product $rose;

    private Product $plain;

    private CustomOrderTemplate $template;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->setLocale('ar');
        $this->shop = Business::create(['name' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => 'vat_enabled'], ['value' => '0']);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الخوض']);
        $this->cashier = User::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'c@abaadapp.om', 'password' => bcrypt('password12345'), 'role' => 'admin', 'status' => 'نشط']);
        $this->rose = Product::create(['business_id' => $this->shop->id, 'name' => 'ورد أحمر', 'sku' => 'ROSE-RED', 'price' => 2, 'cost' => 0.5, 'quantity' => 50, 'active' => true]);
        $this->plain = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة جاهزة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'active' => true]);
        $this->template = CustomOrderTemplate::ensureDefault($this->shop->id);
    }

    private function sell(array $components)
    {
        return $this->actingAs($this->cashier)->postJson('/pos/checkout', [
            'items' => [[
                'name' => 'طلب مخصص', 'qty' => 1, 'addons' => [],
                'custom' => ['template_id' => $this->template->id, 'mode' => CustomArrangement::MODE_BUDGET, 'price' => 25, 'base_value' => null, 'fields' => [], 'components' => $components],
            ]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('c', true),
        ]);
    }

    /** يُودَع الاستلامُ في اللحظة التي تسبق قفلَ الرفوف مباشرةً */
    private function receiptLandsBeforeTheLock(float $cost): \Closure
    {
        $fired = false;
        $id = $this->rose->id;
        DB::beforeExecuting(function ($sql) use (&$fired, $id, $cost) {
            $sql = strtolower($sql);
            if (! $fired && DB::transactionLevel() > 0 && str_starts_with($sql, 'select "id" from "products"') && str_contains($sql, 'order by "id"')) {
                $fired = true;
                DB::table('products')->where('id', $id)->update(['cost' => $cost]);
            }
        });

        return function () use (&$fired) {
            return $fired;
        };
    }

    public function test_material_costs_are_read_after_the_lock(): void
    {
        $fired = $this->receiptLandsBeforeTheLock(0.8);

        $this->sell([['product_id' => $this->rose->id, 'quantity' => 2, 'restockable' => false]])->assertOk();

        $this->assertTrue($fired(), 'لم يقع الاستلامُ المحاكى قبل القفل');
        $this->assertEqualsWithDelta(1.6, (float) OrderItem::sole()->cost, 0.0005, 'تكلفةُ البند بالبطاقة القديمة');
        $c = OrderItemComponent::sole();
        $this->assertEqualsWithDelta(0.8, (float) $c->unit_cost, 0.0005, 'لقطةُ المادّة بالبطاقة القديمة');
        $this->assertEqualsWithDelta(1.6, (float) $c->total_cost, 0.0005);
        $this->assertEqualsWithDelta(1.6, Ledger::balance($this->shop->id, 'cogs'), 0.0005, 'تكلفةُ المبيعات = لقطةُ البند');
        $this->assertSame(48, (int) $this->rose->fresh()->quantity);
    }

    public function test_a_custom_order_without_a_receipt_is_what_it_was(): void
    {
        $this->sell([['product_id' => $this->rose->id, 'quantity' => 2, 'restockable' => false]])->assertOk();

        $this->assertEqualsWithDelta(1.0, (float) OrderItem::sole()->cost, 0.0005);
        $this->assertEqualsWithDelta(0.5, (float) OrderItemComponent::sole()->unit_cost, 0.0005);
        $this->assertEqualsWithDelta(1.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005);
    }

    public function test_a_boutique_piece_cannot_enter_a_custom_order_and_nothing_is_written(): void
    {
        $lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true]);
        $silver = Product::create(['business_id' => $this->shop->id, 'name' => 'قطعة فضّة', 'price' => 7, 'cost' => 3, 'quantity' => 10, 'active' => true, 'boutique_id' => $lama->id]);
        $entries = JournalEntry::count();

        $this->sell([['product_id' => $silver->id, 'quantity' => 1, 'restockable' => false]])->assertStatus(422);

        $this->assertSame([0, 0, $entries, 10], [Order::count(), OrderItem::count(), JournalEntry::count(), (int) $silver->fresh()->quantity]);
    }

    public function test_correcting_the_invoice_leaves_the_untouched_custom_line_alone(): void
    {
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        $this->sell([['product_id' => $this->rose->id, 'quantity' => 2, 'restockable' => false]])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $custom = OrderItem::where('order_id', $order->id)->sole();
        $before = [(float) $custom->cost, (float) $custom->price, (float) $custom->total, $custom->components()->get(['unit_cost', 'total_cost', 'quantity'])->toArray()];

        // استلامٌ بعد البيع، ثمّ بندٌ يُضاف بالتصحيح بقراءةٍ بعد القفل
        $this->rose->update(['cost' => 0.9]);
        $fired = $this->receiptLandsBeforeTheLock(0.9);
        OrderCorrection::addLine($order, ['product_id' => $this->plain->id, 'qty' => 1], 'زاد باقة', OrderCorrection::SETTLE_COLLECTED, 'نقدي');

        $custom = $custom->fresh();
        $this->assertSame($before, [(float) $custom->cost, (float) $custom->price, (float) $custom->total, $custom->components()->get(['unit_cost', 'total_cost', 'quantity'])->toArray()], 'تصحيحُ الفاتورة غيّر بندًا لم يُمسّ');
        $this->assertEqualsWithDelta(1.0, (float) $custom->cost, 0.0005);
        $added = OrderItem::where('order_id', $order->id)->where('product_id', $this->plain->id)->sole();
        $this->assertEqualsWithDelta(4.0, (float) $added->cost, 0.0005, 'البندُ المضاف يُقرأ بطاقتُه الحاليّة');
    }
}
