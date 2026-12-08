<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\User;
use App\Support\Ledger;
use App\Support\StockLedger;
use App\Support\StockLosses;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * فقدُ قطعةِ أمانةٍ لا يُنقص مخزونًا لا يملكه المحلّ.
 *
 * بضاعةُ البوتيك خارجَ الميزانية (`Boutiques::CONSIGNED_COST`): لا مدين 1400 يوم دخلت، فلا دائن 1400 يوم فُقدت.
 * الأصل كميةٌ فقط. وإن نصّ الاتّفاقُ أن يتحمّل المحلُّ الفقدَ فمدين «فاقد وتلف» ودائن مستحقّات البوتيكات
 * بحصّة البوتيك من القطعة — بعلمٍ صريحٍ لا افتراضًا.
 */
class AConsignedPieceLossIsNotTheShopsInventoryTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private Branch $branch;

    private Boutique $boutique;

    private Product $piece;

    private Product $own;

    protected function setUp(): void
    {
        parent::setUp();
        $this->business = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->branch = Branch::create(['business_id' => $this->business->id, 'name' => 'مسقط']);
        Currency::create(['business_id' => $this->business->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->business->id);
        $this->actingAs(User::create(['business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@c.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']));

        $this->boutique = Boutique::create(['business_id' => $this->business->id, 'name' => 'ب', 'commission_rate' => 10, 'active' => true]);
        // بطاقةُ القطعة تحمل تكلفةً غير صفر (4) — وهو ما كان يُقيَّد خطأً
        $this->piece = Product::create(['business_id' => $this->business->id, 'name' => 'قطعة أمانة', 'sku' => 'C-1', 'price' => 10, 'cost' => 4, 'quantity' => 10, 'active' => true, 'boutique_id' => $this->boutique->id]);
        $this->own = Product::create(['business_id' => $this->business->id, 'name' => 'قطعة المحلّ', 'sku' => 'O-1', 'price' => 10, 'cost' => 4, 'quantity' => 10, 'active' => true]);
        foreach ([$this->piece, $this->own] as $p) {
            BranchStock::create(['business_id' => $this->business->id, 'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity' => 10]);
        }
    }

    private function lose(Product $p, int $qty, array $extra = []): void
    {
        $this->post(route('admin.inventory.adjustments.store'), $extra + [
            'branch_id' => $this->branch->id, 'product_id' => $p->id, 'quantity_delta' => $qty, 'reason' => 'تلف', 'adjusted_at' => now()->toDateString(),
        ])->assertSessionHasNoErrors();
    }

    private function bal(string $key): float
    {
        return round(Ledger::account($this->business->id, $key)->balance(), 3);
    }

    public function test_a_lost_consigned_piece_moves_quantity_only(): void
    {
        $this->lose($this->piece, 3);

        $this->assertSame(7, (int) $this->piece->fresh()->quantity, 'الكمية تنقص');
        $this->assertSame(0, JournalEntry::where('source', StockLosses::SOURCE)->count(), 'لا قيدَ لأمانةٍ مفقودة');
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertSame(0, Expense::count());
    }

    public function test_a_stocktake_shortage_of_a_consigned_piece_posts_nothing(): void
    {
        $this->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->branch->id, 'counts' => [$this->piece->id => 7]])->assertRedirect();

        $this->assertSame(7, (int) $this->piece->fresh()->quantity);
        $this->assertSame(0, JournalEntry::where('source', StockLosses::SOURCE)->count());
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(0, Expense::count());
    }

    public function test_a_stocktake_surplus_of_a_consigned_piece_posts_nothing(): void
    {
        $this->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->branch->id, 'counts' => [$this->piece->id => 13]])->assertRedirect();

        $this->assertSame(13, (int) $this->piece->fresh()->quantity);
        $this->assertSame(0, JournalEntry::where('source', StockLosses::SOURCE)->count());
        $this->assertSame(0.0, $this->bal('inventory'));
    }

    public function test_a_manual_stock_movement_of_a_consigned_piece_posts_nothing(): void
    {
        StockLedger::note($this->business->id, $this->branch->id, $this->piece, -2, StockLedger::MANUAL, 'م');

        $this->assertSame(0, JournalEntry::where('source', StockLosses::SOURCE)->count());
        $this->assertSame(0.0, $this->bal('inventory'));
    }

    public function test_the_shop_own_stock_is_unchanged(): void
    {
        $this->lose($this->own, 3);

        $this->assertSame(-12.0, $this->bal('inventory'));
        $this->assertSame(12.0, $this->bal('other_expenses'));
        $this->assertSame(0.0, $this->bal('stock_loss'));
        $this->assertSame(12.0, (float) Expense::sole()->amount);
    }

    public function test_when_the_shop_bears_the_loss_it_owes_the_boutique_its_share(): void
    {
        $this->boutique->update(['shop_bears_loss' => true]);

        $this->lose($this->piece, 3);

        // حصّةُ البوتيك من القطعة: ١٠ − ١٠٪ = ٩ × ٣
        $this->assertSame(27.0, $this->bal('stock_loss'));
        $this->assertSame(27.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('other_expenses'));
        $this->assertSame('5120', Ledger::account($this->business->id, 'stock_loss')->code);
        $this->assertSame(27.0, (float) Expense::sole()->amount, 'الخسارةُ تُنقص الربح الذي يُقرأ من المصروفات');
        $this->assertTrue(Ledger::trialBalance($this->business->id)['balanced']);
    }

    public function test_the_flag_can_be_given_per_adjustment_without_the_boutique_default(): void
    {
        $this->lose($this->piece, 2, ['shop_bears_loss' => 1]);

        $this->assertSame(18.0, $this->bal('stock_loss'));
        $this->assertSame(18.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('inventory'));
    }

    public function test_the_flag_never_touches_the_shop_own_stock(): void
    {
        $this->lose($this->own, 3, ['shop_bears_loss' => 1]);

        $this->assertSame(-12.0, $this->bal('inventory'));
        $this->assertSame(0.0, $this->bal('stock_loss'));
        $this->assertSame(0.0, $this->bal('boutique_payable'));
    }
}
