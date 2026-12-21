<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\SupplierInvoice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\ReceiptDefectsScenario;
use Tests\TestCase;

/**
 * قياسٌ لا حكم: يثبّت السلوكَ الحاليَّ كما هو في الحالات المفتوحة الموثَّقة في
 * `AI_COMMAND_CENTER/specs/receipt-cost-open-cases.md`. سقوطُ أيٍّ منها يعني أنّ السلوك تغيّر — لا أنّه كان خطأً أو صوابًا.
 * لا يغيّر سلوكًا ولا يُصلح شيئًا. (الأرصدة: مدين موجب / دائن سالب.)
 */
class ReceiptCostOpenCasesAreMeasuredNotJudgedTest extends TestCase
{
    use ReceiptDefectsScenario, RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array<string, float> */
    private function m(Product $p): array
    {
        return [
            'inv' => $this->bal('inventory'), 'tax_in' => $this->bal('tax_input'), 'payable' => $this->bal('payable'),
            'grni' => $this->bal('goods_received_not_invoiced'), 'cogs' => $this->bal('cogs'),
            'card' => (float) $p->fresh()->cost, 'qty' => (float) $p->fresh()->quantity,
        ];
    }

    private function end(Product $p, int $sold): array
    {
        $this->sellOnTill($p, $sold);

        return $this->m($p) + ['dash' => $this->dashboardNet(), 'ledger' => $this->ledgerNet()];
    }

    private function same(array $expected, array $actual, string $label): void
    {
        foreach ($expected as $k => $v) {
            $this->assertEqualsWithDelta($v, $actual[$k], 0.0005, "$label — $k");
        }
    }

    /** @return array<string, array<string, array<string, float>>> */
    private function scenarios(): array
    {
        $out = [];
        $mk = function (bool $reg, string $name, ?int $qty = 0, float $cost = 0) {
            $this->openShop($reg, $name);

            return $this->makeProduct(true, cost: $cost, qty: $qty);
        };

        // ١أ — غير مسجَّل، أمرٌ بضريبة 0 وسندٌ بضريبة 5 (بعد الاستلام)
        $p = $mk(false, '1a');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
        $this->receiveOrder($po);
        $this->approveBill($this->writeBill($po, ['subtotal' => 100, 'tax' => 5]), 'ضريبةُ المورّد');
        $out['1a'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];
        // ١أ‑مسجَّل: المقابل
        $p = $mk(true, '1a-reg');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
        $this->receiveOrder($po);
        $this->approveBill($this->writeBill($po, ['subtotal' => 100, 'tax' => 5]), 'ضريبةُ المورّد');
        $out['1a-reg'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];

        // ١ب — سندٌ بلا أمر شراء لصنفٍ مخزونيّ (غير مسجَّل): بطاقة 8 وكمّيّة 10 قائمتان
        $p = $mk(false, '1b', 10, 8.0);
        $this->post(route('admin.purchases.invoices.store'), [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'NOPO-1', 'issued_at' => '2027-02-10', 'subtotal' => 100, 'tax' => 5,
        ])->assertSessionHasNoErrors();
        $this->approveBill(SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail());
        $out['1b'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];

        // ٢أ — غير مسجَّل عند الاستلام (105، بطاقة 10.5) ثم مسجَّل عند السند
        $p = $mk(false, '2a');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);
        $this->setRegistered(true);
        $this->approveBill($this->writeBill($po));
        $out['2a'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];

        // ٢ب — مسجَّل عند الاستلام (100، بطاقة 10) ثم غير مسجَّل عند السند
        $p = $mk(true, '2b');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->receiveOrder($po);
        $this->setRegistered(false);
        $this->approveBill($this->writeBill($po));
        $out['2b'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];

