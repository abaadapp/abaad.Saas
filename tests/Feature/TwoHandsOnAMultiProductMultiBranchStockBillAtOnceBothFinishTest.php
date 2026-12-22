<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Expense;
use App\Models\GoodsReceiptNote;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Setting;
use App\Models\Supplier;
use App\Models\SupplierInvoice;
use App\Models\User;
use App\Support\Bank;
use App\Support\GoodsReceipts;
use App\Support\Ledger;
use App\Support\StockPurchases;
use App\Support\SupplierInvoices;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * سندا مخزونٍ متعدّدا المنتجات والفروع تحت يدين حقيقيّتين في اللحظة نفسها (PostgreSQL، عمليّاتُ PHP مستقلّة):
 * استلامٌ × بيع، استلامٌ × اعتماد، اعتمادٌ × سداد، سدادٌ × سداد، استلامٌ × إلغاء.
 *
 * السند ١ في الفرع الأوّل: صنفان (٥×٦٫٠٠٠ ؛ ٣×٣٫٣٣٣ بخصم ٠٫٠٠١ ⇒ ٩٫٩٩٨) = ٣٩٫٩٩٨.
 * السند ٢ في الفرع الثاني: صنفان (٢×٧ ؛ ٤×٢٫٢٥ بخصم ٠٫٥ ⇒ ٨٫٥) = ٢٢٫٥٠٠.
 * المتوقَّع أيًّا كان الرابح: لا deadlock، لا قيدَ مكرّر، لا `Expense`، المخزونُ في الدفتر = قيمةُ ما وصل بالبيسة، الرفُّ = مجموعُ الفروع،
 * والخصمُ الوسيطُ صفرٌ حيث رُبط السند بالاستلام.
 */
class TwoHandsOnAMultiProductMultiBranchStockBillAtOnceBothFinishTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    private Business $shop;

    private User $owner;

    private Branch $b1;

    private Branch $b2;

    private Product $a;

    private Product $b;

    private SupplierInvoice $inv1;

    private SupplierInvoice $inv2;

    private GoodsReceiptNote $note1;

    private GoodsReceiptNote $note2;

    private BankAccount $bank;

    private const SLOW = 'App\Models\JournalEntry::created(function () { usleep(600000); });';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباق متعدّد', 'type' => 'عام', 'status' => 'نشط']);
        Ledger::seedChart($this->shop->id);
        $this->b1 = Branch::create(['business_id' => $this->shop->id, 'name' => 'الأوّل']);
        $this->b2 = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'supplier_bills.mode', 'value' => json_encode(['mode' => 'direct', 'since' => '2027-01-01T00:00:00+04:00'])]);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@multi.test', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $supplier = Supplier::create(['business_id' => $this->shop->id, 'name' => 'ورد']);
        $this->a = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 20, 'cost' => 4, 'quantity' => 10, 'alert_qty' => 1, 'active' => true]);
        $this->b = Product::create(['business_id' => $this->shop->id, 'name' => 'شمعة', 'price' => 9, 'cost' => 2, 'quantity' => 10, 'alert_qty' => 1, 'active' => true]);
        $this->actingAs($this->owner);
        $this->post(route('admin.finance.banks.store'), ['bank_name' => 'بنك', 'opening_balance' => 1000, 'opening_date' => '2020-01-01'])->assertSessionHasNoErrors();
        $this->bank = BankAccount::where('business_id', $this->shop->id)->firstOrFail();

        $this->inv1 = StockPurchases::create($this->shop->id, [
            'supplier_id' => $supplier->id, 'branch_id' => $this->b1->id, 'supplier_ref' => 'MB-1', 'issued_at' => now()->toDateString(), 'tax_rate' => 0,
            'items' => [['product_id' => $this->a->id, 'quantity' => 5, 'cost' => 6], ['product_id' => $this->b->id, 'quantity' => 3, 'cost' => 3.333, 'discount' => 0.001]],
        ], $this->owner);
        $this->inv2 = StockPurchases::create($this->shop->id, [
            'supplier_id' => $supplier->id, 'branch_id' => $this->b2->id, 'supplier_ref' => 'MB-2', 'issued_at' => now()->toDateString(), 'tax_rate' => 0,
            'items' => [['product_id' => $this->a->id, 'quantity' => 2, 'cost' => 7], ['product_id' => $this->b->id, 'quantity' => 4, 'cost' => 2.25, 'discount' => 0.5]],
        ], $this->owner);
        $this->note1 = $this->record($this->inv1);
        $this->note2 = $this->record($this->inv2);
    }

    private function record(SupplierInvoice $i): GoodsReceiptNote
    {
        $po = PurchaseOrder::with('items')->findOrFail($i->purchase_order_id);

        return GoodsReceipts::record($po, $po->items->mapWithKeys(fn ($it) => [$it->id => (int) $it->quantity])->all(), [], $this->owner);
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
        return ['shop' => $this->shop->id, 'owner' => $this->owner->id, 'note1' => $this->note1->id, 'note2' => $this->note2->id,
            'inv1' => $this->inv1->id, 'inv2' => $this->inv2->id, 'a' => $this->a->id, 'b' => $this->b->id, 'b1' => $this->b1->id,
            'b2' => $this->b2->id, 'bank' => $this->bank->id];
    }

    private function baisa(float $v): int
    {
        return (int) round($v * 1000);
    }

    private function bal(string $key): int
    {
        return $this->baisa((float) Ledger::account($this->shop->id, $key)->balance());
    }

    private function live(SupplierInvoice $i, string $source): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('sourceable_id', $i->id)->where('sourceable_type', SupplierInvoice::class)
            ->where('source', $source)->whereNull('reverses_id')->whereNull('reversed_at')->count();
    }

    private function assertSound(): void
    {
        foreach ([$this->a, $this->b] as $p) {
            $this->assertSame((int) $p->fresh()->quantity, (int) BranchStock::where('product_id', $p->id)->sum('quantity'), 'الرفُّ = مجموعُ الفروع: '.$p->name);
        }
        $r = DB::table('journal_lines as l')->join('journal_entries as j', 'j.id', '=', 'l.journal_entry_id')->where('j.business_id', $this->shop->id)
            ->selectRaw('coalesce(sum(l.debit),0) d, coalesce(sum(l.credit),0) c')->first();
        $this->assertSame($this->baisa((float) $r->d), $this->baisa((float) $r->c), 'ميزانُ المراجعة');
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count(), 'لا مصروفَ مكرّرًا');
    }

    private const RECEIPT1 = <<<'PHP'
