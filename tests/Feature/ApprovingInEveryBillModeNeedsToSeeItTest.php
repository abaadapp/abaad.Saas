<?php

namespace Tests\Feature;

use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Models\User;
use App\Support\Ledger;
use App\Support\Permissions;
use App\Support\SupplierBillMode;
use App\Support\SupplierInvoices;
use App\Support\SupplierSettlements;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * المراجعة المجمَّعة (#468 × #458): «لا يُعتمد ما لا يُرى» في كلّ طريقة، لا في مسار main وحده.
 *
 * - اعتمادُ السند (`SupplierPayments::approve` في «الصرف المباشر»، و`SupplierInvoices::approve` في «التسوية الشهريّة»)
 *   والاعتمادُ الفوريّ عند الحفظ (`approve_now`) يشترطان العرضَ والاعتمادَ معًا.
 * - واعتمادُ التسوية الشهريّة كذلك، في الباب وفي الخدمة.
 * - الصلاحيّات مستقلّة: العرضُ وحده لا يعتمد، والاعتمادُ وحده لا يعتمد، ولا تُمنح إحداهما بالأخرى.
 */
class ApprovingInEveryBillModeNeedsToSeeItTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private int $n = 0;

    /** @param  list<string>  $actions */
    private function staff(array $actions): User
    {
        return User::create([
            'business_id' => $this->shop->id, 'name' => 'موظّف', 'email' => 's'.(++$this->n).'@abaad.om',
            'password' => bcrypt('x'), 'role' => 'employee', 'status' => 'نشط',
            'permissions' => ['purchases', ...$actions], 'permissions_known' => '2999-12',
        ]);
    }

    private function body(string $ref, bool $now = false): array
    {
        return array_filter([
            'supplier_id' => $this->supplier->id, 'supplier_ref' => $ref, 'issued_at' => '2027-01-20',
            'subtotal' => 50, 'tax' => 0, 'purchase_nature' => 'direct_nonstock', 'approve_now' => $now ?: null,
        ], fn ($v) => $v !== null);
    }

    private function billBy(User $by, string $ref, bool $now = false): SupplierInvoice
    {
        $this->actingAs($by)->post(route('admin.purchases.invoices.store'), $this->body($ref, $now))->assertSessionHasNoErrors();

        return SupplierInvoice::where('business_id', $this->shop->id)->where('supplier_ref', $ref)->firstOrFail();
    }

    private function payable(): float
    {
        return round(Ledger::balance($this->shop->id, 'payable'), 3);
    }

    /** @return array<string, array{string}> */
    public static function modes(): array
    {
        return ['الصرف المباشر' => [SupplierBillMode::DIRECT], 'التسوية الشهرية' => [SupplierBillMode::MONTHLY]];
    }

    #[DataProvider('modes')]
    public function test_approving_a_bill_needs_view_and_approve_together_in_every_mode(string $mode): void
    {
        $this->openShop(false, $mode);
        $bill = $this->billBy($this->owner, 'A-1');

        foreach ([[Permissions::INVOICE_APPROVE], [Permissions::INVOICE_VIEW]] as $only) {
            $this->actingAs($this->staff($only))->post(route('admin.purchases.invoices.approve', $bill->id))->assertForbidden();
            $this->assertSame(SupplierInvoices::PENDING, $bill->fresh()->approval_status);
            $this->assertSame(0.0, $this->payable());
        }

        $this->actingAs($this->staff([Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE]))
            ->post(route('admin.purchases.invoices.approve', $bill->id))->assertSessionHasNoErrors();
        $this->assertSame(SupplierInvoices::APPROVED, $bill->fresh()->approval_status);
        $this->assertSame(50.0, $this->payable());
    }

    #[DataProvider('modes')]
    public function test_save_and_approve_now_without_view_stays_pending_in_every_mode(string $mode): void
    {
        $this->openShop(false, $mode);

        $blind = $this->billBy($this->staff([Permissions::INVOICE_CREATE, Permissions::INVOICE_APPROVE]), 'NOW-1', true);
        $this->assertSame(SupplierInvoices::PENDING, $blind->approval_status);
        $this->assertSame(0.0, $this->payable());

        $seen = $this->billBy($this->staff([Permissions::INVOICE_CREATE, Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE]), 'NOW-2', true);
        $this->assertSame(SupplierInvoices::APPROVED, $seen->approval_status);
        $this->assertSame(50.0, $this->payable());
    }

    public function test_approving_a_monthly_settlement_needs_view_and_approve_together(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $bill = $this->billBy($this->owner, 'S-1');
        $this->post(route('admin.purchases.invoices.approve', $bill->id))->assertSessionHasNoErrors();
        $s = SupplierSettlement::where('business_id', $this->shop->id)->where('month', '2027-01')->firstOrFail();
        $this->assertTrue(SupplierSettlements::isReady($s));

        foreach ([[Permissions::INVOICE_APPROVE], [Permissions::INVOICE_VIEW]] as $only) {
            $by = $this->staff($only);
            $this->actingAs($by)->post(route('admin.purchases.settlements.approve', $s->id))->assertForbidden();
            $this->assertSame(SupplierSettlements::OPEN, $s->fresh()->status);

            // والخدمةُ نفسُها تردّ — لا يكفي الباب
            try {
                SupplierSettlements::approve($this->shop->id, $s->id, $by);
                $this->fail('اعتُمدت التسوية بلا '.($only[0] === Permissions::INVOICE_VIEW ? 'اعتماد' : 'عرض'));
            } catch (\Illuminate\Auth\Access\AuthorizationException) {
            }
            $this->assertSame(SupplierSettlements::OPEN, $s->fresh()->status);
        }

        $this->actingAs($this->staff([Permissions::INVOICE_VIEW, Permissions::INVOICE_APPROVE]))
            ->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();
        $this->assertSame(SupplierSettlements::APPROVED, $s->fresh()->status);
    }
}
