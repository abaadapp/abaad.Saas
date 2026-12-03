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
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PDO;
use Tests\TestCase;

/**
 * ═══ انقطاعُ الاتّصال وقتَ قيد البيعة يُسقطها — ولا يُقال للكاشير «تمّت» عن بيعةٍ لم تُحفظ ═══
 *
 * يُقطع اتّصالُ البيعة نفسُه (`pg_terminate_backend`) لحظةَ يُكتب قيدُها. فتذهب معاملتُها كلُّها
 * مع الاتّصال، ويُصفّر Laravel عدّادَ معاملاته. وكان الصندوقُ يلتقط كلَّ خطأٍ حول القيد: فيكتب
 * سطرَ السجلّ باتّصالٍ جديد، ويمضي ما بعده بلا معاملة، ويُردّ 200 برقم فاتورةٍ لا وجود لها،
 * فيحذفها الطابورُ من الجهاز. والآن لا يُلتقط إلّا رفضُ الدفاتر (`LedgerRefused`).
 *
 * على PostgreSQL وحدها، وبلا معاملة اختبارٍ تلفّها (`DatabaseTruncation`): الاتّصالُ المقطوع هو
 * اتّصالُ الاختبار نفسُه.
 */
class ThePostingConnectionLostFailsTheSaleTest extends TestCase
{
    use DatabaseTruncation;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'pgsql') {
            $this->markTestSkipped('يُثبَت على PostgreSQL وحدها — قطعُ اتّصالٍ بعينه');
        }
        Carbon::setTestNow('2027-02-10 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::reconnect();
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    public function test_a_connection_lost_while_posting_a_till_sale_fails_it_and_writes_nothing(): void
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@lost-connection.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $rose = Product::create(['business_id' => $shop->id, 'name' => 'وردة', 'price' => 2, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'active' => true, 'published' => true]);

        // لحظةَ يُكتب القيد: اتّصالٌ آخر يقطع اتّصالَ البيعة
        $c = DB::connection()->getConfig();
        JournalEntry::creating(function () use ($c) {
            static $done = false;
            if ($done) {
                return;
            }
            $done = true;
            $pid = (int) DB::selectOne('select pg_backend_pid() as pid')->pid;
            $other = new PDO(sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']), (string) $c['username'], (string) ($c['password'] ?? ''));
            $other->query('select pg_terminate_backend('.$pid.')');
            usleep(100000);
        });

        $response = $this->actingAs($owner)->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $rose->id, 'name' => 'وردة', 'qty' => 1, 'price' => 2]],
            'payment_method' => 'نقدي', 'client_uuid' => 'lost-connection',
        ]);

        DB::reconnect();
        $this->assertSame(0, Order::where('business_id', $shop->id)->count(), 'الضابط: البيعةُ ذهبت مع الاتّصال');
        $this->assertGreaterThanOrEqual(500, $response->getStatusCode(), 'قيل للكاشير «تمّت» عن بيعةٍ لم تُحفظ: '.$response->getContent());
        // ولا سطرَ يقول إنّ قيدَها رُفض — ولا شيءَ كُتب بعدها بلا معاملة
        $this->assertSame(0, ActivityLog::where('business_id', $shop->id)->where('description', 'like', 'تعذّر ترحيل قيد البيع%')->count());
        $this->assertSame(10.0, (float) $rose->fresh()->quantity);
    }
}
