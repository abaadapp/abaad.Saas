<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * ═══ ترتيبُ تعديل المخزون: الرفّ، ثمّ المتجر، ثمّ قراءةُ البطاقة، ثمّ أوّلُ كتابة ═══
 *
 * حارسٌ حتميّ لا سباق: يُسجَّل كلُّ استعلامٍ داخل معاملة التعديل ويُقرأ ترتيبُها. فقلبُ الرفّ والمتجر (ترتيبُ
 * الأقفال المعتمد: الرفوف ثمّ المتجر — `StockLedger::lockShelves`)، أو قراءةُ البطاقة قبل القفل، أو كتابةٌ قبل
 * قفل المتجر — كلٌّ يُسقطه في كلّ تشغيل. والسباقُ نفسُه في `AnAdjustmentReadsItsCostUnderTheShelfLockTest`.
 *
 * وعلى PostgreSQL يُعرف القفلُ بـ`for update`؛ وSQLite لا تكتبه، فيُعرف بأوّل سؤالٍ عن الجدول داخل المعاملة.
 */
class AnAdjustmentLocksTheShelfThenTheShopThenReadsTheCardTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_adjustment_locks_the_shelf_then_the_shop_and_reads_the_card_after_both(): void
    {
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'owner@adjust-order.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $rose = Product::create(['business_id' => $shop->id, 'name' => 'وردة', 'price' => 2, 'cost' => 1.25, 'quantity' => 4, 'alert_qty' => 0, 'active' => true]);
        BranchStock::adjust($shop->id, $branch->id, $rose->id, 4);

        $pg = DB::connection()->getDriverName() === 'pgsql';
        $base = DB::transactionLevel();
        $seen = [];
        DB::listen(function (QueryExecuted $q) use (&$seen, $base) {
            if (DB::transactionLevel() > $base) {
                $seen[] = strtolower($q->sql);
            }
        });

        $this->actingAs($owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $branch->id, 'product_id' => $rose->id, 'quantity_delta' => 1, 'reason' => 'تلف', 'adjusted_at' => now()->toDateString(),
        ])->assertSessionHasNoErrors();

        $shelf = $lock = $card = $write = null;
        foreach ($seen as $i => $sql) {
            $products = str_starts_with($sql, 'select') && str_contains($sql, 'from "products"');
            if ($shelf === null && $products && (! $pg || str_contains($sql, 'for update'))) {
                $shelf = $i;
            }
            if ($lock === null && str_contains($sql, 'from "businesses"') && (! $pg || str_contains($sql, 'for update'))) {
                $lock = $i;
            }
            // البطاقةُ: الصفُّ كلُّه يُقرأ (`select *`) — قفلُ الرفّ يطلب المعرّف وحده
            if ($card === null && $lock !== null && $products && str_starts_with($sql, 'select *')) {
                $card = $i;
            }
            if ($write === null && preg_match('/^(insert|update|delete)\b/', $sql) === 1) {
                $write = $i;
            }
        }

        $this->assertNotNull($shelf, 'التعديلُ لم يقفل الرفّ');
        $this->assertNotNull($lock, 'التعديلُ لم يقفل المتجر');
        $this->assertNotNull($write, 'التعديلُ لم يكتب شيئًا');
        $this->assertLessThan($lock, $shelf, 'قُفل المتجرُ قبل الرفّ');
        $this->assertLessThan($write, $lock, "كتب التعديلُ قبل أن يقفل المتجر:\n".($seen[$write] ?? ''));
        $this->assertNotNull($card, 'البطاقةُ لم تُقرأ بعد القفل — التكلفةُ من صنفٍ حُمّل قبله');
        $this->assertLessThan($write, $card, 'كُتب شيءٌ قبل أن تُقرأ البطاقةُ تحت القفل');

        // والتعديلُ كما كان: لقطةٌ بالبطاقة، ووحدةٌ خرجت
        $this->assertSame(1.25, (float) StockAdjustment::sole()->cost_at_time);
        $this->assertSame(3, (int) $rose->fresh()->quantity);
        $this->assertSame(1.25, Ledger::balance($shop->id, 'other_expenses'));
    }
}
