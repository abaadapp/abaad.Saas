<?php

namespace Tests\Feature;

use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\SupplierInvoice;
use App\Support\CostsAndLosses;
use App\Support\Ledger;
use App\Support\Profitability;
use App\Support\ReportData;
use App\Support\ReportingPeriod;
use App\Support\SupplierBillMode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * كلُّ تكلفةٍ تصل الربح مرّةً واحدة — جدولُ المواصفة §3.5 مقيسًا على كلّ سطحٍ تقرؤه الشاشاتُ والتقارير، من أبوابها الحقيقيّة.
 *
 * لكلّ طبيعةٍ (تشغيليّة، مباشرة، مخزونيّة) وكلّ حدثٍ (استلام، اعتماد، سدادٌ جزئيّ فكامل، عكس، إلغاء، بيع) تُقرأ الأسطحُ كلُّها:
 * لوحةُ الربح، قائمةُ الدخل (الدفتر)، التكاليف والخسائر، الميزانيّة وميزان المراجعة، تقريرُ الضريبة، تقريرُ المصروفات،
 * بطاقاتُ المصروفات الشهريّة، قائمةُ الحركة الماليّة، أرصدةُ الصندوق، ذممُ الموردين، وقيمةُ المخزون — وتُقارَن بالمتوقَّع
 * في جدولٍ مكتوبٍ هنا لا مشتقٍّ من الكود.
 */
class ACostReachesProfitExactlyOnceTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    private const FIELDS = [
        'profit', 'ledger', 'costs', 'inventory', 'inventoryReport', 'payable', 'cash', 'assets', 'balanced',
        'cardsPaid', 'cardsDue', 'stockDue', 'moves', 'dues', 'expensesReport',
    ];

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** قائمةُ الدخل من الدفتر كلِّه: الإيراد ناقصَ المصروف (ومنه تكلفةُ المبيعات) — حسابًا حسابًا لا بدالّةٍ تستثني */
    private function incomeStatement(): float
    {
        $rows = \Illuminate\Support\Facades\DB::table('journal_lines')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('accounts.business_id', $this->shop->id)->where('journal_entries.posted', true)
            ->whereIn('accounts.type', ['إيراد', 'مصروف'])->get(['journal_lines.debit', 'journal_lines.credit']);

        return round((float) $rows->sum(fn ($r) => $r->credit - $r->debit), 3);
    }

    /** @return array<string, float|bool|int> */
    private function snap(): array
    {
        $bid = $this->shop->id;
        $feb = ReportingPeriod::month('2027-02');
        $profit = Profitability::summary($bid, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'));
        $costs = collect(CostsAndLosses::amounts($bid, ['from' => '2027-02-01', 'to' => '2027-02-28', 'branch_id' => null, 'category' => null, 'branch_ids' => null]))->sum('amount');
        $sheet = [];
        $this->get(route('admin.finance.balanceSheet', ['as_of' => '2027-02-28']))->assertOk()->assertInertia(function (Assert $p) use (&$sheet) {
            $sheet = $p->toArray()['props'];
        });
        $summary = [];
        $this->get(route('admin.finance.summary', ['month' => '2027-02']))->assertOk()->assertInertia(function (Assert $p) use (&$summary) {
            $summary = $p->toArray()['props'];
        });
        $cards = [];
        $this->get(route('admin.expenses.index', ['month' => '2027-02']))->assertOk()->assertInertia(function (Assert $p) use (&$cards) {
            $cards = $p->toArray()['props'];
        });

        return [
            'profit' => round($profit['net_profit'], 3),
            'ledger' => $this->incomeStatement(),
            'costs' => round((float) $costs, 3),
            'inventory' => $this->bal('inventory'),
            'inventoryReport' => ReportData::inventory($bid, [])['summary']['value'],
            'payable' => -$this->bal('payable'),
            'cash' => $this->bal('cash'),
            'assets' => (float) $sheet['totalAssets'],
            'balanced' => (bool) $sheet['balanced'] && $this->trialBalanced(),
            'cardsPaid' => (float) $cards['monthTotal'],
            'cardsDue' => (float) $cards['monthUnpaid'],
            'stockDue' => (float) ($cards['supplierPurchases']['totals']['stock']['outstanding'] ?? 0),
            'moves' => ReportData::finance($bid, ['_period' => $feb])['summary']['outgo'],
            'dues' => (float) $summary['dues']['invoices'],
            'expensesReport' => ReportData::expenses($bid, ['_period' => $feb])['summary']['total'] ?? 0.0,
        ];
    }

    /** @param array<string, float|bool|int> $expect */
    private function expect(string $step, array $expect): void
    {
        $got = $this->snap();
        foreach (self::FIELDS as $f) {
            $this->assertEquals($expect[$f], $got[$f], "$step — $f");
        }
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count(), "$step: لا Expense من السند");
        // والقيدُ الواحد لا يتكرّر: لكلّ مصدرٍ ومصدرِه قيدٌ حيّ واحدٌ على الأكثر لسندٍ معيّن
        $dupes = JournalEntry::where('business_id', $this->shop->id)->where('source', 'سند مورّد')->whereNull('reverses_id')
            ->select('sourceable_id')->groupBy('sourceable_id')->havingRaw('COUNT(*) > 1')->count();
        $this->assertSame(0, $dupes, "$step: قيدُ اعتمادٍ مكرَّر");
    }

    private function bill(string $nature, float $subtotal = 100, array $over = []): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'R-'.random_int(1000, 9999999), 'issued_at' => '2027-02-05',
            'subtotal' => $subtotal, 'tax' => 0, 'purchase_nature' => $nature, 'expense_type' => 'صيانة',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();

        return $i->fresh();
    }

    private function pay(SupplierInvoice $i, float $amount): void
    {
        $this->post(route('admin.purchases.invoices.pay', $i->id), [
            'amount' => $amount, 'paid_at' => '2027-02-10', 'from' => 'cash', 'request_key' => 'r'.random_int(1, 99999999),
        ])->assertSessionHasNoErrors();
    }

    private function reverseLast(SupplierInvoice $i): void
    {
        $entry = JournalEntry::where('business_id', $this->shop->id)->where('sourceable_id', $i->id)->where('source', \App\Support\Settlements::SUPPLIER_SOURCE)
            ->whereNull('reverses_id')->whereNull('reversed_at')->latest('id')->firstOrFail();
        $this->post(route('admin.purchases.invoices.payments.reverse', [$i->id, $entry->id]), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
    }

    /** الحالُ قبل أيّ حدث: الصندوقُ فيه رصيدٌ افتتاحيّ كي يُقرأ نقصُه */
    private function seedCash(): float
    {
        Ledger::post($this->shop->id, 'رصيد', [['account' => 'cash', 'debit' => 1000], ['account' => 'capital', 'credit' => 1000]], Carbon::parse('2027-02-01'));

        return 1000.0;
    }

    /** الصفرُ الذي تبدأ منه كلُّ طبيعة */
    private function zero(float $cash): array
    {
        return ['profit' => 0.0, 'ledger' => 0.0, 'costs' => 0.0, 'inventory' => 0.0, 'inventoryReport' => 0.0, 'payable' => 0.0, 'cash' => $cash,
            'assets' => $cash, 'balanced' => true, 'cardsPaid' => 0.0, 'cardsDue' => 0.0, 'stockDue' => 0.0, 'moves' => 0.0, 'dues' => 0.0, 'expensesReport' => 0.0];
    }

    /**
     * التشغيليّة والمباشرة: مصروفٌ عند الاعتماد مرّة (−١٠٠ في الربح والدفتر وصفحة التكاليف)، والسدادُ والعكسُ لا يمسّان الربح،
     * والبطاقاتُ تعدّ المدفوعَ والمستحقّ، والإلغاءُ بعد عكس الدفعات يعيد كلَّ شيءٍ إلى صفره.
     *
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('profitNatures')]
    public function test_an_operating_or_direct_bill_reaches_profit_once_and_payments_never_move_it(string $nature): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $cash = $this->seedCash();
        $z = $this->zero($cash);
        $this->expect('قبل', $z);

        $i = $this->bill($nature, 100);

        // غيرُ مسجَّلٍ أو بلا ضريبة: ١٠٠ على الربح والدفتر والتكاليف والذمم والبطاقة «مستحق»
        $approved = ['profit' => -100.0, 'ledger' => -100.0, 'costs' => 100.0, 'payable' => 100.0, 'cardsDue' => 100.0, 'dues' => 100.0] + $z;
        $this->expect('اعتماد', $approved);

        $this->pay($i, 40);
        $part = ['payable' => 60.0, 'cash' => $cash - 40, 'assets' => $cash - 40, 'cardsPaid' => 40.0, 'cardsDue' => 60.0, 'moves' => 40.0, 'dues' => 60.0] + $approved;
        $this->expect('سدادٌ جزئيّ', $part);

        $this->pay($i, 60);
        $full = ['payable' => 0.0, 'cash' => $cash - 100, 'assets' => $cash - 100, 'cardsPaid' => 100.0, 'cardsDue' => 0.0, 'moves' => 100.0, 'dues' => 0.0] + $part;
        $this->expect('سدادٌ كامل', $full);

        $this->reverseLast($i);
        $this->expect('عكسُ الدفعة الأخيرة', $part);

        $this->reverseLast($i);
        $this->expect('عكسُ كلّ الدفعات', $approved);

        $this->post(route('admin.purchases.invoices.cancel', $i->id), ['reason' => 'خطأ'])->assertSessionHasNoErrors();
        $this->expect('إلغاءٌ بعد العكس', $z);
    }

    public static function profitNatures(): array
    {
        return [
            'تشغيلية' => ['operating'],
            'مباشرة غير مخزونية' => ['direct_nonstock'],
        ];
    }

    /**
     * المخزونيّة: لا أثر على الربح عند الاستلام ولا الاعتماد ولا السداد؛ المخزونُ في الدفتر والتقرير ١٠٠ بعد الاستلام؛
     * والمستحقّ لا يدخل بطاقةَ «المستحقّ» (يظهر «مخزونيّ»)؛ ثمّ البيعُ يُخرج التكلفةَ مرّةً فيتّفق الربحُ والدفتر.
     */
    public function test_a_stock_bill_reaches_profit_only_when_sold_and_exactly_once(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $cash = $this->seedCash();
        $z = $this->zero($cash);
        $p = $this->makeProduct(true, cost: 0, qty: 0, price: 20);

        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id, 'supplier_ref' => 'ST-1', 'issued_at' => '2027-02-05',
            'tax_rate' => 0, 'items' => [['product_id' => $p->id, 'quantity' => 10, 'cost' => 10]],
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->expect('سندٌ مُدخَل', $z);

        $this->receiveOrder(PurchaseOrder::findOrFail($i->purchase_order_id));
        $received = ['inventory' => 100.0, 'inventoryReport' => 100.0, 'assets' => $cash + 100] + $z;
        // «مستلمة بلا فاتورة» دائنٌ بمئة: أصلُ المخزون بإزاء التزام — فالأصولُ تزيد والربح لا يتحرّك
        $this->expect('استلام', $received + ['assets' => $cash + 100]);

        $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
        $approved = ['payable' => 100.0, 'stockDue' => 100.0, 'dues' => 100.0] + $received;
        $this->expect('اعتماد', $approved);

        $this->pay($i->fresh(), 70);
        $paid = ['payable' => 30.0, 'cash' => $cash - 70, 'assets' => $cash - 70 + 100, 'moves' => 70.0, 'dues' => 30.0, 'stockDue' => 30.0] + $approved;
        $this->expect('سدادٌ جزئيّ', $paid);

        $this->pay($i->fresh(), 30);
        $full = ['payable' => 0.0, 'cash' => $cash - 100, 'assets' => $cash - 100 + 100, 'moves' => 100.0, 'dues' => 0.0, 'stockDue' => 0.0] + $paid;
        $this->expect('سدادٌ كامل', $full);

        $this->reverseLast($i->fresh());
        $this->expect('عكس', $paid);
        $this->pay($i->fresh(), 30);

        // البيعُ: ١٠ × ٢٠ = ٢٠٠ إيرادًا، والتكلفةُ ١٠٠ من البطاقة مرّةً: الربحُ ١٠٠ في اللوحة والدفتر، والمخزونُ صفر
        $this->sellOnTill($p->fresh(), 10);
        $got = $this->snap();
        $this->assertEquals(100.0, $got['profit'], 'لوحة الربح بعد البيع');
        $this->assertEquals(100.0, $got['ledger'], 'قائمة الدخل بعد البيع');
        $this->assertEquals(0.0, $got['inventory']);
        $this->assertEquals(0.0, $got['inventoryReport']);
        $this->assertEquals(0.0, $got['payable']);
        $this->assertTrue($got['balanced']);
        $this->assertEquals($got['profit'], $got['ledger'], 'لا افتراقَ بين اللوحة والدفتر');
    }

    /**
     * الضريبةُ والمسجَّل: المدخلاتُ من القيد المرحَّل (لا من السند) — مسجَّلٌ: ٥ في 1250 وفي تقرير الضريبة والربحُ −١٠٠؛
     * وغيرُ مسجَّل: لا مدخلات والضريبةُ تُحمَّل على التكلفة فالربحُ −١٠٥.
     */
    public function test_the_vat_report_reads_posted_input_tax_for_registered_and_unregistered_shops(): void
    {
        foreach ([true, false] as $n => $vat) {
            $this->openShop($vat, SupplierBillMode::DIRECT, 'ض'.$n);
            $i = $this->bill('operating', 100, ['tax' => 5]);
            $vatReport = ReportData::vat($this->shop->id, ['_period' => ReportingPeriod::month('2027-02')])['summary'];
            $profit = Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'))['net_profit'];

            $this->assertEquals($vat ? 5.0 : 0.0, $this->bal('tax_input'), 'tax_input');
            $this->assertEquals($vat ? 5.0 : 0.0, $vatReport['input'], 'تقرير الضريبة يقرأ القيدَ المرحَّل');
            $this->assertEquals($vat ? -100.0 : -105.0, $profit);
            $this->assertEquals(-105.0, $this->bal('payable'));

            $this->pay($i, 105);
            $this->assertEquals($profit, Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'))['net_profit'], 'السدادُ لا يغيّر الربح');
            $this->assertEquals($vat ? 5.0 : 0.0, ReportData::vat($this->shop->id, ['_period' => ReportingPeriod::month('2027-02')])['summary']['input']);
            $this->assertTrue($this->trialBalanced());
        }
    }

    /** التسوية الشهريّة: الاعتمادُ والسدادُ الجزئيّ فالكامل لا يحرّكان الربح ولا يكتبان مصروفًا، والذممُ والصندوقُ والبطاقاتُ تتّفق */
    public function test_a_monthly_settlement_pays_the_debt_without_touching_profit_and_the_cards_follow(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $cash = $this->seedCash();
        $a = $this->bill('operating', 100, ['issued_at' => '2027-01-10']);
        $b = $this->bill('operating', 50.5, ['issued_at' => '2027-01-20']);
        $s = \App\Models\SupplierSettlement::where('business_id', $this->shop->id)->firstOrFail();

        $net = fn () => Profitability::summary($this->shop->id, Carbon::parse('2027-01-01'), Carbon::parse('2027-02-01'))['net_profit'];
        $this->assertEquals(-150.5, $net());
        $ledger = $this->incomeStatement();
        $this->assertEquals(-150.5, $ledger);

        $this->post(route('admin.purchases.settlements.approve', $s->id))->assertSessionHasNoErrors();
        $this->assertEquals(-150.5, $net(), 'اعتمادُ التسوية لا يقيّد تكلفة');
        $this->assertEquals(150.5, -$this->bal('payable'));

        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 70.123, 'from' => 'cash', 'request_key' => 'z1', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->assertEquals(80.377, round(-$this->bal('payable'), 3));
        $this->assertEquals(round($cash - 70.123, 3), $this->bal('cash'));
        $this->assertEquals(-150.5, $net());

        $this->post(route('admin.purchases.settlements.pay', $s->id), ['amount' => 80.377, 'from' => 'cash', 'request_key' => 'z2', 'paid_at' => '2027-02-10'])->assertSessionHasNoErrors();
        $this->assertEquals(0.0, round($this->bal('payable'), 3));
        $this->assertEquals(round($cash - 150.5, 3), $this->bal('cash'));
        $this->assertEquals(-150.5, $net());
        $this->assertEquals(150.5, ReportData::finance($this->shop->id, ['_period' => ReportingPeriod::month('2027-02')])['summary']['outgo']);
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertTrue($this->trialBalanced());
        $this->assertEquals(150.5, round($a->fresh()->paid + $b->fresh()->paid, 3), 'التوزيع بالبيسة بلا فرق');
    }

    /**
     * قياسٌ لا حكم: تقريران يقرآن جدولًا غيرَ الدفتر فلا يريان سندَ المورّد المشتقَّ (ملاحظاتٌ على النظام القائم — لا يُغيَّر هنا).
     * تقريرُ المصروفات يقرأ جدولَ `expenses` (وينبّه في ملاحظته أنّ التشغيليَّ في الربح من الدفتر)، وتقريرُ الموردين يقرأ أوامرَ الشراء.
     */
    public function test_two_existing_reports_do_not_see_a_derived_bill_and_say_so(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill('operating', 100);
        $feb = ReportingPeriod::month('2027-02');

        $this->assertEquals(0.0, ReportData::expenses($this->shop->id, ['_period' => $feb])['summary']['total']);
        $this->assertNotEmpty(ReportData::expenses($this->shop->id, ['_period' => $feb])['note']);
        $this->assertEquals(0.0, ReportData::suppliers($this->shop->id, ['_period' => $feb])['summary']['total']);
        $this->assertEquals(-100.0, Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'))['net_profit']);
    }
}
