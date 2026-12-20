<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\TrashController;
use App\Models\BranchStock;
use App\Models\Product;
use App\Models\StockAdjustment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Tests\Support\PurgeBooks;
use Tests\TestCase;

/**
 * المحوُ النهائيّ لصنفٍ لا يترك في حساب المخزون قيمةَ صنفٍ لم يعد موجودًا.
 *
 * المحوُ كان يمحو الصنفَ ورصيدَه في الفروع وصفوفَ تسوياته (تسلسل المفتاح) ويترك قيودَها ومصروفاتِها، ولا يكتب قيدًا
 * لما بقي من رصيده — فعشرُ قطعٍ بخمسةٍ تتلف منها اثنتان ثمّ يُمحى الصنفُ: الدفتر ٤٠٫٠٠٠ ولا صنف.
 *
 * الحذفُ الناعمُ لصنفٍ له رصيدٌ مقصودٌ ومحروس (`AStockedProductIsNotDeletedTest`) ولا يتغيّر؛ ولا الاستعادة.
 * على SQLite وPostgreSQL كلتيهما؛ والتزامنُ الحقيقيّ في `APurgeAndAWriteOffAtOnceNeverLoseTheBooksTest`.
 */
class APurgeNeverLeavesTheBooksCarryingAProductThatIsGoneTest extends TestCase
{
    use PurgeBooks;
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

