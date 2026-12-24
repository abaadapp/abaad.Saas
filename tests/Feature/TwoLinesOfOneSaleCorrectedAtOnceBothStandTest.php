<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use RuntimeException;
use Tests\TestCase;

/**
 * تصحيحان لبندين من فاتورةٍ واحدة في اللحظة نفسها: يقعان معًا.
 *
 * الثاني حمل الفاتورة قبل أن يُثبَّت الأوّل، فكانت ضريبتُه القديمة تُقابَل ببنودٍ جديدة فيُرفض بـ«تغيّر إعداد الضريبة»
 * ولم يتغيّر. والرفضُ الحقيقيّ — إعدادٌ تغيّر بعد البيع — يبقى كما كان.
 */
class TwoLinesOfOneSaleCorrectedAtOnceBothStandTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Order $order;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-20 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر البندين', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        foreach (['vat_enabled' => '1', 'vat_rate' => '5'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        $branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'two-lines@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);

        $items = [];
        foreach (['وردة', 'مزهرية'] as $name) {
            $p = Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 10, 'cost' => 4, 'quantity' => 10, 'alert_qty' => 1, 'active' => true]);
            BranchStock::adjust($this->shop->id, $branch->id, $p->id, 10);
            $items[] = ['id' => $p->id, 'name' => $name, 'qty' => 5, 'price' => 10];
        }
        $this->actingAs($owner)->withSession(['current_branch' => $branch->id])
            ->postJson('/pos/checkout', ['items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => uniqid('two', true)])->assertOk();
        $this->order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_the_second_correction_stands_though_it_loaded_the_order_before_the_first_was_written(): void
    {
        [$rose, $vase] = OrderItem::where('order_id', $this->order->id)->orderBy('id')->get()->all();
        $stale = Order::findOrFail($this->order->id);

        OrderCorrection::setQuantity(Order::findOrFail($this->order->id), $rose, 3, 'التصحيحُ الأوّل');
        OrderCorrection::setQuantity($stale, $vase, 2, 'التصحيحُ الثاني');

        $this->assertSame([3, 2], OrderItem::where('order_id', $this->order->id)->orderBy('id')->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $order = $this->order->fresh();
        $this->assertSame(2.5, round((float) $order->tax, 3));
        $this->assertSame(52.5, round((float) $order->total, 3));
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_a_tax_setting_changed_after_the_sale_is_still_refused(): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_rate')->update(['value' => '10']);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('تغيّر إعداد الضريبة');
        OrderCorrection::setQuantity($this->order, OrderItem::where('order_id', $this->order->id)->firstOrFail(), 3, 'تصحيح');
    }
}
