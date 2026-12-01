<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\Product;
use App\Models\Transaction;
use App\Models\User;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * عكسُ المستند يتبع ترتيبَ قيوده — لا ترتيبَ تخزينها.
 *
 * ═══ ما كان ═══
 *
 * إلغاءُ بيعةٍ يعكس قيدَيها (المبيعات ثمّ التكلفة) بالترتيب الذي تُقرأ به
 * (`Books::liveEntriesFor`)، والقراءةُ بلا `ORDER BY`. فتعيد PostgreSQL الصفوفَ
 * بترتيب تخزينها: صفٌّ حُدِّث بعد كتابته تنتقل نسختُه الجديدة إلى آخر الصفحة،
 * وبعد التنظيف التلقائيّ قد يملأ صفٌّ جديدٌ فراغًا قبله. فيأخذ عكسُ التكلفة
 * الرقمَ الأصغر مرّةً وعكسُ المبيعات مرّةً — والمبالغُ هي هي.
 *
 * وسطورُ العكس تُبنى من سطور الأصل عبر العلاقة `JournalEntry::lines()`،
 * وهي مرتّبةٌ بالرقم في main أصلًا — فالبند ٢ حارسٌ لها لا كاشفٌ لخلل.
 *
 * ═══ ما يُحرس ═══
 *
 *   - عكسا البيعة يُكتبان بترتيب أصليهما بالرقم، وأرقامُ القيد تصعد بالترتيب نفسه.
 *   - وسطورُ كلّ عكسٍ بترتيب سطور أصله (ترتيبُ العلاقة — يسقط إن نُزع).
 *   - وما حُصّل بعد البيع (صفوفُ «ما سُوّي») يُعكس بترتيب صفوفه عند الإلغاء.
 *
 * ═══ كيف يُثبَت على PostgreSQL ═══
 *
 * تحديثٌ لا يغيّر شيئًا (`set description = description`) يكتب للقيد الأوّل
 * نسخةً جديدة بعد الثاني في الصفحة، ثمّ يُمنع الفهرس داخل معاملة الاختبار
 * فتُقرأ الصفوفُ مسحًا بترتيب تخزينها. وشرطٌ قبل الإلغاء يُثبت أنّ القراءة
 * بلا ترتيبٍ تعيدهما مقلوبَين فعلًا — وإلّا لم يُثبت الاختبارُ شيئًا.
 * وعلى SQLite الترتيبُ ترتيبُ الرقم أصلًا، فيمرّ قبل الإصلاح وبعده.
 */
class AReversalFollowsTheOrderOfWhatItReversesTest extends TestCase
{
    use RefreshDatabase;

    private Business $business;

    private Branch $branch;

