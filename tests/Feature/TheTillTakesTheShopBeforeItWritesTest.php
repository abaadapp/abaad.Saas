<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ بيعةُ الصندوق تقفل المتجرَ قبل أوّل صفٍّ تكتبه ═══
 *
 * كلُّ صفٍّ يُكتب بـ`business_id` يمسك صفَّ المتجر إمساكًا مشتركًا (FOR KEY SHARE). فبيعةٌ
 * تكتب ثمّ تطلب القفلَ الكامل عند قيدها تُرقّي إمساكَها — وبابان يرقّيان معًا يجمدان (انظر
 * `TwoWritersOfOneShopAtOnceBothFinishTest`). فالقفلُ قبل الكتابة، وبعد الرفوف والكوبون
 * كترتيب الموقع (`WebCheckout::place`).
 *
 * وعلى PostgreSQL يُعرف القفلُ بـ`for update`؛ وSQLite لا تكتبه، فيُعرف بأوّل سؤالٍ عن المتجر.
 */
class TheTillTakesTheShopBeforeItWritesTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_till_sale_for_a_customer_locks_the_shop_after_its_shelves_and_before_it_writes(): void
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@till-shop-first.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $rose = Product::create(['business_id' => $shop->id, 'name' => 'وردة', 'price' => 2, 'cost' => 1, 'quantity' => 10, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $customer = Customer::create(['business_id' => $shop->id, 'name' => 'مريم', 'phone' => '91234567', 'language' => 'ar']);

        $pg = DB::connection()->getDriverName() === 'pgsql';
        $base = DB::transactionLevel();
        $seen = [];
        DB::listen(function (QueryExecuted $q) use (&$seen, $base) {
            if (DB::transactionLevel() > $base) {
                $seen[] = strtolower($q->sql);
            }
        });

        $this->actingAs($owner)->withSession(['current_branch' => $branch->id])->postJson('/pos/checkout', [
            'items' => [['id' => $rose->id, 'name' => 'وردة', 'qty' => 1, 'price' => 2]],
            'payment_method' => 'نقدي', 'client_uuid' => 'till-shop-first',
            'customer_id' => $customer->id,
        ])->assertOk();

        $shelf = $lock = $write = null;
        foreach ($seen as $i => $sql) {
            if ($shelf === null && str_starts_with($sql, 'select') && str_contains($sql, 'from "products"') && (! $pg || str_contains($sql, 'for update'))) {
                $shelf = $i;
            }
            if ($lock === null && str_contains($sql, 'from "businesses"') && (! $pg || str_contains($sql, 'for update'))) {
                $lock = $i;
            }
            if ($write === null && preg_match('/^(insert|update|delete)\b/', $sql) === 1) {
                $write = $i;
            }
        }

        $this->assertNotNull($write, 'البيعةُ لم تكتب شيئًا');
        $this->assertNotNull($lock, 'البيعةُ لم تقفل المتجر');
        $this->assertLessThan($write, $lock, "كتبت البيعةُ قبل أن تقفل المتجر:\n".($seen[$write] ?? ''));
        $this->assertNotNull($shelf);
        $this->assertLessThan($lock, $shelf, 'قُفل المتجرُ قبل الرفّ');

        // والبيعةُ كما كانت: طلبٌ للزبون، ووردةٌ خرجت
        $this->assertSame($customer->id, (int) Order::where('business_id', $shop->id)->value('customer_id'));
        $this->assertSame(9.0, (float) $rose->fresh()->quantity);
    }
}
