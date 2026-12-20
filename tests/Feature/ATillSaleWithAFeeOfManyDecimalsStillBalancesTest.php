<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * رسوم التوصيل بأكثر من ثلاث خانات لا تُسقط البيعة.
 *
 * كان المجموع يُحسب من الرسوم الخام (1.2345) بينما يُخزَّنها الطلب بثلاث
 * خانات (1.235) ويبني القيد إيراده من المخزَّن — فيختلف المدين عن الدائن
 * بيسة ويرمي `JournalEntry::post` خطأ 500 ولا يُكتب شيء.
 */
class ATillSaleWithAFeeOfManyDecimalsStillBalancesTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::create(['name' => 'متجري', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        Currency::create([
            'business_id' => $this->business->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        $this->owner = User::create([
            'business_id' => $this->business->id, 'name' => 'صاحب النشاط', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->product = Product::create([
            'business_id' => $this->business->id, 'name' => 'باقة ورد',
            'price' => 2.5, 'cost' => 1, 'quantity' => 50, 'alert_qty' => 2, 'active' => true,
        ]);
        $this->activatePosDevice($this->business->id);
    }

    private function sell(string $fee)
    {
        return $this->actingAs($this->owner)->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => $this->product->name, 'qty' => 1]],
            'payment_method' => 'نقدي',
            'delivery_fee' => $fee,
        ]);
    }

    public function test_a_fee_of_four_decimals_sells_and_the_entry_balances(): void
    {
        $this->sell('1.2345')->assertOk();

        $order = Order::where('business_id', $this->business->id)->latest('id')->first();
        $this->assertNotNull($order);
        $this->assertSame('1.235', (string) $order->delivery_fee);
        $this->assertSame('3.735', (string) $order->total, 'المجموع = 2.500 + الرسوم المقرَّبة 1.235');

        $entries = JournalEntry::where('business_id', $this->business->id)->get();
        $this->assertNotEmpty($entries);
        foreach ($entries as $entry) {
            $this->assertEqualsWithDelta(
                (float) $entry->lines()->sum('debit'), (float) $entry->lines()->sum('credit'), 0.00001,
            );
        }
        $this->assertTrue(
            $entries->contains(fn ($e) => abs((float) $e->lines()->sum('debit') - 3.735) < 0.00001),
            'قيد البيع بالمجموع 3.735',
        );
    }

    public function test_a_fee_of_three_decimals_is_unchanged(): void
    {
        $this->sell('1.234')->assertOk();

        $order = Order::where('business_id', $this->business->id)->latest('id')->first();
        $this->assertSame('1.234', (string) $order->delivery_fee);
        $this->assertSame('3.734', (string) $order->total);
    }
}
