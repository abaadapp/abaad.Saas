<?php

namespace Tests\Feature;

use App\Models\BranchStock;
use App\Models\ImportBatch;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Tests\Support\ImportUndoBooks;
use Tests\TestCase;

/**
 * التراجعُ عن استيراد المنتجات يعكس **القيودَ التي كتبها الاستيراد نفسُه** — فيبقى حسابُ المخزون = قيمةَ الرفوف.
 *
 * ثلاثةُ عيوبٍ ثبتت (رصد 2026-12-20):
 *  أ) صنفٌ أنشأه الاستيراد يُمحى عند التراجع وقيدُ رصيده الافتتاحيّ باقٍ بلا عكس (٣٦٫٠٠٠ في الدفتر ولا رفَّ).
 *  ب) تراجعُ صنفٍ قائمٍ تغيّرت كميّتُه وتكلفتُه كان يُقيَّد بتكلفةٍ غير تكلفة يوم الاستيراد (٨٠٫٠٠٠ مقابل ٣٠٫٠٠٠).
 *  ج) في وضع أعمدة الفروع كان الإجماليُّ يُكتب مجموعَ أعمدة الملف لا مجموعَ كلّ صفوف الفروع.
 *
 * كلُّه عبر أبواب HTTP الحقيقيّة (رفع ← تأكيد ← تراجع)، على SQLite وPostgreSQL.
 * والتزامنُ الحقيقيّ في `TwoUndosOfOneImportAtOnceFinishOnceTest`.
 */
