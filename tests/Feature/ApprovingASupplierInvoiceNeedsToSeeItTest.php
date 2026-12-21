<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * اعتمادُ السند يشترط عرضَه — والصلاحيّات مستقلّة لا تُمنح إحداها بالأخرى.
 *
 * المعتمِدُ بلا «عرض» كان يعتمد ما لا يراه: الصفحةُ والقائمةُ تُغلقان دونه
 * لكنّ مسارَ الاعتماد نفسَه لا يسأل عن العرض.
 */
class ApprovingASupplierInvoiceNeedsToSeeItTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private SupplierInvoice $invoice;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::create(['name' => 'زهور مسقط', 'type' => 'عام', 'status' => 'نشط']);
        Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        Ledger::seedChart($this->business->id);
        $supplier = Supplier::create(['business_id' => $this->business->id, 'name' => 'ورد الخليج']);

        $this->invoice = SupplierInvoices::create($this->business->id, [
            'supplier_id' => $supplier->id, 'supplier_ref' => 'S-1',
            'issued_at' => now()->toDateString(), 'subtotal' => 100, 'tax' => 0,
        ], $this->staff(['x'], 'w@abaad.om'));
    }

    /** @param  list<string>  $actions */
    private function staff(array $actions, string $email): User
    {
        return User::create([
            'business_id' => $this->business->id, 'name' => $email, 'email' => $email,
            'password' => bcrypt('password'), 'role' => 'employee', 'status' => 'نشط',
            // قسمُ «المشتريات» يفتح الباب لا الفعل، والقائمةُ مؤشَّرةٌ بالنسخة الحاليّة فلا يرث شيئًا من قسمه
            'permissions' => ['purchases', ...$actions], 'permissions_known' => '2999-12',
        ]);
    }

    public function test_approve_without_view_is_forbidden(): void
    {
        $user = $this->staff([Permissions::INVOICE_APPROVE], 'a@abaad.om');

        $this->actingAs($user)->post(route('admin.purchases.invoices.approve', $this->invoice->id))->assertForbidden();

        $this->assertSame(SupplierInvoices::PENDING, $this->invoice->fresh()->approval_status);
    }

    public function test_view_and_approve_together_succeed(): void
    {
        $user = $this->staff([Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE], 'b@abaad.om');

        $this->actingAs($user)->post(route('admin.purchases.invoices.approve', $this->invoice->id))
            ->assertSessionHasNoErrors();

        $this->assertSame(SupplierInvoices::APPROVED, $this->invoice->fresh()->approval_status);
    }

    public function test_view_alone_cannot_approve(): void
    {
        $user = $this->staff([Permissions::INVOICE_VIEW], 'c@abaad.om');

        $this->actingAs($user)->post(route('admin.purchases.invoices.approve', $this->invoice->id))->assertForbidden();

        $this->assertSame(SupplierInvoices::PENDING, $this->invoice->fresh()->approval_status);
    }
}
