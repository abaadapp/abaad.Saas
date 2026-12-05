<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\Product;
use App\Models\User;
use App\Support\Ledger;
use App\Support\StockLedger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * ردُّ بضاعةٍ إلى المخزون يدويًّا يُقيَّد مدين 1400 / دائن 5100 (تكلفة البضاعة المباعة) — لا 5900.
 *
 * البضاعةُ المردودةُ أو الزائدةُ في العدّ تُنقص تكلفةَ ما بِيع (IAS 2)، لا «مصروفاتٍ أخرى».
 * والنقصُ يبقى مدين 5900 / دائن 1400 كما هو.
 */
class AManualStockReturnCreditsTheCostOfGoodsTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private Branch $branch;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->business->id, 'name' => 'مسقط']);
        Currency::create(['business_id' => $this->business->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->business->id);
        $this->actingAs(User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@m.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']));
        $this->product = Product::create(['business_id' => $this->business->id, 'name' => 'قطعة', 'sku' => 'R-1', 'price' => 10, 'cost' => 4, 'quantity' => 10, 'active' => true]);
        BranchStock::create(['business_id' => $this->business->id, 'branch_id' => $this->branch->id, 'product_id' => $this->product->id, 'quantity' => 10]);
    }

    private function bal(string $key): float
    {
        return round(Ledger::account($this->business->id, $key)->balance(), 3);
    }

    private function assertCreditedToCogs(float $amount): void
    {
        $this->assertSame($amount, $this->bal('inventory'), 'المخزون يزيد بتكلفة ما عاد');
        // رصيدُ 5100 مدينٌ طبعًا: الدائنُ يُظهره سالبًا
        $this->assertSame(-$amount, $this->bal('cogs'), 'يُخفَّض 5100 لا 5900');
        $this->assertSame(0.0, $this->bal('other_expenses'), 'لا شيء في 5900');
        $this->assertSame(0, Expense::count(), 'الزيادةُ لا تُكتب مصروفًا سالبًا');
        $this->assertTrue(Ledger::trialBalance($this->business->id)['balanced']);
    }

    public function test_a_manual_adjustment_that_adds_stock_credits_cogs(): void
    {
        $this->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->branch->id, 'product_id' => $this->product->id, 'quantity_delta' => 3, 'reason' => 'تصحيح', 'adjusted_at' => now()->toDateString(),
        ])->assertSessionHasNoErrors();

        $this->assertCreditedToCogs(12.0);
    }

    public function test_a_manual_stock_movement_that_adds_stock_credits_cogs(): void
    {
        StockLedger::note($this->business->id, $this->branch->id, $this->product, 3, StockLedger::MANUAL, 'م');

        $this->assertCreditedToCogs(12.0);
    }

    public function test_a_stocktake_surplus_credits_cogs_at_unit_cost(): void
    {
        $this->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->branch->id, 'counts' => [$this->product->id => 13]])->assertRedirect();

        $this->assertCreditedToCogs(12.0);
    }

    public function test_a_loss_still_debits_other_expenses_and_credits_inventory(): void
    {
        $this->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->branch->id, 'product_id' => $this->product->id, 'quantity_delta' => 3, 'reason' => 'تلف', 'adjusted_at' => now()->toDateString(),
        ])->assertSessionHasNoErrors();

        $this->assertSame(-12.0, $this->bal('inventory'));
        $this->assertSame(12.0, $this->bal('other_expenses'));
        $this->assertSame(0.0, $this->bal('cogs'));
    }
}
