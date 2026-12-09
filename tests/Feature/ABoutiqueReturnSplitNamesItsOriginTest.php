<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueReturns;
use App\Support\Ledger;
use App\Support\OrderCorrection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

/**
 * الجزءُ الذي يقسمه استلامٌ لاحق يسمّي أصلَه وسببَه — والأصلُ يُكتب مرّةً لكلّ مستندٍ وبند.
 *
 * كان `split` يكتب الجزءَ بـ`getAttributes() + [split_from_id, reason]`، و`+` تُبقي يسارَها: فيرث
 * الجزءُ `split_from_id` الفارغَ وسببَ الأصل. ولم يتغيّر بذلك مالٌ — القسمةُ تحفظ المجموع — فتُثبت
 * هنا الأرقامُ نفسُها بلا تغيير: الدفترُ، ومستحقُّ الورقة، ومبالغُ الإشعارات (`test_the_money_…`
 * يمرّ على الكود قبل الإصلاح وبعده).
 *
 * قطعةُ البوتيك بخمسين، ونسبةُ المتجر ٢٠٪ — للبوتيك ٤٠ عن القطعة.
 */
class ABoutiqueReturnSplitNamesItsOriginTest extends TestCase
{
    use RefreshDatabase;

    private const RECEIVED = 'استُلمت قطعة البوتيك المرتجعة';

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $boutique;

    private Product $theirs;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر القسمة', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->shop->forceFill(['order_notes_and_edits_enabled' => true])->save();
        Currency::create([
            'business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني',
            'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true,
        ]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);

        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'split@abaad.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->actingAs($this->owner);

        $this->boutique = Boutique::create([
            'business_id' => $this->shop->id, 'name' => 'بوتيك لمى', 'commission_rate' => 20, 'active' => true,
            'returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'اتفاقية 2027/1 — البند 4',
        ]);
        $this->theirs = Product::create([
            'business_id' => $this->shop->id, 'name' => 'عطر لمى', 'price' => 50, 'cost' => 0,
            'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $this->boutique->id,
        ]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $this->theirs->id, 'quantity' => 50]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /* ═══════════ أدوات ═══════════ */

    private function sell(int $qty): Order
    {
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->theirs->id, 'name' => $this->theirs->name, 'qty' => $qty, 'price' => 50.0]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function issue(): BoutiqueSettlement
    {
        Carbon::setTestNow('2027-03-02 09:00:00');
        $this->post(route('admin.boutiques.settle', $this->boutique->id), ['period' => '2027-02'])->assertSessionHasNoErrors();

        return BoutiqueSettlement::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
    }

    private function line(Order $order): OrderItem
    {
        return OrderItem::where('order_id', $order->id)->where('product_id', $this->theirs->id)->firstOrFail();
    }

    /** @return Collection<int, BoutiqueReturn> */
    private function notes(): Collection
    {
        return BoutiqueReturn::where('business_id', $this->shop->id)->orderBy('id')->get();
    }

    private function receive(Order $order, BoutiqueReturn $note, int $sellable, int $damaged)
    {
        return $this->post(route('admin.orders.boutique-returns', $order->number), ['note' => $note->id, 'sellable' => $sellable, 'damaged' => $damaged]);
    }

    private function shelf(): int
    {
        return (int) BranchStock::where('branch_id', $this->main->id)->where('product_id', $this->theirs->id)->value('quantity');
    }

