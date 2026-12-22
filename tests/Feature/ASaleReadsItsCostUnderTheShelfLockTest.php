<?php

namespace Tests\Feature;

use App\Models\BranchStock;
use App\Models\Currency;
use App\Models\GoodsReceiptNote;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\PurchaseOrderItem;
use App\Models\Setting;
use App\Models\Supplier;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\EnterpriseShop;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ تكلفةُ البيع تُقرأ بعد قفل الرفّ لا قبله ═══
 *
 * `SaleLines::priceItems` يقرأ بطاقةَ التكلفة قبل أن يُقفل شيء، واعتمادُ استلامٍ يعيد تسعيرَ البطاقة
 * بالمتوسّط المرجَّح تحت قفل الرفّ نفسِه. فاستلامٌ يقع بين القراءة والقفل يُمضي البيعَ بالبطاقة القديمة
 * من رفٍّ أُعيد تسعيرُه — لقطةُ البند (وأساسُ قيد 5100) لا تطابق ما خرج، وفي حساب المخزون 1400 فرقٌ حقيقيّ.
 *
 * ═══ كيف يُفرض التداخلُ بلا مفاتيح في الإنتاج ═══
 *
 * اليدُ ب تعتمد الاستلامَ داخل معاملةٍ **تتمهّل قبل أن تُودع** (الاختبارُ نفسُه يتمهّل لا الإنتاج): فتمسك رفَّ الصنف
 * وقد أعادت تسعيرَه ولم تُودِع. واليدُ أ — البيعُ — تنطلق بعدها: تقرأ البطاقةَ القديمة (لم يُودَع الجديد)
 * ثمّ تنتظر قفلَ الرفّ حتى تُودع ب. فالتداخلُ حتميّ، وما بعد القفل هو ما يُثبَّت.
 *
 * وما يُحكم به صحّةُ الدفتر في أيّ ترتيبٍ: قيمةُ الرفّ المتبقّي في 1400 = كمّيّتُه × بطاقتُه الحاليّة.
 */
class ASaleReadsItsCostUnderTheShelfLockTest extends TestCase
{
    use DatabaseTruncation;
    use EnterpriseShop;
    use RacesInRealProcesses;

    private Supplier $supplier;

    protected function setUp(): void
    {
        parent::setUp();
        // قبل أيّ لمسٍ للقاعدة: على SQLite يُتخطّى كلُّ ما في هذا الملفّ
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->makeEnterpriseShop();
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد الخليج']);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** صنفٌ برصيدٍ افتتاحيّ مقيَّدٍ في 1400 بقيمته: كمّيّةٌ × تكلفة */
    private function opening(string $name, float $cost, array $stock): Product
    {
        $p = $this->stocked($name, $cost, $stock);
        $value = round(array_sum($stock) * $cost, 3);
        Ledger::post($this->shop->id, 'رصيد افتتاحي', [
            ['account' => 'inventory', 'debit' => $value],
            ['account' => 'capital', 'credit' => $value],
        ]);

        return $p;
    }

    /** استلامٌ بانتظار الاعتماد: `$qty` بتكلفة `$cost` في فرع `$branchId` */
    private function pendingReceipt(array $products, int $branchId): GoodsReceiptNote
    {
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $branchId, 'number' => 'PO-'.uniqid(),
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name,
            'status' => 'مُرسل', 'total' => 100, 'ordered_at' => now(),
        ]);
        $lines = [];
        foreach ($products as [$product, $qty, $cost]) {
            $item = PurchaseOrderItem::create(['purchase_order_id' => $po->id, 'product_id' => $product->id, 'name' => $product->name, 'cost' => $cost, 'quantity' => $qty, 'units_per_purchase_unit' => 1]);
            $lines[$item->id] = $qty;
        }

