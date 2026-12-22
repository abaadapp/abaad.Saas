<?php

namespace Tests\Feature;

use App\Models\BankAccount;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SupplierInvoice;
use App\Models\SupplierSettlement;
use App\Support\Bank;
use App\Support\Ledger;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * المسارُ الجديد لسندات الموردين (خارجَ الاستلام) بالبيسة: خصمُ السطر، وضريبةُ ٥٪ على مبالغ لا تنقسم، وسدادٌ جزئيٌّ متعدّد،
 * وتوزيعُ تسويةٍ على سنداتٍ كثيرة — مجموعُ الأجزاء = الكلّ فلا بيسةَ ضائعة ولا زائدة في القيد، وعكسُ كلِّ شيءٍ وإلغاؤه يعيد الأرصدةَ صفرًا بالضبط.
 * وسندُ منتجاتٍ متعدّدة بفرعين في تسويةٍ واحدة أو بصرفٍ مباشر: لكلّ فرعٍ رفُّه ولكلّ دفعةٍ حسابُها بلا قيدٍ ولا مصروفٍ مكرّر.
 */
class ASupplierBillIsExactToTheBaisaAcrossBranchesAndSettlementsTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private int $n = 0;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function cashIn(float $amount = 5000): void
    {
        Ledger::post($this->shop->id, 'رصيد', [['account' => 'cash', 'debit' => $amount], ['account' => 'capital', 'credit' => $amount]], Carbon::parse('2027-01-02'));
    }

    private function bill(float $subtotal, string $issued = '2027-02-05', array $over = []): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'E-'.(++$this->n).'-'.random_int(100, 999), 'issued_at' => $issued,
            'subtotal' => $subtotal, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        return $i->fresh();
    }

    private function payBill(SupplierInvoice $i, float $amount, string $from = 'cash', ?int $bank = null): void
    {
        $this->post(route('admin.purchases.invoices.pay', $i->id), array_filter([
            'amount' => $amount, 'paid_at' => '2027-02-10', 'from' => $from, 'bank_account_id' => $bank, 'request_key' => 'p'.(++$this->n).random_int(1, 999999),
        ], fn ($v) => $v !== null))->assertSessionHasNoErrors();
    }

    private function baisa(float $v): int
    {
        return (int) round($v * 1000);
    }

    private function bank(string $name): BankAccount
    {
        $this->post(route('admin.finance.banks.store'), ['bank_name' => $name, 'opening_balance' => 1000, 'opening_date' => '2027-01-01'])->assertSessionHasNoErrors();

        return BankAccount::where('business_id', $this->shop->id)->where('bank_name', $name)->firstOrFail();
    }

    public function test_line_discount_and_five_percent_tax_on_indivisible_amounts_keep_every_baisa(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p1 = $this->makeProduct(true, name: 'أ');
        $p2 = $this->makeProduct(true, name: 'ب');
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'RND-1', 'issued_at' => '2027-02-05', 'tax_rate' => 5,
            'items' => [
                ['product_id' => $p1->id, 'quantity' => 3, 'cost' => 3.333, 'discount' => 0.001],
                ['product_id' => $p2->id, 'quantity' => 7, 'cost' => 1.117],
            ],
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->firstOrFail();

        // ٣×٣٫٣٣٣ − ٠٫٠٠١ = ٩٫٩٩٨ ؛ ٧×١٫١١٧ = ٧٫٨١٩ ؛ المجموع ١٧٫٨١٧ ؛ ٥٪ = ٠٫٨٩٠٨٥ → ٠٫٨٩١ ؛ الإجماليّ ١٨٫٧٠٨
        $this->assertSame(17817, $this->baisa($i->subtotal));
        $this->assertSame(891, $this->baisa($i->tax));
        $this->assertSame(18708, $this->baisa($i->total));
        $this->assertSame($this->baisa($i->subtotal) + $this->baisa($i->tax), $this->baisa($i->total));

        $this->receiveOrder(PurchaseOrder::findOrFail($i->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        // قيمةُ الاستلام = المجموعُ الفرعيّ الصافي بالبيسة (تقريبُ إجماليّ السطر لا سعر الوحدة) و«مستلمة بلا فاتورة» تُصفَّر تمامًا.
        // و#465: المخزونُ بالقيمة الحاملة — أ: round3(9.998 ÷ 3) = 3.333 × 3 = 9.999 ⇒ +0.001 على 5910؛ ب: 7 × 1.117 تامّة ⇒ 0
        $this->assertSame(17818, $this->baisa($this->bal('inventory')));
        $this->assertSame(-1, $this->baisa($this->bal('purchase_rounding')));
        $this->assertSame(17817, $this->baisa($this->bal('inventory') + $this->bal('purchase_rounding')), 'المخزون + التقريب = الصافي المدفوع');
        $this->assertSame(0, $this->baisa($this->bal('goods_received_not_invoiced')));
        $this->assertSame(891, $this->baisa($this->bal('tax_input')));
        $this->assertSame(-18708, $this->baisa($this->bal('payable')));
        $this->assertTrue($this->trialBalanced());
        // وكلُّ قيدٍ متوازنٌ بذاته بالبيسة
        foreach (JournalEntry::where('business_id', $this->shop->id)->with('lines')->get() as $e) {
            $this->assertSame($this->baisa($e->lines->sum('debit')), $this->baisa($e->lines->sum('credit')), 'قيد '.$e->number);
        }
    }

    public function test_partial_receipts_of_a_discounted_line_add_up_to_the_net_line_to_the_baisa(): void
    {
        $this->openShop(true, SupplierBillMode::DIRECT);
        $p1 = $this->makeProduct(true, name: 'أ');
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'RND-2', 'issued_at' => '2027-02-05',
            'items' => [['product_id' => $p1->id, 'quantity' => 3, 'cost' => 3.333, 'discount' => 0.001]],
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->firstOrFail();
        $po = PurchaseOrder::findOrFail($i->purchase_order_id);

        // صافي السطر ٩٫٩٩٨: استلامٌ جزئيّ بعد جزئيّ — الفرقُ التراكميّ لا ثلاثةُ أسعارِ وحدةٍ مقرَّبة (٣٫٣٣٣×٣ = ٩٫٩٩٩)
        $this->receiveOrder($po, 1);
        $this->receiveOrder($po->fresh(), 1);
        $this->receiveOrder($po->fresh(), 1);
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        /*
         * #465: الأوّل 3.333 (round3(9.998×1/3)) على رفٍّ فارغ ⇒ 0؛ الثاني 6.665 − 3.333 = 3.332 فوق 1 بـ3.333 ⇒
         * round3(6.665 ÷ 2) = 3.333، الحاملة 2×3.333 − 3.333 = 3.333 والمدفوع 3.332 ⇒ +0.001 (الحدّ 0.0005×2 = 0.001 بالضبط)؛
         * الثالث 9.998 − 6.665 = 3.333 فوق 2 بـ3.333 ⇒ 0. فالمخزون 9.999 والتقريب −0.001.
         */
        $this->assertSame(9999, $this->baisa($this->bal('inventory')));
        $this->assertSame(-1, $this->baisa($this->bal('purchase_rounding')));
        $this->assertSame(9998, $this->baisa($this->bal('inventory') + $this->bal('purchase_rounding')), 'المخزون + التقريب = صافي السطر');
        $this->assertSame(0, $this->baisa($this->bal('goods_received_not_invoiced')));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_many_partial_payments_then_reversal_and_cancel_return_everything_to_exact_zero(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->cashIn();
        $cash0 = $this->bal('cash');
        $i = $this->bill(100.001);

        foreach ([33.334, 33.334, 20.001, 13.332] as $part) {
            $this->payBill($i, $part);
        }
        $i = $i->fresh();
        $this->assertSame(100001, $this->baisa($i->paid));
        $this->assertSame(0, $this->baisa($i->outstanding()));
        $this->assertSame(0, $this->baisa($this->bal('payable')));
        $this->assertSame($this->baisa($cash0) - 100001, $this->baisa($this->bal('cash')));
        $this->assertSame(4, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->count());
        // وأكثرُ من المتبقّي بالبيسة مرفوضٌ
        $this->post(route('admin.purchases.invoices.pay', $i->id), ['amount' => 0.001, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'over1'])->assertSessionHasErrors();

        foreach (JournalEntry::where('business_id', $this->shop->id)->where('source', 'سداد مورّد')->orderByDesc('id')->get() as $e) {
            $this->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $e->id]), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        }
        $this->assertSame(0, $this->baisa($i->fresh()->paid));
        $this->assertSame($this->baisa($cash0), $this->baisa($this->bal('cash')));
        $this->assertSame(-100001, $this->baisa($this->bal('payable')));

        $this->post(route('admin.purchases.invoices.cancel', $i->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->assertSame(0, $this->baisa($this->bal('payable')));
        $this->assertSame(0, $this->baisa(Ledger::operatingExpenses($this->shop->id)));
        $this->assertSame($this->baisa($cash0), $this->baisa($this->bal('cash')));
        $this->assertTrue($this->trialBalanced());
    }

    public function test_a_settlement_paid_in_pieces_over_many_bills_loses_and_adds_no_baisa(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $this->cashIn();
        $bank = $this->bank('بنك مسقط');
        $amounts = [10.001, 20.003, 7.777, 33.333, 0.007, 12.5, 5.999];
        $bills = array_map(fn ($a, $k) => $this->bill($a, '2027-01-'.sprintf('%02d', 5 + $k)), $amounts, array_keys($amounts));
        $total = array_sum(array_map(fn ($a) => $this->baisa($a), $amounts)); // ٨٩٦٢٠
        $s = SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();
        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();

        $paid = 0;
        foreach ([[30.123, 'bank'], [0.001, 'cash'], [25.5, 'bank'], [33.995, 'cash']] as [$part, $from]) {
            $this->post(route('admin.purchases.settlements.pay', $s->id), array_filter([
                'amount' => $part, 'from' => $from, 'bank_account_id' => $from === 'bank' ? $bank->id : null, 'request_key' => 'k'.(++$this->n), 'paid_at' => '2027-02-10',
            ], fn ($v) => $v !== null))->assertSessionHasNoErrors();
            $paid += $this->baisa($part);
            $this->assertSame($paid, (int) round(SupplierInvoice::where('business_id', $this->shop->id)->sum('paid') * 1000), 'مجموعُ المدفوع = مجموعُ الدفعات');
            $this->assertSame($total - $paid, -$this->baisa($this->bal('payable')), 'الذمّةُ = الباقي بالبيسة');
        }

        // كلُّ دفعةٍ: مجموعُ أسطر التوزيع = مبلغُها بالبيسة
        foreach (DB::table('supplier_settlement_payments')->where('business_id', $this->shop->id)->get() as $p) {
            $this->assertSame($this->baisa($p->amount), (int) round(DB::table('supplier_settlement_payment_lines')->where('payment_id', $p->id)->sum('amount') * 1000));
        }
        // ولا سندٌ فوق إجماليّه، وقيدُ كلّ سدادٍ متوازن
        foreach ($bills as $b) {
            $this->assertLessThanOrEqual($this->baisa($b->total), $this->baisa($b->fresh()->paid));
        }
        $this->assertSame($paid, $this->baisa((float) SupplierInvoice::where('business_id', $this->shop->id)->sum('paid')));
        $this->assertSame($total - $paid, $this->baisa(round((float) SupplierInvoice::where('business_id', $this->shop->id)->get()->sum(fn ($i) => $i->outstanding()), 3)));
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertTrue($this->trialBalanced());

        // ويُسدَّد الباقي بالضبط فيصير كلُّ شيءٍ صفرًا
        $rest = ($total - $paid) / 1000;
        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => $rest, 'from' => 'cash', 'request_key' => 'last', 'paid_at' => '2027-02-11'])->assertSessionHasNoErrors();
        $this->assertSame(0, $this->baisa($this->bal('payable')));
        $this->assertSame($total, $this->baisa((float) SupplierInvoice::where('business_id', $this->shop->id)->sum('paid')));
    }

    public function test_a_multi_product_bill_per_branch_in_one_settlement_and_a_direct_bill_keep_each_branch_and_account(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $this->cashIn();
        $second = Branch::create(['business_id' => $this->shop->id, 'name' => 'الثاني']);
        $bank = $this->bank('بنك ظفار');
        $a = $this->makeProduct(true, name: 'سلعة أ');
        $b = $this->makeProduct(true, name: 'سلعة ب');

        $stock = function (Branch $br, array $items, string $ref): SupplierInvoice {
            $this->post(route('admin.purchases.invoices.stock.store'), [
                'supplier_id' => $this->supplier->id, 'branch_id' => $br->id, 'supplier_ref' => $ref, 'issued_at' => '2027-01-12', 'tax_rate' => 0, 'items' => $items,
            ])->assertSessionHasNoErrors();
            $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
            $this->receiveOrder(PurchaseOrder::findOrFail($i->purchase_order_id));
            $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

            return $i->fresh();
        };
        $i1 = $stock($this->branch, [['product_id' => $a->id, 'quantity' => 4, 'cost' => 2.5], ['product_id' => $b->id, 'quantity' => 2, 'cost' => 10.001]], 'MB-1');
        $i2 = $stock($second, [['product_id' => $a->id, 'quantity' => 6, 'cost' => 3.333]], 'MB-2');

        $this->assertSame(30002, $this->baisa($i1->total));
        $this->assertSame(19998, $this->baisa($i2->total));
        $qty = fn (Branch $br, Product $p) => (int) BranchStock::where('business_id', $this->shop->id)->where('branch_id', $br->id)->where('product_id', $p->id)->value('quantity');
        $this->assertSame([4, 2, 6, 0], [$qty($this->branch, $a), $qty($this->branch, $b), $qty($second, $a), $qty($second, $b)]);
        $this->assertSame(10, (int) $a->fresh()->quantity);
        // التكلفة بالمتوسّط المرجّح: (٤×٢٫٥ + ٦×٣٫٣٣٣) ÷ ١٠
        $this->assertSame(3, (int) round((float) $a->fresh()->cost));

        // قيدُ اعتماد كلّ سندٍ بفرعه
        $branchOf = fn (SupplierInvoice $i) => JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', SupplierInvoice::class)->where('sourceable_id', $i->id)->where('source', 'سند مورّد')->value('branch_id');
        $this->assertSame([$this->branch->id, $second->id], [(int) $branchOf($i1), (int) $branchOf($i2)]);

        // تسويةٌ واحدةٌ بسندين من فرعين، تُسدَّد مرّةً من البنك ومرّةً من الصندوق
        $s = SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();
        $this->assertSame([$s->id, $s->id], [$i1->settlement_id, $i2->settlement_id]);
        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();
        $bank0 = round(Bank::leaf($this->shop->id, $bank->id)->balance(), 3);
        $cash0 = $this->bal('cash');
        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 20, 'from' => 'bank', 'bank_account_id' => $bank->id, 'request_key' => 'mb1', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 30.0, 'from' => 'cash', 'request_key' => 'mb2', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->assertSame($this->baisa($bank0) - 20000, $this->baisa(Bank::leaf($this->shop->id, $bank->id)->balance()));
        $this->assertSame($this->baisa($cash0) - 30000, $this->baisa($this->bal('cash')));
        $this->assertSame(0, 30002 + 19998 - 50000 + $this->baisa($this->bal('payable')), 'الذمّةُ = إجماليُّ السندين − ٥٠');
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertTrue($this->trialBalanced());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')->whereNull('reverses_id')
            ->select('sourceable_id')->groupBy('sourceable_id')->havingRaw('COUNT(*) > 1')->get()->count(), 'لا قيدَ اعتمادٍ مكرَّر');

        // والصرفُ المباشر لفرعٍ ثانٍ من البنك: يُبدَّل الوضعُ فيُسدَّد السندُ الجديد منفردًا بحسابه
        $this->post(route('admin.purchases.settings.billMode'), ['mode' => 'direct', 'confirm' => 1])->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $second->id, 'supplier_ref' => 'MB-3', 'issued_at' => '2027-02-06', 'tax_rate' => 0,
            'items' => [['product_id' => $b->id, 'quantity' => 3, 'cost' => 1.111]],
        ])->assertSessionHasNoErrors();
        $i3 = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->receiveOrder(PurchaseOrder::findOrFail($i3->purchase_order_id));
        $bank1 = round(Bank::leaf($this->shop->id, $bank->id)->balance(), 3);
        $this->post(route('admin.purchases.invoices.approve', $i3->id), ['pay_now' => 1, 'pay_from' => 'bank', 'bank_account_id' => $bank->id, 'pay_amount' => 3.333])->assertSessionHasNoErrors();
        $this->assertSame($this->baisa($bank1) - 3333, $this->baisa(Bank::leaf($this->shop->id, $bank->id)->balance()));
        $this->assertSame(3, $qty($second, $b));
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame(1, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_id', $i3->id)->where('source', 'سداد مورّد')->count());
        $this->assertTrue($this->trialBalanced());
    }
}
