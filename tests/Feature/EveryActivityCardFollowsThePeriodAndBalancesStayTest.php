<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\PointTransaction;
use App\Models\PurchaseOrder;
use App\Models\Review;
use App\Models\Supplier;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * منتقي الفترة الموحَّد — المرحلة الثانية (قرار المالك 2026-12-09).
 *
 *   - بطاقةُ النشاط تتبع الفترة: «عملاء جدد»، «التقييمات»، «إجمالي الأوامر»/«مستلمة»، أوامرُ المورّدين،
 *     و«نقاط مُكتسبة»/«نقاط مُستبدلة» في الولاء.
 *   - والرصيدُ الحاليُّ لا يتبعها ولا يُصفَّر: «إجمالي العملاء»، «ينتظر المراجعة»، «قيد التنفيذ»، «إجمالي المورّدين»،
 *     و«النقاط القائمة»/«أعضاء لهم رصيد».
 *   - والافتراضيُّ ما كانت الشاشةُ تعرضه قبل المنتقي: «هذا الشهر» للعملاء، «كل الفترات» لغيرها.
 *   - ولا يُقرأ متجرٌ آخر في أيّ فترة.
 */
class EveryActivityCardFollowsThePeriodAndBalancesStayTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private Branch $branch;

    private User $owner;

    private Supplier $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow(Carbon::parse('2026-12-08 10:00:00', 'Asia/Muscat'));
        app()->setLocale('ar');
        [$this->shop, $this->owner, $this->branch] = $this->open('ورود', 'o@period.om');
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'مشتل']);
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

    /** @return array<string, array<string, mixed>> */
    private function cards(string $url): array
    {
        $stats = $this->actingAs($this->owner)->get($url)->assertOk()->viewData('page')['props']['stats'];

        return collect($stats)->keyBy('label')->all();
    }

    private function customer(string $name, string $at, ?Business $shop = null): void
    {
        $c = Customer::create(['business_id' => ($shop ?? $this->shop)->id, 'name' => $name, 'phone' => (string) random_int(90000000, 99999999)]);
        $c->forceFill(['created_at' => $at])->save();
    }

    private function review(string $status, string $at, ?Business $shop = null): void
    {
        $r = Review::create(['business_id' => ($shop ?? $this->shop)->id, 'author_name' => 'زبون', 'rating' => 4, 'comment' => 'جيد', 'status' => $status]);
        $r->forceFill(['created_at' => $at])->save();
    }

    private function po(string $status, string $at): void
    {
        PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id,
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'number' => 'PO-'.uniqid(), 'status' => $status, 'total' => 10, 'ordered_at' => $at,
        ]);
    }

    public function test_new_customers_follow_the_period_and_the_total_stays(): void
    {
        $this->customer('ليلى', '2026-12-03 09:00:00');
        $this->customer('سالم', '2026-10-15 09:00:00');
        $this->customer('هند', '2025-06-01 09:00:00');
        [$other] = $this->open('غريب', 'x@period.om');
        $this->customer('غريب', '2026-12-04 09:00:00', $other);

        $month = $this->cards('/admin/customers');
        $this->assertSame('1', $month['عملاء جدد هذا الشهر']['value'], 'الافتراضيُّ «هذا الشهر» كما كان');
        $this->assertSame('3', $month['إجمالي العملاء']['value']);
        $this->assertSame('رصيد حالي', $month['إجمالي العملاء']['hint']);

        $year = $this->cards('/admin/customers?range=year');
        $this->assertSame('2', $year['عملاء جدد في الفترة']['value']);
        $this->assertSame('3', $year['إجمالي العملاء']['value'], 'الرصيدُ لا يتبع الفترة');

        $all = $this->cards('/admin/customers?range=all');
        $this->assertSame('3', $all['عملاء جدد في الفترة']['value'], 'ولا يُعدّ عميلُ متجرٍ آخر');
    }

    public function test_reviews_follow_the_period_and_pending_stays(): void
    {
        $this->review('منشور', '2026-12-02 09:00:00');
        $this->review('معلّق', '2026-12-05 09:00:00');
        $this->review('معلّق', '2026-08-01 09:00:00');
        [$other] = $this->open('غريب', 'x@period.om');
        $this->review('معلّق', '2026-12-05 09:00:00', $other);

        $read = fn (string $q) => $this->actingAs($this->owner)->get('/admin/marketing/reviews'.$q)->assertOk()->viewData('page')['props']['summary'];

        $all = $read('');
        $month = $read('?range=month');

        $this->assertSame(2, $month['pending'], '«ينتظر المراجعة» رصيدٌ حاليّ مهما كانت الفترة');
        $this->assertSame($all['pending'], $month['pending']);
        $this->assertSame(3, $all['count'], 'كل الفترات = كل التقييمات كما كانت');
        $this->assertSame(2, $month['count'], 'والشهرُ تقييماتُه وحدها');
        $this->assertCount(2, $this->actingAs($this->owner)->get('/admin/marketing/reviews?range=month')->viewData('page')['props']['reviews'], 'والجدولُ للفترة نفسِها');
    }

    public function test_purchase_orders_follow_the_period_and_pending_stays(): void
    {
        $this->po('مستلم', '2026-12-02');
        $this->po('مطلوب', '2026-12-04');
        $this->po('مطلوب', '2026-07-01');

        $all = $this->cards('/admin/purchases/orders');
        $this->assertSame('3', $all['إجمالي الأوامر']['value'], '«كل الفترات» افتراضًا كما كان');

        $month = $this->cards('/admin/purchases/orders?range=month');
        $this->assertSame('2', $month['إجمالي الأوامر']['value']);
        $this->assertSame('1', $month['مستلمة']['value']);
        $this->assertSame($all['قيد التنفيذ']['value'], $month['قيد التنفيذ']['value'], 'ما ينتظر الاستلام رصيدٌ حاليّ');
        $this->assertSame($all['قيمة قيد الاستلام']['value'], $month['قيمة قيد الاستلام']['value']);
        $this->assertSame('رصيد حالي', $month['قيد التنفيذ']['hint']);
    }

    public function test_supplier_count_stays_while_its_orders_follow_the_period(): void
    {
        Supplier::create(['business_id' => $this->shop->id, 'name' => 'بلا أوامر']);
        $this->po('مطلوب', '2026-07-01');

        $read = fn (string $q) => $this->actingAs($this->owner)->get('/admin/suppliers'.$q)->assertOk()->viewData('page')['props']['summary'];
        $all = $read('');
        $month = $read('?range=month');

        $this->assertSame(2, $all['count']);
        $this->assertSame(2, $month['count'], 'عددُ المورّدين رصيدٌ حاليّ');
        $this->assertSame(1, $all['orders'], '«كل الفترات» كما كان');
        $this->assertSame(0, $month['orders'], 'أوامرُ يوليو لا تُعدّ في ديسمبر');
        $this->assertSame(0, $month['withOrders']);
    }

    public function test_loyalty_points_earned_and_redeemed_follow_the_period_and_the_balance_stays(): void
    {
        $c = Customer::create(['business_id' => $this->shop->id, 'name' => 'ليلى', 'phone' => '91234567', 'points' => 70]);
        $move = function (string $type, int $points, string $at, ?Business $shop = null) use ($c): void {
            $t = PointTransaction::create(['business_id' => ($shop ?? $this->shop)->id, 'customer_id' => $c->id, 'type' => $type, 'points' => $points, 'balance_after' => 0]);
            $t->forceFill(['created_at' => $at])->save();
        };
        $move('earn', 50, '2026-12-03 09:00:00');
        $move('earn', 40, '2026-08-01 09:00:00');
        $move('redeem', -20, '2026-12-05 09:00:00');
        [$other] = $this->open('غريب', 'x@period.om');
        $move('earn', 999, '2026-12-04 09:00:00', $other);

        $read = fn (string $q) => $this->actingAs($this->owner)->get('/admin/marketing/loyalty'.$q)->assertOk()->viewData('page')['props'];

        $all = $read('');
        $this->assertSame(90, $all['summary']['earned'], '«كل الفترات» افتراضًا كما كان «منذ البداية»');
        $this->assertSame(20, $all['summary']['redeemed']);
        $this->assertSame('all', $all['period']['range']);

        $month = $read('?range=month');
        $this->assertSame(50, $month['summary']['earned'], 'مكتسبُ ديسمبر وحده — ولا نقاطُ متجرٍ آخر');
        $this->assertSame(20, $month['summary']['redeemed']);
        $this->assertSame(70, $month['summary']['points'], 'النقاطُ القائمة رصيدٌ تراكميّ لا يتبع الفترة');
        $this->assertSame($all['summary']['members'], $month['summary']['members']);

        $old = $read('?period=month&month=2026-08');
        $this->assertSame(40, $old['summary']['earned']);
        $this->assertSame(0, $old['summary']['redeemed']);
        $this->assertSame(70, $old['summary']['points'], 'ولا يُصفَّر الرصيدُ في فترةٍ تاريخيّة');
    }
}
