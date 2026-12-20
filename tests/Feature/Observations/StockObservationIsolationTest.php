<?php

namespace Tests\Feature\Observations;

/**
 * رصد عزل المتاجر على أبواب المخزون: معرّفاتُ متجرٍ آخر (صنفًا وفرعًا) على كلّ بابٍ تُردّ ولا يتغيّر شيءٌ عنده.
 * يوثّق السلوك الحاليّ؛ أيّ نجاحٍ هنا ثغرةٌ أمنيّة يجب رفعها فورًا.
 * (الحركة اليدويّة والتراجع عن الاستيراد والحذف والمحو في ملفّاتها.)
 */
class StockObservationIsolationTest extends StockObservationCase
{
    public function test_every_stock_door_refuses_the_other_shops_product_and_branch_and_leaves_both_shops_untouched(): void
    {
        $mine = $this->addProduct('وردتي', 10, '5');
        $theirs = $this->addProduct('وردتهم', 10, '5', $this->otherOwner);
        $myBefore = $this->snap();
        $theirBefore = $this->snap($this->other);
        $as = $this->actingAs($this->owner);

        // الجرد: فرعُ غيري → رفض؛ صنفُ غيري في فرعي → يُتجاهل بصمت
        $as->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->otherBranch->id, 'counts' => [$mine->id => 3]])->assertSessionHasErrors('branch_id');
        $as->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->muscat->id, 'counts' => [$theirs->id => 3]])->assertSessionHasNoErrors();

        // التعديلات: صنفُ غيري → خطأ تحقّق (exists)، فرعُ غيري → رفض
        $as->post(route('admin.inventory.adjustments.store'), ['branch_id' => $this->muscat->id, 'product_id' => $theirs->id, 'quantity_delta' => -2, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10'])->assertSessionHasErrors('product_id');
        $as->post(route('admin.inventory.adjustments.store'), ['branch_id' => $this->otherBranch->id, 'product_id' => $mine->id, 'quantity_delta' => -2, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10'])->assertSessionHasErrors('branch_id');

        // نموذج المنتج والتعديل السريع والحذف بمعرّف غيري → ٤٠٤
        $as->put(route('admin.products.update', $theirs->id), ['name' => 'x', 'price' => '9', 'cost' => '5', 'quantity' => 1, 'tracks_stock' => 1])->assertNotFound();
        $as->patch(route('admin.products.quick', $theirs->id), ['quantity' => 1])->assertNotFound();
        $as->delete(route('admin.products.destroy', $theirs->id), ['ack_stock' => 1])->assertNotFound();

        $this->assertSame($myBefore, $this->snap());
        $this->assertSame($theirBefore, $this->snap($this->other));
        $this->assertSame(10, (int) $theirs->fresh()->quantity);
    }
}
