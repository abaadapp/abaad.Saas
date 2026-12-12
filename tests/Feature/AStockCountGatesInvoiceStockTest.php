<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Boutique;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\RecipeItem;
use App\Models\Setting;
use App\Models\StockCount;
use App\Models\StockCountLine;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\StockCounts;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * الانتقال الآمن لـ`invoice_stock`: جردٌ معتمدٌ لكلّ فرع يسبق التشغيل، وقرارُ مخزونٍ لما سبق الجرد من فواتير،
 * وإعفاءٌ لا يُقبل إلّا بقدر ما غطّاه فرقُ الجرد.
 *
 * الأرقام: مزهريّة بطاقتها 4.000، رفّها 100 في الفرع الرئيسيّ (الأوّل).
 */
class AStockCountGatesInvoiceStockTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Customer $company;

    private Product $vase;

    private Product $rose;

    private Product $bunch;

    private Product $piece;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 09:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true, 'boutique_components_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@count.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $boutique = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بوتيك', 'commission_rate' => 10, 'active' => true]);
        $this->actingAs($this->owner);
        $this->vase = $this->product('مزهريّة', 10, 4);
        $this->rose = $this->product('وردة', 1, 1);
        $this->piece = $this->product('قطعة', 10, 1, $boutique);
        $this->bunch = $this->product('باقة', 20, 0);
        RecipeItem::create(['business_id' => $this->shop->id, 'product_id' => $this->bunch->id, 'component_product_id' => $this->rose->id, 'quantity' => 3, 'wastage_percent' => 0]);
        AccountingPolicies::fake(array_map(fn (array $e) => ['available' => true] + $e, AccountingPolicies::REGISTRY));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function product(string $name, float $price, float $cost, ?Boutique $of = null): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => $price, 'cost' => $cost, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $of?->id]);
    }

    private function staff(array $permissions): User
    {
        return User::create(['business_id' => $this->shop->id, 'name' => 'موظف', 'email' => uniqid('s').'@count.om', 'password' => bcrypt('x'), 'role' => 'staff', 'status' => 'نشط', 'permissions' => $permissions]);
    }

    /** @param array<int, array{counted: int, reason?: string}> $rows */
    private function approvedCount(?Branch $branch, array $rows, ?User $by = null): StockCount
    {
        $by ??= $this->owner;
        $count = StockCounts::start($by, $branch?->id ?? $this->main->id);
        StockCounts::saveLines($by, $count, $rows);

        return StockCounts::approve($by, $count, 'المحاسب سالم');
    }

    private function draft(array $items, string $issuedAt = '2027-02-10'): CustomerInvoice
    {
        $this->post(route('admin.customerInvoices.store'), [
            'customer_id' => $this->company->id, 'payment_method' => 'آجل', 'issued_at' => $issuedAt, 'issue' => false,
            'form_token' => uniqid('d', true), 'items' => $items,
        ])->assertSessionHasNoErrors();

        return CustomerInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Product $p, float $qty): array
    {
        return ['product_id' => $p->id, 'description' => $p->name, 'quantity' => $qty, 'unit_price' => (float) $p->price];
    }

    private function activate(): void
    {
        AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $this->owner, true);
    }

    private function shelf(Product $p): int
    {
        return (int) $p->fresh()->quantity;
    }

    private function issueMoves(CustomerInvoice $i): int
    {
        return (int) abs(InventoryMovement::where('source_type', InvoiceStock::SOURCE)->where('source_id', $i->id)->where('source_event', 'issue')->get()->sum(fn ($m) => (int) $m->quantity));
    }

    private function balance(string $key): float
    {
        return round(Ledger::balance((int) $this->shop->id, $key), 3) + 0.0;
    }

    private function refused(callable $do, string $needle = ''): void
    {
        try {
            $do();
        } catch (ValidationException|AuthorizationException $e) {
            $this->assertStringContainsString($needle, implode(' ', $e instanceof ValidationException ? collect($e->errors())->flatten()->all() : [$e->getMessage()]));

            return;
        }
        $this->fail('كان يجب أن يُرفض');
    }

    /* ═══ التفعيل: من الخادم ═══ */

    public function test_the_policy_is_refused_without_an_approved_count_and_accepted_with_one(): void
    {
        $this->refused(fn () => $this->activate(), 'لا جردَ معتمدًا');

        $count = StockCounts::start($this->owner, $this->main->id);
        $this->refused(fn () => $this->activate(), 'لم يُعتمد');
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
        StockCounts::approve($this->owner, $count, 'المحاسب سالم');

        $this->activate();
        $this->assertTrue(InvoiceStock::on($this->shop->id));
        $this->assertNotNull(StockCounts::baseline($this->shop->id, $this->main->id));
    }

    public function test_a_count_older_than_72_hours_cannot_activate(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        Carbon::setTestNow(Carbon::now()->addHours(73));
        $this->refused(fn () => $this->activate(), 'لا جردَ معتمدًا');
    }

    public function test_every_branch_needs_its_own_approved_count(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->refused(fn () => $this->activate(), 'الثاني');

        $this->approvedCount($second, []);
        $this->activate();
        $this->assertNotNull(StockCounts::baseline($this->shop->id, $second->id));
    }

    public function test_counting_needs_stock_count_and_approving_and_activating_need_the_owner_toggle(): void
    {
        $counter = $this->staff(['stock.count']);
        $this->refused(fn () => StockCounts::start($this->staff([]), $this->main->id), 'صلاحية الجرد');

        $count = StockCounts::start($counter, $this->main->id);
        StockCounts::saveLines($counter, $count, [$this->vase->id => ['counted' => 100]]);
        $this->refused(fn () => StockCounts::approve($counter, $count, 'سالم'), 'لصاحب النشاط');

        StockCounts::approve($this->owner, $count, 'سالم');
        $this->refused(fn () => AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $counter, true), 'لصاحب النشاط');
        $this->refused(fn () => StockCounts::approve($this->owner, StockCounts::start($this->owner, $this->main->id), ''), 'المحاسب');
    }

    /* ═══ العدّ: اللقطة والأسباب ═══ */

    public function test_the_book_snapshot_is_taken_when_the_line_is_entered_not_when_the_count_ends(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
        // بيعٌ بعد العدّ وقبل الاعتماد
        BranchStock::ensureAllocated($this->shop->id, $this->vase->id, 100);
        BranchStock::adjust($this->shop->id, $this->main->id, $this->vase->id, -5);
        $this->vase->decrement('quantity', 5);

        StockCounts::approve($this->owner, $count, 'سالم');

        $this->assertSame(95, $this->shelf($this->vase), 'لا زيادة كاذبة');
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('delta'));
        $this->assertSame(0, \App\Models\StockAdjustment::count());
    }

    public function test_a_difference_without_a_reason_is_refused_and_nothing_is_written(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 90]]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'سببًا');
        $this->assertSame(100, $this->shelf($this->vase));
        $this->assertSame(StockCount::COUNTING, $count->fresh()->status);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_unrecorded_cost_is_capped_at_matching_invoices_and_the_rest_is_loss_on_5120(): void
    {
        // مسودّةٌ بأربع مزهريّات قبل الجرد
        $this->draft([$this->line($this->vase, 4)]);
        Carbon::setTestNow('2027-02-10 11:00:00');

        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);

        $this->assertSame(90, $this->shelf($this->vase));
        $this->assertSame(16.0, $this->balance('cogs'), '4 × 4.000 فقط');
        $this->assertSame(24.0, $this->balance('stock_loss'), 'الباقي 6 × 4.000 على 5120');
        $this->assertSame(0.0, $this->balance('other_expenses'), 'لا 5900');
        $this->assertSame(4, StockCountLine::where('product_id', $this->vase->id)->value('covered_qty'));
    }

    public function test_damage_and_loss_go_to_5120_and_an_unexplained_surplus_credits_5120_not_5100(): void
    {
        $this->approvedCount($this->main, [
            $this->vase->id => ['counted' => 97, 'reason' => 'damage'],
            $this->rose->id => ['counted' => 110, 'reason' => 'surplus'],
        ]);
        $this->assertSame(12.0 - 10.0, $this->balance('stock_loss'), 'تلف 12.000 ناقص زيادة 10.000 × 1.000');
        $this->assertSame(0.0, $this->balance('cogs'));
        $this->assertSame(0.0, $this->balance('other_expenses'));
    }

    public function test_a_boutique_piece_is_quantity_only_and_unrecorded_cost_is_forbidden_for_it(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        StockCounts::saveLines($this->owner, $count, [$this->piece->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'البوتيك');

        StockCounts::saveLines($this->owner, $count, [$this->piece->id => ['counted' => 110, 'reason' => 'surplus']]);
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(110, $this->shelf($this->piece));
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'لا قيدَ لزيادة قطعة بوتيك');
    }

    public function test_a_new_merchant_approves_an_empty_count_and_opening_stock_posts_to_the_opening_equity(): void
    {
        Product::where('business_id', $this->shop->id)->update(['quantity' => 0]);
        $this->approvedCount($this->main, []);
        $this->activate();
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'لا فروقَ تُخترع');

        $this->vase->forceFill(['quantity' => 0])->save();
        $count = StockCounts::start($this->owner, $this->main->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 20, 'reason' => 'opening']]);
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(20, $this->shelf($this->vase));
        $this->assertSame(80.0, $this->balance('inventory'));
        $this->assertSame(80.0, abs(round(Ledger::balance($this->shop->id, 'opening_balance_equity'), 3)) + 0.0);
    }

    /* ═══ الإصدار: القرار والإعفاء ═══ */

    private function oldDraftThenCountedAndActive(int $qty = 10, int $counted = 90, string $reason = 'unrecorded_cost'): CustomerInvoice
    {
        $draft = $this->draft([$this->line($this->vase, $qty)]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => $counted, 'reason' => $reason]]);
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');

        return $draft;
    }

    public function test_an_old_draft_cannot_be_issued_without_a_stock_decision(): void
    {
        $draft = $this->oldDraftThenCountedAndActive();
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'سبقت جردَ الفرع');
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ق']), 'سبقت جردَ الفرع');
        $this->assertSame(CustomerInvoice::DRAFT, $draft->fresh()->status);
        $this->assertSame(90, $this->shelf($this->vase));
    }

    public function test_an_old_draft_whose_goods_did_not_leave_is_deducted_once(): void
    {
        $draft = $this->oldDraftThenCountedAndActive();
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'لم تخرج البضاعة بعد']);
        $this->assertSame(80, $this->shelf($this->vase));
        $this->assertSame(10, $this->issueMoves($draft));
    }

    public function test_a_fully_covered_exemption_takes_nothing_and_uses_up_the_coverage(): void
    {
        $draft = $this->oldDraftThenCountedAndActive();
        $item = $draft->items()->first();
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'خرجت قبل الجرد', 'exempt' => [$item->id => 10]]);
        $this->assertSame(90, $this->shelf($this->vase), 'لا خصم ثانٍ');
        $this->assertSame(0, $this->issueMoves($draft));
        $this->assertSame(10, StockCountLine::where('product_id', $this->vase->id)->value('exempted_qty'));
        $this->assertSame(40.0, $this->balance('cogs'), 'تكلفتها من فرق الجرد وحده، لا مرّة ثانية');
    }

    public function test_a_partial_dispatch_exempts_six_and_deducts_four(): void
    {
        $draft = $this->oldDraftThenCountedAndActive(10, 94);   // نقصٌ 6 يغطّي ستّة
        $item = $draft->items()->first();
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ستّ خرجت', 'exempt' => [$item->id => 6]]);
        $this->assertSame(94 - 4, $this->shelf($this->vase));
        $this->assertSame(4, $this->issueMoves($draft));
        $this->assertSame(16.0 + 24.0, $this->balance('cogs'), '6 من الجرد و4 من الإصدار × 4.000');
    }

    public function test_an_exemption_beyond_the_coverage_is_refused_and_the_coverage_is_not_reused(): void
    {
        $draft = $this->oldDraftThenCountedAndActive(10, 94);   // يغطّي ستًّا فقط
        $item = $draft->items()->first();
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'عشر خرجت', 'exempt' => [$item->id => 10]]), 'لا يغطّي الجردُ');
        $this->assertSame(CustomerInvoice::DRAFT, $draft->fresh()->status);
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('exempted_qty'), 'الرفضُ لا يستهلك التغطية');

        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ستّ خرجت', 'exempt' => [$item->id => 6]]);
        $second = $this->draftNow();
        $this->refused(fn () => CustomerInvoices::issue($second, $this->owner->id, ['note' => 'خرجت قبل', 'exempt' => [$second->items()->first()->id => 1]]), 'لا يغطّي الجردُ');
    }

    private function draftNow(): CustomerInvoice
    {
        $d = $this->draft([$this->line($this->vase, 2)]);
        // مسودّةٌ سبقت الجرد في نظر الخادم: نؤخّر لحظة الجرد لا نقدّم الفاتورة
        DB::table('customer_invoices')->where('id', $d->id)->update(['created_at' => '2027-02-10 08:00:00']);

        return $d->fresh();
    }

    public function test_a_new_draft_after_activation_needs_no_question(): void
    {
        $this->oldDraftThenCountedAndActive();
        $draft = $this->draft([$this->line($this->vase, 3)]);
        CustomerInvoices::issue($draft, $this->owner->id);
        $this->assertSame(3, $this->issueMoves($draft));
    }

    public function test_a_back_dated_invoice_is_asked_and_its_cost_is_booked_on_the_issue_day(): void
    {
        $this->oldDraftThenCountedAndActive();
        $draft = $this->draft([$this->line($this->vase, 2)], '2027-02-05');
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'سبقت جردَ الفرع');
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'بضاعتها ما زالت عندنا']);
        $entry = JournalEntry::where('source', InvoiceStock::COST)->firstOrFail();
        $this->assertSame('2027-02-10', Carbon::parse($entry->entry_date)->toDateString(), 'يوم الإصدار لا يومُ ما قبل الجرد');
    }

    public function test_a_recipe_line_cannot_be_exempted(): void
    {
        $draft = $this->draft([$this->line($this->bunch, 2)]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->rose->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);
        $this->activate();
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'خرجت قبل', 'exempt' => [$draft->items()->first()->id => 1]]), 'بلا وصفة');
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ما خرجت']);
        $this->assertSame(90 - 6, $this->shelf($this->rose), 'ثلاثُ ورودٍ لكلّ باقة × 2');
    }

    /* ═══ التجميد والفرع الجديد ═══ */

    public function test_manual_issuing_is_frozen_from_the_count_start_until_activation_and_free_after(): void
    {
        $draft = $this->draft([$this->line($this->vase, 1)]);
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'مجمَّد');
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'مجمَّد');

        $this->activate();
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'لم تخرج بعد']);
        $this->assertSame(CustomerInvoice::ISSUED, $draft->fresh()->status);
    }

    public function test_the_freeze_ends_after_72_hours(): void
    {
        $draft = $this->draft([$this->line($this->vase, 1)]);
        StockCounts::start($this->owner, $this->main->id);
        Carbon::setTestNow(Carbon::now()->addHours(73));
        CustomerInvoices::issue($draft, $this->owner->id);
        $this->assertSame(CustomerInvoice::ISSUED, $draft->fresh()->status);
    }

    public function test_a_branch_added_after_activation_cannot_issue_until_it_has_its_count_and_opening_stock(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'جديد']);
        $inv = $this->draft([$this->line($this->vase, 1)]);
        DB::table('customer_invoices')->where('id', $inv->id)->update(['branch_id' => $second->id]);
        $this->refused(fn () => CustomerInvoices::issue($inv->fresh(), $this->owner->id), 'لم يُجرَد');

        $count = StockCounts::start($this->owner, $second->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 5, 'reason' => 'surplus']]);
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertNotNull(StockCounts::baseline($this->shop->id, $second->id), 'يصير أساسَه فور اعتماده');
        CustomerInvoices::issue($inv->fresh(), $this->owner->id);
        $this->assertSame(CustomerInvoice::ISSUED, $inv->fresh()->status);
    }

    /* ═══ الإطفاء والتشغيل ثانيةً ═══ */

    public function test_turning_it_off_and_on_again_needs_a_new_count_and_old_drafts_are_asked_again(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, false, $this->owner, true);
        $this->assertNull(StockCounts::baseline($this->shop->id, $this->main->id));
        $this->refused(fn () => $this->activate(), 'لا جردَ معتمدًا');

        Carbon::setTestNow('2027-02-10 10:00:00');
        $mid = $this->draft([$this->line($this->vase, 2)]);   // كُتبت أثناء الإطفاء
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        $this->refused(fn () => CustomerInvoices::issue($mid, $this->owner->id), 'سبقت جردَ الفرع');
    }

    /* ═══ الإلغاء ═══ */

    public function test_cancelling_a_partly_exempted_invoice_puts_back_only_what_it_took(): void
    {
        $draft = $this->oldDraftThenCountedAndActive(10, 94);
        $item = $draft->items()->first();
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ستّ خرجت', 'exempt' => [$item->id => 6]]);
        $this->assertSame(90, $this->shelf($this->vase));
        CustomerInvoices::cancel($draft->fresh(), 'خطأ', $this->owner->id);
        $this->assertSame(94, $this->shelf($this->vase), 'عادت الأربع لا العشر');
    }

    /* ═══ حركاتٌ بين الجرد والتشغيل، والفواتير المولودة من طلب، والمطابقة ═══ */

    public function test_a_till_sale_between_the_count_and_activation_is_neither_lost_nor_deducted_twice(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 2, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'client_uuid' => 'gap-till-1',
        ])->assertOk();
        $this->assertSame(98, $this->shelf($this->vase));

        $this->activate();
        $this->assertSame(98, $this->shelf($this->vase), 'التشغيل لا يمسّ الرفّ');
        $draft = $this->draft([$this->line($this->vase, 1)]);
        CustomerInvoices::issue($draft, $this->owner->id);
        $this->assertSame(97, $this->shelf($this->vase), 'الفاتورةُ بعد التشغيل تخصم مرّةً');
    }

    public function test_an_invoice_born_from_a_till_credit_sale_after_activation_asks_nothing_and_deducts_nothing(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => $this->vase->name, 'qty' => 1, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => 'order-linked-1',
        ])->assertOk();
        $invoice = CustomerInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertTrue($invoice->coversOrders());
        $this->assertSame(99, $this->shelf($this->vase), 'خرجت مرّةً بالبيع');
        $this->assertSame(0, $this->issueMoves($invoice));
    }

    public function test_the_reconcile_command_reads_only_and_finds_an_invoice_that_left_without_a_deduction(): void
    {
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        $ok = $this->draft([$this->line($this->vase, 1)]);
        CustomerInvoices::issue($ok, $this->owner->id);

        $this->artisan('stock:invoice-reconcile', ['business' => $this->shop->id])->assertSuccessful();

        // فاتورةٌ صدرت وحركتُها محيت: تُكشف ولا يُصلَح شيء
        DB::table('inventory_movements')->where('source_id', $ok->id)->delete();
        $before = [DB::table('products')->sum('quantity'), DB::table('journal_entries')->count(), DB::table('inventory_movements')->count()];
        $this->artisan('stock:invoice-reconcile', ['business' => $this->shop->id])->expectsOutputToContain('leak: 1')->assertFailed();
        $this->assertSame($before, [DB::table('products')->sum('quantity'), DB::table('journal_entries')->count(), DB::table('inventory_movements')->count()], 'قراءةٌ فقط');
    }

    public function test_the_old_quick_stocktake_is_untouched_and_does_not_qualify_for_activation(): void
    {
        $this->post(route('admin.inventory.stocktake.apply'), ['branch_id' => $this->main->id, 'counts' => [$this->vase->id => 95]])->assertSessionHasNoErrors();
        $this->assertSame(95, $this->shelf($this->vase));
        $this->assertSame(5.0 * 4, $this->balance('other_expenses'), 'الجرد السريع كما كان: 5900');
        $this->refused(fn () => $this->activate(), 'لا جردَ معتمدًا');
    }
}