    private User $owner;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->business = Business::create(['name' => 'محل الورد', 'status' => 'نشط']);
        $this->branch = Branch::create(['business_id' => $this->business->id, 'name' => 'الرئيسي']);
        $this->owner = User::create([
            'business_id' => $this->business->id, 'name' => 'المالك', 'email' => 'o@abaad.om',
            'password' => bcrypt('password'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->product = Product::create([
            'business_id' => $this->business->id, 'name' => 'وردة', 'price' => 10, 'cost' => 4,
            'quantity' => 100, 'alert_qty' => 5, 'active' => true,
        ]);

        Ledger::seedChart($this->business->id);

        $this->actingAs($this->owner);
        session(['current_branch' => $this->branch->id]);
    }

    /* ------------------------------ أدوات ------------------------------ */

    /** بيعةٌ حقيقيّة من نقطة البيع: قيدُ مبيعاتٍ وقيدُ تكلفة */
    private function sell(): Order
    {
        $this->postJson(route('pos.checkout'), [
            'items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => 3]],
            'payment_method' => 'نقدي',
        ])->assertOk();

        return Order::where('business_id', $this->business->id)->where('is_held', false)->latest('id')->firstOrFail();
    }

    /** @return list<int> قيودُ البيعة الحيّة بترتيب الرقم */
    private function originals(Order $order): array
    {
        return JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $order->id)
            ->whereNull('reverses_id')->orderBy('id')->pluck('id')->map(fn ($id) => (int) $id)->all();
    }

    private function pgsql(): bool
    {
        return DB::connection()->getDriverName() === 'pgsql';
    }

    /**
     * يقلب ترتيبَ التخزين على PostgreSQL: القيدُ الأوّل وأوّلُ سطوره يُكتبان
     * من جديد بعد غيرهما، ثمّ يُقرأ الجدولان مسحًا لا بالفهرس حتى آخر الاختبار.
     *
     * @param  list<int>  $ids
     */
    private function storeTheFirstLast(array $ids): void
    {
        if (! $this->pgsql()) {
            return;
        }

        DB::update('update journal_entries set description = description where id = ?', [$ids[0]]);
        $firstLine = (int) JournalLine::where('journal_entry_id', $ids[0])->orderBy('id')->value('id');
        DB::update('update journal_lines set memo = memo where id = ?', [$firstLine]);

        DB::statement('set local enable_indexscan = off');
        DB::statement('set local enable_bitmapscan = off');
        DB::statement('set local enable_indexonlyscan = off');

        // الشرط: القراءةُ بلا ترتيبٍ تعيدهما مقلوبَين — وإلّا فالاختبار لا يقيس شيئًا
        $heap = JournalEntry::where('sourceable_type', Order::class)->whereIn('id', $ids)->pluck('id')
            ->map(fn ($id) => (int) $id)->all();
        $this->assertSame(array_reverse($ids), $heap, 'لم ينقلب ترتيبُ التخزين — الاختبار لا يقيس ما يدّعيه');

        $lines = JournalLine::where('journal_entry_id', $ids[0])->pluck('id')->map(fn ($id) => (int) $id)->all();
        $this->assertSame($firstLine, end($lines), 'لم ينتقل أوّلُ السطور إلى آخر الصفحة');
    }

    private function seq(string $number): int
    {
        return (int) preg_replace('/\D/', '', $number);
    }

    /* ═══════════════ ١ · عكسا البيعة بترتيب أصليهما ═══════════════ */

    public function test_a_cancelled_sales_reversals_follow_its_entries_in_order(): void
    {
        $order = $this->sell();
        $ids = $this->originals($order);
        $this->assertGreaterThanOrEqual(2, count($ids), 'بيعةٌ بتكلفة لها قيدان: المبيعات والتكلفة');

        $this->storeTheFirstLast($ids);

        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();

        $reversals = JournalEntry::whereIn('reverses_id', $ids)->orderBy('id')->get(['id', 'reverses_id', 'number']);

        $this->assertSame($ids, $reversals->pluck('reverses_id')->map(fn ($id) => (int) $id)->all(),
            'العكسُ يُكتب بترتيب أصله: عكسُ الأوّل أوّلًا');

        $numbers = $reversals->pluck('number')->map(fn ($n) => $this->seq($n))->all();
        $sorted = $numbers;
        sort($sorted);
        $this->assertSame($sorted, $numbers, 'وأرقامُ القيد تصعد بترتيب الأصل');
    }

    /* ═══════════════ ٢ · سطورُ العكس بترتيب سطور أصله ═══════════════ */

    public function test_each_reversals_lines_follow_its_originals_lines(): void
    {
        $order = $this->sell();
        $ids = $this->originals($order);

        $this->storeTheFirstLast($ids);

        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();

        foreach ($ids as $id) {
            $original = JournalLine::where('journal_entry_id', $id)->orderBy('id')->get(['account_id', 'debit', 'credit']);
            $reversalId = JournalEntry::where('reverses_id', $id)->value('id');
            $this->assertNotNull($reversalId, 'كلُّ قيدٍ للبيعة يُعكس');

            $reversal = JournalLine::where('journal_entry_id', $reversalId)->orderBy('id')->get(['account_id', 'debit', 'credit']);

            $this->assertSame(
                $original->map(fn ($l) => [(int) $l->account_id, round((float) $l->credit, 3), round((float) $l->debit, 3)])->all(),
                $reversal->map(fn ($l) => [(int) $l->account_id, round((float) $l->debit, 3), round((float) $l->credit, 3)])->all(),
                'سطورُ العكس هي سطورُ أصله بطرفين مقلوبين — وبترتيبها',
            );
        }
    }

    /* ═══════════════ ٣ · ما سُوّي بعد البيع يُعكس بترتيب صفوفه ═══════════════ */

    public function test_after_sale_settlements_are_reversed_in_the_order_they_were_written(): void
    {
        Http::fake();
        // تعديلُ الطلب بعد البيع مفتاحُ المتجر — مفتوحٌ هنا ليُضاف صنفٌ ويُحصَّل
        $this->business->update(['order_notes_and_edits_enabled' => true]);
        $order = $this->sell();

        // صنفان أُضيفا بعد البيع وحُصّلا فورًا — صفّا تحصيلٍ بقيدين، الأوّل قبل الثاني
        foreach (['بطاقة', 'نقدي'] as $method) {
            $this->post(route('admin.orders.items.store', $order->number), [
                'product_id' => $this->product->id, 'qty' => 1, 'reason' => 'إضافة',
                'settle' => 'collected', 'payment_method' => $method,
            ])->assertSessionHasNoErrors()->assertRedirect();
        }

        $rows = Transaction::where('order_id', $order->id)->whereIn('kind', Transaction::SETTLEMENT_KINDS)
            ->orderBy('id')->get(['id', 'journal_entry_id']);
        $this->assertCount(2, $rows, 'تحصيلان بعد البيع — صفّان');
        $entries = $rows->pluck('journal_entry_id')->map(fn ($id) => (int) $id)->all();

        if ($this->pgsql()) {
            // الصفُّ الأوّل يُكتب من جديد بعد الثاني، ويُقرأ الجدولُ مسحًا
            DB::update('update transactions set description = description where id = ?', [$rows[0]->id]);
            DB::statement('set local enable_indexscan = off');
            DB::statement('set local enable_bitmapscan = off');
            DB::statement('set local enable_indexonlyscan = off');

            $heap = Transaction::where('order_id', $order->id)->whereIn('kind', Transaction::SETTLEMENT_KINDS)
                ->pluck('id')->map(fn ($id) => (int) $id)->all();
            $this->assertSame(array_reverse($rows->pluck('id')->map(fn ($id) => (int) $id)->all()), $heap,
                'لم ينقلب ترتيبُ التخزين — الاختبار لا يقيس ما يدّعيه');
        }

        $this->delete(route('admin.orders.destroy', $order->number))->assertSessionHasNoErrors();

        $reversed = JournalEntry::whereIn('reverses_id', $entries)->orderBy('id')->pluck('reverses_id')
            ->map(fn ($id) => (int) $id)->all();
        $this->assertSame($entries, $reversed, 'قيدا التحصيلين يُعكسان بترتيب صفّيهما');
    }
}
