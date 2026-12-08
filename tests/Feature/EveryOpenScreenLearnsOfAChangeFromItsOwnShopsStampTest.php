<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\User;
use App\Support\Ledger;
use App\Support\LiveStamp;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ختمُ التغيّر (`LiveStamp`) — ما تسأله كلُّ صفحة بطاقاتٍ مفتوحة قبل أن تعيد الحساب.
 *
 *   - كتابةٌ في متجرٍ تحرّك ختمَه وحده؛ وختمُ متجرٍ آخر لا يتحرّك (عزلُ المتاجر).
 *   - مصروفٌ وتحصيلٌ وبيعٌ وأيُّ كتابة — لا البيعُ وحده.
 *   - فتحُ صفحةٍ لا يحرّكه (لا يعيد كلُّ فتحٍ حسابَ كلّ تبويب).
 *   - النقطةُ تقرأ الكاشَ وحده: لا استعلامَ بيانات مهما كثر التجّار المفتوحون.
 *   - ولا تحمل بيانات: رقمٌ معتمٌ ووقتُ الخادم، لكلّ من يدخل اللوحة.
 */
class EveryOpenScreenLearnsOfAChangeFromItsOwnShopsStampTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Business, 1: User} */
    private function shop(string $email, string $role = 'admin'): array
    {
        $shop = Business::create(['name' => 'متجر '.$email, 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email,
            'password' => bcrypt('password'), 'role' => $role, 'status' => 'نشط']);

        return [$shop, $owner];
    }

    private function stamp(User $user): string
    {
        return $this->actingAs($user)->getJson(route('admin.live.stamp'))->assertOk()->json('v');
    }

    public function test_a_write_moves_its_own_shops_stamp_and_not_anothers(): void
    {
        [, $a] = $this->shop('a@live.om');
        [, $b] = $this->shop('b@live.om');

        $aBefore = $this->stamp($a);
        $bBefore = $this->stamp($b);

        $this->actingAs($a)->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => 50, 'status' => 'مدفوع', 'method' => 'نقدي', 'spent_at' => now()->toDateString()])
            ->assertSessionHasNoErrors();

        $this->assertNotSame($aBefore, $this->stamp($a), 'مصروفٌ لم يحرّك ختمَ متجره');
        $this->assertSame($bBefore, $this->stamp($b), 'كتابةُ متجرٍ حرّكت ختمَ متجرٍ آخر');
    }

    public function test_opening_a_screen_does_not_move_the_stamp(): void
    {
        [, $a] = $this->shop('a@live.om');
        $this->actingAs($a)->get('/admin/customer-invoices/sales')->assertOk();
        $before = $this->stamp($a);

        foreach (['/admin/dashboard', '/admin/customer-invoices', '/admin/customer-invoices/sales', '/admin/finance/summary', '/admin/expenses'] as $url) {
            $this->actingAs($a)->get($url)->assertOk();
        }

        $this->assertSame($before, $this->stamp($a));
    }

    public function test_every_kind_of_write_counts_and_quiet_tables_do_not(): void
    {
        $this->assertSame('orders', LiveStamp::writtenTable('insert into "orders" ("total") values (?)'));
        $this->assertSame('customer_payments', LiveStamp::writtenTable('update `customer_payments` set `amount` = ?'));
        $this->assertSame('transactions', LiveStamp::writtenTable('delete from transactions where id = ?'));
        $this->assertSame('journal_lines', LiveStamp::writtenTable('INSERT OR IGNORE INTO journal_lines (a) values (?)'));
        $this->assertNull(LiveStamp::writtenTable('select * from orders'));

        foreach (['sessions', 'cache', 'jobs', 'pos_devices'] as $quiet) {
            $this->assertContains($quiet, LiveStamp::QUIET);
        }
        foreach (['orders', 'customer_invoices', 'customer_payments', 'expenses', 'transactions', 'journal_entries', 'payroll_runs', 'stock_adjustments', 'supplier_invoices'] as $loud) {
            $this->assertNotContains($loud, LiveStamp::QUIET, $loud.' تؤثّر في البطاقات');
        }
    }

    /**
     * ما لا يُعرف متجرُه (زائرٌ، بوّابةُ دفع، طابور، جدولة) يحرّك الختمَ العامّ — فيتحدّث كلُّ تاجر.
     * فلا يحرّكه إلّا بيعٌ أو مالٌ أو مخزون؛ وأمرُ حملات واتساب كلَّ دقيقة وتحسينُ الصور لا.
     */
    public function test_an_unknown_shops_write_moves_every_tab_only_for_a_sale_or_money(): void
    {
        $this->assertTrue(auth()->guest());
        $global = fn () => explode('.', LiveStamp::current(999))[1];
        $write = function (string $sql) {
            LiveStamp::observe(new QueryExecuted($sql, [], 1.0, DB::connection()));
            LiveStamp::flush();
        };

        $before = $global();
        foreach (['update "whatsapp_campaigns" set "status" = ?', 'update "products" set "image" = ?', 'update "product_images" set "path" = ?', 'insert into "activity_logs" ("a") values (?)', 'update "store_sites" set "a" = ?'] as $quiet) {
            $write($quiet);
            $this->assertSame($before, $global(), 'كتابةٌ دوريّةٌ بلا متجر حرّكت كلَّ التبويبات: '.$quiet);
        }

        foreach (['insert into "orders" ("total") values (?)', 'update "store_payment_intents" set "status" = ?', 'insert into "journal_entries" ("a") values (?)'] as $loud) {
            $write($loud);
            $this->assertNotSame($before, $now = $global(), 'بيعٌ أو قيدٌ بلا متجر لم يصل التبويبات: '.$loud);
            $before = $now;
        }
    }

    public function test_the_stamp_endpoint_reads_no_data_tables_however_many_shops_are_open(): void
    {
        $users = [];
        foreach (range(1, 5) as $i) {
            $users[] = $this->shop("s{$i}@live.om")[1];
        }

        foreach ($users as $user) {
            $this->actingAs($user);
            $tables = [];
            DB::listen(function ($q) use (&$tables) {
                if (preg_match('/\bfrom\s+["`]?(\w+)/i', $q->sql, $m)) {
                    $tables[] = $m[1];
                }
            });
            $this->getJson(route('admin.live.stamp'))->assertOk();
            $data = array_diff(array_unique($tables), ['cache', 'users', 'sessions', 'businesses', 'subscriptions', 'settings', 'branches', 'branch_user', 'plans', 'business_addons']);
            $this->assertSame([], array_values($data), 'النقطةُ قرأت جداولَ بيانات');
        }
    }

    public function test_it_carries_no_data_and_opens_to_anyone_in_the_panel_but_not_guests(): void
    {
        [, $owner] = $this->shop('o@live.om');
        $json = $this->actingAs($owner)->getJson(route('admin.live.stamp'))->assertOk()->json();
        $this->assertSame(['v', 'at', 'now', 'midnight'], array_keys($json));
        $this->assertSame(now()->addDay()->startOfDay()->toIso8601String(), $json['midnight']);
        $this->assertMatchesRegularExpression('/^\d+\.\d+$/', $json['v']);

        [, $accountant] = $this->shop('acc@live.om', 'accountant');
        $this->actingAs($accountant)->getJson(route('admin.live.stamp'))->assertOk();

        auth()->logout();
        $this->get(route('admin.live.stamp'))->assertRedirect(route('login'));
    }

    public function test_a_partial_reload_brings_the_stamp_with_the_cards(): void
    {
        [, $owner] = $this->shop('o@live.om');
        $this->actingAs($owner)->get('/admin/customer-invoices/sales')->assertOk();
        $version = $this->actingAs($owner)->get('/admin/customer-invoices/sales')->viewData('page')['version'];

        $props = $this->actingAs($owner)->get('/admin/customer-invoices/sales', [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) $version,
            'X-Inertia-Partial-Component' => 'Admin/CustomerInvoices/Sales',
            'X-Inertia-Partial-Data' => 'totals,period,liveStamp',
        ])->assertOk()->json('props');

        $this->assertArrayHasKey('totals', $props);
        $this->assertArrayHasKey('liveStamp', $props);
        $this->assertArrayNotHasKey('sellers', $props, 'التحديثُ أعاد ما لم يُطلب');
    }
}
