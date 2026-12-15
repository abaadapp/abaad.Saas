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
use App\Support\StockLedger;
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

    /** عدٌّ حقيقيّ: ما لم يُذكر يُعدّ بقدر دفتره في الفرع (جردٌ كاملٌ لا اقتراحُ أرقام) */
    private function fill(User $by, StockCount $count, array $rows): void
    {
        $books = BranchStock::books((int) $this->shop->id);
        foreach (Product::where('business_id', $this->shop->id)->where('tracks_stock', true)->where('is_gift_card', false)->get() as $p) {
            if (! isset($rows[$p->id])) {
                $book = (int) ($books[$p->id][(int) $count->branch_id] ?? ($count->branch_id === null ? (int) $p->quantity : 0));
                if ($book !== 0) {
                    $rows[$p->id] = ['counted' => $book];
                }
            }
        }
        StockCounts::saveLines($by, $count, $rows);
    }

    /** @param array<int, array{counted: int, reason?: string}> $rows */
    private function approvedCount(?Branch $branch, array $rows, ?User $by = null): StockCount
    {
        $by ??= $this->owner;
        $count = StockCounts::start($by, $branch?->id ?? $this->main->id);
        $this->fill($by, $count, $rows);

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
        $this->fail('كان يجب أن يُرفض: '.$needle);
    }

    /* ═══ التفعيل: من الخادم ═══ */

    public function test_the_policy_is_refused_without_an_approved_count_and_accepted_with_one(): void
    {
        $this->refused(fn () => $this->activate(), 'لا جردَ معتمدًا');

        $count = StockCounts::start($this->owner, $this->main->id);
        $this->refused(fn () => $this->activate(), 'لم يُعتمد');
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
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
        $this->fill($counter, $count, [$this->vase->id => ['counted' => 100]]);
        $this->refused(fn () => StockCounts::approve($counter, $count, 'سالم'), 'صلاحية اعتماد الجرد');

        StockCounts::approve($this->owner, $count, 'سالم');
        $this->refused(fn () => AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $counter, true), 'لصاحب النشاط');
        $this->refused(fn () => StockCounts::approve($this->owner, StockCounts::start($this->owner, $this->main->id), ''), 'المحاسب');
    }

    /* ═══ العدّ: اللقطة والأسباب ═══ */

    public function test_the_book_snapshot_is_taken_when_the_line_is_entered_not_when_the_count_ends(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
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
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 90]]);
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

    public function test_damage_goes_to_5120_and_a_surplus_with_an_investigation_credits_5120_not_5100(): void
    {
        $this->approvedCount($this->main, [
            $this->vase->id => ['counted' => 97, 'reason' => 'damage'],
            $this->rose->id => ['counted' => 110, 'reason' => 'surplus', 'recounted' => true, 'source_note' => 'أُعيد العدّ مرّتين ولا استلام ولا مرتجع', 'approver_name' => 'سالم'],
        ]);
        $this->assertSame(12.0 - 10.0, $this->balance('stock_loss'), 'تلف 12.000 ناقص زيادة 10.000 × 1.000');
        $this->assertSame(0.0, $this->balance('cogs'));
        $this->assertSame(0.0, $this->balance('other_expenses'));
    }

    public function test_a_surplus_without_an_investigation_record_is_refused(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->rose->id => ['counted' => 110, 'reason' => 'surplus', 'approver_name' => 'سالم']]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'سجلَّ تحقيق');
        $this->fill($this->owner, $count, [$this->rose->id => ['counted' => 110, 'reason' => 'surplus', 'recounted' => false, 'source_note' => 'قصير', 'approver_name' => 'سالم']]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'سجلَّ تحقيق');
        $this->assertSame(100, $this->shelf($this->rose));
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_a_surplus_of_an_item_with_no_known_cost_moves_quantity_without_an_entry(): void
    {
        $this->rose->forceFill(['cost' => 0])->save();
        $this->approvedCount($this->main, [$this->rose->id => ['counted' => 105, 'reason' => 'surplus', 'recounted' => true, 'source_note' => 'أُعيد العدّ مرّتين ولا استلام', 'approver_name' => 'سالم']]);
        $this->assertSame(105, $this->shelf($this->rose));
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'تكلفةٌ مجهولة: لا قيد');
    }

    public function test_a_purchase_booked_as_an_expense_is_corrected_on_5900_never_on_the_opening_equity(): void
    {
        $this->approvedCount($this->main, [$this->rose->id => ['counted' => 130, 'reason' => 'prior_expense', 'source_note' => 'اشتريناها بتاريخ سابق وقُيّدت مصروفًا', 'approver_name' => 'سالم']]);
        $this->assertSame(30.0, $this->balance('inventory'));
        $this->assertSame(-30.0, $this->balance('other_expenses'), 'دائن 5900 يصحّح المصروف');
        $this->assertSame(0.0, abs($this->balance('opening_balance_equity')));
        $line = StockCountLine::where('product_id', $this->rose->id)->first();
        $this->assertSame('سالم', $line->approver_name);
        $this->refused(function () {
            $count = StockCounts::start($this->owner, $this->main->id);
            $this->fill($this->owner, $count, [$this->rose->id => ['counted' => 140, 'reason' => 'prior_expense']]);
            StockCounts::approve($this->owner, $count, 'سالم');
        }, 'اسم المعتمِد');
    }

    public function test_a_boutique_piece_is_quantity_only_and_unrecorded_cost_is_forbidden_for_it(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->piece->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'البوتيك');

        $this->fill($this->owner, $count, [$this->piece->id => ['counted' => 110, 'reason' => 'surplus']]);  // قطعة بوتيك: كمّيّة فقط
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(110, $this->shelf($this->piece));
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'لا قيدَ لزيادة قطعة بوتيك');
    }

    private function opening(array $extra = []): array
    {
        return array_merge(['counted' => 20, 'reason' => 'opening', 'source_kind' => 'owner_declaration', 'source_note' => 'إقرار المالك بتاريخ 2027-01-01 بما في المحل', 'approver_name' => 'سالم'], $extra);
    }

    public function test_a_new_merchant_approves_an_empty_count_and_opening_stock_posts_to_the_opening_equity(): void
    {
        Product::where('business_id', $this->shop->id)->update(['quantity' => 0]);
        $this->approvedCount($this->main, []);
        $this->activate();
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'لا فروقَ تُخترع');

        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => $this->opening()]);
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(20, $this->shelf($this->vase));
        $this->assertSame(80.0, $this->balance('inventory'));
        $this->assertSame(80.0, abs($this->balance('opening_balance_equity')));
    }

    public function test_opening_needs_zero_total_stock_no_history_a_source_and_a_known_cost(): void
    {
        Product::where('business_id', $this->shop->id)->update(['quantity' => 0]);
        $try = function (array $row, string $needle) {
            $count = StockCounts::start($this->owner, $this->main->id);
            $this->fill($this->owner, $count, [$this->vase->id => $row]);
            $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), $needle);
            StockCounts::void($this->owner, $count);
        };
        $try($this->opening(['source_kind' => null]), 'مصدرُ الرصيد الافتتاحيّ');
        $try($this->opening(['source_note' => 'قصير']), 'مصدرُ الرصيد الافتتاحيّ');
        $try($this->opening(['approver_name' => '']), 'اسم المعتمِد');
        $this->vase->forceFill(['cost' => 0])->save();
        $try($this->opening(), 'تكلفةُ الصنف');
        $this->vase->forceFill(['cost' => 4])->save();
        // حركةٌ سابقة (استلامٌ مثلًا): الصفرُ ليس بدايةً
        InventoryMovement::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $this->vase->id, 'product_name' => 'مزهريّة', 'type' => 'استلام', 'quantity' => '+5', 'employee_name' => 'x']);
        $try($this->opening(), 'حركةٌ أو استلامٌ');
        $this->assertSame(0.0, abs($this->balance('opening_balance_equity')));
    }

    public function test_a_second_opening_for_the_same_item_is_refused(): void
    {
        Product::where('business_id', $this->shop->id)->update(['quantity' => 0]);
        $this->approvedCount($this->main, [$this->vase->id => $this->opening()]);
        // بيعَ كلُّه ثمّ عاد الدفتريُّ صفرًا: لا افتتاحيَّ ثانٍ
        $this->vase->forceFill(['quantity' => 0])->save();
        BranchStock::where('product_id', $this->vase->id)->update(['quantity' => 0]);
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => $this->opening()]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'حركةٌ أو استلامٌ');
    }

    public function test_an_item_not_distributed_to_a_second_branch_is_not_turned_into_equity_and_a_loss(): void
    {
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        // 100 مزهريّة كلُّها في الرئيسيّ؛ نُقلت 4 مادّيًّا للثاني دون تسجيل
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 96, 'reason' => 'loss']]);
        $this->assertSame(16.0, $this->balance('stock_loss'));

        $count = StockCounts::start($this->owner, $second->id);
        $this->fill($this->owner, $count, [$this->vase->id => $this->opening(['counted' => 4])]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'تحويلًا بين فروع');
        $this->assertSame(0.0, abs($this->balance('opening_balance_equity')), 'لا حقوقَ ملكية');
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
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'عشر خرجت', 'exempt' => [$item->id => 10]]), 'الجردُ المعتمد');
        $this->assertSame(CustomerInvoice::DRAFT, $draft->fresh()->status);
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('exempted_qty'), 'الرفضُ لا يستهلك التغطية');

        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'ستّ خرجت', 'exempt' => [$item->id => 6]]);
        $second = $this->draftNow();
        $this->refused(fn () => CustomerInvoices::issue($second, $this->owner->id, ['note' => 'خرجت قبل', 'exempt' => [$second->items()->first()->id => 1]]), 'الجردُ المعتمد');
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

    public function test_a_recipe_line_is_exempted_through_its_components_with_coverage_per_component(): void
    {
        $draft = $this->draft([$this->line($this->bunch, 2)]);   // باقتان = 6 ورود
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->rose->id => ['counted' => 94, 'reason' => 'unrecorded_cost']]);   // نقص 6 يغطّي 6
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        $item = $draft->items()->first();
        // باقةٌ واحدة (3 ورود) تُعفى وتُخصم الأخرى
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'باقةٌ خرجت قبل الجرد', 'exempt' => [$item->id => 1]]);
        $this->assertSame(94 - 3, $this->shelf($this->rose), 'خرجت ورود الباقة غير المعفاة فقط');
        $this->assertSame(3, StockCountLine::where('product_id', $this->rose->id)->value('exempted_qty'));
        $this->assertSame(3.0 * 1.0 + 6.0, $this->balance('cogs'), '3 ورود من الجرد (تغطية) + 3 من الإصدار + ... = قيد الجرد 6 والإصدار 3');
    }

    public function test_a_recipe_exemption_beyond_the_coverage_of_a_component_is_refused(): void
    {
        $draft = $this->draft([$this->line($this->bunch, 2)]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->rose->id => ['counted' => 97, 'reason' => 'unrecorded_cost']]);   // يغطّي 3 فقط
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'الباقتان خرجتا', 'exempt' => [$draft->items()->first()->id => 2]]), 'الجردُ المعتمد');
        $this->assertSame(97, $this->shelf($this->rose));
    }

    public function test_an_item_with_add_ons_is_exempted_whole_or_not_at_all(): void
    {
        $choc = $this->product('شوكولاتة', 3, 2);
        $add = \App\Models\Addon::create(['business_id' => $this->shop->id, 'name' => 'شوكولاتة', 'price' => 3, 'active' => true, 'scope' => \App\Models\Addon::SCOPE_ALL, 'inventory_product_id' => $choc->id, 'inventory_quantity' => 1]);
        $draft = $this->draft([$this->line($this->vase, 2) + ['addons' => [['addon_id' => $add->id, 'quantity' => 2]]]]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [
            $this->vase->id => ['counted' => 98, 'reason' => 'unrecorded_cost'],
            $choc->id => ['counted' => 98, 'reason' => 'unrecorded_cost'],
        ]);
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        $item = $draft->items()->where('product_id', $this->vase->id)->first();
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'واحدة خرجت', 'exempt' => [$item->id => 1]]), 'يُعفى كلُّه');
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'خرجت بإضافتها', 'exempt' => [$item->id => 2]]);
        $this->assertSame([98, 98], [$this->shelf($this->vase), $this->shelf($choc)], 'لا خصمَ ثانٍ للصنف ولا لما تأكله إضافتُه');
    }

    /* ═══ التجميد والفرع الجديد ═══ */

    public function test_manual_issuing_is_frozen_from_the_count_start_until_activation_and_free_after(): void
    {
        $draft = $this->draft([$this->line($this->vase, 1)]);
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'مجمَّد');
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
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

    private function enterprise(): void
    {
        $plan = \App\Models\Plan::create(['name' => 'المؤسسات', 'monthly_price' => 1, 'yearly_price' => 10, 'code' => \App\Models\Plan::CODE_ENTERPRISE, 'capabilities' => \App\Support\PlanFeatures::keys()]);
        $this->shop->forceFill(['plan_id' => $plan->id])->save();
    }

    private function transfer(Branch $from, Branch $to, Product $p, int $qty): void
    {
        $t = \App\Support\BranchTransfers::create($this->owner->fresh(), [
            'from_branch_id' => $from->id, 'to_branch_id' => $to->id,
            'lines' => [['product_id' => $p->id, 'quantity' => $qty]], 'execute' => true, 'self_approve' => true,
        ])->fresh();
        if ($t->status === \App\Models\BranchTransfer::IN_TRANSIT) {
            \App\Support\BranchTransfers::receive($t, $this->owner->fresh(), $t->lines->mapWithKeys(fn ($l) => [$l->id => (int) $l->sent_qty])->all());
        }
    }

    private function branchBook(Branch $b, Product $p): int
    {
        return (int) (BranchStock::books((int) $this->shop->id)[$p->id][$b->id] ?? 0);
    }

    public function test_a_branch_added_after_activation_cannot_issue_until_it_has_its_count_and_stock_arrives_by_transfer(): void
    {
        $this->enterprise();
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 100]]);
        $this->activate();
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'جديد']);
        $inv = $this->draft([$this->line($this->vase, 1)]);
        DB::table('customer_invoices')->where('id', $inv->id)->update(['branch_id' => $second->id]);
        $this->refused(fn () => CustomerInvoices::issue($inv->fresh(), $this->owner->id), 'لم يُجرَد');

        // المسار الآمن: جردٌ فارغٌ للفرع الجديد (لا بضاعةَ فيه) فيصير أساسَه، ثمّ تصله البضاعةُ بتحويلٍ موثَّق
        $this->approvedCount($second, []);
        $this->assertNotNull(StockCounts::baseline($this->shop->id, $second->id), 'يصير أساسَه فور اعتماده');
        $this->transfer($this->main, $second, $this->vase, 5);
        $this->assertSame([95, 5], [$this->branchBook($this->main, $this->vase), $this->branchBook($second, $this->vase)]);
        CustomerInvoices::issue($inv->fresh(), $this->owner->id);
        $this->assertSame(CustomerInvoice::ISSUED, $inv->fresh()->status);
        $this->assertSame(4, $this->branchBook($second, $this->vase), 'خرجت من الفرع الجديد لا من الرئيسي');
    }

    /* ═══ تحويلاتٌ ومشتريات ومرتجعات ومبيعاتٌ أثناء العدّ وبعده ═══ */

    public function test_a_transfer_between_branches_during_and_after_the_count_makes_no_false_difference(): void
    {
        $this->enterprise();
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        BranchStock::ensureAllocated($this->shop->id, $this->vase->id, 100);

        $mainCount = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $mainCount, [$this->vase->id => ['counted' => 100]]);   // لقطة الرئيسي 100
        $this->transfer($this->main, $second, $this->vase, 10);                            // بعد عدّه: 90 / 10
        StockCounts::approve($this->owner, $mainCount, 'سالم');
        $this->assertSame(90, $this->branchBook($this->main, $this->vase), 'لا نقصَ كاذب ولا ردَّ للتحويل');

        // الثاني عُدَّ قبل وصول البضاعة (0)، ثمّ وصلت 10
        $secondCount = StockCounts::start($this->owner, $second->id);
        $this->fill($this->owner, $secondCount, [$this->vase->id => ['counted' => 10]]);   // عدٌّ بعد وصولها: 10 = دفتري 10
        StockCounts::approve($this->owner, $secondCount, 'سالم');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count(), 'لا قيدَ لتحويل موثَّق');

        $this->activate();
        $this->transfer($this->main, $second, $this->vase, 5);   // بعد التشغيل
        $this->assertSame([85, 15], [$this->branchBook($this->main, $this->vase), $this->branchBook($second, $this->vase)]);
        $this->assertSame(100, $this->shelf($this->vase), 'مجموعُ الشركة ثابت');
    }

    public function test_purchases_returns_and_till_sales_during_the_count_are_neither_lost_nor_doubled(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 100]]);   // اللقطة 100

        // بيعٌ بالصندوق (−2)، ثمّ استلامٌ مشتريات (+7)، ثمّ مرتجعٌ بإلغاء بيعٍ (+2)
        $this->postJson('/pos/checkout', [
            'items' => [['id' => $this->vase->id, 'name' => 'مزهريّة', 'qty' => 2, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'client_uuid' => 'during-1',
        ])->assertOk();
        DB::transaction(fn () => StockLedger::move($this->shop->id, $this->main->id, [$this->vase->id => 7], 'استلام', 'x', 'PO-1'));
        $order = \App\Models\Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        \App\Support\OrderCorrection::cancel($order, 'مرتجع', $this->owner->id);
        $this->assertSame(107, $this->shelf($this->vase), 'الضابط: 100 − 2 + 7 + 2');

        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(107, $this->shelf($this->vase), 'الاعتماد لم يمسّ ما تحرّك بعد اللقطة');
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('delta'));
    }

    public function test_an_online_store_order_during_the_count_is_neither_lost_nor_doubled(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 100]]);
        $this->shop->forceFill(['site_slug' => 'count-store', 'storefront_theme' => Business::THEME_RIBBON, 'tier' => 'gold'])->save();
        \App\Support\MarketingSettings::save((int) $this->shop->id, 'website', [
            'store_on' => '1', 'store_pay_cod' => '1', 'store_delivery_fee' => '0', 'store_delivery_areas' => 'الخوير', 'store_delivery_slots' => '9 ص – 12 م',
        ]);
        $this->postJson('/s/count-store/checkout', [
            'items' => [['id' => $this->vase->id, 'variant_id' => null, 'qty' => 3]],
            'fulfil' => 'pickup', 'pay' => 'cod', 'name' => 'مريم', 'phone' => '96899112244', 'date' => '2027-02-12', 'slot' => '9 ص – 12 م',
        ])->assertSuccessful();
        $this->assertSame(97, $this->shelf($this->vase));
        StockCounts::approve($this->owner, $count, 'سالم');
        $this->assertSame(97, $this->shelf($this->vase));
    }

    /* ═══ سقفُ 5100 لكلّ صنف، وجردٌ ثانٍ لا يُحسب تغطيتَه مرّتين، وإعفاءٌ لفاتورةٍ خارج التغطية ═══ */

    public function test_the_unrecorded_cost_cap_is_per_item_one_invoice_cannot_cover_another_items_shortage(): void
    {
        $this->draft([$this->line($this->rose, 10)]);      // فاتورةُ وردٍ فقط
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);   // نقصُ مزهريّات
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('covered_qty'), 'لا غطاءَ للمزهريّات من فاتورة ورود');
        $this->assertSame(0.0, $this->balance('cogs'));
        $this->assertSame(40.0, $this->balance('stock_loss'));
    }

    public function test_a_second_count_does_not_count_the_same_invoice_coverage_twice(): void
    {
        $this->draft([$this->line($this->vase, 4)]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 96, 'reason' => 'unrecorded_cost']]);
        $this->assertSame(4, StockCountLine::where('product_id', $this->vase->id)->orderBy('id')->value('covered_qty'));
        Carbon::setTestNow('2027-02-10 13:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);
        $second = StockCountLine::where('product_id', $this->vase->id)->orderByDesc('id')->first();
        $this->assertSame(0, (int) $second->covered_qty, 'المسودةُ حُسبت في الجرد الأوّل');
        $this->assertSame(4 * 4.0, $this->balance('cogs'));
        $this->assertSame(6 * 4.0, $this->balance('stock_loss'));
    }

    public function test_an_invoice_outside_the_count_coverage_cannot_be_exempted(): void
    {
        $inside = $this->draft([$this->line($this->vase, 10)]);
        Carbon::setTestNow('2027-02-10 09:30:00');
        $outside = $this->draft([$this->line($this->vase, 2)]);
        // الثانيةُ كُتبت قبل الجرد لكنها لم تدخل التغطية: نُسقط ربطها
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 90, 'reason' => 'unrecorded_cost']]);
        DB::table('stock_count_covered_invoices')->where('customer_invoice_id', $outside->id)->delete();
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        $this->refused(fn () => CustomerInvoices::issue($outside, $this->owner->id, ['note' => 'خرجت قبل الجرد', 'exempt' => [$outside->items()->first()->id => 2]]), 'لم يحسبها الجردُ');
        $this->assertSame(CustomerInvoice::DRAFT, $outside->fresh()->status);
        $this->assertNotNull($inside);
    }

    public function test_a_decided_invoice_is_not_eligible_for_a_later_count(): void
    {
        $d = $this->draft([$this->line($this->vase, 4)]);
        DB::table('customer_invoices')->where('id', $d->id)->update(['stock_decided_at' => now()]);
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 96, 'reason' => 'unrecorded_cost']]);
        $this->assertSame(0, StockCountLine::where('product_id', $this->vase->id)->value('covered_qty'));
    }

    /* ═══ فتراتٌ مقفلة، وإلغاءُ الجرد، وسياسةٌ غيرُ متاحة ═══ */

    public function test_an_approval_into_a_closed_period_is_refused_and_leaves_everything_as_it_was(): void
    {
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => \App\Support\BooksPeriod::SETTING], ['value' => '2027-02-10']);
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => ['counted' => 90, 'reason' => 'damage']]);
        try {
            StockCounts::approve($this->owner, $count, 'سالم');
            $this->fail('كان يجب أن يُرفض: فترةٌ مقفلة');
        } catch (\Throwable $e) {
            $this->assertNotInstanceOf(\PHPUnit\Framework\AssertionFailedError::class, $e);
        }
        $this->assertSame(100, $this->shelf($this->vase));
        $this->assertSame(StockCount::COUNTING, $count->fresh()->status);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_the_cost_of_an_exempted_invoice_falls_in_the_count_period_and_its_revenue_in_its_own(): void
    {
        $draft = $this->draft([$this->line($this->vase, 4)], '2027-01-20');   // إيرادُها في الشهر السابق
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [$this->vase->id => ['counted' => 96, 'reason' => 'unrecorded_cost']]);
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'خرجت قبل الجرد', 'exempt' => [$draft->items()->first()->id => 4]]);
        $cost = JournalEntry::where('business_id', $this->shop->id)->where('description', 'like', '%تكلفة مبيعات غير مسجّلة%')->firstOrFail();
        $this->assertSame('2027-02-10', Carbon::parse($cost->entry_date)->toDateString(), 'قيدُ التكلفة بتاريخ الاعتماد، لا يُؤجَّل ولا يُرجَّع');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('description', 'like', '%مؤجّل%')->count(), 'لا تكلفةَ مؤجَّلة');
    }

    public function test_voiding_a_count_frees_manual_issuing_at_once(): void
    {
        $draft = $this->draft([$this->line($this->vase, 1)]);
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->refused(fn () => CustomerInvoices::issue($draft, $this->owner->id), 'مجمَّد');
        StockCounts::void($this->owner, $count);
        CustomerInvoices::issue($draft, $this->owner->id);
        $this->assertSame(CustomerInvoice::ISSUED, $draft->fresh()->status);
    }

    public function test_while_the_policy_is_unavailable_the_count_screen_freezes_nothing(): void
    {
        $draft = $this->draft([$this->line($this->vase, 2)]);
        // جردٌ بدأ والسياسةُ متاحةٌ (سجلُّ الاختبار)، ثمّ السجلُّ الحقيقيّ: كلُّ مفتاحٍ غيرُ متاح — لا شاشةَ ولا تجميد
        StockCounts::start($this->owner, $this->main->id);
        AccountingPolicies::fake(null);
        $this->assertFalse(AccountingPolicies::available(InvoiceStock::KEY));
        $this->get(route('admin.inventory.stockCount'))->assertNotFound();
        CustomerInvoices::issue($draft, $this->owner->id);
        $this->assertSame(CustomerInvoice::ISSUED, $draft->fresh()->status);
        $this->assertSame(100, $this->shelf($this->vase), 'لا خصمَ ولا تجميدَ ما دامت السياسة مغلقة');
        $this->assertSame(0, InventoryMovement::count());
    }

    public function test_approving_a_count_and_activating_the_policy_are_two_separate_permissions_and_both_are_recorded(): void
    {
        $approver = $this->staff(['stock.count', 'stock.countApprove']);
        $toggler = $this->staff(['accountingPolicy.toggle']);
        $count = StockCounts::start($approver, $this->main->id);
        $this->fill($approver, $count, [$this->vase->id => ['counted' => 100]]);
        $this->refused(fn () => StockCounts::approve($toggler, $count, 'سالم'), 'صلاحية اعتماد الجرد');
        StockCounts::approve($approver, $count, 'سالم الحارثي');
        $this->refused(fn () => AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $approver, true), 'لصاحب النشاط');
        AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $toggler, true);

        $row = StockCount::findOrFail($count->id);
        $this->assertSame([$approver->id, 'سالم الحارثي', $toggler->id], [(int) $row->approved_by, $row->approval_note, (int) $row->activated_by]);
        $this->assertNotNull($row->approved_at);
        $this->assertNotNull($row->activated_at);
    }

    public function test_a_count_that_leaves_a_stocked_item_uncounted_cannot_be_approved(): void
    {
        $count = StockCounts::start($this->owner, $this->main->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 100]]);   // الورد والباقة وغيرها لم تُعدّ
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'لم تُعدّ');
        $this->assertSame(StockCount::COUNTING, $count->fresh()->status);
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

    public function test_the_reconcile_command_discloses_a_net_credit_on_5120_a_split_period_and_the_count_date(): void
    {
        $draft = $this->draft([$this->line($this->vase, 4)], '2027-01-20');
        Carbon::setTestNow('2027-02-10 11:00:00');
        $this->approvedCount($this->main, [
            $this->vase->id => ['counted' => 96, 'reason' => 'unrecorded_cost'],
            $this->rose->id => ['counted' => 140, 'reason' => 'surplus', 'recounted' => true, 'source_note' => 'أُعيد العدّ مرّتين ولا استلام', 'approver_name' => 'سالم'],
        ]);
        $this->activate();
        Carbon::setTestNow('2027-02-10 12:00:00');
        CustomerInvoices::issue($draft, $this->owner->id, ['note' => 'خرجت قبل الجرد', 'exempt' => [$draft->items()->first()->id => 4]]);

        $this->artisan('stock:invoice-reconcile', ['business' => $this->shop->id])
            ->expectsOutputToContain('warn-5120: 2027-02')
            ->expectsOutputToContain('split-period: 1')
            ->expectsOutputToContain('count-date:')
            ->expectsOutputToContain('expense-vs-5120:')
            ->assertSuccessful();
    }

    public function test_opening_value_cannot_exceed_the_counted_value_less_the_book_inventory_balance(): void
    {
        Product::where('business_id', $this->shop->id)->update(['quantity' => 0]);
        // مخزونٌ مقيَّدٌ أصلًا في 1400 بـ500: فرصيدٌ افتتاحيٌّ بـ80 فوقه يُضاعف الأصل
        Ledger::post($this->shop->id, 'قيد مخزون سابق', [['account' => 'inventory', 'debit' => 500], ['account' => 'capital', 'credit' => 500]], now(), 'يدوي');
        $count = StockCounts::start($this->owner, $this->main->id);
        $this->fill($this->owner, $count, [$this->vase->id => $this->opening()]);
        $this->refused(fn () => StockCounts::approve($this->owner, $count, 'سالم'), 'يفوق قيمةَ المعدود');
        $this->assertSame(500.0, $this->balance('inventory'));
        $this->assertSame(0, $this->shelf($this->vase));
    }

    public function test_the_invoice_screen_asks_the_stock_question_and_the_issue_door_enforces_the_answer(): void
    {
        $draft = $this->oldDraftThenCountedAndActive(10, 94);
        $this->get(route('admin.customerInvoices.show', $draft->id))->assertInertia(fn ($page) => $page
            ->where('stockQuestion.kind', 'decision')
            ->where('stockQuestion.lines.0.max', 6)
            ->where('stockQuestion.lines.0.qty', 10));

        // بلا قرارٍ: يُرفض ويبقى مسودّةً
        $this->post(route('admin.customerInvoices.issue', $draft->id))->assertSessionHasErrors('stock_decision');
        $this->assertSame(CustomerInvoice::DRAFT, $draft->fresh()->status);

        $item = $draft->items()->first();
        $this->post(route('admin.customerInvoices.issue', $draft->id), ['stock_decision' => ['note' => 'ستٌّ خرجت قبل الجرد', 'exempt' => [$item->id => '6']]])->assertSessionHasNoErrors();
        $this->assertSame(CustomerInvoice::ISSUED, $draft->fresh()->status);
        $this->assertSame(4, $this->issueMoves($draft));
    }

    public function test_a_new_draft_shows_no_stock_question_and_a_frozen_branch_shows_the_freeze(): void
    {
        $fresh = $this->draft([$this->line($this->vase, 1)]);
        $this->get(route('admin.customerInvoices.show', $fresh->id))->assertInertia(fn ($page) => $page->missing('stockQuestion'));
        StockCounts::start($this->owner, $this->main->id);
        $this->get(route('admin.customerInvoices.show', $fresh->id))->assertInertia(fn ($page) => $page->where('stockQuestion.kind', 'frozen'));
    }
}
