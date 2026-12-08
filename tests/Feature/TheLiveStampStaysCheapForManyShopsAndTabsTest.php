<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\User;
use App\Support\Ledger;
use App\Support\LiveStamp;
use App\Support\SalesChannel;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * قياسُ الختم والتحديث التلقائيّ مع تجّارٍ وتبويباتٍ كثيرة (طلب المالك 2026-12-08، البند ٤).
 *
 * ما يُحرس (لا يتبع سرعةَ الجهاز):
 *   - سؤالُ الختم عددُ استعلاماته ثابت: لا يكبر بعدد الطلبات ولا بعدد التجّار، ولا يقرأ جدولَ بيانات.
 *   - فتحُ الصفحات وتحديثُها لا يكتب الختم — فلا تُطلق التبويباتُ بعضُها بعضًا.
 *   - كتابةٌ واحدة = كتابةُ كاشٍ واحدة للختم مهما كثرت استعلاماتُها.
 * وما يُطبع (`[perf]`) أرقامٌ للتقرير: الزمنُ يتبع الجهاز وقاعدةَ البيانات (CI يشغّله على SQLite وPostgreSQL).
 */
class TheLiveStampStaysCheapForManyShopsAndTabsTest extends TestCase
{
    use RefreshDatabase;

    private const SHOPS = 30;

    protected function setUp(): void
    {
        parent::setUp();
        // كاشُ قاعدة البيانات كما على الإنتاج (`CACHE_STORE=database`) — لا كاشُ الذاكرة الذي تعمل به الاختبارات
        config(['cache.default' => 'database']);
    }

    /** @return array{0: Business, 1: User} */
    private function shop(int $i, int $orders): array
    {
        $shop = Business::create(['name' => 'متجر '.$i, 'type' => 'عام', 'status' => 'نشط']);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => "s{$i}@perf.om", 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        $rows = [];
        for ($n = 0; $n < $orders; $n++) {
            $rows[] = [
                'business_id' => $shop->id, 'number' => "P{$i}-{$n}", 'customer_name' => 'ع', 'employee_name' => 'س',
                'branch_id' => $branch->id, 'branch' => 'الرئيسي', 'channel' => SalesChannel::POS, 'payment_method' => 'نقدي',
                'payment_status' => 'مدفوع', 'subtotal' => 10, 'discount' => 0, 'tax' => 0, 'delivery_fee' => 0, 'total' => 10,
                'is_held' => false, 'status' => 'مكتمل', 'ordered_at' => now()->subDays($n % 60), 'created_at' => now(), 'updated_at' => now(),
            ];
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('orders')->insert($chunk);
        }

        return [$shop, $owner];
    }

    private int $queries = 0;

    /** @var list<string> */
    private array $written = [];

    private bool $listening = false;

    /** @return array{0: int, 1: float, 2: list<string>} الاستعلاماتُ والزمنُ والجداولُ المكتوبة */
    private function measure(callable $call): array
    {
        if (! $this->listening) {
            // مستمعٌ واحدٌ للاختبار كلِّه — لا مستمعٌ يُضاف في كلّ قياس فتتضاعف العدّات
            DB::listen(function (QueryExecuted $q) {
                $this->queries++;
                if ($t = LiveStamp::writtenTable($q->sql)) {
                    $this->written[] = $t;
                }
            });
            $this->listening = true;
        }
        $this->queries = 0;
        $this->written = [];
        $t0 = hrtime(true);
        $call();

        return [$this->queries, (hrtime(true) - $t0) / 1e6, $this->written];
    }

    public function test_the_stamp_costs_the_same_for_every_shop_whatever_its_data_and_however_many_are_open(): void
    {
        $owners = [];
        foreach (range(1, self::SHOPS) as $i) {
            $owners[] = $this->shop($i, $i === 1 ? 0 : 200); // متجرٌ فارغٌ ومتاجرُ بـ٢٠٠ طلب
        }

        // كلُّ تاجرٍ بثلاثة تبويبات تسأل — ٩٠ سؤالًا
        $perShop = [];
        $times = [];
        foreach ($owners as $k => [, $owner]) {
            $this->actingAs($owner);
            foreach (range(1, 3) as $tab) {
                [$q, $ms, $written] = $this->measure(fn () => $this->getJson(route('admin.live.stamp'))->assertOk());
                $perShop[$k][] = $q;
                $times[] = $ms;
                // ولا يكتب إلّا عدّادَ حدّ الطلبات في جدول الكاش — لا جدولَ بيانات ولا ختمًا
                $this->assertSame([], array_values(array_diff($written, LiveStamp::QUIET)), 'سؤالُ الختم كتب في جدول بيانات');
            }
        }

        // المتجرُ الفارغ (الأوّل) والممتلئون سواء في الحال المستقرّة (التبويبان الثاني والثالث)؛
        // والسؤالُ الأوّل لكلّ مستخدم يزيد بما يُحمَّل مرّةً (متجرُه، وعدّادُ حدّ الطلبات يُنشأ)
        foreach ($perShop as $k => $counts) {
            $this->assertSame(array_slice($perShop[0], 1), array_slice($counts, 1), 'عددُ استعلامات الختم تغيّر بحجم بيانات المتجر '.$k);
            // (وما يُحمَّل مرّةً يتبع ما سبقه في التشغيل — تحميلٌ أوّل لا حجمُ بيانات — فحدُّه واسع)
            $this->assertLessThanOrEqual($counts[1] + 8, $counts[0]);
        }
        sort($times);
        fwrite(STDERR, sprintf("\n[perf] live stamp (%s, database cache): %d shops × 3 tabs, queries per ask %s, avg %.1f ms, p95 %.1f ms\n",
            DB::getDriverName(), self::SHOPS, json_encode($perShop[0]), array_sum($times) / count($times), $times[(int) floor(count($times) * 0.95)]));
        $this->assertLessThanOrEqual(12, $perShop[0][1]);
    }

