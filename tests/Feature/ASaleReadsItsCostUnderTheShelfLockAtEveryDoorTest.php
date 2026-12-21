<?php

namespace Tests\Feature;

use App\Models\Addon;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use App\Support\SaleLines;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\RibbonShopAtCheckout;
use Tests\TestCase;

/**
 * ═══ كلُّ بابٍ يلتقط تكلفةً يقرؤها بعد قفل الرفّ ═══
 *
 * الصندوقُ وطلبُ الموقع وبندٌ يُضاف إلى فاتورةٍ بالتصحيح تُسعّر ثمّ تقفل الرفوف
 * (`SaleLines::priceItems` ثمّ `lockShelves`). استلامٌ يُودَع بين الاثنين يعيد تسعيرَ البطاقة،
 * فلو بقيت اللقطةُ بالقديمة اختلّ حسابُ المخزون (انظر `ASaleReadsItsCostUnderTheShelfLockTest`).
 *
 * والمحاكاةُ بلا سباقٍ ولا مفاتيحَ في الإنتاج: مستمعُ استعلاماتٍ في الاختبار يغيّر البطاقةَ
 * بعد آخر قراءةٍ للتسعير (`recipe_items`) وقبل القفل — داخل المعاملة وحدَها، فلا يُصيب تسعيرَ
 * ما قبل المعاملة (عرضُ الموقع). فالتكلفةُ المكتوبةُ هي الجديدة، وما سواها لا يتغيّر.
 */