    private function trash(Product $p): void
    {
        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id), ['ack_stock' => 1]);
        $this->assertNotNull(Product::withTrashed()->find($p->id)->deleted_at);
    }

    private function purge(Product $p): void
    {
        $this->actingAs($this->owner)->delete(route('admin.products.purge', $p->id))->assertSessionHas('toast');
    }

    private function writeOff(Product $p, int $qty): void
    {
        $this->actingAs($this->owner)->post(route('admin.inventory.adjustments.store'), [
            'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity_delta' => -$qty, 'reason' => 'تلف', 'adjusted_at' => '2027-02-10',
        ])->assertSessionHasNoErrors();
    }

    public function test_a_trashed_product_that_still_has_stock_is_not_purged(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $theirs = $this->addProduct('وردة المتجر ب', 7, '2', $this->otherOwner);
        $this->trash($p);
        $before = $this->snap();
        $theirsBefore = $this->snap($this->other);
        $this->assertBooksHonest('قبل المحو');

        $this->purge($p);

        $this->assertNotNull(Product::withTrashed()->find($p->id), 'مُحي صنفٌ عليه رصيد');
        $this->assertSame(10, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->assertSame($before, $this->snap(), 'لقطةُ ما قبل المحو وما بعده متطابقة');
        $this->assertBooksHonest('بعد الرفض');
        $this->assertSame($theirsBefore, $this->snap($this->other));
    }

    public function test_the_refusal_names_the_way_out_and_speaks_both_languages(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->trash($p);

        $msg = $this->actingAs($this->owner)->delete(route('admin.products.purge', $p->id))->assertSessionHas('toast')->getSession()->get('toast')['msg'];
        $this->assertStringContainsString('تسويات المخزون', $msg);

        app()->setLocale('en');
        $this->assertStringContainsString('Stock adjustments', __('«:name» ما زال له رصيدٌ في المخزون — لا يُمحى نهائيًّا. استعدْه واشطب رصيده من «تسويات المخزون» (يُقيَّد فاقدُه ومصروفُه)، ثمّ احذفه ومُحَه.', ['name' => 'x']));
    }

    public function test_after_a_write_off_the_product_with_its_adjustment_history_is_kept_and_the_books_stay_whole(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->writeOff($p, 10);
        $this->assertSame(1, StockAdjustment::where('business_id', $this->shop->id)->count());
        $this->trash($p);
        $before = $this->snap();
        $this->assertSame(0, $before['inventory_ledger_mils']);

        $this->purge($p);

        $this->assertNotNull(Product::withTrashed()->find($p->id), 'تسويةٌ لها قيدٌ ومصروفٌ لا يُمحى صنفُها');
        $this->assertSame(1, StockAdjustment::where('business_id', $this->shop->id)->count(), 'سجلُّ التسوية بقي');
        $this->assertSame($before, $this->snap());
        $this->assertBooksHonest('بعد الرفض');
    }

    public function test_a_product_with_no_stock_and_no_adjustment_history_is_purged_and_the_books_stay_whole(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        // يُنقَص رصيدُه من التعديل السريع (قيدُه وحركتُه) لا من شاشة التسويات: لا سجلَّ تسويات
        $this->actingAs($this->owner)->patch(route('admin.products.quick', $p->id), ['quantity' => 0])->assertSessionHasNoErrors();
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame(0, StockAdjustment::count());
        $this->trash($p);
        $theirs = $this->addProduct('وردة المتجر ب', 7, '2', $this->otherOwner);
        $theirsBefore = $this->snap($this->other);

        $this->purge($p);

        $this->assertNull(Product::withTrashed()->find($p->id), 'صنفٌ بلا رصيدٍ ولا تسويات يُمحى كما كان');
        $this->assertBooksHonest('بعد المحو');
        $this->assertSame($theirsBefore, $this->snap($this->other));
    }

    public function test_another_shop_cannot_purge_my_product(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->trash($p);
        $before = $this->snap();
        $this->actingAs($this->otherOwner)->delete(route('admin.products.purge', $p->id))->assertNotFound();
        $this->assertSame($before, $this->snap());
    }

    public function test_the_scheduled_purge_keeps_stocked_and_adjusted_products_and_still_erases_clean_ones(): void
    {
        $stocked = $this->addProduct('وردة برصيد', 10, '5');
        $adjusted = $this->addProduct('وردة مشطوبة', 10, '5');
        $this->writeOff($adjusted, 10);
        $clean = $this->addProduct('وردة نظيفة', 0, '5');
        foreach ([$stocked, $adjusted, $clean] as $p) {
            $this->trash($p);
        }
        Product::onlyTrashed()->update(['deleted_at' => now()->subDays(100)]);
        $before = $this->snap();

        Artisan::call('trash:purge', ['--dry-run' => true]);
        $this->assertStringContainsString('أُبقي 2 صنفًا', Artisan::output());
        $this->assertSame(3, Product::onlyTrashed()->count(), 'التجربةُ لا تمحو');

        Artisan::call('trash:purge');

        $this->assertNotNull(Product::withTrashed()->find($stocked->id));
        $this->assertNotNull(Product::withTrashed()->find($adjusted->id));
        $this->assertNull(Product::withTrashed()->find($clean->id));
        $after = $this->snap();
        $this->assertSame($before['inventory_ledger_mils'], $after['inventory_ledger_mils']);
        $this->assertSame($before['entries'], $after['entries'], 'المحوُ لا يكتب قيدًا');
        $this->assertBooksHonest('بعد المحو المجدول');
    }

    public function test_a_kept_product_is_not_hidden_from_the_trash_screen_when_its_window_passes(): void
    {
        $stocked = $this->addProduct('وردة برصيد', 10, '5');
        $clean = $this->addProduct('وردة نظيفة', 0, '5');
        $this->trash($stocked);
        $this->trash($clean);
        Product::onlyTrashed()->update(['deleted_at' => now()->subDays(100)]);

        $this->actingAs($this->owner);
        $ids = collect(TrashController::panelData()['products'])->pluck('id')->all();

        $this->assertContains($stocked->id, $ids, 'صنفٌ لا يُمحى لا يُخفى بانقضاء المهلة');
        $this->assertNotContains($clean->id, $ids, 'والنظيفُ بعد المهلة يُخفى كما كان');
    }

    public function test_soft_delete_and_restore_of_a_stocked_product_are_unchanged(): void
    {
        $p = $this->addProduct('وردة', 10, '5');
        $this->actingAs($this->owner)->delete(route('admin.products.destroy', $p->id))->assertSessionHas('toast');
        $this->assertNull($p->fresh()->deleted_at, 'بلا إقرارٍ لا حذف');
        $this->trash($p);
        $this->actingAs($this->owner)->post(route('admin.products.restore', $p->id));
        $this->assertNull(Product::find($p->id)->deleted_at);
        $this->assertBooksHonest('بعد الاستعادة');
    }

    public function test_opposite_balances_in_two_branches_that_sum_to_zero_still_refuse_the_purge(): void
    {
        // قرار المالك 2026-12-20: رصيدٌ غيرُ صفريّ في أيّ فرعٍ يمنع المحو ولو كان المجموعُ صفرًا (+٥ هنا و−٥ هناك)
        $p = $this->addProduct('وردة', 0, '5');
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->muscat->id, 'product_id' => $p->id, 'quantity' => 5]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->salalah->id, 'product_id' => $p->id, 'quantity' => -5]);
        $this->assertSame(0, (int) $p->fresh()->quantity);
        $this->assertSame(0, (int) BranchStock::where('product_id', $p->id)->sum('quantity'));
        $this->trash($p);
        $before = $this->snap();

        $this->purge($p);
        $this->assertNotNull(Product::withTrashed()->find($p->id), 'مُحي صنفٌ مجموعُ فروعه صفرٌ وفي فرعين رصيدٌ غيرُ صفريّ');
        $this->assertSame($before, $this->snap());

        // والأمرُ المجدول بعد ٩٠ يومًا: الضوابطُ نفسُها
        Product::onlyTrashed()->update(['deleted_at' => now()->subDays(100)]);
        Artisan::call('trash:purge');
        $this->assertNotNull(Product::withTrashed()->find($p->id), 'محا الأمرُ المجدول صنفًا في فرعين رصيدٌ غيرُ صفريّ');
        $this->assertSame(2, BranchStock::where('product_id', $p->id)->count());
        $this->assertSame($before['entries'], $this->snap()['entries'], 'لا قيدَ شطبٍ تلقائيّ');
        $this->assertSame(0, StockAdjustment::count(), 'لا تسويةَ تلقائيّة');

        // وإذا صُفِّر الفرعان بعد ذلك يُمحى
        BranchStock::where('product_id', $p->id)->update(['quantity' => 0]);
        Artisan::call('trash:purge');
        $this->assertNull(Product::withTrashed()->find($p->id));
    }

    public function test_the_refusal_is_the_owners_alone_who_may_purge_is_unchanged_and_nothing_leaks_across_shops(): void
    {
        $p = $this->addProduct('وردة سرّية', 10, '5');
        $this->trash($p);
        $cashier = User::create(['business_id' => $this->shop->id, 'name' => 'كاشير', 'email' => 'c@purge.test', 'password' => bcrypt('x'), 'role' => 'cashier', 'status' => 'نشط']);

        $this->actingAs($cashier)->delete(route('admin.products.purge', $p->id))->assertForbidden();

        // متجرٌ آخر: لا يجد الصنفَ ولا يقرأ سببَ الرفض ولا اسمَه
        $res = $this->actingAs($this->otherOwner)->delete(route('admin.products.purge', $p->id));
        $res->assertNotFound();
        $this->assertStringNotContainsString('وردة سرّية', (string) $res->getContent());
        $this->assertNull(session('toast'));
        $theirs = collect(TrashController::panelData()['products'])->pluck('name')->all();
        $this->assertNotContains('وردة سرّية', $theirs);
    }
}
