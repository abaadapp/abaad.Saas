<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * `invoice_stock` (#392) غيرُ متاحةٍ في السجلّ الحقيقيّ: لا تُشغَّل من الشاشة ولا من طلبٍ مزوَّر ولا بصفٍّ يُكتب بيدٍ في القاعدة،
 * ومع المحاولات كلِّها تُصدَر الفاتورةُ وتُلغى بلا حركةِ مخزونٍ ولا قيدِ تكلفة ولا عمودِ مستند — كما في main.
 * (السجلُّ هنا الحقيقيّ لا بديلٌ مُزيَّف: هو ما يُشحن.)
 */
class TheInvoiceStockPolicyCannotBeTurnedOnFromAnywhereTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_real_registry_keeps_it_unavailable_and_every_door_refuses_it(): void
    {
        AccountingPolicies::fake(null);
        $this->assertFalse(AccountingPolicies::REGISTRY['invoice_stock']['available'], 'أُتيحت في الكود');

        $shop = Business::create(['name' => 'متجر المخزون', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $branch = Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => 'stk@abaad.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($owner);

        // الشاشةُ: الصفُّ لا يُكتب والمحاولةُ تُرفض
        $this->post(route('admin.settings.accountingPolicies.update'), ['key' => 'invoice_stock', 'enabled' => '1', 'confirm' => true])->assertSessionHasErrors('enabled');
        $this->assertSame(0, DB::table('settings')->where('key', AccountingPolicies::PREFIX.'invoice_stock')->count());
        $this->assertSame(0, ActivityLog::where('description', 'like', '%invoice_stock%')->count());
        $this->assertFalse(InvoiceStock::on((int) $shop->id));

        // وصفٌّ كُتب بيدٍ في القاعدة: مطفأٌ في القراءة
        DB::table('settings')->insert(['business_id' => $shop->id, 'key' => AccountingPolicies::PREFIX.'invoice_stock', 'value' => '2026-11-29T10:00:00+04:00', 'created_at' => now(), 'updated_at' => now()]);
        $this->assertFalse(InvoiceStock::on((int) $shop->id));
        $this->assertNull(AccountingPolicies::snapshot((int) $shop->id, ['invoice_stock'])['invoice_stock']);

        // ومع ذلك إصدارٌ وإلغاءٌ لفاتورةٍ فيها صنف: لا حركةَ مخزونٍ ولا قيدَ ولا مستند
        $product = Product::create(['business_id' => $shop->id, 'name' => 'ورد', 'price' => 10, 'cost' => 4, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '92221111', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $before = [DB::table('inventory_movements')->count(), DB::table('journal_entries')->count(), (float) $product->fresh()->quantity];
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($shop->id, $customer, ['branch_id' => $branch->id], [
            ['product_id' => $product->id, 'description' => 'ورد', 'quantity' => 2, 'unit_price' => 10],
        ], $owner->id), $owner->id);
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $owner->id);

        $this->assertSame(0, DB::table('inventory_movements')->whereNotNull('source_type')->count(), 'حركةٌ بمستند');
        $this->assertSame($before[0], DB::table('inventory_movements')->count(), 'حركةُ مخزون');
        $this->assertSame($before[2], (float) $product->fresh()->quantity, 'الرصيدُ تحرّك');
        $this->assertSame(0, DB::table('journal_entries')->where('business_id', $shop->id)->where('source', 'like', '%تكلفة%')->count());
    }
}
