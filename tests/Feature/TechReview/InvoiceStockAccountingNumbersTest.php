<?php

namespace Tests\Feature\TechReview;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * أرقام محاسبيّة فعليّة لخصم المخزون عند الإصدار: 3 مزهريّات تكلفة الواحدة 4.000 = 12.000
 * (مدين 5100 / دائن 1400)، والرفّ 100 ← 97، وإصدارٌ مكرَّر لا يكرّر، وإلغاؤه يعكس ويعيد 100،
 * ومتجرٌ آخر لا يُمسّ.
 */
class InvoiceStockAccountingNumbersTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private function shop(string $name, string $email): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        Branch::create(['business_id' => $shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $user = User::create(['business_id' => $shop->id, 'name' => 'المالك', 'email' => $email, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $vase = Product::create(['business_id' => $shop->id, 'name' => 'مزهرية', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true]);
        $customer = Customer::create(['language' => 'ar', 'business_id' => $shop->id, 'name' => 'شركة', 'phone' => '9222'.random_int(1000, 9999), 'allow_credit_sales' => true, 'payment_terms_days' => 30]);

        return [$shop, $user, $vase, $customer];
    }

    /** مجموع الجانب الدائن/المدين لحساب بنظام الرمز في متجر */
    private function side(int $businessId, string $code, string $side, ?int $entryId = null): float
    {
        return (float) DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $businessId)->where('accounts.code', $code)
            ->when($entryId, fn ($q) => $q->where('journal_entries.id', $entryId))
            ->sum('journal_lines.'.$side);
    }

    public function test_issue_cost_entry_is_balanced_once_and_cancel_restores_the_shelf(): void
    {
        Carbon::setTestNow('2027-02-10 10:00:00');
        [$shop, $owner, $vase, $company] = $this->shop('متجر', 'a@acct.om');
        [$other, , $otherVase] = $this->shop('آخر', 'b@acct.om');
        $this->actingAs($owner);
        $this->policyOn((int) $shop->id, InvoiceStock::KEY, true, '2027-02-01');

        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $company->id, 'payment_method' => 'آجل', 'issued_at' => '2027-02-10',
            'items' => [['product_id' => $vase->id, 'description' => 'مزهرية', 'quantity' => 3, 'unit_price' => 10]],
        ])->assertSessionHasNoErrors();
        $invoice = CustomerInvoice::where('business_id', $shop->id)->firstOrFail();

        CustomerInvoices::issue(CustomerInvoice::findOrFail($invoice->id), $owner->id);
        // نداءٌ ثانٍ بالطلب نفسه: لا حركة ولا قيد ثانيان
        try {
            CustomerInvoices::issue(CustomerInvoice::findOrFail($invoice->id), $owner->id);
        } catch (\RuntimeException) {
        }

        $this->assertSame(97.0, (float) $vase->fresh()->quantity);
        $this->assertSame(1, InventoryMovement::where('source_type', InvoiceStock::SOURCE)->where('source_event', InvoiceStock::ISSUE)->where('business_id', $shop->id)->count());

        $cost = JournalEntry::where('business_id', $shop->id)->where('source', InvoiceStock::COST)->whereNull('reverses_id')->get();
        $this->assertCount(1, $cost);
        $this->assertSame(12.0, round($this->side($shop->id, '5100', 'debit', $cost[0]->id), 3));
        $this->assertSame(12.0, round($this->side($shop->id, '1400', 'credit', $cost[0]->id), 3));
        $this->assertSame(0.0, round($this->side($shop->id, '5100', 'credit', $cost[0]->id), 3));
        $this->assertSame(0.0, round($this->side($shop->id, '1400', 'debit', $cost[0]->id), 3));

        // الإيراد: 30.000 على الذمم/المبيعات متوازنٌ في كل قيود المتجر
        $this->assertSame(round($this->allSide($shop->id, 'debit'), 3), round($this->allSide($shop->id, 'credit'), 3));

        // عزل المستأجر: المتجر الآخر بلا حركة ولا قيد ورفّه كما هو
        $this->assertSame(100.0, (float) $otherVase->fresh()->quantity);
        $this->assertSame(0, InventoryMovement::where('business_id', $other->id)->count());
        $this->assertSame(0, JournalEntry::where('business_id', $other->id)->where('source', InvoiceStock::COST)->count());

        // الإلغاء: يعود الرفّ 100 ويُعكس القيد (5100 صافي صفر) مرّةً واحدة
        CustomerInvoices::cancel(CustomerInvoice::findOrFail($invoice->id), 'اختبار', $owner->id);
        CustomerInvoices::cancel(CustomerInvoice::findOrFail($invoice->id), 'اختبار', $owner->id);
        $this->assertSame(100.0, (float) $vase->fresh()->quantity);
        $this->assertSame(1, InventoryMovement::where('business_id', $shop->id)->where('source_event', InvoiceStock::CANCEL)->count());
        $this->assertSame(0.0, round($this->side($shop->id, '5100', 'debit') - $this->side($shop->id, '5100', 'credit'), 3));
        $this->assertSame(0.0, round($this->side($shop->id, '1400', 'credit') - $this->side($shop->id, '1400', 'debit'), 3));
        $this->assertSame(round($this->allSide($shop->id, 'debit'), 3), round($this->allSide($shop->id, 'credit'), 3));
        $this->assertSame(100.0, (float) $otherVase->fresh()->quantity);
    }

    private function allSide(int $businessId, string $side): float
    {
        return (float) DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $businessId)->sum('journal_lines.'.$side);
    }
}
