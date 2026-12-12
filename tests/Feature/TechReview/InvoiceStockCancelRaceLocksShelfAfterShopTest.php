<?php

namespace Tests\Feature\TechReview;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

class InvoiceStockCancelRaceLocksShelfAfterShopTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    public function test_cancel_racing_an_in_flight_issue_touches_shelves_after_the_shop(): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        $shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'o@race.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($owner);
        $this->policyOn((int) $shop->id, InvoiceStock::KEY, true, '2027-02-01');
        $vase = Product::create(['business_id' => $shop->id, 'name' => 'مزهرية', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true]);
        $company = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '92222229', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10',
            'items' => [['product_id' => $vase->id, 'description' => 'مزهرية', 'quantity' => 2, 'unit_price' => 10]],
        ])->assertSessionHasNoErrors();
        $draft = CustomerInvoice::where('business_id', $shop->id)->firstOrFail();   // ما بيد من ضغط «إلغاء»: مسودّة
        CustomerInvoices::issue(CustomerInvoice::findOrFail($draft->id), $owner->id);
        $this->assertSame(98.0, (float) $vase->fresh()->quantity, 'الضابط: الإصدار أخرج قطعتين');

        // الإصدار «لم يُودَع» حين قرأ lockForCancel الحركات: تظهر عند أوّل سؤالٍ عن المتجر (حين يُفرج عنه)
        InventoryMovement::where('source_type', InvoiceStock::SOURCE)->update(['source_event' => 'in-flight']);
        $restored = false;
        $seen = [];
        DB::listen(function (QueryExecuted $q) use (&$seen, &$restored) {
            $sql = strtolower($q->sql);
            if ($restored === false && str_contains($sql, 'from "businesses"')) {
                $restored = true;
                InventoryMovement::where('source_event', 'in-flight')->update(['source_event' => InvoiceStock::ISSUE]);
            }
            $seen[] = $sql;
        });

        CustomerInvoices::cancel($draft, 'سباق', $owner->id);

        $shopAt = collect($seen)->search(fn ($s) => str_contains($s, 'from "businesses"'));
        $shelfLockBeforeShop = collect($seen)->take($shopAt)->contains(fn ($s) => str_starts_with($s, 'select "id" from "products"') && str_contains($s, 'order by "id"'));
        $firstShelfWrite = collect($seen)->search(fn ($s) => str_starts_with($s, 'update "products"'));

        $this->assertSame(100.0, (float) $vase->fresh()->quantity, 'الضابط: عادت البضاعة');
        $this->assertNotFalse($firstShelfWrite);
        $this->assertTrue(
            $shelfLockBeforeShop || $firstShelfWrite < $shopAt,
            "الإلغاء كتب صفّ الصنف (موقع {$firstShelfWrite}) بعد قفل المتجر (موقع {$shopAt}) بلا قفلٍ للرفّ قبله — ترتيب الأقفال مقلوب"
        );
    }
}
