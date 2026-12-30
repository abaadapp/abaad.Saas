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
use App\Support\StockPurchases;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * المشتريات المخزونيّة بسند تحت يدين حقيقيّتين في اللحظة نفسِها (PostgreSQL، عمليّاتُ PHP مستقلّة):
 * اعتمادُ الاستلام نفسِه مرّتين ⇒ يدخل الرفَّ مرّةً؛ استلامٌ وبيعٌ لصنفٍ واحد؛ استلامٌ واعتمادُ السند. المتوقَّع: بلا deadlock،
 * وبلا شحنةٍ تُعدّ مرّتين، ويبقى الدفترُ متوازنًا ومخزونُه مطابقًا للرفّ.
 */
class TwoHandsOnAStockPurchaseAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Product $product;

    private SupplierInvoice $invoice;

    private GoodsReceiptNote $note;

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(600000); });';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق المخزون', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'supplier_bills.mode', 'value' => json_encode(['mode' => 'direct', 'since' => '2027-01-01T00:00:00+04:00'])]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@stock.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->product = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 20, 'cost' => 4, 'quantity' => 10, 'alert_qty' => 1, 'active' => true]);
        $this->actingAs($this->owner);

        $this->invoice = StockPurchases::create($this->shop->id, [
            'supplier_id' => $supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'RACE-1', 'issued_at' => now()->toDateString(), 'tax_rate' => 0,
            'items' => [['product_id' => $this->product->id, 'quantity' => 5, 'cost' => 6]],
        ], $this->owner);
        $po = PurchaseOrder::findOrFail($this->invoice->purchase_order_id);
        $this->note = GoodsReceipts::record($po, [$po->items()->value('id') => 5], [], $this->owner);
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

    private function assertShelvesMatchTheLedger(int $expectedQty): void
    {
        $this->assertSame($expectedQty, (int) $this->product->fresh()->quantity);
        $this->assertSame($expectedQty, (int) BranchStock::where('product_id', $this->product->id)->sum('quantity'));
        $r = DB::table('journal_lines as l')->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')->where('j.business_id', $this->shop->id)
            ->selectRaw('coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c')->first();
        $this->assertEqualsWithDelta((float) $r->d, (float) $r->c, 0.0005, 'ميزانُ المراجعة');
    }

    public function test_the_same_receipt_approved_twice_at_once_shelves_once(): void
    {
        $body = self::SLOW.<<<'PHP'

try {
    App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['note']), App\Models\User::findOrFail($ids['owner']));
    return 'approved';
} catch (App\Support\ReceiveRefused $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([$body, $body], $this->ids());
        sort($outs);

        $this->assertSame(['approved', 'refused'], $outs);
        $this->assertShelvesMatchTheLedger(15);
        // #465: ١٠ بـ٤ ثمّ ٥ بـ٦ ⇒ round3(70 ÷ 15) = 4.667، الحاملة 15×4.667 − 40 = 30.005 والمدفوع 30.000 ⇒ +0.005 على 5910 مرّةً واحدة
        $this->assertSame(30.005, $this->bal('inventory'));
        $this->assertSame(-0.005, $this->bal('purchase_rounding'));
        $this->assertSame(30.0, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), 'المخزون + التقريب = المدفوع');
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::ROUNDING_SOURCE)->count());
        $this->assertSame(30.0, $this->bal('goods_received_not_invoiced'), 'رصيدُ الخصم الوسيط دائنٌ ٣٠ (موجبٌ بحسب طبيعته)');
        $this->assertSame(1, InventoryMovement::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('source', GoodsReceipts::SOURCE)->count());
    }

    public function test_a_receipt_and_a_till_sale_of_the_same_product_both_finish(): void
    {
        $receipt = self::SLOW.<<<'PHP'

App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['note']), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $sale = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['items' => [['id' => $ids['product'], 'name' => 'وردة', 'qty' => 2, 'price' => 20]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-sale-1']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return (string) $response->getStatusCode();
PHP;
        $outs = $this->raceInProcesses([$receipt, $sale], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame('approved', $outs[0]);
        $this->assertSame('200', $outs[1], 'بابُ البيع سقط: '.$outs[1]);
        // ١٠ + ٥ − ٢ = ١٣، والرفُّ يساوي الإجماليّ
        $this->assertShelvesMatchTheLedger(13);
    }

    public function test_a_receipt_and_the_bills_approval_at_once_book_the_shipment_once(): void
    {
        $receipt = self::SLOW.<<<'PHP'

App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['note']), App\Models\User::findOrFail($ids['owner']));
return 'approved';
PHP;
        $approve = <<<'PHP'
try {
    App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['invoice']), App\Models\User::findOrFail($ids['owner']), 'الشحنة وصلت');
    return 'approved';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([$receipt, $approve], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame('approved', $outs[0]);
        $this->assertSame('approved', $outs[1]);
        // أيًّا كان الترتيب: المخزونُ مرّةً واحدة بقيمته الحاملة 30.005 (= المدفوع ٣٠ + فرق التقريب 0.005 على 5910)، ولا خصمَ وسيطًا معلَّقًا، والدائنون ٣٠
        $this->assertSame(30.005, $this->bal('inventory'));
        $this->assertSame(-0.005, $this->bal('purchase_rounding'));
        $this->assertSame(30.0, round($this->bal('inventory') + $this->bal('purchase_rounding'), 3), 'المخزون + التقريب = المدفوع');
        $this->assertSame(0.0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(30.0, $this->bal('payable'));
        $this->assertShelvesMatchTheLedger(15);
    }
}
