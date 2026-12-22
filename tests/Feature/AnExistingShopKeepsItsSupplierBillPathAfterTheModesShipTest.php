<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\SupplierInvoice;
use App\Support\SupplierBillMode;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * الدفعة الثانية (#458 + #468): بعد الهجرة والنشر يبقى كلُّ متجرٍ قائمٍ على مساره حتى يختار طريقته بنفسه.
 *
 * - المتجرُ العاديّ: `legacy` — لا صفَّ إعداد يُكتب، ولا تسوية، ولا طبيعة، والسندُ المعتمد بلا لقطة طريقة.
 * - متجرُ سعود (`SaudPurchases::allowed`): `legacy_saud` — لا يُحوَّل إلى «التسوية الشهريّة» تلقائيًّا،
 *   وشاشةُ التسويات مغلقة (404)، ولا يُكتب له إعدادٌ ولا تسوية.
 */
class AnExistingShopKeepsItsSupplierBillPathAfterTheModesShipTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private function approveABill(string $ref): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => $ref, 'issued_at' => '2027-01-20', 'subtotal' => 40, 'tax' => 0,
        ])->assertSessionHasNoErrors();
        $bill = SupplierInvoice::where('business_id', $this->shop->id)->where('supplier_ref', $ref)->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $bill->id))->assertSessionHasNoErrors();

        return $bill->fresh();
    }

    private function assertUntouched(string $expected, SupplierInvoice $bill): void
    {
        $this->assertNull(SupplierBillMode::chosen($this->shop->id), 'لم يُختر شيء');
        $this->assertSame($expected, SupplierBillMode::of($this->shop->id));
        $this->assertFalse(SupplierBillMode::hasSettlements($this->shop->id));
        $this->assertSame(0, Setting::where('business_id', $this->shop->id)->where('key', SupplierBillMode::KEY)->count(), 'لا صفَّ إعداد يُكتب');
        $this->assertSame(0, DB::table('supplier_settlements')->where('business_id', $this->shop->id)->count(), 'لا تسوية');
        $this->assertSame(SupplierInvoices::APPROVED, $bill->approval_status);
        $this->assertNull($bill->settlement_mode, 'لا لقطةَ طريقة');
        $this->assertNull($bill->settlement_id);
        $this->assertNull($bill->purchase_nature);
        $this->get(route('admin.purchases.settlements'))->assertNotFound();
    }

    public function test_an_ordinary_existing_shop_stays_legacy_and_nothing_is_written_for_it(): void
    {
        $this->openShop(false);
        $this->assertUntouched(SupplierBillMode::LEGACY, $this->approveABill('L-1'));
    }

    public function test_saud_stays_legacy_saud_and_is_never_moved_to_the_monthly_settlement(): void
    {
        $this->openShop(false);
        config(['storefront.saud_purchases_expense_link_businesses' => [$this->shop->id]]);

        $this->assertUntouched(SupplierBillMode::LEGACY_SAUD, $this->approveABill('S-1'));
        $this->assertTrue(SupplierBillMode::paysFromChosenAccount($this->shop->id), 'سلوكُ سعود القائم: السدادُ من حسابٍ يُختار كما كان');
    }
}