try {
    App\Support\GoodsReceipts::approve(App\Models\GoodsReceiptNote::findOrFail($ids['note1']), App\Models\User::findOrFail($ids['owner']));
    return 'approved';
} catch (App\Support\ReceiveRefused $e) {
    return 'refused';
}
PHP;

    private const APPROVE1 = <<<'PHP'
try {
    App\Support\SupplierInvoices::approve(App\Models\SupplierInvoice::findOrFail($ids['inv1']), App\Models\User::findOrFail($ids['owner']), 'الشحنة وصلت');
    return 'approved';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;

    public function test_a_receipt_and_a_till_sale_of_the_same_products_both_finish(): void
    {
        $sale = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['b1']);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['items' => [['id' => $ids['a'], 'name' => 'وردة', 'qty' => 2, 'price' => 20], ['id' => $ids['b'], 'name' => 'شمعة', 'qty' => 1, 'price' => 9]], 'payment_method' => 'نقدي', 'client_uuid' => 'race-mb-1']));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return (string) $response->getStatusCode();
PHP;
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT1, $sale], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame('approved', $outs[0]);
        $this->assertSame('200', $outs[1], 'بابُ البيع سقط: '.$outs[1]);
        $this->assertSame(13, (int) $this->a->fresh()->quantity);   // ١٠ + ٥ − ٢
        $this->assertSame(12, (int) $this->b->fresh()->quantity);   // ١٠ + ٣ − ١
        /*
         * #465 (القيمة الحاملة، مبنيّ على #458): الورقة ١ تُقيَّد بما سيخرج بالبيع والفرقُ على 5910 —
         *   وردة: 10 بـ4 ثمّ 5 بـ6 ⇒ round3(70 ÷ 15) = 4.667، الحاملة 15×4.667 − 40 = 30.005، المدفوع 30.000 ⇒ +0.005
         *   شمعة: 10 بـ2 ثمّ 3 بـround3(9.998 ÷ 3)=3.333 ⇒ round3(29.999 ÷ 13) = 2.308، الحاملة 13×2.308 − 20 = 10.004، المدفوع 9.998 ⇒ +0.006
         * فالمخزونُ + تكلفةُ المبيعات = 40.009، ورصيدُ 5910 = −0.011 (دائن)، ومجموعُهما = ما وصل 39.998 بالبيسة.
         */
        $this->assertSame(40009, $this->bal('inventory') + $this->bal('cogs'), 'المخزون + تكلفة المبيعات = القيمة الحاملة لما وصل');
        $this->assertSame(-11, $this->bal('purchase_rounding'), 'فرقُ التقريب: +0.005 +0.006 دائنًا');
        $this->assertSame(39998, $this->bal('inventory') + $this->bal('cogs') + $this->bal('purchase_rounding'), 'المخزون + التكلفة + التقريب = ما وصل بقيمته الفعليّة');
        $this->assertSound();
    }

    /** @return list<array{0: list<float>}> */
    public static function orders(): array
    {
        return [[[0.0, 0.2]], [[0.2, 0.0]]];
    }

    /** @dataProvider orders */
    #[DataProvider('orders')]
    public function test_a_receipt_and_the_bills_approval_at_once_book_the_shipment_once(array $gaps): void
    {
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT1, self::SLOW.self::APPROVE1], $this->ids(), [], $gaps);

        $this->assertSame(['approved', 'approved'], $outs);
        // الحاملة 40.009 (انظر حالة البيع أعلاه)، وفرقُ التقريب −0.011 على 5910، ومجموعُهما = المدفوع 39.998
        $this->assertSame(40009, $this->bal('inventory'));
        $this->assertSame(-11, $this->bal('purchase_rounding'));
        $this->assertSame(39998, $this->bal('inventory') + $this->bal('purchase_rounding'));
        $this->assertSame(0, $this->bal('goods_received_not_invoiced'));
        $this->assertSame(39998, $this->bal('payable'));
        $this->assertSame(1, $this->live($this->inv1, 'سند مورّد'));
        $this->assertSame(15, (int) $this->a->fresh()->quantity);
        $this->assertSound();
    }

    public function test_the_other_branchs_approval_and_a_payment_at_once_both_finish(): void
    {
        // السند ٢ يصل ويُعتمد ثمّ يتسابق: اعتمادُ السند ١ (بتجاوز) وسدادُ السند ٢ من البنك
        GoodsReceipts::approve($this->note2, $this->owner);
        SupplierInvoices::approve($this->inv2, $this->owner);
        $pay = <<<'PHP'
try {
    App\Support\SupplierPayments::pay(App\Models\SupplierInvoice::findOrFail($ids['inv2']), 22.5, now(), 'bank',
        $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'RACE-MB-PAY');
    return 'paid';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([self::SLOW.self::APPROVE1, $pay], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame(['approved', 'paid'], $outs);
        $this->assertSame(1, $this->live($this->inv1, 'سند مورّد'));
        $this->assertSame(1, $this->live($this->inv2, 'سداد مورّد'));
        $this->assertSame(977500, $this->baisa(Bank::leaf($this->shop->id, $this->bank->id)->balance()));
        $this->assertSame(39998, $this->bal('payable'), 'ما بقي مستحقًّا: السند ١ وحده');
        /*
         * المخزون = السند ١ مقيَّدًا قبل وصوله بقيمته الفعليّة (39.998، لا ورقةَ استلامٍ له هنا) + الورقة ٢ بقيمتها الحاملة:
         *   وردة 10 بـ4 ثمّ 2 بـ7 ⇒ 54 ÷ 12 = 4.500 تمامًا ⇒ 0
         *   شمعة 10 بـ2 ثمّ 4 بـround3(8.5 ÷ 4)=2.125 ⇒ round3(28.5 ÷ 14) = 2.036، الحاملة 14×2.036 − 20 = 8.504 ⇒ +0.004
         */
        $this->assertSame(39998 + 22500 + 4, $this->bal('inventory'));
        $this->assertSame(-4, $this->bal('purchase_rounding'));
        $this->assertSame(39998 + 22500, $this->bal('inventory') + $this->bal('purchase_rounding'), 'المخزون + التقريب = المدفوع');
        $this->assertSound();
    }

    public function test_two_different_payments_of_the_whole_balance_never_pay_past_the_bill(): void
    {
        GoodsReceipts::approve($this->note2, $this->owner);
        SupplierInvoices::approve($this->inv2, $this->owner);
        $pay = self::SLOW.<<<'PHP'

try {
    App\Support\SupplierPayments::pay(App\Models\SupplierInvoice::findOrFail($ids['inv2']), 22.5, now(), 'bank',
        $ids['bank'], App\Models\User::findOrFail($ids['owner']), 'RACE-MB-'.$hand);
    return 'paid';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([$pay, $pay], $this->ids());
        sort($outs);

        $this->assertSame(['paid', 'refused'], $outs);
        $this->assertSame(22500, $this->baisa((float) $this->inv2->fresh()->paid));
        $this->assertSame(1, $this->live($this->inv2, 'سداد مورّد'));
        $this->assertSame(0, $this->bal('payable'));
        $this->assertSound();
    }

    public function test_a_receipt_and_the_bills_cancellation_at_once_leave_the_goods_booked_once(): void
    {
        SupplierInvoices::approve($this->inv1, $this->owner, 'قبل الوصول');
        $this->assertSame(39998, $this->bal('inventory'));
        $cancel = <<<'PHP'
try {
    App\Support\SupplierInvoices::cancel(App\Models\SupplierInvoice::findOrFail($ids['inv1']), 'خطأ إدخال', App\Models\User::findOrFail($ids['owner']));
    return 'cancelled';
} catch (RuntimeException $e) {
    return 'refused';
}
PHP;
        $outs = $this->raceInProcesses([self::SLOW.self::RECEIPT1, self::SLOW.$cancel], $this->ids(), [], [0.0, 0.2]);

        $this->assertSame(['approved', 'cancelled'], $outs);
        // مرّةً واحدة: القيمة الحاملة 40.009 (= ما وصل 39.998 + فرق التقريب 0.011 على 5910)
        $this->assertSame(40009, $this->bal('inventory'), 'البضاعةُ على الرفّ وفي الدفتر مرّةً بالبيسة');
        $this->assertSame(-11, $this->bal('purchase_rounding'));
        $this->assertSame(39998, $this->bal('inventory') + $this->bal('purchase_rounding'));
        $this->assertSame(39998, $this->bal('goods_received_not_invoiced'), 'تنتظر سندًا');
        $this->assertSame(0, $this->bal('payable'));
        $this->assertSame(15, (int) $this->a->fresh()->quantity);
        $this->assertSound();
    }
}
