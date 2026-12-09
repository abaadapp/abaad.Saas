<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * قائمة المشتريات تقرأ الفترةَ الموحّدة — والرابطُ القديم `?month=` ما زال يعمل.
 *
 * و«مستحقّ للموردين» رصيدٌ حاليّ لا يتبدّل بالفترة.
 */
class ThePurchaseRegisterReadsTheSharedPeriodTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private User $owner;

    private Supplier $supplier;

    private Supplier $other;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::create(['name' => 'زهور مسقط', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        Currency::create([
            'business_id' => $this->business->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->business->id);
        $this->owner = User::create([
            'business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->supplier = Supplier::create(['business_id' => $this->business->id, 'name' => 'ورد الخليج']);
        $this->other = Supplier::create(['business_id' => $this->business->id, 'name' => 'مورّد آخر']);
    }

    private function order(string $date, float $total, ?Supplier $supplier = null): PurchaseOrder
    {
        $supplier ??= $this->supplier;

        return PurchaseOrder::create([
            'business_id' => $this->business->id,
            'number' => 'PO-'.random_int(1000, 999999),
            'supplier_id' => $supplier->id, 'supplier_name' => $supplier->name,
            'status' => 'مستلم', 'total' => $total, 'ordered_at' => $date,
        ]);
    }

    private function debt(string $date, float $total): SupplierInvoice
    {
        return SupplierInvoice::create([
            'business_id' => $this->business->id, 'supplier_id' => $this->supplier->id,
            'supplier_ref' => 'S-'.random_int(1000, 999999), 'issued_at' => $date,
            'subtotal' => $total, 'tax' => 0, 'total' => $total, 'paid' => 0,
            'status' => 'غير مدفوع', 'approval_status' => SupplierInvoices::APPROVED,
        ]);
    }

    private function page(string $query = ''): TestResponse
    {
        return $this->actingAs($this->owner)->get(route('admin.purchases.index').$query)->assertOk();
    }

    public function test_the_legacy_month_link_still_works(): void
    {
        $this->order('2025-09-10', 40);
        $this->order('2025-10-05', 70);

        $this->page('?month=2025-09')->assertInertia(fn (Assert $p) => $p
            ->where('summary.count', 1)->where('summary.total', 40)
            ->where('period.kind', 'month')->where('period.params.month', '2025-09'));

        $this->page('?month=all')->assertInertia(fn (Assert $p) => $p
            ->where('summary.count', 2)->where('summary.total', 110));
    }

    public function test_a_custom_period_bounds_the_rows(): void
    {
        $this->order('2025-09-10', 40);
        $this->order('2025-09-20', 25);
        $this->order('2025-10-05', 70);

        $this->page('?period=custom&from=2025-09-15&to=2025-10-05')->assertInertia(fn (Assert $p) => $p
            ->where('summary.count', 2)->where('summary.total', 95));
    }

    public function test_a_purchase_next_month_is_not_in_the_default_month(): void
    {
        $this->order(now()->startOfMonth()->addDays(2)->toDateString(), 30);
        $this->order(now()->addMonthNoOverflow()->startOfMonth()->addDay()->toDateString(), 500);

        $this->page()->assertInertia(fn (Assert $p) => $p->where('summary.count', 1)->where('summary.total', 30));
    }

    public function test_the_supplier_filter_is_kept_with_the_period(): void
    {
        $this->order('2025-09-10', 40);
        $this->order('2025-09-11', 15, $this->other);

        $this->page('?month=2025-09&supplier='.$this->other->id)->assertInertia(fn (Assert $p) => $p
            ->where('summary.count', 1)->where('summary.total', 15)
            ->where('filters.supplier', (string) $this->other->id)
            ->where('filters.month', '2025-09'));
    }

    public function test_what_is_owed_to_suppliers_does_not_follow_the_period(): void
    {
        $this->debt('2025-09-10', 60);
        $this->debt('2025-10-10', 40);

        foreach (['?month=2025-09', '?month=2024-01', '?month=all', '?period=year&year=2025'] as $q) {
            $this->page($q)->assertInertia(fn (Assert $p) => $p->where('summary.outstanding', 100));
        }
    }
}
