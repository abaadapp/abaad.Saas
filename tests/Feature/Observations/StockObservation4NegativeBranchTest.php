<?php

namespace Tests\Feature\Observations;

use App\Models\BranchStock;
use App\Models\Product;

/**
 * رصد ٤ — نموذج المنتج والتعديل السريع يكتبان كمّيّةً مطلقة، والفرق كلُّه يذهب للفرع النشط بلا فحص.
 *
 * يوثّق السلوك الحاليّ لا المقصود. الأساس: ١٠ في مسقط و٥ في صلالة (الإجمالي ١٥)، والفرع النشط (الجلسة) صلالة.
 */
class StockObservation4NegativeBranchTest extends StockObservationCase
{
    /** @return array{0: Product, 1: int, 2: int} */
    private function twoBranchProduct(): array
    {
        $p = $this->addProduct('وردة', 15, '5');
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);

        return [$p, $this->muscat->id, $this->salalah->id];
    }

    private function book(Product $p, int $branchId): int
    {
        return (int) BranchStock::where('product_id', $p->id)->where('branch_id', $branchId)->value('quantity');
    }

    public function test_the_product_form_drives_the_active_branch_negative_while_the_total_stays_equal_to_the_sum(): void
    {
        [$p, $m, $s] = $this->twoBranchProduct();
        $before = $this->snap();

        $this->withSession(['current_branch' => $s])->actingAs($this->owner)->put(route('admin.products.update', $p->id), [
            'name' => 'وردة', 'price' => '9', 'cost' => '5', 'quantity' => 5, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();
        $after = $this->snap();
        $this->log('form 15->5 active=salalah', ['muscat' => $this->book($p, $m), 'salalah' => $this->book($p, $s), 'total' => $after['qty_total'], 'before' => $before, 'after' => $after]);

        $this->assertSame(10, $this->book($p, $m), 'مسقط لم يُمسّ');
        $this->assertSame(-5, $this->book($p, $s), 'صلالة سالب: ٥ − ١٠');
        $this->assertSame(5, $after['qty_total']);
        $this->assertSame(5, $after['branch_total'], 'الإجمالي = مجموع الفروع (سالب+موجب) فالثابت المجرَّد سليم والفروع كاذبة');
        // والدفتر سُجّل فيه هالكٌ بقيمة ١٠ قطع (٥٠٫٠٠٠) — يطابق الرفّ الكلّيّ
        $this->assertSame($after['inventory_assets_mils'], $after['inventory_ledger_mils']);
        $this->assertTrue($after['tb_balanced']);
    }

    public function test_the_quick_update_does_the_same(): void
    {
        [$p, $m, $s] = $this->twoBranchProduct();

        $this->withSession(['current_branch' => $s])->actingAs($this->owner)->patch(route('admin.products.quick', $p->id), ['quantity' => 5])
            ->assertSessionHasNoErrors();

        $this->assertSame(10, $this->book($p, $m));
        $this->assertSame(-5, $this->book($p, $s));
        $this->assertSame(5, (int) $p->fresh()->quantity);
    }

    public function test_the_stock_adjustments_screen_and_the_movements_door_refuse_the_same_deduction(): void
    {
        // الشاهد المقارِن: البابان الآخران يحرسان رصيد الفرع بـ`BranchStock::draw`
        [$p, , $s] = $this->twoBranchProduct();
        $before = $this->snap();

        $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $s, 'product_id' => $p->id, 'quantity_delta' => -10, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10',
        ])->assertSessionHasErrors('quantity_delta');
        $this->actingAs($this->owner)->post(route('admin.inventory.store'), [
            'product_id' => $p->id, 'branch_id' => $s, 'type' => 'خصم كمية', 'quantity' => 10,
        ])->assertSessionHasErrors('quantity');
        $this->assertSame($before, $this->snap());
    }

    public function test_with_no_active_branch_in_the_session_the_first_branch_takes_the_whole_delta(): void
    {
        [$p, $m, $s] = $this->twoBranchProduct();

        // الإنقاص بما يزيد عن رصيد مسقط (١٠) يجعله سالبًا أيضًا: ١٥ → ٣ فرقٌ −١٢ يقع على مسقط (١٠) فيصير −٢
        $this->actingAs($this->owner)->put(route('admin.products.update', $p->id), [
            'name' => 'وردة', 'price' => '9', 'cost' => '5', 'quantity' => 3, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();

        $this->assertSame(-2, $this->book($p, $m));
        $this->assertSame(5, $this->book($p, $s));
        $this->assertSame(3, (int) $p->fresh()->quantity);
    }
}
