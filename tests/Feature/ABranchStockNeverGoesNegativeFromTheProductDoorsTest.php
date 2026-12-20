<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\ImportBatch;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Product;
use App\Models\Setting;
use App\Models\StockAdjustment;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

/**
 * نموذج المنتج والتعديل السريع والاستيراد لا تُنزل رصيد فرعٍ تحت الصفر.
 *
 * هذه الأبواب تكتب كميّةً مطلقة، والفرق كلُّه يذهب إلى الفرع النشط: ١٠ في مسقط و٥ في صلالة والنشط
 * صلالة، والكميّة الجديدة ٥ ← صلالة −٥ (و−٢ بلا فرعٍ نشط، و−٧ بالاستيراد). شاشة التعديلات وباب الحركات
 * يرفضان الخصم نفسه (`BranchStock::draw`). الآن يرفض هذه الأبواب أيضًا ولا يكتب شيئًا.
 */
class ABranchStockNeverGoesNegativeFromTheProductDoorsTest extends TestCase
{
    use RefreshDatabase;

    private Business $shop;

    private User $owner;

    private Branch $muscat;

    private Branch $salalah;

    private Business $other;

    private User $otherOwner;

    private Branch $otherBranch;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        [$this->shop, $this->owner, [$this->muscat, $this->salalah]] = $this->makeShop('متجر أ', 'a@neg.test', 2);
        [$this->other, $this->otherOwner, [$this->otherBranch]] = $this->makeShop('متجر ب', 'b@neg.test', 1);
    }

    /** @return array{0: Business, 1: User, 2: list<Branch>} */
    private function makeShop(string $name, string $mail, int $branches): array
    {
        $shop = Business::create(['name' => $name, 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($shop->id);
        $made = [];
        foreach (['مسقط', 'صلالة'] as $i => $n) {
            if ($i < $branches) {
                $made[] = Branch::create(['business_id' => $shop->id, 'name' => $n]);
            }
        }
        Setting::create(['business_id' => $shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $owner = User::create(['business_id' => $shop->id, 'name' => 'مالك '.$name, 'email' => $mail, 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);

        return [$shop, $owner, $made];
    }

    /** ١٠ في مسقط و٥ في صلالة (الإجمالي ١٥) — يُنشأ من باب النموذج نفسه فيُكتب قيد الرصيد الافتتاحيّ */
    private function stocked(string $name = 'وردة', string $sku = 'SKU-NEG-1'): Product
    {
        $this->actingAs($this->owner)->post(route('admin.products.store'), [
            'name' => $name, 'sku' => $sku, 'price' => '9', 'cost' => '5', 'quantity' => 15, 'tracks_stock' => 1,
        ])->assertSessionHasNoErrors();
        $p = Product::where('business_id', $this->shop->id)->where('name', $name)->firstOrFail();
        BranchStock::where('product_id', $p->id)->delete();
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 10]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => 5]);

        return $p;
    }

    private function book(Product $p, Branch $b): int
    {
        return (int) BranchStock::where('product_id', $p->id)->where('branch_id', $b->id)->value('quantity');
    }

    /** @return array<string, mixed> كلّ ما يجب ألّا يتحرّك عند الرفض */
    private function snap(): array
    {
        $bid = $this->shop->id;
        $lines = JournalLine::whereIn('journal_entry_id', JournalEntry::where('business_id', $bid)->pluck('id'))->get();
        $inv = Ledger::account($bid, 'inventory');
        $products = Product::where('business_id', $bid)->orderBy('id')->get();

        return [
            'products' => $products->map(fn ($p) => [$p->id, (int) $p->quantity])->all(),
            'branches' => BranchStock::where('business_id', $bid)->orderBy('id')->get(['product_id', 'branch_id', 'quantity'])->toArray(),
            'movements' => InventoryMovement::where('business_id', $bid)->count(),
            'adjustments' => StockAdjustment::where('business_id', $bid)->count(),
            'entries' => JournalEntry::where('business_id', $bid)->count(),
            'inventory_account' => round((float) $lines->where('account_id', $inv->id)->sum('debit') - (float) $lines->where('account_id', $inv->id)->sum('credit'), 3),
            'shelf_value' => round((float) $products->sum(fn ($p) => (float) $p->quantity * (float) $p->cost), 3),
        ];
    }

    private function assertWhole(): void
    {
        $s = $this->snap();
        $this->assertSame($s['shelf_value'], $s['inventory_account'], 'رصيد حساب المخزون ≠ Σ الكمية×التكلفة');
        foreach (Product::where('business_id', $this->shop->id)->get() as $p) {
            $this->assertSame((int) $p->quantity, (int) BranchStock::where('product_id', $p->id)->sum('quantity'), 'الإجمالي ≠ مجموع الفروع');
        }
        $this->assertSame(0, BranchStock::where('business_id', $this->shop->id)->where('quantity', '<', 0)->count(), 'رصيدُ فرعٍ سالب');
    }

    private function form(Product $p, int $qty, ?Branch $active)
    {
        return ($active ? $this->withSession(['current_branch' => $active->id]) : $this)->actingAs($this->owner)
            ->put(route('admin.products.update', $p->id), ['name' => $p->name, 'price' => '9', 'cost' => '5', 'quantity' => $qty, 'tracks_stock' => 1]);
    }

    private function quick(Product $p, int $qty, ?Branch $active)
    {
        return ($active ? $this->withSession(['current_branch' => $active->id]) : $this)->actingAs($this->owner)
            ->patch(route('admin.products.quick', $p->id), ['quantity' => $qty]);
    }

    private function csv(string $body): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'imp').'.csv';
        file_put_contents($path, "\xEF\xBB\xBF".$body);

        return new UploadedFile($path, 'products.csv', 'text/csv', null, true);
    }

    private function importFile(string $body, Branch $branch, array $extra = [])
    {
        $this->actingAs($this->owner)->post(route('admin.products.import.upload'), array_merge(['file' => $this->csv($body), 'branch_id' => $branch->id], $extra))
            ->assertRedirect(route('admin.products.import.preview'));

        return $this->actingAs($this->owner)->post(route('admin.products.import.confirm'));
    }

    /* ═══════════════ نموذج المنتج ═══════════════ */

    public function test_the_product_form_refuses_a_reduction_the_active_branch_cannot_cover_and_writes_nothing(): void
    {
        $p = $this->stocked();
        $before = $this->snap();

        $this->form($p, 5, $this->salalah)->assertSessionHasErrors('quantity');

        $this->assertSame($before, $this->snap());
        $this->assertSame(5, $this->book($p, $this->salalah));
        $this->assertWhole();
    }

    public function test_the_product_form_with_no_active_branch_refuses_against_the_first_branch(): void
    {
        $p = $this->stocked();
        $before = $this->snap();

        // ١٥ ← ٣ فرقٌ −١٢ يقع على مسقط (١٠)
        $this->form($p, 3, null)->assertSessionHasErrors('quantity');

        $this->assertSame($before, $this->snap());
    }

    public function test_the_refusal_message_has_an_english_translation(): void
    {
        $p = $this->stocked();

        $msg = $this->withSession(['locale' => 'en'])->form($p, 5, $this->salalah)->assertSessionHasErrors('quantity')->getSession()->get('errors')->first('quantity');

        $this->assertStringContainsString('does not hold enough', $msg);
        $this->assertStringContainsString('صلالة', $msg);
        $this->assertStringNotContainsString('لا يكفي رصيد', $msg);
    }

    public function test_the_product_form_still_allows_a_reduction_the_active_branch_covers(): void
    {
        $p = $this->stocked();

        $this->form($p, 7, $this->muscat)->assertSessionHasNoErrors();   // −٨ من ١٠

        $this->assertSame(2, $this->book($p, $this->muscat));
        $this->assertSame(5, $this->book($p, $this->salalah));
        $this->assertSame(7, (int) $p->fresh()->quantity);
        $this->assertWhole();
    }

    public function test_the_product_form_allows_emptying_the_active_branch_exactly(): void
    {
        $p = $this->stocked();

        $this->form($p, 10, $this->salalah)->assertSessionHasNoErrors();   // −٥ من ٥

        $this->assertSame(0, $this->book($p, $this->salalah));
        $this->assertWhole();
    }

    public function test_the_product_form_still_allows_an_increase_and_an_unchanged_save(): void
    {
        $p = $this->stocked();

        $this->form($p, 20, $this->salalah)->assertSessionHasNoErrors();
        $this->assertSame(10, $this->book($p, $this->salalah));
        $this->assertSame(20, (int) $p->fresh()->quantity);

        $this->form($p, 20, $this->salalah)->assertSessionHasNoErrors();
        $this->assertWhole();
    }

    /* ═══════════════ التعديل السريع ═══════════════ */

    public function test_the_quick_update_refuses_and_writes_nothing(): void
    {
        $p = $this->stocked();
        $before = $this->snap();

        $this->quick($p, 5, $this->salalah)->assertSessionHasErrors('quantity');
        $this->quick($p, 3, null)->assertSessionHasErrors('quantity');

        $this->assertSame($before, $this->snap());
    }

    public function test_the_quick_update_still_allows_covered_reductions_and_increases(): void
    {
        $p = $this->stocked();

        $this->quick($p, 12, $this->muscat)->assertSessionHasNoErrors();   // −٣ من ١٠
        $this->assertSame(7, $this->book($p, $this->muscat));
        $this->quick($p, 20, $this->salalah)->assertSessionHasNoErrors();  // +٨
        $this->assertSame(13, $this->book($p, $this->salalah));
        $this->assertWhole();
    }

    /* ═══════════════ الاستيراد (تحديث منتجٍ قائم) ═══════════════ */

    public function test_an_import_update_that_would_drive_the_chosen_branch_negative_is_refused_whole(): void
    {
        $p = $this->stocked();
        $before = $this->snap();

        $this->importFile("الاسم,SKU,السعر,الكمية\nوردة,SKU-NEG-1,9,5\n", $this->salalah)
            ->assertSessionHas('toast.type', 'danger');

        $this->assertSame($before, $this->snap());
        $this->assertSame(0, ImportBatch::where('business_id', $this->shop->id)->count(), 'لا دفعةَ تراجعٍ لملفٍّ مردود');
        $this->assertSame(5, $this->book($p, $this->salalah));
    }

    public function test_an_import_refuses_the_whole_file_not_just_the_offending_row(): void
    {
        $this->stocked();
        $this->stocked('شمعة', 'SKU-NEG-2');
        $before = $this->snap();

        // الصفّ الأوّل مقبول (−٣ من ٥) والثاني مرفوض (−١٠ من ٥) فلا يدخل شيء
        $this->importFile("الاسم,SKU,السعر,الكمية\nوردة,SKU-NEG-1,9,12\nشمعة,SKU-NEG-2,9,5\n", $this->salalah)
            ->assertSessionHas('toast.type', 'danger');

        $this->assertSame($before, $this->snap());
    }

    public function test_an_import_update_the_chosen_branch_covers_still_works(): void
    {
        $p = $this->stocked();

        $this->importFile("الاسم,SKU,السعر,الكمية\nوردة,SKU-NEG-1,9,12\n", $this->salalah)
            ->assertSessionHas('toast.type', 'success');

        $this->assertSame(2, $this->book($p, $this->salalah));
        $this->assertSame(12, (int) $p->fresh()->quantity);
        $this->assertWhole();
    }

    public function test_an_import_with_a_column_per_branch_still_sets_each_branch_balance(): void
    {
        $p = $this->stocked();

        $this->importFile("الاسم,SKU,السعر,مسقط,صلالة\nوردة,SKU-NEG-1,9,2,1\n", $this->muscat, ['branch_mode' => 'columns'])
            ->assertSessionHas('toast.type', 'success');

        $this->assertSame(2, $this->book($p, $this->muscat));
        $this->assertSame(1, $this->book($p, $this->salalah));
        $this->assertSame(3, (int) $p->fresh()->quantity);
        $this->assertWhole();
    }

    /* ═══════════════ العزل ═══════════════ */

    public function test_another_shops_product_and_branch_are_not_reachable(): void
    {
        $mine = $this->stocked();
        // منتج المتجر الآخر ورصيده
        $theirs = Product::create(['business_id' => $this->other->id, 'name' => 'وردة', 'price' => 9, 'cost' => 5, 'quantity' => 4, 'active' => true]);
        BranchStock::create(['business_id' => $this->other->id, 'branch_id' => $this->otherBranch->id, 'product_id' => $theirs->id, 'quantity' => 4]);
        $theirBefore = BranchStock::where('business_id', $this->other->id)->get(['product_id', 'branch_id', 'quantity'])->toArray();

        // فرعٌ نشطٌ من متجرٍ آخر في الجلسة لا يجعل رصيده هو المقياس
        $this->form($mine, 5, $this->otherBranch);
        $this->form($theirs, 0, null)->assertNotFound();
        $this->quick($theirs, 0, null)->assertNotFound();

        $this->assertSame($theirBefore, BranchStock::where('business_id', $this->other->id)->get(['product_id', 'branch_id', 'quantity'])->toArray());
        $this->assertSame(4, (int) $theirs->fresh()->quantity);
        $this->assertSame(0, BranchStock::where('business_id', $this->shop->id)->where('quantity', '<', 0)->count());
        $this->assertWhole();
    }
}
