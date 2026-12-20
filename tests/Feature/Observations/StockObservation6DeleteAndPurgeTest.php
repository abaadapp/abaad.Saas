<?php

namespace Tests\Feature\Observations;

use App\Models\BranchStock;
use App\Models\Expense;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\StockAdjustment;

/**
 * رصد ٦ — حذفُ صنفٍ له رصيد ومحوُه لا يكتبان قيدًا، والمحو يحذف صفوف `stock_adjustments`
 * (cascade) وتبقى قيودُها ومصروفاتها. يوثّق السلوك الحاليّ لا المقصود.
 */
class StockObservation6DeleteAndPurgeTest extends StockObservationCase
{
    public function test_deleting_a_product_with_stock_writes_no_entry_and_the_ledger_keeps_its_value(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $before = $this->snap();

        // بلا إقرار: تحذيرٌ ولا حذف
        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id))->assertSessionHas('toast');
        $this->assertNull($p->fresh()->deleted_at);

        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id), ['ack_stock' => 1]);
        $this->assertNotNull(Product::withTrashed()->find($p->id)->deleted_at);
        $after = $this->snap();
        $this->log('soft delete qty10 cost5', ['before' => $before, 'after' => $after]);

        $this->assertSame($before['entries'], $after['entries'], 'لا قيد');
        $this->assertSame(50000, $after['inventory_ledger_mils'], 'الدفتر ما زال يحمل قيمة الصنف المحذوف');
        // أمّا `snap` فيقرأ الأصناف غير المحذوفة (الافتراضيّ): قيمة الرفّ صفر
        $this->assertSame(0, $after['inventory_assets_mils']);
        $this->assertSame(50000, $after['inventory_ledger_mils'] - $after['inventory_assets_mils']);
        // والرصيد يبقى في الصنف المحذوف وفي branch_stocks (يعود بالاستعادة)
        $this->assertSame(10, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->assertSame(10, (int) Product::withTrashed()->find($p->id)->quantity);

        // والاستعادة تعيد الانسجام
        $this->actingAs($this->owner)->post(route('admin.products.restore', $p->id));
        $this->assertSame(0, $this->snap()['inventory_ledger_mils'] - $this->snap()['inventory_assets_mils']);
    }

    public function test_purging_a_product_with_stock_deletes_stock_and_adjustment_rows_but_not_their_entries_or_expenses(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        // تعديلٌ بسبب (تلف ٢) يكتب صفّ تعديل + مصروف هالك + قيد
        $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity_delta' => -2, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10',
        ])->assertSessionHasNoErrors();
        $mid = $this->snap();
        $this->assertSame(1, $mid['adjustments']);
        $this->assertSame(1, $mid['expenses']);
        $this->assertSame(40000, $mid['inventory_ledger_mils']);
        $expense = Expense::where('business_id', $this->shop->id)->first();

        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id), ['ack_stock' => 1]);
        $this->actingAs($this->owner)->delete(route('admin.products.purge', $p->id))->assertSessionHas('toast');
        $after = $this->snap();
        $this->log('purge after adjustment', ['mid' => $mid, 'after' => $after, 'expense_ref' => $expense?->reference ?? null]);

        $this->assertSame(0, Product::withTrashed()->where('id', $p->id)->count(), 'مُحي');
        $this->assertSame(0, BranchStock::where('product_id', $p->id)->count());
        $this->assertSame(0, StockAdjustment::where('business_id', $this->shop->id)->count(), 'صفّ التعديل حُذف بالتسلسل');
        $this->assertSame(1, Expense::withTrashed()->where('business_id', $this->shop->id)->count(), 'مصروف الهالك باقٍ');
        $this->assertSame($mid['entries'], JournalEntry::where('business_id', $this->shop->id)->count(), 'قيودُه باقية، ولا قيد جديد للرصيد الباقي (٨ قطع)');
        // الدفتر ما زال ٤٠٫٠٠٠ (٨×٥) ولا صنف
        $this->assertSame(40000, $after['inventory_ledger_mils']);
        $this->assertSame(0, $after['inventory_assets_mils']);
        $this->assertTrue($after['tb_balanced']);
        // ولا أثر لحركاتِ المخزون إلا ما بقي من أسماء (product_id صار null أو الصفّ باقٍ؟)
        $this->log('movements after purge', InventoryMovement::where('business_id', $this->shop->id)->get(['product_id', 'product_name', 'type', 'quantity'])->toArray());
    }

    public function test_another_shop_cannot_delete_or_purge_my_product(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id), ['ack_stock' => 1]);
        $before = $this->snap();

        $this->actingAs($this->otherOwner)->delete(route('admin.products.destroy', $p->id), ['ack_stock' => 1])->assertNotFound();
        $this->actingAs($this->otherOwner)->delete(route('admin.products.purge', $p->id))->assertNotFound();
        $this->actingAs($this->otherOwner)->post(route('admin.products.restore', $p->id))->assertNotFound();

        $this->assertSame(1, Product::withTrashed()->where('id', $p->id)->count());
        $this->assertSame(10, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->assertSame($before, $this->snap());
    }
}