    public function test_opening_and_refreshing_screens_writes_no_stamp_and_a_write_flushes_it_once(): void
    {
        [, $owner] = $this->shop(1, 3000);
        $this->actingAs($owner);
        $version = (string) $this->get(route('admin.dashboard'))->viewData('page')['version'];

        $screens = [
            ['admin.dashboard', 'Admin/Dashboard', 'stats,salesSeries,paymentDistribution,moneyHidden,period,statCatalog,recentOrders,topProducts,topEmployees'],
            ['admin.customerInvoices.sales', 'Admin/CustomerInvoices/Sales', 'rows,pagination,totals,period,unknownCount'],
            ['admin.customerInvoices.index', 'Admin/CustomerInvoices/Index', 'stats,invoices,pagination,period,pendingCorrections'],
            ['admin.finance.summary', 'Admin/Finance/Summary', 'cash,bank,accounts,period,periodState,settlements,dues,pending_invoices,receivables,payrollHidden'],
            ['admin.expenses.index', 'Admin/Expenses/Index', 'expenses,pagination,totalAmount,totalCount,unpaidAmount,unpaidCount,dueSoonCount,overdueCount,monthTotal,monthUnpaid,monthCount,payrollSummary,period,supplierPurchases,month,months,today,filters'],
        ];
        $before = LiveStamp::current($owner->business_id);
        $lines = [];
        foreach ($screens as [$name, $component, $only]) {
            [$q, $ms, $written] = $this->measure(fn () => $this->get(route($name), [
                'X-Inertia' => 'true', 'X-Inertia-Version' => $version,
                'X-Inertia-Partial-Component' => $component, 'X-Inertia-Partial-Data' => $only.',liveStamp',
            ])->assertOk());
            $this->assertSame([], array_values(array_diff($written, LiveStamp::QUIET)), $name.' كتب وهو يُقرأ');
            $lines[] = sprintf('%s %.0f ms/%d q', $name, $ms, $q);
        }
        $this->assertSame($before, LiveStamp::current($owner->business_id), 'تحديثُ الشاشات حرّك الختم');
        fwrite(STDERR, "\n[perf] partial refresh with 3000 orders (".DB::getDriverName().'): '.implode(' | ', $lines)."\n");

        // كتابةٌ واحدة بعشرات الاستعلامات = كتابةُ ختمٍ واحدة
        $stampWrites = 0;
        DB::listen(function (QueryExecuted $q) use (&$stampWrites) {
            if (LiveStamp::writtenTable($q->sql) === 'cache' && str_contains(implode(',', array_map('strval', $q->bindings)), 'live-stamp:')) {
                $stampWrites++;
            }
        });
        $this->post(route('admin.expenses.store'), ['type' => 'إيجار', 'amount' => 50, 'status' => 'مدفوع', 'method' => 'نقدي', 'spent_at' => now()->toDateString()])
            ->assertSessionHasNoErrors();
        LiveStamp::flush(); // ما يفعله `terminating` في الطلب الحقيقيّ
        $this->assertNotSame($before, LiveStamp::current($owner->business_id));
        $this->assertLessThanOrEqual(1, $stampWrites, 'الختمُ كُتب أكثرَ من مرّة لكتابةٍ واحدة');
    }

    public function test_watching_every_query_costs_microseconds(): void
    {
        $write = new QueryExecuted('update "orders" set "total" = ? where "id" = ?', [1, 1], 1.0, DB::connection());
        $read = new QueryExecuted('select * from "orders" where "business_id" = ?', [1], 1.0, DB::connection());
        $t0 = hrtime(true);
        for ($i = 0; $i < 50000; $i++) {
            LiveStamp::observe($i % 2 ? $write : $read);
        }
        $us = (hrtime(true) - $t0) / 1e3 / 50000;
        LiveStamp::reset();
        fwrite(STDERR, sprintf("\n[perf] LiveStamp::observe: %.2f µs per query\n", $us));
        $this->assertLessThan(200, $us);
    }
}