        // ٣ — خصم المورّد 10 وشحن 6 على رأس الأمر، ضريبة 5% (الوعاء 96، الضريبة 4.8، الإجمالي 100.8)
        foreach ([false, true] as $reg) {
            $p = $mk($reg, $reg ? '3-reg' : '3-unreg');
            $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5, discount: 10, shipping: 6);
            $this->receiveOrder($po);
            $this->approveBill($this->writeBill($po));
            $out[$reg ? '3-reg' : '3-unreg'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];
        }

        // ٤ — سندٌ أقلّ (90) وأكثر (120) من قيمة الاستلام (100)، مسجَّل بلا ضريبة
        foreach (['4-less' => 90, '4-more' => 120] as $k => $amount) {
            $p = $mk(true, $k);
            $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
            $this->receiveOrder($po);
            $this->approveBill($this->writeBill($po, ['subtotal' => $amount, 'tax' => 0]), 'فرقُ السعر');
            $out[$k] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];
        }

        // ٥ — استلامٌ جزئيّ قبل النشر (كما كان الكودُ القديم: بلا ضريبة في التكلفة) وآخر بعده؛ غير مسجَّل، ضريبة الأمر 5
        $p = $mk(false, '5');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 5);
        $this->setRegistered(true);              // يحاكي أنّ الاستلام الأوّل لم تدخل ضريبتُه التكلفة
        $this->receiveOrder($po, [4]);
        $this->setRegistered(false);
        $this->receiveOrder($po, [6]);
        $this->approveBill($this->writeBill($po));
        $out['5'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 10)];

        // ٦ — بقايا البيسة: 7 × 10.333 بضريبة 5%
        $p = $mk(false, '6');
        $po = $this->placeOrder([[$p, 7, 10.333]], taxRate: 5);
        $this->receiveOrder($po, [4]);
        $this->receiveOrder($po, [3]);
        $this->approveBill($this->writeBill($po));
        $out['6'] = ['bill' => $this->m($p), 'sold' => $this->end($p, 7)];

        // ٧ — لا بابَ لمرتجع المورّد: أقربُ ما يوجد إلغاءُ السند بعد الاستلام؛ البضاعةُ تبقى على الرفّ
        $p = $mk(true, '7');
        $po = $this->placeOrder([[$p, 10, 10.0]], taxRate: 0);
        $this->receiveOrder($po);
        $inv = $this->approveBill($this->writeBill($po));
        $this->cancelBill($inv);
        $out['7'] = ['cancelled' => $this->m($p)];

        return $out;
    }

    /** القيمُ المقيسةُ يومَ كُتب الاختبار (ر.ع؛ مدين موجب ودائن سالب) — لا حكمَ فيها */
    private const MEASURED = [
        '1a' => [
            'bill' => ['inv' => 105, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 5, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '1a-reg' => [
            'bill' => ['inv' => 100, 'tax_in' => 5, 'payable' => -105, 'grni' => 0, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 0, 'tax_in' => 5, 'payable' => -105, 'grni' => 0, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '1b' => [
            'bill' => ['inv' => 105, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 0, 'card' => 8, 'qty' => 10],
            'sold' => ['inv' => 25, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 80, 'card' => 8, 'qty' => 0, 'dash' => 120, 'ledger' => 120],
        ],
        '2a' => [
            'bill' => ['inv' => 105, 'tax_in' => 5, 'payable' => -105, 'grni' => -5, 'cogs' => 0, 'card' => 10.5, 'qty' => 10],
            'sold' => ['inv' => 0, 'tax_in' => 5, 'payable' => -105, 'grni' => -5, 'cogs' => 105, 'card' => 10.5, 'qty' => 0, 'dash' => 95, 'ledger' => 95],
        ],
        '2b' => [
            'bill' => ['inv' => 105, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 5, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '3-unreg' => [
            'bill' => ['inv' => 104.8, 'tax_in' => 0, 'payable' => -100.8, 'grni' => -4, 'cogs' => 0, 'card' => 10.48, 'qty' => 10],
            'sold' => ['inv' => 0, 'tax_in' => 0, 'payable' => -100.8, 'grni' => -4, 'cogs' => 104.8, 'card' => 10.48, 'qty' => 0, 'dash' => 95.2, 'ledger' => 95.2],
        ],
        '3-reg' => [
            'bill' => ['inv' => 100, 'tax_in' => 4.8, 'payable' => -100.8, 'grni' => -4, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 0, 'tax_in' => 4.8, 'payable' => -100.8, 'grni' => -4, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '4-less' => [
            'bill' => ['inv' => 100, 'tax_in' => 0, 'payable' => -90, 'grni' => -10, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 0, 'tax_in' => 0, 'payable' => -90, 'grni' => -10, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '4-more' => [
            'bill' => ['inv' => 120, 'tax_in' => 0, 'payable' => -120, 'grni' => 0, 'cogs' => 0, 'card' => 10, 'qty' => 10],
            'sold' => ['inv' => 20, 'tax_in' => 0, 'payable' => -120, 'grni' => 0, 'cogs' => 100, 'card' => 10, 'qty' => 0, 'dash' => 100, 'ledger' => 100],
        ],
        '5' => [
            'bill' => ['inv' => 105, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 0, 'card' => 10.3, 'qty' => 10],
            'sold' => ['inv' => 2, 'tax_in' => 0, 'payable' => -105, 'grni' => 0, 'cogs' => 103, 'card' => 10.3, 'qty' => 0, 'dash' => 97, 'ledger' => 97],
        ],
        '6' => [
            // فروقُ التقريب (5910): المخزونُ بالقيمة الحاملة 10.850 × 7 والفرقُ 0.002 دائنٌ على حسابه ⇒ لا بقايا بعد البيع، والربحُ +0.002
            'bill' => ['inv' => 75.95, 'tax_in' => 0, 'payable' => -75.948, 'grni' => 0, 'cogs' => 0, 'card' => 10.85, 'qty' => 7],
            'sold' => ['inv' => 0, 'tax_in' => 0, 'payable' => -75.948, 'grni' => 0, 'cogs' => 75.95, 'card' => 10.85, 'qty' => 0, 'dash' => 64.052, 'ledger' => 64.052],
        ],
        '7' => [
            'cancelled' => ['inv' => 100, 'tax_in' => 0, 'payable' => 0, 'grni' => -100, 'cogs' => 0, 'card' => 10, 'qty' => 10],
        ],
    ];

    public function test_the_open_cases_behave_today_exactly_as_the_document_says(): void
    {
        foreach ($this->scenarios() as $case => $steps) {
            foreach ($steps as $step => $actual) {
                $this->same(self::MEASURED[$case][$step], $actual, "$case/$step");
            }
        }
    }
}
