<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use App\Support\MarketingSettings;
use App\Support\Store\WebCheckout;
use Illuminate\Database\DeadlockException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PDOException;
use RuntimeException;
use Tests\TestCase;
use Throwable;

/**
 * ═══ التزاحمُ وقتَ قيد البيعة يُسقطها بسببه — ولا يُبتلع كرفضٍ من الشجرة ═══
 *
 * الصندوقُ والموقعُ يُمضيان البيعةَ إن رفضت الشجرةُ قيدَها (حسابٌ أُغلق…): يُقيَّد الإخفاقُ في
 * السجلّ ويُستدرَك بعدُ. والقيدُ معاملةٌ داخل معاملة البيعة: رفضٌ عاديّ يُرجَع إلى نقطة حفظه
 * وتبقى معاملةُ البيعة سليمة. أمّا التزاحم (جمودٌ، مهلةُ قفل) فلا يُرجَع إلى نقطة حفظه —
 * `DeadlockException` — لأنّ قاعدةَ البيانات أبطلت المعاملةَ كلَّها. فابتلاعُه يجعل كلَّ سطرٍ
 * بعده يُردّ بـ«المعاملة ملغاة» (25P02) فيُخفي السبب، وعلى SQLite يُمضي بيعةً بلا قيد.
 *
 * يُصنع الخطأُ في حدث إنشاء القيد بنصّ PostgreSQL نفسِه، فيمرّ بما يمرّ به جمودٌ حقيقيّ.
 */
class AConflictWhilePostingASaleIsNotSwallowedTest extends TestCase
{
    use RefreshDatabase;

    private const NOT_POSTED = 'تعذّر ترحيل قيد البيع%';

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $rose;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-05-04 10:00:00');
        foreach (array_keys((array) config('storefront')) as $key) {
            if (str_starts_with($key, 'ribbon_') && str_ends_with($key, '_businesses')) {
                config(['storefront.'.$key => []]);
            }
        }

        $this->shop = Business::create([
            'name' => 'متجر', 'type' => 'محل ورد', 'status' => 'نشط',
            'site_slug' => 'conflict-shop', 'tier' => 'gold', 'storefront_theme' => 'ribbon',
        ]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@posting-conflict.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        MarketingSettings::save($this->shop->id, 'website', ['store_on' => '1', 'store_pay_cod' => '1', 'store_fulfil' => 'pickup']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->rose = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 2, 'cost' => 1, 'quantity' => 10, 'tracks_stock' => true, 'active' => true, 'published' => true]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** قيدُ البيعة يسقط بهذا الخطأ لحظةَ يُكتب */
    private function postingFailsWith(Throwable $e): void
    {
        JournalEntry::creating(function () use ($e) {
            throw $e;
        });
    }

    private function deadlock(): PDOException
    {
        return new PDOException('SQLSTATE[40P01]: Deadlock detected: 7 ERROR:  deadlock detected');
    }

    private function tillSale()
    {
        return $this->actingAs($this->owner)->withSession(['current_branch' => $this->branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->rose->id, 'name' => 'وردة', 'qty' => 1, 'price' => 2]],
            'payment_method' => 'نقدي', 'client_uuid' => uniqid('posting', true),
        ]);
    }

    private function webOrder(): Order
    {
        return WebCheckout::place($this->shop->fresh(), [
            'items' => [['id' => $this->rose->id, 'qty' => 1]], 'fulfil' => 'pickup', 'pay' => 'cod',
            'name' => 'مريم', 'phone' => '96899110001', 'date' => '2027-05-05',
        ], 'ar');
    }

    private function notPostedLogs(): int
    {
        return ActivityLog::where('business_id', $this->shop->id)->where('description', 'like', self::NOT_POSTED)->count();
    }

    public function test_a_conflict_while_posting_a_till_sale_fails_the_sale_with_its_cause(): void
    {
        $this->postingFailsWith($this->deadlock());

        $this->tillSale()->assertStatus(500);

        $this->assertSame(0, $this->notPostedLogs(), 'ابتُلع التزاحمُ كأنّه رفضٌ من الشجرة');
    }

    public function test_a_chart_refusal_while_posting_a_till_sale_still_lets_the_sale_through(): void
    {
        $this->postingFailsWith(new RuntimeException('الحسابُ مغلق'));

        $this->tillSale()->assertOk();

        $this->assertSame(1, $this->notPostedLogs());
        $this->assertSame(1, Order::where('business_id', $this->shop->id)->count());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_a_conflict_while_posting_a_website_order_fails_the_order_with_its_cause(): void
    {
        $this->postingFailsWith($this->deadlock());

        try {
            $this->webOrder();
            $this->fail('مضى طلبُ الموقع وقيدُه سقط بتزاحم');
        } catch (DeadlockException) {
            // السببُ نفسُه — لا «المعاملة ملغاة»
        }

        $this->assertSame(0, $this->notPostedLogs(), 'ابتُلع التزاحمُ كأنّه رفضٌ من الشجرة');
    }

    public function test_a_chart_refusal_while_posting_a_website_order_still_lets_the_order_through(): void
    {
        $this->postingFailsWith(new RuntimeException('الحسابُ مغلق'));

        $order = $this->webOrder();

        $this->assertSame(1, $this->notPostedLogs());
        $this->assertTrue($order->exists);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }
}