class ImportUndoReversesItsEntriesTest extends TestCase
{
    use ImportUndoBooks;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->twoShops();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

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
        $this->actingAs($this->owner)->post(route('admin.products.import.undo'))->assertRedirect();
    }

    public function test_undoing_an_import_that_created_a_product_reverses_its_opening_entry(): void
    {
        $this->addProduct('وردة قديمة', 4, '5');
        $theirs = $this->addProduct('وردة المتجر ب', 7, '2', $this->otherOwner);
        $before = $this->snap();
        $theirsBefore = $this->snap($this->other);
        $this->assertBooksHonest('قبل');

        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,3,12\n");
        $imported = $this->snap();
        $this->assertSame($before['inventory_ledger_mils'] + 36000, $imported['inventory_ledger_mils']);
        $this->assertBooksHonest('بعد الاستيراد');

        $this->undo();
        $after = $this->snap();

        $this->assertSame(0, Product::where('business_id', $this->shop->id)->where('name', 'وردة مستوردة')->count());
        $this->assertSame($before['inventory_ledger_mils'], $after['inventory_ledger_mils'], 'قيدُ ٣٦٫٠٠٠ بقي بلا صنف');
        $this->assertSame($before['inventory_assets_mils'], $after['inventory_assets_mils']);
        $this->assertSame($imported['entries'] + 1, $after['entries'], 'قيدُ عكسٍ واحد بالضبط');
        $reversal = JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->sole();
        $this->assertSame(36000, $this->mils($reversal->lines->sum('debit')), 'العكسُ بمبلغ القيد نفسه');
        $this->assertNotNull(JournalEntry::findOrFail($reversal->reverses_id)->reversed_at);
        $this->assertNotNull(ImportBatch::first()->undone_at);
        $this->assertBooksHonest('بعد التراجع');
        $this->assertSame($theirsBefore, $this->snap($this->other), 'المتجرُ الآخر لم يُمسّ');
        $this->assertBooksHonest('متجر ب', $this->other);
    }

    public function test_undoing_an_update_reverses_the_import_day_value_not_the_restored_cost_value(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $before = $this->snap();

        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\n");
        $imported = $this->snap();
        $this->assertSame(30000 + 80000, $imported['inventory_ledger_mils']);
        // (وبعد الاستيراد نفسه يختلّ الدفتر عن الرفوف ٥٠٫٠٠٠ لأنّ تغييرَ التكلفة وحدَه لا قيدَ له — سلوكٌ قائمٌ لا يمسّه هذا الإصلاح)

        $this->undo();
        $after = $this->snap();

        $this->assertSame(10, (int) $p->fresh()->quantity);
        $this->assertSame('3.000', number_format((float) $p->fresh()->cost, 3, '.', ''));
        $this->assertSame(30000, $after['inventory_ledger_mils'], 'كان ٥٠٫٠٠٠ زائدة');
        $this->assertSame(30000, $after['inventory_assets_mils']);
        $this->assertBooksHonest('بعد التراجع');
        $this->assertSame($before['products'][$p->id]['branches'], $after['products'][$p->id]['branches'], 'أرصدةُ الفروع كما كانت');
    }

    public function test_undoing_an_update_that_lowered_the_quantity_reverses_the_loss_entry(): void
    {
        $p = $this->addProduct('وردة', 10, '3');

        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,3,6\n");
        $this->assertBooksHonest('بعد الاستيراد');
        $this->undo();

        $this->assertSame(10, (int) $p->fresh()->quantity);
        $this->assertBooksHonest('بعد التراجع');
        $this->assertSame(30000, $this->snap()['inventory_ledger_mils']);
    }

    public function test_branch_columns_mode_keeps_the_total_equal_to_the_sum_of_all_branch_rows_and_undoes_cleanly(): void
    {
        $p = $this->addProduct('وردة', 15, '5');
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);

        // الملفُّ لا يحمل إلا عمود «مسقط» ويقول ٢٠
        $this->importCsv("الاسم,SKU,السعر,مسقط\nوردة,{$p->sku},9,20\n", ['branch_mode' => 'columns']);

        $this->assertSame(25, (int) $p->fresh()->quantity, 'الإجماليّ مجموعُ كلّ الفروع (٢٠ + ٥) لا مجموعُ أعمدة الملف');
        $this->assertSame(25, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->assertBooksHonest('بعد الاستيراد');

        $this->undo();
        $this->assertSame(15, (int) $p->fresh()->quantity);
        $this->assertSame([10, 5], BranchStock::where('product_id', $p->id)->orderBy('branch_id')->pluck('quantity')->map(fn ($q) => (int) $q)->all());
        $this->assertBooksHonest('بعد التراجع');
    }

    public function test_an_undo_in_a_closed_period_is_refused_and_leaves_everything_as_it_was(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\nوردة جديدة,,9,3,12\n");
        $this->closeBooks('2027-02-28');
        $before = $this->snap();
        $batch = ImportBatch::first()->toArray();

        $this->actingAs($this->owner)->post(route('admin.products.import.undo'))->assertRedirect();

        $this->assertSame($before, $this->snap(), 'رفضُ الإقفال تركَ نصفَ عمل');
        $this->assertNull(ImportBatch::first()->undone_at);
        $this->assertSame($batch['payload'], ImportBatch::first()->toArray()['payload']);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->count());
    }

    public function test_a_created_product_touched_after_the_import_is_kept_not_purged_with_stock_on_the_books(): void
    {
        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,3,12\n");
        $imported = Product::where('name', 'وردة مستوردة')->firstOrFail();
        // بعد الاستيراد استُلمت قطعتان بتعديلٍ يدويّ
        $this->actingAs($this->owner)->put(route('admin.products.update', $imported->id), [
            'name' => 'وردة مستوردة', 'price' => '9', 'cost' => '3', 'quantity' => 14, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();
        $this->assertBooksHonest('بعد التعديل');
        $before = $this->snap();

        $this->undo();

        $this->assertNotNull(Product::find($imported->id), 'صنفٌ مسّته حركةٌ بعد الاستيراد لا يُمحى');
        $this->assertSame($before['inventory_ledger_mils'], $this->snap()['inventory_ledger_mils']);
        $this->assertBooksHonest('بعد التراجع');
    }

    /** يحوّل دفعةً حديثةً إلى شكل الدفعات القديمة: بلا معرّفات حركات */
    private function makeLegacy(): void
    {
        $batch = ImportBatch::latest('id')->firstOrFail();
        $payload = $batch->payload;
        foreach ($payload['updated'] ?? [] as $k => $u) {
            unset($payload['updated'][$k]['movements']);
        }
        $batch->update(['payload' => $payload]);
    }

    private function assertRefusedUntouched(array $before, string $when): void
    {
        $this->actingAs($this->owner)->post(route('admin.products.import.undo'))
            ->assertRedirect()->assertSessionHas('toast', fn ($t) => $t['type'] === 'danger' && str_contains($t['msg'], 'أقدم من تسجيل قيوده'));
        $this->assertSame($before, $this->snap(), "الرفضُ ترك أثرًا ($when)");
        $this->assertNull(ImportBatch::latest('id')->first()->undone_at);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->whereNotNull('reverses_id')->count());
    }

    public function test_legacy_batch_with_new_product_only_still_undoes_exactly(): void
    {
        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة جديدة,9,3,12\n");
        $this->makeLegacy();
        $this->undo();
        $this->assertSame(0, Product::where('name', 'وردة جديدة')->count());
        $this->assertBooksHonest('بعد التراجع');
        $this->assertSame(0, $this->snap()['inventory_ledger_mils']);
    }

    public function test_legacy_batch_existing_product_qty_up_is_refused_whole_and_touches_nothing(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\nوردة جديدة,,9,3,12\n");
        $this->makeLegacy();
        $this->assertRefusedUntouched($this->snap(), 'زيادة + جديد');
        $this->assertNotNull(Product::where('name', 'وردة جديدة')->first(), 'الصنفُ الجديد لم يُمحَ — لا نصفَ عمل');
    }

    public function test_legacy_batch_qty_down_is_refused(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,3,6\n");
        $this->makeLegacy();
        $this->assertRefusedUntouched($this->snap(), 'نقص');
    }

    public function test_legacy_batch_branch_columns_mode_is_refused(): void
    {
        $p = $this->addProduct('وردة', 15, '5');
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);
        $this->importCsv("الاسم,SKU,السعر,مسقط\nوردة,{$p->sku},9,20\n", ['branch_mode' => 'columns']);
        $this->makeLegacy();
        $this->assertRefusedUntouched($this->snap(), 'أعمدة الفروع');
    }

    public function test_legacy_batch_touched_by_later_movement_is_refused(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,3,20\n");
        $this->makeLegacy();
        $this->actingAs($this->owner)->put(route('admin.products.update', $p->id), [
            'name' => 'وردة', 'sku' => $p->sku, 'price' => '9', 'cost' => '3', 'quantity' => 25, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();
        $this->assertRefusedUntouched($this->snap(), 'حركة لاحقة');
    }

    public function test_legacy_batch_cost_only_change_still_undoes_without_any_entry(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة\nوردة,{$p->sku},9,8\n");
        $this->makeLegacy();
        $before = $this->snap();
        $this->undo();
        $this->assertSame('3.000', number_format((float) $p->fresh()->cost, 3, '.', ''));
        $this->assertSame($before['entries'], $this->snap()['entries'], 'تغيير التكلفة وحدها لا قيدَ له');
    }

    public function test_legacy_batch_whose_updated_product_was_deleted_does_not_block_the_undo(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,3,20\nوردة جديدة,,9,3,12\n");
        $this->makeLegacy();
        $p->delete();
        $this->undo();
        $this->assertNotNull(ImportBatch::latest('id')->first()->undone_at);
        $this->assertSame(0, Product::where('name', 'وردة جديدة')->count());
    }

    public function test_legacy_refusal_in_a_closed_period_also_leaves_everything(): void
    {
        $p = $this->addProduct('وردة', 10, '3');
        $this->importCsv("الاسم,SKU,السعر,التكلفة,الكمية\nوردة,{$p->sku},9,8,20\n");
        $this->makeLegacy();
        $this->closeBooks('2027-02-28');
        $this->assertRefusedUntouched($this->snap(), 'فترة مقفلة');
    }

    public function test_the_refusal_message_has_an_english_translation(): void
    {
        $en = json_decode(file_get_contents(base_path('lang/en.json')), true);
        $ar = 'هذا الاستيراد أقدم من تسجيل قيوده، فلا يمكن تحديد المبالغ التي قُيّدت يومها بيقين. تراجع عنه يدويًّا بتسوية مخزونٍ مراجَعة، أو راجع الدعم.';
        $this->assertArrayHasKey($ar, $en);
    }

    public function test_another_shop_cannot_undo_my_import(): void
    {
        $this->importCsv("الاسم,السعر,التكلفة,الكمية\nوردة مستوردة,9,3,12\n");
        $mine = $this->snap();

        $this->actingAs($this->otherOwner)->post(route('admin.products.import.undo'));
        $this->assertSame($mine, $this->snap());
        $this->assertNull(ImportBatch::first()->undone_at);
        $this->assertSame(1, InventoryMovement::where('business_id', $this->shop->id)->count());
    }
}
