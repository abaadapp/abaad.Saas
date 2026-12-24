<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderItem;
use App\Models\PointTransaction;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * إلغاءُ بيعةٍ حُمِّلت قبل أن يُثبَّت تصحيحُها: يُسحب ما بقي من نقاطها لا ما كان.
 *
 * النسخةُ القديمة `$stale` هي ما يحمله طلبُ الحذف حين يسبقه تصحيحٌ إلى القفل: التصحيحُ ردّ نقاطَ ما نقص،
 * فلا تُسحب ثانيةً، ولا يقول السجلُّ مبلغًا لم يعد للبيعة.
 */
class ACancelAfterACorrectionTakesBackOnlyTheRemainingPointsTest extends TestCase
{
    use RefreshDatabase;

    private const BEFORE = 1000;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Product $rose;

    private Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-10-20 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر النقاط', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        foreach (['vat_enabled' => '0', 'loyalty_enabled' => '1', 'loyalty_earn_rate' => '5', 'loyalty_redeem_min' => '10', 'loyalty_redeem_points' => '100', 'loyalty_redeem_value' => '1', 'loyalty_redeem_max_pct' => '100'] as $key => $value) {
            Setting::create(['business_id' => $this->shop->id, 'key' => $key, 'value' => $value]);
        }
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cancel-points@abaadapp.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->rose = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 1, 'active' => true]);
        BranchStock::adjust($this->shop->id, $this->branch->id, $this->rose->id, 50);
        $this->customer = Customer::create(['business_id' => $this->shop->id, 'name' => 'سالم', 'phone' => '91230001', 'language' => 'ar']);
        $this->customer->forceFill(['points' => self::BEFORE])->save();
        $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function sell(array $more = []): Order
    {
        $this->postJson('/pos/checkout', $more + [
            'items' => [['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 5, 'price' => 10]], 'payment_method' => 'نقدي',
            'customer_id' => $this->customer->id, 'customer' => $this->customer->name, 'client_uuid' => uniqid('pts', true),
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function points(): int
    {
        return (int) $this->customer->fresh()->points;
    }

    private function correct(Order $order, int $quantity): void
    {
        OrderCorrection::setQuantity(Order::findOrFail($order->id), OrderItem::where('order_id', $order->id)->firstOrFail(), $quantity, 'رُدّت', 'refunded', 'نقدي');
    }

    /** المخزونُ والدفترُ كما كانا قبل البيع */
    private function assertNothingElseMoved(): void
    {
        $this->assertSame(50, (int) BranchStock::where('product_id', $this->rose->id)->where('branch_id', $this->branch->id)->value('quantity'));
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_points_a_correction_returned_are_not_taken_a_second_time(): void
    {
        $order = $this->sell();
        $earned = (int) $order->points_earned;
        $this->assertGreaterThan(0, $earned);
        $this->assertSame(self::BEFORE + $earned, $this->points());

        $stale = Order::findOrFail($order->id);
        $this->correct($order, 1);
        $left = (int) $order->fresh()->points_earned;
        $this->assertLessThan($earned, $left);

        OrderCorrection::cancel($stale, 'حذف البيعة');

        $this->assertSame(self::BEFORE, $this->points(), 'يعود الرصيدُ كما كان قبل البيعة');
        $this->assertSame($left, (int) PointTransaction::where('order_id', $order->id)->where('note', 'like', 'إلغاء فاتورة%')->value('points') * -1);
        $this->assertSame(0, (int) $order->fresh()->points_earned);
        $this->assertNothingElseMoved();
    }

    public function test_the_records_say_the_total_the_sale_had_when_it_was_cancelled(): void
    {
        $order = $this->sell();
        $stale = Order::findOrFail($order->id);
        $this->correct($order, 1);

        OrderCorrection::cancel($stale, 'حذف البيعة');

        $edit = OrderEdit::where('order_id', $order->id)->where('kind', OrderEdit::CANCEL)->firstOrFail();
        $this->assertSame(10.0, (float) $edit->order_total_before);
        $this->assertSame(10.0, (float) $edit->order_total_after);
        $said = (string) ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', 'أُلغي الطلب%')->value('description');
        $this->assertStringContainsString('بقيمة 10 ', $said);
    }

    public function test_redeemed_points_return_once_when_a_correction_returned_some_of_them(): void
    {
        $order = $this->sell(['redeem_points' => 1000, 'redeem_discount' => 10]);
        $this->assertSame(1000, (int) $order->redeemed_points);
        $stale = Order::findOrFail($order->id);
        $this->correct($order, 1);

        OrderCorrection::cancel($stale, 'حذف البيعة');

        $this->assertSame(self::BEFORE, $this->points());
        $this->assertNothingElseMoved();
    }

    public function test_points_already_spent_never_take_the_balance_below_zero(): void
    {
        $order = $this->sell();
        $stale = Order::findOrFail($order->id);
        $this->correct($order, 1);
        $left = (int) $order->fresh()->points_earned;
        $this->customer->fresh()->forceFill(['points' => $left - 1])->save();

        OrderCorrection::cancel($stale, 'حذف البيعة');

        $this->assertSame(0, $this->points());
        $this->assertNothingElseMoved();
    }

    public function test_a_sale_that_earned_nothing_writes_no_points(): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'loyalty_enabled')->update(['value' => '0']);
        $order = $this->sell();
        $stale = Order::findOrFail($order->id);
        $this->correct($order, 1);

        OrderCorrection::cancel($stale, 'حذف البيعة');

        $this->assertSame(self::BEFORE, $this->points());
        $this->assertSame(0, PointTransaction::where('order_id', $order->id)->count());
        $this->assertNothingElseMoved();
    }

    public function test_a_cancel_with_no_correction_before_it_is_as_it_was(): void
    {
        $order = $this->sell();

        OrderCorrection::cancel($order, 'حذف البيعة');
        OrderCorrection::cancel(Order::findOrFail($order->id), 'مرّةً ثانية');

        $this->assertSame(self::BEFORE, $this->points());
        $this->assertSame(1, OrderEdit::where('order_id', $order->id)->where('kind', OrderEdit::CANCEL)->count());
        $this->assertNothingElseMoved();
    }
}
