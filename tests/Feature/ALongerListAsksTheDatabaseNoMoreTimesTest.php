<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemAddon;
use App\Models\Product;
use App\Models\User;
use App\Support\DocumentPaper;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * قائمةٌ أطول لا تسأل القاعدةَ مرّاتٍ أكثر.
 *
 * ورقةُ الفاتورة كانت تسأل عن إضافات كلّ بندٍ على حدة: سؤالٌ لكلّ بند، يكبر
 * مع الفاتورة. والحارسُ يعدّ الأسئلة لا الزمن: ما يُسأل لبندين يُسأل لعشرين،
 * لا أكثر — والمرسومُ هو هو.
 */
class ALongerListAsksTheDatabaseNoMoreTimesTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');

        $this->shop = Business::create([
            'name' => 'ورود القائمة', 'type' => 'محل ورود', 'status' => 'نشط',
        ]);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@list.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);
    }

    public function test_a_sale_paper_reads_its_add_ons_once_however_many_items_it_has(): void
    {
        $two = $this->order(2);
        $twenty = $this->order(20);

        $this->assertSame(1, $this->asked('order_item_addons', fn () => DocumentPaper::forSale($two)));
        $this->assertSame(1, $this->asked('order_item_addons', fn () => DocumentPaper::forSale($twenty)));
    }

    public function test_a_delivery_paper_reads_its_add_ons_once_however_many_items_it_has(): void
    {
        $twenty = $this->order(20);

        $this->assertSame(1, $this->asked('order_item_addons', fn () => DocumentPaper::forDelivery($twenty)));
    }

    public function test_the_paper_draws_the_same_add_ons_it_drew_one_item_at_a_time(): void
    {
        $order = $this->order(6);

        $paper = DocumentPaper::forSale($order);

        $this->assertCount(6, $paper['items']);
        foreach ($paper['items'] as $i => $item) {
            $this->assertSame('شوكولاتة '.$i, $item['addons']['rows'][0]['name']);
            $this->assertCount(1, $item['addons']['rows']);
        }

        // وطلبٌ حُمّلت إضافاتُه قبل الرسم لا يُسأل عنه ثانيةً
        $loaded = Order::with('items.addons')->findOrFail($order->id);
        $this->assertSame(0, $this->asked('order_item_addons', fn () => DocumentPaper::forSale($loaded)));
        $this->assertSame($paper['items'], DocumentPaper::forSale($loaded)['items']);
    }

    /* ============================== أدوات ============================== */

    /** كم مرّةً سُئل جدولٌ في أثناء عمل */
    private function asked(string $table, callable $work): int
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $work();
        $log = DB::getQueryLog();
        DB::disableQueryLog();

        return count(array_filter($log, fn (array $q) => (bool) preg_match('/from\s+["`]?'.$table.'["`]?(\s|$)/i', $q['query'])));
    }

    private function order(int $items): Order
    {
        $product = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة ورد', 'price' => 25, 'cost' => 10, 'quantity' => 400, 'alert_qty' => 1]);
        $addon = Addon::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 3.5, 'active' => true]);

        $order = Order::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => 'INV-'.uniqid(),
            'status' => OrderStatus::CONFIRMED, 'is_held' => false, 'payment_method' => 'نقدي', 'payment_status' => 'مدفوع',
            'subtotal' => 28.5 * $items, 'total' => 28.5 * $items, 'ordered_at' => now(), 'fulfillment_type' => 'delivery',
            'recipient_name' => 'مريم', 'delivery_address' => 'الخوير',
        ]);

        for ($i = 0; $i < $items; $i++) {
            $item = OrderItem::create([
                'order_id' => $order->id, 'product_id' => $product->id, 'name' => 'باقة ورد '.$i,
                'price' => 25, 'cost' => 10, 'quantity' => 1, 'total' => 28.5, 'addons_total' => 3.5,
            ]);
            OrderItemAddon::create(['order_item_id' => $item->id, 'addon_id' => $addon->id, 'name' => 'شوكولاتة '.$i, 'unit_price' => 3.5, 'quantity' => 1, 'total' => 3.5]);
        }

        return Order::findOrFail($order->id);
    }
}
