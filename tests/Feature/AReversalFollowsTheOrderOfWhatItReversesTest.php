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
 * يُعاد بناءُ الجدول داخل معاملة الاختبار مرتّبًا بالرقم تنازليًّا
 * (`CLUSTER` بفهرسٍ مؤقّت `id desc`)، ثمّ يُمنع الفهرسُ والتوازي فتُقرأ الصفوفُ
 * مسحًا بترتيب تخزينها — الأحدثُ أوّلًا، أيًّا كان ما تركته الاختباراتُ قبله
 * في الصفحات من فراغ. وكلُّ ذلك يُلغى مع المعاملة في آخر الاختبار.
 *
 * (كان قبلها تحديثٌ لا يغيّر شيئًا يُرجى أن يكتب النسخةَ الجديدة بعد أختها —
 * وفي قسمٍ طويلٍ من CI ملأت النسخةُ فراغًا قبلها فلم ينقلب الترتيب.)
 *
 * وشرطٌ قبل الإلغاء يُثبت أنّ القراءة بلا ترتيبٍ تعيدهما مقلوبَين فعلًا —
 * وهو الآن صحيحٌ دائمًا، فإن سقط فقد تغيّر ما يقيسه الاختبار.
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
     * يقلب ترتيبَ التخزين على PostgreSQL قلبًا لا يتوقّف على فراغ الصفحات:
     * يُعاد بناءُ الجداول مرتّبةً بالرقم تنازليًّا، ثمّ تُقرأ مسحًا بلا فهرسٍ
     * ولا توازٍ حتى آخر الاختبار. ويُلغى كلُّه مع معاملة الاختبار.
     */
    private function storeNewestFirst(string ...$tables): void
    {
        foreach ($tables as $table) {
            DB::statement("create index revorder_{$table}_desc on {$table} (id desc)");
            DB::statement("cluster {$table} using revorder_{$table}_desc");
        }

        DB::statement('set local enable_indexscan = off');
        DB::statement('set local enable_bitmapscan = off');
        DB::statement('set local enable_indexonlyscan = off');
        DB::statement('set local max_parallel_workers_per_gather = 0');
        DB::statement('set local synchronize_seqscans = off');
    }

    /**
     * قيدا البيعة وسطورُ أوّلهما مخزّنةٌ مقلوبة — والشرطُ يُثبت ذلك قبل الإلغاء.
     *
     * @param  list<int>  $ids
     */
    private function storeTheFirstLast(array $ids): void
    {
        if (! $this->pgsql()) {
            return;
        }

        $firstLine = (int) JournalLine::where('journal_entry_id', $ids[0])->orderBy('id')->value('id');
        $this->storeNewestFirst('journal_entries', 'journal_lines');

        // الشرط: القراءةُ بلا ترتيبٍ تعيدهما مقلوبَين — وإلّا فالاختبار لا يقيس شيئًا
        $heap = JournalEntry::where('sourceable_type', Order::class)->whereIn('id', $ids)->pluck('id')
            ->map(fn ($id) => (int) $id)->all();
        $this->assertSame(array_reverse($ids), $heap, 'لم ينقلب ترتيبُ التخزين — الاختبار لا يقيس ما يدّعيه');

        $lines = JournalLine::where('journal_entry_id', $ids[0])->pluck('id')->map(fn ($id) => (int) $id)->all();
        $this->assertSame($firstLine, end($lines), 'لم ينقلب ترتيبُ السطور — الاختبار لا يقيس ما يدّعيه');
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
            // الصفّان مخزّنان مقلوبَين، ويُقرأ الجدولُ مسحًا
            $this->storeNewestFirst('transactions');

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
