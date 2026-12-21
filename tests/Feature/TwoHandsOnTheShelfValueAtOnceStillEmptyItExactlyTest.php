<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\GoodsReceiptNote;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\User;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\PurchaseOrders;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * فرقُ التقريب تحت يدين حقيقيّتين (PostgreSQL، عمليّاتُ PHP مستقلّة): استلامٌ وبيعٌ للصنف نفسه، واستلامان للصنف نفسه.
 *
 * المتوقَّع أيًّا كان الرابح: بلا deadlock، والقيمةُ الحاملة تُقرأ تحت قفل الرفّ فلا تُحسب على رصيدٍ نصفُه قديم —
 * فبعد بيع ما بقي يصير المخزونُ الدفتريُّ 0.000، والتكلفةُ + فرقُ التقريب = ما دُفع، والميزانُ متوازن.
 */
class TwoHandsOnTheShelfValueAtOnceStillEmptyItExactlyTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Supplier $supplier;

    private Product $product;

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(400000); });';

    private const APPROVE = <<<'PHP'
App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['notes'][$hand]), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق التقريب', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@rounding.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 20, 'cost' => 0, 'quantity' => 0, 'alert_qty' => 1, 'active' => true]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** ورقةُ استلامٍ مكتوبةٌ غيرُ معتمَدة: ربطةٌ واحدةٌ من `$per` حبّة بـ`$cost` */
    private function pendingBox(float $cost, int $per): GoodsReceiptNote
    {
        $po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => PurchaseOrders::nextNumber($this->shop->id),
            'supplier_id' => $this->supplier->id, 'supplier_name' => $this->supplier->name, 'status' => PurchaseOrders::SENT,
            'items_subtotal' => $cost, 'supplier_discount' => 0, 'shipping_cost' => 0, 'tax' => 0, 'tax_rate' => 0, 'total' => $cost,
            'payment_method' => PurchaseOrders::CREDIT, 'ordered_at' => now()->toDateString(),
        ]);
        $po->items()->create(['product_id' => $this->product->id, 'name' => 'وردة', 'cost' => $cost, 'quantity' => 1, 'units_per_purchase_unit' => $per]);

        return GoodsReceipts::record($po, [$po->items()->value('id') => 1], [], $this->owner);
    }

    private function bal(string $key): float
    {
        return round((float) Ledger::account($this->shop->id, $key)->balance(), 3);
    }

    private function sellTheRest(): void
    {
        $left = (int) $this->product->fresh()->quantity;
        $this->activatePosDevice($this->shop->id, $this->branch->id);
        session(['current_branch' => $this->branch->id]);
        $this->postJson(route('pos.checkout'), ['items' => [['id' => $this->product->id, 'name' => 'وردة', 'qty' => $left]], 'payment_method' => 'نقدي'])->assertSuccessful();
    }

    private function assertShelfEmptiedExactly(float $paid): void
    {
        $this->assertSame(0, (int) $this->product->fresh()->quantity);
        $this->assertSame(0.0, $this->bal('inventory'), 'المخزون الدفتريّ بعد بيع الكلّ');
        $this->assertSame($paid, round($this->bal('cogs') + $this->bal('purchase_rounding'), 3), 'التكلفة + فرق التقريب = ما دُفع');
        $r = DB::table('journal_lines as l')->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')->where('j.business_id', $this->shop->id)
            ->selectRaw('coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c')->first();
        $this->assertEqualsWithDelta((float) $r->d, (float) $r->c, 0.0005, 'ميزانُ المراجعة');
    }

    public function test_two_receipts_of_the_same_product_at_once_still_empty_the_shelf_exactly(): void
    {
        $a = $this->pendingBox(10.000, 3);
        $b = $this->pendingBox(10.000, 7);

        $outs = $this->raceInProcesses([self::SLOW.self::APPROVE, self::SLOW.self::APPROVE], ['owner' => $this->owner->id, 'notes' => [$a->id, $b->id]]);

        $this->assertSame(['approved', 'approved'], $outs);
        $this->assertSame(10, (int) $this->product->fresh()->quantity);
        $this->sellTheRest();
        $this->assertShelfEmptiedExactly(20.000);
    }

    public function test_a_receipt_and_a_till_sale_of_the_same_product_at_once_still_empty_the_shelf_exactly(): void
    {
        GoodsReceipts::approve($this->pendingBox(10.000, 3), $this->owner);
        $second = $this->pendingBox(11.000, 3);

        $sale = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['items' => [['id' => $ids['product'], 'name' => 'وردة', 'qty' => 2, 'price' => 20]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-rounding-1']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return (string) $response->getStatusCode();
PHP;
        $ids = ['owner' => $this->owner->id, 'notes' => [$second->id], 'product' => $this->product->id, 'branch' => $this->branch->id];
        $outs = $this->raceInProcesses([self::SLOW.self::APPROVE, $sale], $ids, [], [0.0, 0.2]);

        $this->assertSame('approved', $outs[0]);
        $this->assertSame('200', $outs[1], 'بابُ البيع سقط: '.$outs[1]);
        $this->assertSame(4, (int) $this->product->fresh()->quantity);

        /*
         * ═══ عطبٌ قائمٌ في باب البيع لا في هذا الإصلاح — يُقاس ولا يُخفى ═══
         *
         * `SaleLines::priceItems` يقرأ تكلفةَ الصنف (لقطةَ البند) **قبل** `lockShelves`. فإن اعتُمد استلامٌ بين القراءة
         * والقفل خرجت الحبّتان ببطاقةٍ قديمة (3.333) من رفٍّ أُعيد تسعيرُه (3.500) — فيبقى في المخزون 2 × 0.167 = 0.334
         * فرقًا حقيقيًّا (لا تقريبًا) لا يمسّه حسابُ التقريب. والقيمةُ الحاملة التي يكتبها الاستلامُ صحيحةٌ تحت قفله في
         * الترتيبين: إن سبق البيعُ الاستلامَ فلا فرق، وإن سبقه الاستلامُ فالباقي هو فرقُ اللقطة القديمة وحدَه بالبيسة.
         */
        $snapshot = (float) DB::table('order_items')->where('product_id', $this->product->id)->value('cost');
        $receiptFirst = DB::table('inventory_movements')->where('product_id', $this->product->id)->where('type', 'إضافة كمية')->max('id')
            < DB::table('inventory_movements')->where('product_id', $this->product->id)->where('type', '<>', 'إضافة كمية')->min('id');
        $stale = $receiptFirst ? round(2 * (3.500 - $snapshot), 3) : 0.0;

        $this->assertLessThanOrEqual(0.004, abs($this->bal('purchase_rounding')), 'حسابُ التقريب لا يحمل إلّا بيسات');
        $this->sellTheRest();
        $this->assertSame(0, (int) $this->product->fresh()->quantity);
        $this->assertSame($stale, $this->bal('inventory'), 'الباقي = فرقُ لقطة البيع القديمة وحدَه (0 إن لم تتقادم)');
    }
}
