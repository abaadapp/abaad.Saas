<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\User;
use App\Support\Books;
use App\Support\Demo;
use App\Support\Ledger;
use App\Support\OrderStatus;
use App\Support\SalesChannel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * منتقي الفترة في لوحة التحكم (قرار المالك 2026-12-08).
 *
 *   - بطاقاتُ النشاط (المبيعات، عددُ الطلبات، المتوسّط) والرسمان تتبع الفترة؛ والافتراضيُّ «هذا الشهر».
 *   - بطاقاتُ الأرصدة («مستحقات العملاء»، «عدد العملاء»، المخزون) لا تتبعها ولا تُصفَّر — وتُوسم «رصيد حالي».
 *   - ولا «اليوم» ثابتًا بعدُ (قرار المالك 2026-12-09): المبيعاتُ والمقبوضاتُ بطاقةٌ واحدةٌ لكلٍّ
 *     تتبع الفترة باسمها — «مبيعات اليوم» لليوم و«مبيعات الشهر» للشهر — ولا بطاقتان برقمٍ واحد.
 *   - والفترةُ تُرسل مع اللوحة (`period`) بحدّ انتقالها — ولا يُقرأ متجرٌ آخر.
 */
class TheDashboardActivityFollowsItsPeriodAndBalancesStayTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2026-12-08 10:00:00', 'Asia/Muscat'));
        app()->setLocale('ar');
        [$this->shop, $this->owner, $this->branch] = $this->open('ورود', 'o@dash.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array{0: Business, 1: User, 2: Branch} */
    private function open(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'مسقط']);
        Ledger::seedChart($shop->id);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'صاحب '.$name, 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, $branch];
    }

    private function order(float $total, string $at, ?Business $shop = null, string $payment = 'مدفوع'): Order
    {
        $shop ??= $this->shop;
        $branch = Branch::where('business_id', $shop->id)->first();
        $order = Order::create([
            'business_id' => $shop->id, 'number' => 'D-'.uniqid(), 'customer_name' => 'ليلى', 'employee_name' => 'س',
            'branch_id' => $branch->id, 'branch' => $branch->name, 'channel' => SalesChannel::POS,
            'payment_method' => 'نقدي', 'payment_status' => $payment, 'subtotal' => $total, 'discount' => 0, 'tax' => 0,
            'delivery_fee' => 0, 'total' => $total, 'is_held' => false, 'ordered_at' => $at, 'status' => OrderStatus::PENDING,
        ]);
        Books::recordSale($order);

        return $order;
    }

    /** @return array<string, array<string, mixed>> البطاقاتُ باسمها */
    private function cards(array $q = []): array
    {
        $props = $this->actingAs($this->owner)->get(route('admin.dashboard', $q))->assertOk()->viewData('page')['props'];

        return collect($props['stats'])->keyBy('label')->all() + ['__period' => $props['period'], '__chart' => $props['salesSeries']];
    }

    public function test_activity_cards_follow_the_period_and_balances_do_not(): void
    {
        $this->order(10, '2026-12-08 09:00:00');   // اليوم
        $this->order(20, '2026-12-07 09:00:00');   // أمس
        $this->order(40, '2026-11-15 09:00:00');   // الشهر السابق
        $this->order(80, '2025-05-01 09:00:00');   // السنة السابقة
        $this->order(500, '2027-01-03 09:00:00');  // الشهر القادم (مسبقًا)
        Customer::create(['business_id' => $this->shop->id, 'name' => 'زبون', 'phone' => '91234567']);

        $month = $this->cards();
        $this->assertSame('month', $month['__period']['range'], 'الافتراضيُّ «هذا الشهر»');
        $this->assertSame('2027-01-01T00:00:00+04:00', $month['__period']['next_boundary']);
        $this->assertSame('2', $month['عدد الطلبات']['value'], 'الشهرُ القادم دخل هذا الشهر');
        $this->assertArrayHasKey('مبيعات الشهر', $month);

        $this->assertArrayNotHasKey('مبيعات اليوم', $month, 'اليومُ لا يبقى ثابتًا بين أرقام الشهر');

        $today = $this->cards(['range' => 'today']);
        $this->assertSame('1', $today['عدد الطلبات']['value']);
        $this->assertArrayHasKey('مبيعات اليوم', $today);
        $this->assertArrayNotHasKey('مبيعات الفترة', $today, 'بطاقتان برقم اليوم نفسِه');
        $this->assertArrayHasKey('مقبوضات اليوم', $today);
        $this->assertArrayHasKey('مبيعات السنة', $this->cards(['range' => 'year']));
        $this->assertArrayHasKey('مبيعات الشهر السابق', $this->cards(['period' => 'previous_month']));

        $this->assertSame('1', $this->cards(['period' => 'previous_month'])['عدد الطلبات']['value']);
        $this->assertSame('1', $this->cards(['period' => 'previous_year'])['عدد الطلبات']['value']);
        $this->assertSame('5', $this->cards(['period' => 'all'])['عدد الطلبات']['value']);

        // والأرصدةُ واحدةٌ في كلّ فترة، وموسومة
        foreach ([[], ['range' => 'today'], ['period' => 'previous_year'], ['period' => 'all']] as $q) {
            $c = $this->cards($q);
            $this->assertSame('1', $c['عدد العملاء']['value'], 'رصيدُ العملاء تغيّر بالفترة');
            $this->assertStringContainsString('رصيد حالي', $c['عدد العملاء']['hint']);
            $this->assertStringContainsString('رصيد حالي', $c['منتجات منخفضة المخزون']['hint']);
            $this->assertStringContainsString('رصيد حالي', $c['مستحقات العملاء']['hint']);
            // بطاقةُ مبيعاتٍ واحدة ومقبوضاتٍ واحدة في كلّ فترة — بمفتاحٍ ثابتٍ لا يتبع العنوان
            $keys = collect($c)->except(['__period', '__chart'])->pluck('key')->all();
            $this->assertSame(1, collect($keys)->filter(fn ($k) => $k === 'sales')->count());
            $this->assertSame(1, collect($keys)->filter(fn ($k) => $k === 'receipts')->count());
        }

        // والرسمُ يتبع الفترة: «هذه السنة» أشهرُها، و«هذا الشهر» أيّامُه
        $this->assertCount(12, $this->cards(['range' => 'year'])['__chart']['labels']);
        $this->assertSame('day', $month['__chart']['unit']);
    }

    /**
     * أرقامُ المبيعات والمقبوضات نفسُها تتبع الفترة — لا عناوينُها وحدها (قرار المالك 2026-12-09).
     *
     * يومٌ بعشرة، وأمسِ بعشرين، والشهرُ السابق بأربعين: «اليوم» عشرة، و«الشهر»
     * ثلاثون، و«السنة» سبعون، و«الشهر السابق» أربعون — والمقارنةُ تقول بماذا قورنت.
     */
    public function test_sales_and_receipts_values_follow_the_period_and_say_what_they_compare_with(): void
    {
        $this->order(10, '2026-12-08 09:00:00');
        $this->order(20, '2026-12-07 09:00:00');
        $this->order(40, '2026-11-15 09:00:00');

        $value = fn (array $q, string $label) => $this->cards($q)[$label]['value'];

        $this->assertSame(Demo::money(10), $value(['range' => 'today'], 'مبيعات اليوم'));
        $this->assertSame(Demo::money(30), $value([], 'مبيعات الشهر'));
        $this->assertSame(Demo::money(70), $value(['range' => 'year'], 'مبيعات السنة'));
        $this->assertSame(Demo::money(40), $value(['period' => 'previous_month'], 'مبيعات الشهر السابق'));
        $this->assertSame(Demo::money(20), $value(['period' => 'yesterday'], 'مبيعات أمس'));

        // المقبوضاتُ للفترة نفسِها: بيعٌ مدفوعٌ نقدًا مالٌ وصل يومَه
        $this->assertSame(Demo::money(10), $value(['range' => 'today'], 'مقبوضات اليوم'));
        $this->assertSame(Demo::money(30), $value([], 'مقبوضات الشهر'));
        $this->assertSame(Demo::money(70), $value(['range' => 'year'], 'مقبوضات السنة'));

        // والمقارنةُ باسم سابقتها، و«كل الفترات» بلا مقارنة
        $this->assertSame('مقارنة بأمس', $this->cards(['range' => 'today'])['مبيعات اليوم']['versus']);
        $this->assertSame('مقارنة بالشهر السابق', $this->cards()['مبيعات الشهر']['versus']);
        $this->assertSame('مقارنة بالشهر السابق', $this->cards()['مقبوضات الشهر']['versus']);
        $this->assertArrayNotHasKey('versus', $this->cards(['period' => 'all'])['مبيعات كل الفترات']);
        $this->assertStringContainsString('2026-10-01', $this->cards(['period' => 'month', 'month' => '2026-11'])['مبيعات الفترة']['versus']);
    }

    /** «أداء الموظفين» بطاقةُ نشاط: ما حقّقه كلٌّ في فترة اللوحة — لا الشهرُ الجاري دائمًا */
    public function test_the_staff_performance_card_follows_the_period(): void
    {
        foreach ([[10, '2026-12-08 09:00:00'], [20, '2026-11-15 09:00:00'], [80, '2025-05-01 09:00:00']] as [$total, $at]) {
            $this->order($total, $at)->forceFill(['user_id' => $this->owner->id])->save();
        }
        $achieved = fn (array $q) => collect($this->actingAs($this->owner)->get(route('admin.dashboard', $q))->assertOk()
            ->viewData('page')['props']['topEmployees'])->firstWhere('id', $this->owner->id)['achieved'];

        $this->assertEquals(10.0, $achieved([]), 'الافتراضيُّ هذا الشهر');
        $this->assertEquals(20.0, $achieved(['period' => 'previous_month']));
        $this->assertEquals(80.0, $achieved(['period' => 'previous_year']));
        $this->assertEquals(110.0, $achieved(['period' => 'all']));
        $this->assertEquals(10.0, $achieved(['range' => 'today']));
    }

    public function test_another_shop_is_never_read(): void
    {
        [$other] = $this->open('غريب', 'x@dash.om');
        $this->order(10, '2026-12-08 09:00:00');
        $this->order(999, '2026-12-08 09:00:00', $other);

        foreach ([[], ['range' => 'today'], ['period' => 'all']] as $q) {
            $this->assertSame('1', $this->cards($q)['عدد الطلبات']['value']);
        }
    }

    public function test_a_custom_historical_period_stays_fixed_and_does_not_poll(): void
    {
        $p = $this->cards(['period' => 'custom', 'from' => '2026-11-01', 'to' => '2026-11-30'])['__period'];
        $this->assertNull($p['next_boundary']);
        $this->assertFalse($p['live']);
    }
}