class ASaleReadsItsCostUnderTheShelfLockAtEveryDoorTest extends TestCase
{
    use RefreshDatabase;
    use RibbonShopAtCheckout;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        $this->openRibbon();
        $this->settings(['store_max_days' => '7']);
    }

    /** استلامٌ «يقع» بعد قراءة التسعير داخل المعاملة وقبل قفل الرفّ */
    private function receiptLandsAfterPricing(float $newCost): \Closure
    {
        $fired = false;
        $id = $this->rose->id;
        DB::listen(function ($q) use (&$fired, $id, $newCost) {
            if (! $fired && DB::transactionLevel() > 0 && str_contains(strtolower($q->sql), 'from "recipe_items"')) {
                $fired = true;
                DB::table('products')->where('id', $id)->update(['cost' => $newCost]);
            }
        });

        return function () use (&$fired) {
            return $fired;
        };
    }

    public function test_the_till_writes_the_cost_read_after_the_lock(): void
    {
        $fired = $this->receiptLandsAfterPricing(12.0);

        $this->actingAs($this->owner)->postJson('/pos/checkout', [
            'items' => [['id' => $this->rose->id, 'name' => 'باقة ورد', 'qty' => 2, 'price' => 20]], 'payment_method' => 'نقدي',
        ])->assertOk();

        $this->assertTrue($fired(), 'لم يقع الاستلامُ المحاكى داخل المعاملة');
        $item = OrderItem::sole();
        $this->assertEqualsWithDelta(12.0, (float) $item->cost, 0.0005, 'الصندوقُ كتب لقطةً بالبطاقة القديمة');
        $this->assertEqualsWithDelta(24.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005, 'تكلفةُ المبيعات = لقطةُ البند × الكمّيّة');
    }

    public function test_a_website_order_writes_the_cost_read_after_the_lock(): void
    {
        $fired = $this->receiptLandsAfterPricing(12.0);

        $this->checkout()->assertOk();

        $this->assertTrue($fired(), 'لم يقع الاستلامُ المحاكى داخل المعاملة');
        $this->assertEqualsWithDelta(12.0, (float) OrderItem::sole()->cost, 0.0005, 'طلبُ الموقع كتب لقطةً بالبطاقة القديمة');
        $this->assertEqualsWithDelta(12.0, Ledger::balance($this->shop->id, 'cogs'), 0.0005);
    }

    public function test_a_line_added_by_correction_writes_the_cost_read_after_the_lock(): void
    {
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        $this->actingAs($this->owner)->postJson('/pos/checkout', [
            'items' => [['id' => $this->rose->id, 'name' => 'باقة ورد', 'qty' => 1, 'price' => 20]], 'payment_method' => 'نقدي',
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        $fired = $this->receiptLandsAfterPricing(12.0);
        OrderCorrection::addLine($order, ['product_id' => $this->rose->id, 'qty' => 1], 'زاد باقة', OrderCorrection::SETTLE_COLLECTED, 'نقدي');

        $this->assertTrue($fired(), 'لم يقع الاستلامُ المحاكى داخل المعاملة');
        $added = OrderItem::where('order_id', $order->id)->orderByDesc('id')->firstOrFail();
        $this->assertEqualsWithDelta(12.0, (float) $added->cost, 0.0005, 'بندُ التصحيح كتب لقطةً بالبطاقة القديمة');
        // والبندُ الأوّل لقطتُه تاريخيّةٌ لا تُمسّ
        $this->assertEqualsWithDelta(8.0, (float) OrderItem::where('order_id', $order->id)->orderBy('id')->firstOrFail()->cost, 0.0005);
    }

    /** تغيّرُ البطاقة بعد تحميل النموذج وقبل القفل: ما يكتبه البيعُ لقطةٌ بالجديد */
    public function test_a_card_changed_after_pricing_and_before_the_lock_is_read_again_after_the_lock(): void
    {
        $p = $this->rose;
        $p->update(['cost' => 3.0]);
        $sale = new SaleLines((int) $this->shop->id);

        DB::transaction(function () use ($sale, $p) {
            $lines = $sale->priceItems([['id' => $p->id, 'name' => $p->name, 'qty' => 2]], SaleLines::POS);
            $this->assertEqualsWithDelta(3.0, $lines[0]['cost'], 0.0001, 'قُرئت البطاقةُ عند التسعير');

            // استلامٌ أُودع بين القراءة والقفل
            DB::table('products')->where('id', $p->id)->update(['cost' => 4.5]);

            $locked = $sale->lockShelves($lines, SaleLines::POS);
            $this->assertEqualsWithDelta(4.5, $locked[0]['cost'], 0.0001, 'لم تُعَد قراءةُ التكلفة بعد القفل');
            $this->assertEqualsWithDelta((float) $lines[0]['price'], (float) $locked[0]['price'], 0.0001, 'السعرُ لا يُمسّ');
            $this->assertSame($lines[0]['qty'], $locked[0]['qty']);
        });
    }

    /** وصفةٌ وإضافةٌ مرتبطةٌ بصنف وإضافةٌ مستقلّة: كلُّها تُقرأ ثانيةً وتطابق تسعيرًا جديدًا */
    public function test_recipe_and_addon_costs_after_the_lock_equal_a_fresh_pricing(): void
    {
        $bouquet = Product::create(['business_id' => $this->shop->id, 'name' => 'باقة', 'price' => 9, 'cost' => 0.0, 'quantity' => 5, 'alert_qty' => 0, 'active' => true]);
        $flower = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 9, 'cost' => 1.0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true]);
        $choco = Product::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 9, 'cost' => 2.0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true]);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $bouquet->id, 'component_product_id' => $flower->id, 'quantity' => 3, 'sort_order' => 1]);
        $addon = Addon::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 1.0, 'inventory_product_id' => $choco->id, 'active' => true]);
        $items = [
            ['id' => $bouquet->id, 'name' => 'باقة', 'qty' => 1, 'addons' => [['addon_id' => $addon->id, 'qty' => 2]]],
            ['name' => 'شوكولاتة', 'addon_id' => $addon->id, 'qty' => 1],
        ];
        $sale = new SaleLines((int) $this->shop->id);

        DB::transaction(function () use ($sale, $items, $flower, $choco) {
            $lines = $sale->priceItems($items, SaleLines::POS);
            DB::table('products')->where('id', $flower->id)->update(['cost' => 1.4]);
            DB::table('products')->where('id', $choco->id)->update(['cost' => 2.5]);

            $locked = $sale->lockShelves($lines, SaleLines::POS);
            $fresh = $sale->priceItems($items, SaleLines::POS);

            foreach ($fresh as $i => $l) {
                $this->assertEqualsWithDelta((float) $l['cost'], (float) $locked[$i]['cost'], 0.0001, "بندٌ $i");
                foreach ($l['addons'] as $k => $a) {
                    $this->assertEqualsWithDelta((float) $a['cost'], (float) $locked[$i]['addons'][$k]['cost'], 0.0001, "إضافةُ البند $i");
                }
            }
            $this->assertEqualsWithDelta(4.2, (float) $locked[0]['cost'], 0.0001, 'وصفة: 3 × 1.4');
            $this->assertEqualsWithDelta(2.5, (float) $locked[0]['addons'][0]['cost'], 0.0001, 'تكلفةُ الإضافة الواحدة بالبطاقة الجديدة');
        });
    }

    /** الصنفُ غير المتتبَّع ببطاقةٍ صفريّة يبقى بلا تكلفة */
    public function test_a_zero_cost_card_stays_zero_after_the_lock(): void
    {
        $free = Product::create(['business_id' => $this->shop->id, 'name' => 'بلا تكلفة', 'price' => 9, 'cost' => 0.0, 'quantity' => 5, 'alert_qty' => 0, 'active' => true]);
        $sale = new SaleLines((int) $this->shop->id);

        DB::transaction(function () use ($sale, $free) {
            $lines = $sale->priceItems([['id' => $free->id, 'name' => $free->name, 'qty' => 1]], SaleLines::POS);
            $locked = $sale->lockShelves($lines, SaleLines::POS);
            $this->assertSame(0.0, (float) $locked[0]['cost']);
        });
    }
}