    /** كلُّ رصيدٍ في دفتر المتجر — بحسابه */
    private function balances(): array
    {
        return DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $this->shop->id)
            ->groupBy('accounts.code')->orderBy('accounts.code')
            ->selectRaw('accounts.code as code, ROUND(SUM(debit) - SUM(credit), 3) as v')
            ->pluck('v', 'code')->map(fn ($v) => round((float) $v, 3))->filter(fn ($v) => abs($v) > 0.0005)->all();
    }

    /**
     * إلغاءٌ بثلاث قطعٍ لم تُستلم، ثمّ تُستلم على ثلاث دفعات — فيُقسم الإشعار مرّتين.
     *
     * @return array{0: Order, 1: BoutiqueSettlement}
     */
    private function cancelThenReceiveInThreeGoes(): array
    {
        $order = $this->sell(3);
        $sheet = $this->issue();

        Carbon::setTestNow('2027-03-10 12:00:00');
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطع', null, null);

        $origin = $this->notes()->sole();
        $this->receive($order, $origin, 1, 0)->assertSessionHasNoErrors();
        $child = $this->notes()->where('condition', BoutiqueReturn::PENDING)->sole();
        $this->receive($order, $child, 0, 1)->assertSessionHasNoErrors();
        $grandchild = $this->notes()->where('condition', BoutiqueReturn::PENDING)->sole();
        $this->receive($order, $grandchild, 1, 0)->assertSessionHasNoErrors();

        return [$order, $sheet];
    }

    /* ═══════════ المالُ كما كان حرفًا ═══════════ */

    public function test_the_money_of_a_twice_split_return_is_what_it_was_before_the_fix(): void
    {
        [$order, $sheet] = $this->cancelThenReceiveInThreeGoes();

        // ثلاثُ قطعٍ بأربعين: سليمةٌ فسليمة على البوتيك، والتالفةُ تنتظر المحاسب
        $this->assertSame(
            [[BoutiqueReturn::SELLABLE, 1, 40.0, 50.0, BoutiqueReturn::REDUCED], [BoutiqueReturn::DAMAGED, 1, 40.0, 50.0, BoutiqueReturn::REVIEW], [BoutiqueReturn::SELLABLE, 1, 40.0, 50.0, BoutiqueReturn::REDUCED]],
            $this->notes()->map(fn ($n) => [$n->condition, (int) $n->quantity, (float) $n->amount, (float) $n->gross, $n->status])->all(),
        );
        $this->assertSame([120.0, 150.0], [round((float) $this->notes()->sum('amount'), 3), round((float) $this->notes()->sum('gross'), 3)]);

        // الورقةُ كما صدرت، ومستحقُّها الصافي ناقصًا السليمتين
        $expense = Expense::findOrFail($sheet->expense_id);
        $this->assertSame([120.0, 40.0], [round((float) $expense->amount, 3), BoutiqueReturns::payable($expense)]);
        $this->assertSame(40.0, Ledger::balance($this->shop->id, 'boutique_payable'));
        $this->assertSame(0.0, Ledger::balance($this->shop->id, 'boutique_receivable'));
        $this->assertSame(2, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueReturns::SOURCE)->count());
        $this->assertSame(49, $this->shelf());

        // والدفترُ كلُّه بأرصدته — مقروءًا من الكود قبل الإصلاح
        // (البيعُ والإلغاءُ النقديّان يتقابلان؛ ويبقى للبوتيك ٤٠ عن التالفة حتّى يقضي المحاسب)
        $this->assertSame(['2160' => -40.0, '5900' => 40.0], $this->balances());
    }

    /* ═══════════ الأصلُ والسبب ═══════════ */

    public function test_each_split_names_the_row_it_came_from_and_the_reason_it_was_received(): void
    {
        $this->cancelThenReceiveInThreeGoes();
        [$origin, $child, $grandchild] = $this->notes()->all();

        $this->assertNull($origin->split_from_id);
        $this->assertSame('أعاد الزبون القطع', $origin->reason);
        $this->assertSame([$origin->id, self::RECEIVED], [(int) $child->split_from_id, $child->reason]);
        $this->assertSame([$child->id, self::RECEIVED], [(int) $grandchild->split_from_id, $grandchild->reason]);

        // مفتاحُ الأصل على الأصل وحده — والأجزاءُ أبناؤه لا أصولٌ ثانية
        $item = (int) $origin->order_item_id;
        $this->assertSame(['cancel:'.$item.':pending', null, null], [$origin->origin_key, $child->origin_key, $grandchild->origin_key]);
    }

    public function test_receiving_again_what_was_received_writes_nothing_more(): void
    {
        [$order] = $this->cancelThenReceiveInThreeGoes();
        $before = [$this->notes()->toArray(), $this->balances(), $this->shelf()];

        foreach ($this->notes() as $note) {
            $this->receive($order, $note, 1, 0)->assertSessionHasErrors('pieces');
        }

        $this->assertSame($before, [$this->notes()->toArray(), $this->balances(), $this->shelf()]);
    }

    public function test_a_credit_note_return_split_now_and_later_keeps_its_money_and_names_its_chain(): void
    {
        $order = $this->sell(3);
        $sheet = $this->issue();
        $item = $this->line($order);
        Carbon::setTestNow('2027-03-10 12:00:00');

        // ثلاثُ قطعٍ بالإشعار: واحدةٌ عادت سليمةً الساعة — فيُقسم في الإشعار نفسِه بسببه
        $origin = BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 3, 150.0, 'إشعار إرجاع CN-3', 9003, 1, 0);
        $child = $this->notes()->where('condition', BoutiqueReturn::PENDING)->sole();
        // ثمّ تُستلم واحدةٌ تالفة — فيُقسم الجزءُ بسبب الاستلام
        $this->receive($order, $child, 0, 1)->assertSessionHasNoErrors();
        $grandchild = $this->notes()->where('condition', BoutiqueReturn::PENDING)->sole();

        // المالُ كما كان: مرّ على الكود قبل الإصلاح
        $this->assertSame(
            [[BoutiqueReturn::SELLABLE, 1, 40.0, 50.0, BoutiqueReturn::REDUCED], [BoutiqueReturn::DAMAGED, 1, 40.0, 50.0, BoutiqueReturn::REVIEW], [BoutiqueReturn::PENDING, 1, 40.0, 50.0, BoutiqueReturn::AWAITING]],
            $this->notes()->map(fn ($n) => [$n->condition, (int) $n->quantity, (float) $n->amount, (float) $n->gross, $n->status])->all(),
        );
        $expense = Expense::findOrFail($sheet->expense_id);
        $this->assertSame([120.0, 80.0, 80.0], [round((float) $expense->amount, 3), BoutiqueReturns::payable($expense), Ledger::balance($this->shop->id, 'boutique_payable')]);
        $this->assertSame([120.0, 150.0], [round((float) $this->notes()->sum('amount'), 3), round((float) $this->notes()->sum('gross'), 3)]);
        // بِيعت ثلاثٌ من خمسين، وعادت السليمةُ وحدها إلى الرفّ
        $this->assertSame(48, $this->shelf());

        // والسلسلة: كلُّ جزءٍ يسمّي ما قُسم منه وسببَه، والمفتاحُ على الأصل وحده
        $this->assertSame(
            [[null, 'إشعار إرجاع CN-3', 'credit_note:9003:'.$item->id], [$origin->id, 'إشعار إرجاع CN-3', null], [$child->id, self::RECEIVED, null]],
            $this->notes()->map(fn ($n) => [$n->split_from_id === null ? null : (int) $n->split_from_id, $n->reason, $n->origin_key])->all(),
        );
        $this->assertSame([$origin->id, $child->id, $grandchild->id], $this->notes()->pluck('id')->all());
    }

    /* ═══════════ أصلٌ واحدٌ لكلّ مستندٍ وبند ═══════════ */

    public function test_a_replayed_credit_note_cannot_write_a_second_original_row(): void
    {
        $order = $this->sell(2);
        $this->issue();
        $item = $this->line($order);
        Carbon::setTestNow('2027-03-10 12:00:00');

        $note = BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 1, 50.0, 'إشعار إرجاع CN-1', 9001, 0, 0);
        $this->assertSame('credit_note:9001:'.$item->id, $note->origin_key);
        $before = [$this->notes()->toArray(), $this->balances(), $this->shelf()];

        try {
            DB::transaction(fn () => BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 1, 50.0, 'إشعار إرجاع CN-1', 9001, 1, 0));
            $this->fail('الإشعارُ نفسُه كتب أصلًا ثانيًا');
        } catch (UniqueConstraintViolationException) {
        }
        $this->assertSame($before, [$this->notes()->toArray(), $this->balances(), $this->shelf()]);

        // وإشعارٌ آخر للبند نفسِه أصلٌ آخر — والاستلامُ اللاحقُ يقسمه بلا مفتاح
        $other = BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 1, 50.0, 'إشعار إرجاع CN-2', 9002, 0, 0);
        $this->assertSame('credit_note:9002:'.$item->id, $other->origin_key);
        $this->receive($order, $note->fresh(), 0, 0)->assertSessionHasErrors('pieces');
        $this->assertSame(2, $this->notes()->whereNotNull('origin_key')->count());
    }

    public function test_a_replayed_cancel_cannot_write_its_originals_twice(): void
    {
        $order = $this->sell(3);
        $this->issue();
        Carbon::setTestNow('2027-03-10 12:00:00');
        $item = $this->line($order);
        OrderCorrection::cancel($order->fresh(), 'أعاد الزبون القطع', null, [$item->id => ['sellable' => 1, 'damaged' => 1]]);

        // ثلاثةُ أصولٍ للبند الواحد — حالٌ لكلّ قطعة، ولكلٍّ مفتاحُه
        $this->assertSame(
            ['cancel:'.$item->id.':sellable', 'cancel:'.$item->id.':damaged', 'cancel:'.$item->id.':pending'],
            $this->notes()->pluck('origin_key')->all(),
        );
        $before = [$this->notes()->toArray(), $this->balances(), $this->shelf()];

        try {
            DB::transaction(fn () => BoutiqueReturns::onCancel(Order::findOrFail($order->id), [$item->id => ['sellable' => 1, 'damaged' => 1]], 'مرّةً ثانية', 1));
            $this->fail('الإلغاءُ المُعاد كتب أصلًا ثانيًا');
        } catch (UniqueConstraintViolationException) {
        }
        $this->assertSame($before, [$this->notes()->toArray(), $this->balances(), $this->shelf()]);
    }

    public function test_an_old_row_without_a_key_is_left_alone_and_blocks_nothing(): void
    {
        $order = $this->sell(2);
        $this->issue();
        $item = $this->line($order);
        Carbon::setTestNow('2027-03-10 12:00:00');
        $old = BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 1, 50.0, 'إشعار إرجاع CN-1', 9001, 0, 0);
        // صفٌّ كتبه الكودُ قبل المفتاح: فارغٌ فيه
        DB::table('boutique_returns')->where('id', $old->id)->update(['origin_key' => null]);
        $row = (array) DB::table('boutique_returns')->find($old->id);

        $new = BoutiqueReturns::onCreditNote($order, BoutiqueReturns::snapshot($item), 1, 50.0, 'إشعار إرجاع CN-1', 9001, 0, 0);

        $this->assertNotSame($old->id, $new->id);
        $this->assertSame($row, (array) DB::table('boutique_returns')->find($old->id), 'مُسّ صفٌّ قديم');
    }

    /* ═══════════ الهجرة ═══════════ */

    private function migration(): object
    {
        return require database_path('migrations/2026_12_31_100000_a_boutique_return_is_written_once_per_origin.php');
    }

    public function test_the_migration_only_adds_and_refuses_to_build_over_duplicates_or_to_drop_kept_keys(): void
    {
        $this->cancelThenReceiveInThreeGoes();
        $migration = $this->migration();

        // نزولٌ وفي القاعدة مفتاحٌ: مرفوض، والعمودُ باقٍ
        try {
            $migration->down();
            $this->fail('نزل والمفاتيحُ في القاعدة');
        } catch (RuntimeException) {
        }
        $this->assertTrue(Schema::hasColumn('boutique_returns', 'origin_key'));

        // صفوفٌ بلا مفتاح (كلُّ ما قبل الهجرة): تنزل وتصعد وكلُّ صفٍّ كما كان
        DB::table('boutique_returns')->update(['origin_key' => null]);
        $migration->down();
        $this->assertFalse(Schema::hasColumn('boutique_returns', 'origin_key'));
        $rows = DB::table('boutique_returns')->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();
        $migration->up();
        $this->assertSame($rows, DB::table('boutique_returns')->orderBy('id')->get()->map(fn ($r) => array_diff_key((array) $r, ['origin_key' => 1]))->all());
        $this->assertSame([null, null, null], DB::table('boutique_returns')->orderBy('id')->pluck('origin_key')->all());
        $this->assertTrue(collect(Schema::getIndexes('boutique_returns'))->contains(fn ($i) => $i['columns'] === ['origin_key'] && $i['unique']));

        // ومفتاحٌ مكرَّرٌ وُضع بيدٍ قبلها: لا يُبنى الفهرس، ولا يُمسّ صفّ
        $migration->down();
        Schema::table('boutique_returns', fn ($t) => $t->string('origin_key', 120)->nullable());
        DB::table('boutique_returns')->update(['origin_key' => 'by-hand']);
        try {
            $migration->up();
            $this->fail('بُني الفهرسُ فوق مفاتيح مكرّرة');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('by-hand', $e->getMessage());
        }
        $this->assertSame(['by-hand', 'by-hand', 'by-hand'], DB::table('boutique_returns')->orderBy('id')->pluck('origin_key')->all());
    }
}
