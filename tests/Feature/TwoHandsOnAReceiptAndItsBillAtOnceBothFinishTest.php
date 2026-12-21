<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\GoodsReceiptNote;
use App\Models\InventoryMovement;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\PurchaseOrders;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * الاستلامُ وسندُه وإلغاؤُه والبيعُ تحت يدين حقيقيّتين في اللحظة نفسها (PostgreSQL، عمليّاتُ PHP مستقلّة).
 *
 * المتوقَّع أيًّا كان الرابح: بلا deadlock (40P01)، وقيمةُ الشحنة تدخل المخزونَ في الدفتر مرّةً واحدة، ولا خصمَ وسيطًا معلَّقًا
 * بلا مقابل، والرفُّ يساوي مجموعَ الفروع، والميزانُ متوازن.
 */
class TwoHandsOnAReceiptAndItsBillAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $product;

    private PurchaseOrder $po;

    private SupplierInvoice $invoice;

    private GoodsReceiptNote $note;

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(600000); });';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق الاستلام', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@receipt.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 20, 'cost' => 0, 'quantity' => 10, 'alert_qty' => 1, 'active' => true]);
        $this->actingAs($this->owner);

        $this->po = PurchaseOrder::create([
            'business_id' => $this->shop->id, 'branch_id' => $this->branch->id, 'number' => PurchaseOrders::nextNumber($this->shop->id),
            'supplier_id' => $supplier->id, 'supplier_name' => $supplier->name, 'status' => PurchaseOrders::SENT,
            'items_subtotal' => 60, 'supplier_discount' => 0, 'shipping_cost' => 0, 'tax' => 0, 'tax_rate' => 0, 'total' => 60,
            'payment_method' => PurchaseOrders::CREDIT, 'ordered_at' => now()->toDateString(),
        ]);
        $this->po->items()->create(['product_id' => $this->product->id, 'name' => 'وردة', 'cost' => 10, 'quantity' => 6, 'units_per_purchase_unit' => 1]);
        $this->invoice = SupplierInvoices::create($this->shop->id, [
            'supplier_id' => $supplier->id, 'purchase_order_id' => $this->po->id, 'supplier_ref' => 'RACE-R1',
            'issued_at' => now()->toDateString(), 'subtotal' => 60, 'tax' => 0,
        ], $this->owner);
        $this->note = GoodsReceipts::record($this->po, [$this->po->items()->value('id') => 6], [], $this->owner);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }
        parent::tearDown();
    }

    /** @return array<string, mixed> */
    private function ids(): array
    {
        return ['shop' => $this->shop->id, 'owner' => $this->owner->id, 'note' => $this->note->id, 'invoice' => $this->invoice->id, 'product' => $this->product->id, 'branch' => $this->branch->id];
    }

    private function bal(string $key): float
    {
        return round((float) Ledger::account($this->shop->id, $key)->balance(), 3);
    }

    private function assertBooksAreSound(int $expectedQty): void
    {
        $this->assertSame($expectedQty, (int) $this->product->fresh()->quantity);
        $this->assertSame($expectedQty, (int) BranchStock::where('product_id', $this->product->id)->sum('quantity'));
        $r = DB::table('journal_lines as l')->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')->where('j.business_id', $this->shop->id)
            ->selectRaw('coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c')->first();
        $this->assertEqualsWithDelta((float) $r->d, (float) $r->c, 0.0005, 'ميزانُ المراجعة');
    }

    private const RECEIPT = <<<'PHP'
try {
    App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['note']), App\Models\User::findOrFail($ids['owner']));
    return 'approved';
} catch (App\Support\ReceiveRefused $e) {
    return 'refused';
}
PHP;

    private const APPROVE_BILL = <<<'PHP'
try {
    App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']), 'الشحنة لم تصل بعد');
    return 'approved';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;

    /** @return list<array{0: list<float>}> */
    public static function orders(): array
    {
        return [[[0.0, 0.2]], [[0.2, 0.0]]];
    }

    /** @dataProvider orders */
    #[DataProvider('orders')]
    public function test_a_receipt_and_the_bills_approval_at_once_book_the_shipment_once_whoever_wins(array $gaps): void
    {
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT, self::SLOW.self::APPROVE_BILL], $this->ids(), [], $gaps);

        $this->assertSame(['approved', 'approved'], $outs);
        $this->assertSame(60.0, $this->bal('inventory'), 'الشحنةُ تُقيَّد مخزونًا مرّةً أيًّا كان الرابح');
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(60.0, $this->bal('payable'));
        $this->assertBooksAreSound(16);
        // وإن سبق السندُ فالورقةُ مربوطةٌ بقيده ولا قيدَ لها، وإن سبقت فقيدُها يُفرَغ بالسند
        $note = $this->note->fresh();
        $this->assertSame($note->covered_by_journal_entry_id !== null ? 0 : 1, JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::SOURCE)->count());
    }

    public function test_the_same_receipt_approved_twice_at_once_shelves_once_and_books_once(): void
    {
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT, self::SLOW.self::RECEIPT], $this->ids());
        sort($outs);

        $this->assertSame(['approved', 'refused'], $outs);
        $this->assertBooksAreSound(16);
        $this->assertSame(60.0, $this->bal('inventory'));
        $this->assertSame(60.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(1, InventoryMovement::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::SOURCE)->count());
    }

    public function test_a_receipt_and_a_till_sale_of_the_same_product_both_finish(): void
    {
        $sale = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['items' => [['id' => $ids['product'], 'name' => 'وردة', 'qty' => 2, 'price' => 20]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-sale-r1']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return (string) $response->getStatusCode();
PHP;
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT, $sale], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame('approved', $outs[0]);
        $this->assertSame('200', $outs[1], 'بابُ البيع سقط: '.$outs[1]);
        $this->assertBooksAreSound(14);   // 10 + 6 − 2
    }

    /** @dataProvider orders */
    #[DataProvider('orders')]
    public function test_a_receipt_and_the_bills_cancellation_at_once_leave_the_goods_booked_once(array $gaps): void
    {
        // السندُ اعتُمد قبل الوصول (تجاوز) — ثمّ يتسابق الاستلامُ وإلغاءُ السند
        SupplierInvoices::approve($this->invoice, $this->owner, 'قبل الوصول');
        $this->assertSame(60.0, $this->bal('inventory'));

        $cancel = <<<'PHP'
try {
    App\Support\SupplierInvoices::cancel(App\Models\SupplierInvoice::findOrFail($ids['invoice']), 'خطأ إدخال', App\Models\User::findOrFail($ids['owner']));
    return 'cancelled';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;

        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT, self::SLOW.$cancel], $this->ids(), [], $gaps);

        $this->assertSame(['approved', 'cancelled'], $outs);
        $this->assertSame(60.0, $this->bal('inventory'), 'البضاعةُ على الرفّ وفي الدفتر مرّةً');
        $this->assertSame(60.0, $this->bal('goods_received_not_invoiced'), 'تنتظر سندًا');
        $this->assertSame(0.0, $this->bal('payable'));
        $this->assertBooksAreSound(16);
    }
}