        return GoodsReceipts::record($po->fresh('items'), $lines, [], $this->owner);
    }

    /** يدُ الاستلام: تعتمد ثمّ تتمهّل قبل الإيداع — فتُمسك الرفَّ وقد أعادت تسعيرَه ولم يظهر للبيع */
    private function receiving(): string
    {
        return <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
DB::transaction(function () use ($ids) {
    foreach ($ids['notes'] as $noteId) {
        App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($noteId), auth()->user());
    }
    usleep(2800000);
});
return 'ok';
PHP;
    }

    /** يدُ البيع: صندوقٌ حقيقيّ بطلبٍ حقيقيّ من فرعٍ بعينه */
    private function selling(int $branchId, array $items, string $uuid): string
    {
        $payload = json_encode(['items' => $items, 'payment_method' => 'نقدي', 'client_uuid' => $uuid], JSON_UNESCAPED_UNICODE);

        return 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); app("session")->put("current_branch", '.$branchId.');'
            .' $request = Illuminate\Http\Request::create("/pos/checkout", "POST", [], [], [], ["HTTP_ACCEPT" => "application/json", "CONTENT_TYPE" => "application/json", "REMOTE_ADDR" => "127.0.0.1"], '.var_export($payload, true).');'
            .' $response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);'
            .' $body = (string) $response->getContent();'
            .' return $response->getStatusCode().($response->getStatusCode() >= 400 ? " ".mb_substr(strip_tags($body), 0, 200) : "");';
    }

    private function item(Product $p, int $qty = 1): array
    {
        return ['id' => $p->id, 'name' => $p->name, 'qty' => $qty, 'price' => (float) $p->price];
    }

    /** مجموعُ ما قيّده 1400 مقابل ما بقي على الرفوف بقيمة بطاقتها الحاليّة — يُفترض أن يتطابقا */
    private function assertInventoryEqualsTheShelves(array $products, string $why): void
    {
        $shelf = 0.0;
        foreach ($products as $p) {
            $p = $p->fresh();
            $shelf += (int) $p->quantity * (float) $p->cost;
        }

        $this->assertEqualsWithDelta(round($shelf, 3), Ledger::balance($this->shop->id, 'inventory'), 0.0005, $why);
    }

    /** لقطةُ تكلفة كلّ بندٍ مباعٍ لصنفٍ × كمّيّته = ما قُيّد في تكلفة المبيعات */
    private function assertCogsIsTheSnapshots(string $why): void
    {
        $snap = 0.0;
        foreach (OrderItem::all() as $i) {
            $snap += (float) $i->cost * (int) $i->quantity;
        }
        $this->assertEqualsWithDelta(round($snap, 3), Ledger::balance($this->shop->id, 'cogs'), 0.0005, $why);
    }

    private function assertNoFailure(array $outs, string $err = ''): void
    {
        foreach ($outs as $o) {
            $this->assertStringNotContainsString('deadlock', $o, 'جمود: '.$o);
            $this->assertMatchesRegularExpression('/^(ok|200)$/', $o, 'يدٌ سقطت: '.$o);
        }
    }

    // ───────────────────────── سباقٌ حقيقيّ على PostgreSQL ─────────────────────────

    public function test_a_receipt_approved_between_the_sale_read_and_its_lock_reprices_the_line(): void
    {
        $this->skipUnlessPostgres();
        // 3 بتكلفة 3.000 (قيمة 9) ثمّ استلام 3 بـ6.000 ⇒ البطاقة 4.500 بالضبط؛ والبيعُ يخرج وحدةً منه
        $p = $this->opening('ورد الاختبار', 3.0, [$this->muscat->id => 3]);
        $note = $this->pendingReceipt([[$p, 3, 6.0]], $this->muscat->id);

        $outs = $this->raceInProcesses(
            [$this->receiving(), $this->selling($this->muscat->id, [$this->item($p)], 'sc-same-branch')],
            ['owner' => $this->owner->id, 'notes' => [$note->id]],
            gaps: [0.0, 1.0],
        );

        $this->assertNoFailure($outs);
        $this->assertEqualsWithDelta(4.5, (float) $p->fresh()->cost, 0.0005, 'الاستلامُ أعاد تسعيرَ البطاقة');
        $item = OrderItem::firstOrFail();
        // الاستلامُ أُودع قبل أن يُقفل الرفّ للبيع ⇒ اللقطةُ هي البطاقةُ الجديدة، لا القديمة
        $this->assertEqualsWithDelta(4.5, (float) $item->cost, 0.0005, 'لقطةُ التكلفة قُرئت قبل القفل — بالبطاقة القديمة');
        $this->assertCogsIsTheSnapshots('تكلفةُ المبيعات = لقطةُ البند');
        $this->assertInventoryEqualsTheShelves([$p], 'حسابُ المخزون = ما بقي على الرفوف بقيمته');
        $this->assertSame(5, (int) $p->fresh()->quantity);
    }

    public function test_a_sale_from_one_branch_and_a_receipt_at_another_price_the_same_card(): void
    {
        $this->skipUnlessPostgres();
        // البطاقةُ على مستوى الصنف لا الفرع: بيعٌ من مسقط واستلامٌ في صلالة
        $p = $this->opening('ورد عابر للفروع', 3.0, [$this->muscat->id => 3]);
        $note = $this->pendingReceipt([[$p, 3, 6.0]], $this->salalah->id);

        $outs = $this->raceInProcesses(
            [$this->receiving(), $this->selling($this->muscat->id, [$this->item($p)], 'sc-cross')],
            ['owner' => $this->owner->id, 'notes' => [$note->id]],
            gaps: [0.0, 1.0],
        );

        $this->assertNoFailure($outs);
        $this->assertEqualsWithDelta(4.5, (float) OrderItem::firstOrFail()->cost, 0.0005, 'بيعٌ من فرعٍ واستلامٌ في آخر: اللقطةُ بالبطاقة القديمة');
        $this->assertCogsIsTheSnapshots('تكلفةُ المبيعات = لقطةُ البند');
        $this->assertInventoryEqualsTheShelves([$p], 'المخزونُ = الرفوف');
        $this->assertSame(0, (int) BranchStock::where('product_id', $p->id)->where('branch_id', $this->muscat->id)->value('quantity') - 2, 'خرجت وحدةٌ من مسقط');
        $this->assertBalanced($p);
    }

    public function test_two_sales_from_two_branches_and_a_receipt_both_read_the_new_card(): void
    {
        $this->skipUnlessPostgres();
        $p = $this->opening('ورد بيعان', 3.0, [$this->muscat->id => 2, $this->salalah->id => 1]);
        $note = $this->pendingReceipt([[$p, 3, 6.0]], $this->sohar->id);

        $outs = $this->raceInProcesses(
            [
                $this->receiving(),
                $this->selling($this->muscat->id, [$this->item($p)], 'sc-two-a'),
                $this->selling($this->salalah->id, [$this->item($p)], 'sc-two-b'),
            ],
            ['owner' => $this->owner->id, 'notes' => [$note->id]],
            gaps: [0.0, 1.0, 1.1],
        );

        $this->assertNoFailure($outs);
        $this->assertSame(2, OrderItem::count());
        foreach (OrderItem::all() as $i) {
            $this->assertEqualsWithDelta(4.5, (float) $i->cost, 0.0005, 'بيعٌ من فرعٍ قرأ البطاقةَ القديمة');
        }
        $this->assertCogsIsTheSnapshots('تكلفةُ المبيعات = لقطات البنود');
        $this->assertInventoryEqualsTheShelves([$p], 'المخزونُ = الرفوف');
        $this->assertBalanced($p);
    }

    public function test_a_multi_product_basket_and_a_reversed_multi_product_receipt_do_not_deadlock(): void
    {
        $this->skipUnlessPostgres();
        $a = $this->opening('صنف أ', 3.0, [$this->muscat->id => 3]);
        $b = $this->opening('صنف ب', 2.0, [$this->muscat->id => 3]);
        // الاستلامُ بترتيب (ب ثمّ أ)، والسلّةُ بترتيب (أ ثمّ ب) — وبالعكس في الأخرى
        $note = $this->pendingReceipt([[$b, 3, 8.0], [$a, 3, 6.0]], $this->salalah->id);

        $outs = $this->raceInProcesses(
            [
                $this->receiving(),
                $this->selling($this->muscat->id, [$this->item($a), $this->item($b)], 'sc-basket-ab'),
                $this->selling($this->muscat->id, [$this->item($b), $this->item($a)], 'sc-basket-ba'),
            ],
            ['owner' => $this->owner->id, 'notes' => [$note->id]],
            gaps: [0.0, 1.0, 1.05],
        );

        $this->assertNoFailure($outs);
        $this->assertSame(4, OrderItem::count());
        foreach (OrderItem::all() as $i) {
            $this->assertEqualsWithDelta($i->product_id === $a->id ? 4.5 : 5.0, (float) $i->cost, 0.0005, 'لقطةٌ بالبطاقة القديمة');
        }
        $this->assertCogsIsTheSnapshots('تكلفةُ المبيعات = لقطات البنود');
        $this->assertInventoryEqualsTheShelves([$a, $b], 'المخزونُ = الرفوف');
    }

    public function test_repeated_sales_against_a_receipt_never_leave_a_gap_in_the_inventory_account(): void
    {
        $this->skipUnlessPostgres();
        // كلُّ تداخلٍ ممكن: يتفاوت وصولُ البيع قبل الاستلام وأثناءه وبعده — والتأكيدُ صحيحٌ في كلٍّ منها
        $p = $this->opening('ورد سباق', 3.0, [$this->muscat->id => 12]);
        $note = $this->pendingReceipt([[$p, 3, 6.0]], $this->salalah->id);

        $outs = $this->raceInProcesses(
            [
                $this->receiving(),
                $this->selling($this->muscat->id, [$this->item($p)], 'rr-1'),
                $this->selling($this->muscat->id, [$this->item($p)], 'rr-2'),
                $this->selling($this->muscat->id, [$this->item($p)], 'rr-3'),
            ],
            ['owner' => $this->owner->id, 'notes' => [$note->id]],
            gaps: [0.5, 0.0, 0.9, 1.4],
        );

        $this->assertNoFailure($outs);
        $this->assertSame(3, Order::where('is_held', false)->count());
        $this->assertCogsIsTheSnapshots('تكلفةُ المبيعات = لقطات البنود');
        // قيمةُ ما بقي = كمّيّتُه × بطاقتُه — أيًّا كان ترتيبُ البيع والاستلام (تقريبُ المتوسّط في ثلاث خانات يسمح بفرقٍ ضئيل)
        $shelf = (int) $p->fresh()->quantity * (float) $p->fresh()->cost;
        $this->assertEqualsWithDelta($shelf, Ledger::balance($this->shop->id, 'inventory'), 0.01, 'فرقٌ حقيقيّ في حساب المخزون');
    }
}
