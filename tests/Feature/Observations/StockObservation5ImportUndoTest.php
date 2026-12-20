<?php

namespace Tests\Feature\Observations;

use App\Models\BranchStock;
use App\Models\ImportBatch;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use Illuminate\Http\UploadedFile;

/**
 * رصد ٥ — التراجع عن استيراد المنتجات لا يعكس قيود الدفتر كاملة.
 *
 * يوثّق السلوك الحاليّ لا المقصود. كلُّه عبر أبواب HTTP الحقيقيّة: رفع ← تأكيد ← تراجع.
 */
class StockObservation5ImportUndoTest extends StockObservationCase
{
    private function importCsv(string $body, array $extra = []): void
    {
        $path = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        file_put_contents($path, "\xEF\xBB\xBF".$body);
        $this->actingAs($this->owner)->post(route('admin.products.import.upload'), array_merge([
            'file' => new UploadedFile($path, 'p.csv', 'text/csv', null, true), 'branch_id' => $this->muscat->id,
        ], $extra))->assertRedirect(route('admin.products.import.preview'));
        $this->actingAs($this->owner)->post(route('admin.products.import.confirm'))->assertSessionHasNoErrors();
    }

    private function undo(): void
    {
        $this->actingAs($this->owner)->post(route('admin.products.import.undo'))->assertRedirect(route('admin.products.index'));
    }

    public function test_undoing_an_import_purges_the_created_product_but_leaves_its_opening_balance_entry(): void
    {
        $before = $this->snap();

        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,3,12\n");
        $imported = $this->snap();
        $this->assertSame($before['inventory_ledger_mils'] + 36000, $imported['inventory_ledger_mils'], 'قيد رصيدٍ افتتاحيّ ١٢×٣');

        $this->undo();
        $after = $this->snap();
        $this->log('import new qty12 cost3 then undo', ['before' => $before, 'imported' => $imported, 'after' => $after]);

        $this->assertSame(0, Product::withTrashed()->where('business_id', $this->shop->id)->count(), 'الصنف مُحي نهائيًّا');
        $this->assertSame(0, BranchStock::count());
        // القيد باقٍ: ٣٦٫٠٠٠ في حساب المخزون ولا صنف يقابله
        $this->assertSame($before['entries'] + 1, $after['entries'], 'قيدٌ واحد باقٍ، ولا قيد عكس');
        $this->assertSame(36000, $after['inventory_ledger_mils']);
        $this->assertSame(0, $after['inventory_assets_mils']);
        $this->assertTrue($after['tb_balanced'], 'الميزان متوازن (المخزون مدين ٣٦ ورأس المال دائن ٣٦) — الخلل في صدق المخزون لا التوازن');
        // وحركة الاستيراد باقية بلا صنف
        $this->assertSame(1, InventoryMovement::where('business_id', $this->shop->id)->count());
        $this->assertNotNull(ImportBatch::first()->undone_at);
    }

    public function test_undoing_an_update_values_the_reversal_at_the_restored_cost_not_the_import_day_cost(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $before = $this->snap();
        $this->assertSame(30000, $before['inventory_ledger_mils']);

        // الملف يرفع الكمية إلى ٢٠ ويغيّر التكلفة إلى ٨
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\n");
        $imported = $this->snap();
        $this->assertSame(20, $imported['qty_total']);
        // الزيادة (+١٠) قُيّدت بالتكلفة الجديدة ٨ = ٨٠
        $this->assertSame(30000 + 80000, $imported['inventory_ledger_mils']);

        $this->undo();
        $after = $this->snap();
        $this->log('import update qty+10 cost3->8 then undo', ['before' => $before, 'imported' => $imported, 'after' => $after]);

        $this->assertSame(10, $after['qty_total']);
        $this->assertSame(3.0, (float) $p->fresh()->cost, 'التكلفة رُدّت إلى ٣');
        // العكس (−١٠) قُيّد بالتكلفة المُستعادة ٣ = ٣٠ لا ٨٠ — فالدفتر ٨٠ وقيمة الرفّ ٣٠
        $this->assertSame(30000 + 80000 - 30000, $after['inventory_ledger_mils']);
        $this->assertSame(30000, $after['inventory_assets_mils']);
        $this->assertSame(50000, $after['inventory_ledger_mils'] - $after['inventory_assets_mils'], 'مخزونٌ زائد في الدفتر ٥٠٫٠٠٠ بعد استيرادٍ وتراجع');
        $this->assertTrue($after['tb_balanced']);
    }

    public function test_branch_columns_mode_on_an_existing_product_writes_the_file_total_and_leaves_total_different_from_the_sum(): void
    {
        $p = $this->addProduct('وردة', 15, '5');
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);

        // الملف لا يحمل إلا عمود «مسقط» ويقول ٢٠
        $this->importCsv("الاسم,SKU,السعر,مسقط\nوردة,{$p->sku},9,20\n", ['branch_mode' => 'columns']);
        $after = $this->snap();
        $this->log('columns mode muscat only', ['products' => $after['products']]);

        $this->assertSame(20, (int) $p->fresh()->quantity, 'الإجماليّ = مجموع أعمدة الملف');
        $this->assertSame(20, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity'));
        $this->assertSame(5, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->salalah->id)->value('quantity'));
        $this->assertSame(25, $after['branch_total'], 'مجموع الفروع ٢٥ والإجماليّ ٢٠: انكسر الثابت');
        $this->assertNotSame($after['qty_total'], $after['branch_total']);
    }

    public function test_single_branch_update_import_can_drive_the_target_branch_negative(): void
    {
        $p = $this->addProduct('وردة', 15, '5');
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);

        // الملف يقول ٣ وفرع الإيداع صلالة: الفرق −١٢ كلُّه على صلالة (٥)
        $this->importCsv("الاسم,SKU,السعر,الكمية\nوردة,{$p->sku},9,3\n", ['branch_id' => $this->salalah->id]);
        $this->assertSame(-7, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->salalah->id)->value('quantity'));
        $this->assertSame(10, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity'));
        $this->assertSame(3, (int) $p->fresh()->quantity);
    }

    public function test_another_shop_cannot_undo_my_import(): void
    {
        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,3,12\n");
        $mine = $this->snap();

        $this->actingAs($this->otherOwner)->post(route('admin.products.import.undo'));
        $this->assertSame($mine, $this->snap(), 'تراجع متجرٍ آخر لا يمسّ استيرادي');
        $this->assertNull(ImportBatch::first()->undone_at);
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->count());
    }
}
