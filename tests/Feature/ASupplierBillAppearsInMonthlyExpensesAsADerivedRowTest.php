<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\SupplierInvoice;
use App\Support\ExpenseTotals;
use App\Support\Ledger;
use App\Support\ListFilters;
use App\Support\Profitability;
use App\Support\SupplierBillMode;
use App\Support\SupplierBillRows;
use App\Models\PurchaseOrder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\StockPurchaseScenario;
use Tests\TestCase;

/**
 * «المصروفات الشهرية» لمتجرٍ اختار طريقةَ سندات الموردين: كلُّ سندٍ معتمَدٍ يظهر **تلقائيًّا صفًّا مشتقًّا** — لا `Expense` ولا قيدَ
 * تكلفةٍ ثانٍ — بطبيعته وحالته وفرعه وحسابه ومدفوعه ومتبقّيه، ومجاميعُ الشهر **مفصولةٌ بالطبيعة** من مصدرٍ واحد (`ExpenseTotals`)
 * للشاشة والملفّ وPDF: ما يدخل الربح (تشغيليّة ومباشرة) وما لا يدخله حتى البيع (مخزونيّة).
 */
class ASupplierBillAppearsInMonthlyExpensesAsADerivedRowTest extends TestCase
{
    use RefreshDatabase, StockPurchaseScenario;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function bill(array $over = [], bool $approve = true): SupplierInvoice
    {
        $this->post(route('admin.purchases.invoices.store'), $over + [
            'supplier_id' => $this->supplier->id, 'supplier_ref' => 'D-'.random_int(1000, 999999),
            'issued_at' => '2027-02-05', 'subtotal' => 100, 'tax' => 0, 'purchase_nature' => 'direct_nonstock',
        ])->assertSessionHasNoErrors();
        $i = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();

        if ($approve) {
            $this->post(route('admin.purchases.invoices.approve', $i->id))->assertSessionHasNoErrors();
            $i = $i->fresh();
        }

        return $i;
    }

    /** سندٌ مخزونيٌّ ببند: يُنشأ ويُستلم ويُعتمد من أبوابه */
    private function stockBill(float $cost, int $qty = 10, string $issued = '2027-02-06'): SupplierInvoice
    {
        $p = $this->makeProduct(true, cost: 0, qty: 0, name: 'سلعة'.random_int(1, 99999));
        $this->post(route('admin.purchases.invoices.stock.store'), [
            'supplier_id' => $this->supplier->id, 'branch_id' => $this->branch->id,
            'supplier_ref' => 'S-'.random_int(1000, 999999), 'issued_at' => $issued, 'tax_rate' => 0,
            'items' => [['product_id' => $p->id, 'quantity' => $qty, 'cost' => $cost]],
        ])->assertSessionHasNoErrors();
        $inv = SupplierInvoice::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $this->receiveOrder(PurchaseOrder::findOrFail($inv->purchase_order_id));
        $this->post(route('admin.purchases.invoices.approve', $inv->id))->assertSessionHasNoErrors();

        return $inv->fresh();
    }

    private function pay(SupplierInvoice $i, float $amount, string $from = 'cash'): void
    {
        $this->post(route('admin.purchases.invoices.pay', $i->id), [
            'amount' => $amount, 'paid_at' => '2027-02-10', 'from' => $from, 'request_key' => 'k'.random_int(1, 9999999),
        ])->assertSessionHasNoErrors();
    }

    /** @return array<string, mixed> */
    private function props(array $query = ['month' => '2027-02']): array
    {
        $props = [];
        $this->get(route('admin.expenses.index', $query))->assertOk()->assertInertia(function (Assert $page) use (&$props) {
            $props = $page->toArray()['props'];
        });

        return $props;
    }

    private function net(): float
    {
        return Profitability::summary($this->shop->id, Carbon::parse('2027-02-01'), Carbon::parse('2027-03-01'))['net_profit'];
    }

    private function ledgerNet(): float
    {
        return round(Ledger::netRevenue($this->shop->id) - Ledger::operatingExpenses($this->shop->id), 3);
    }

    public function test_every_nature_shows_as_a_derived_row_and_the_totals_split_by_nature(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $op = $this->bill(['purchase_nature' => 'operating', 'expense_type' => 'كهرباء وماء', 'subtotal' => 100]);
        $dir = $this->bill(['subtotal' => 40]);
        $stock = $this->stockBill(6, 10);
        $this->pay($op, 30);
        $this->pay($stock, 20);

        $before = [JournalEntry::count(), Expense::count()];
        $props = $this->props();

        // لا `Expense` ولا قيدٌ مكتوبٌ بالعرض
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame($before, [JournalEntry::count(), Expense::count()]);

        $sp = $props['supplierPurchases'];
        $this->assertSame('direct', $sp['mode']);
        $this->assertCount(3, $sp['rows']);
        $byRef = collect($sp['rows'])->keyBy('id');
        $this->assertSame('operating', $byRef[$op->id]['nature']);
        $this->assertTrue($byRef[$op->id]['enters_profit']);
        $this->assertSame('مدفوع جزئيًا', $byRef[$op->id]['state']);
        $this->assertSame(70.0, (float) $byRef[$op->id]['remaining']);
        $this->assertSame(30.0, (float) $byRef[$op->id]['paid']);
        $this->assertFalse($byRef[$stock->id]['enters_profit']);
        $this->assertSame('الرئيسي', $byRef[$stock->id]['branch']);
        $this->assertSame('الصندوق', $byRef[$stock->id]['account']);

        // مجاميعُ مفصولة: يدخل الربح 140 (مدفوع 30، متبقٍّ 110) — ولا يدخله 60 (مدفوع 20، متبقٍّ 40)
        $t = $sp['totals'];
        $this->assertEquals(['count' => 2, 'total' => 140.0, 'paid' => 30.0, 'outstanding' => 110.0], $t['profit']);
        $this->assertEquals(['count' => 1, 'total' => 60.0, 'paid' => 20.0, 'outstanding' => 40.0], $t['stock']);
        $this->assertSame(200.0, (float) $t['total']);
        $this->assertSame(3, $t['count']);

        // وبطاقاتُ الشهر تعدّ ما يدخل الربح وحدَه في «المدفوع» و«المستحقّ» — والمخزونيُّ خارجهما
        $this->assertSame(30.0, (float) $props['monthTotal']);
        $this->assertSame(110.0, (float) $props['monthUnpaid']);
        $this->assertSame(3, $props['monthCount']);

        // والربحُ مرّةً: لوحةُ الربح = قائمةُ الدخل = −140 (المخزونيُّ لا يصل الربح قبل البيع)
        $this->assertSame(-140.0, $this->net());
        $this->assertSame(-140.0, $this->ledgerNet());
    }

    public function test_paying_the_supplier_never_moves_profit_or_adds_a_row(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $op = $this->bill(['purchase_nature' => 'operating', 'expense_type' => 'كهرباء وماء', 'subtotal' => 100]);
        $net = $this->net();

        $this->pay($op, 100);

        $this->assertSame($net, $this->net());
        $this->assertSame($net, $this->ledgerNet());
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $props = $this->props();
        $this->assertCount(1, $props['supplierPurchases']['rows']);
        $this->assertSame('مدفوع بالكامل', $props['supplierPurchases']['rows'][0]['state']);
        $this->assertSame(100.0, (float) $props['monthTotal']);
        $this->assertSame(0.0, (float) $props['monthUnpaid']);
    }

    public function test_the_screen_the_file_and_the_pdf_read_one_source(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $this->bill(['purchase_nature' => 'operating', 'expense_type' => 'كهرباء وماء', 'subtotal' => 100]);
        $this->stockBill(6, 10);
        $props = $this->props();
        $period = ListFilters::expensePeriod(Request::create('/', 'GET', ['month' => '2027-02']));
        $totals = ExpenseTotals::of($this->shop->id, $period, $this->owner);

        $this->assertSame((float) $props['monthTotal'], (float) $totals['paid']);
        $this->assertSame((float) $props['monthUnpaid'], (float) $totals['unpaid']);

        foreach (['ar', 'en'] as $locale) {
            app()->setLocale($locale);
            $res = $this->withSession(['locale' => $locale])->get($this->exportRoute('admin.expenses.xlsx', ['month' => '2027-02']))->assertOk();
            $path = tempnam(sys_get_temp_dir(), 'xlsx');
            file_put_contents($path, $res->streamedContent());
            $rows = \PhpOffice\PhpSpreadsheet\IOFactory::load($path)->getActiveSheet()->toArray(null, false, false);
            @unlink($path);
            $flat = json_encode($rows, JSON_UNESCAPED_UNICODE);

            // الأعمدةُ الجديدة بلغة القارئ، ومجاميعُ الفصل بالطبيعة، وأرقامُ الصفوف
            foreach (['طبيعة الشراء', 'حالة السند', 'الحساب المالي', 'المتبقي'] as $ar) {
                $this->assertStringContainsString(__($ar), $flat, "$locale: $ar");
            }
            $this->assertStringContainsString(__('مشتريات مخزونية (لا تدخل الربح حتى البيع): الإجمالي'), $flat);
            $this->assertStringContainsString(__('مشتريات تدخل الربح (تشغيلية ومباشرة): المتبقي'), $flat);
            $this->assertStringContainsString(__('مصروفات تشغيلية'), $flat);
            $this->assertStringContainsString(__('مشتريات مخزونية'), $flat);
            if ($locale === 'en') {
                $this->assertStringNotContainsString('طبيعة الشراء', $flat, 'الإنجليزيّةُ بلا عنوانٍ عربيّ');
            }

            $line = function (string $label) use ($rows): ?float {
                foreach ($rows as $row) {
                    foreach ($row as $i => $cell) {
                        if (is_string($cell) && str_starts_with($cell, $label)) {
                            return (float) $row[$i + 1];
                        }
                    }
                }

                return null;
            };
            $this->assertSame(100.0, $line(__('مشتريات تدخل الربح (تشغيلية ومباشرة): المتبقي')), $locale);
            $this->assertSame(60.0, $line(__('مشتريات مخزونية (لا تدخل الربح حتى البيع): الإجمالي')), $locale);
            $this->assertSame((float) $props['monthTotal'], $line(__('إجمالي المدفوع في الفترة (يدخل الربح)')), $locale);
            $this->assertSame((float) $props['monthUnpaid'], $line(__('إجمالي المستحق في الفترة (يدخل الربح)')), $locale);

            // وصفوفُ السندات في الملف: ثلاثةُ أعمدةٍ مالية بثلاث منازل
            $billRows = array_values(array_filter($rows, fn ($r) => in_array(__('مشتريات الموردين'), $r, true)));
            $this->assertCount(2, $billRows, $locale);
        }
        app()->setLocale('ar');

        $pdf = null;
        $pdfRows = null;
        \Illuminate\Support\Facades\View::composer('pdf.expenses-report', function ($view) use (&$pdf, &$pdfRows) {
            $pdf = $view->getData()['periodTotals'];
            $pdfRows = $view->getData()['supplierRows'];
        });
        $this->get($this->exportRoute('admin.expenses.exportPdf', ['month' => '2027-02']))->assertOk();
        $this->assertSame(ExpenseTotals::exportLines($totals), $pdf);
        $this->assertCount(2, $pdfRows);
        $this->assertEquals(SupplierBillRows::exportRows($this->shop->id, $period)->all(), $pdfRows);
    }

    public function test_totals_equal_the_sum_of_their_three_decimal_rows_with_indivisible_amounts(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $bills = [];
        foreach ([33.333, 0.001, 10.007, 7.777, 0.5] as $n => $amount) {
            $bills[] = $this->bill(['subtotal' => $amount, 'purchase_nature' => $n % 2 ? 'operating' : 'direct_nonstock', 'expense_type' => 'كهرباء وماء']);
        }
        $this->pay($bills[0], 11.111);
        $this->pay($bills[2], 0.007);
        $this->pay($bills[4], 0.5);

        $sp = $this->props()['supplierPurchases'];
        $rows = collect($sp['rows']);
        $t = $sp['totals'];

        $this->assertEquals(round($rows->sum('total'), 3), $t['total']);
        $this->assertEquals(round($rows->sum('paid'), 3), $t['paid']);
        $this->assertEquals(round($rows->sum('remaining'), 3), $t['outstanding']);
        $this->assertEquals(round($t['profit']['total'] + $t['stock']['total'], 3), $t['total']);
        $this->assertEquals(round($t['total'] - $t['paid'], 3), $t['outstanding'], 'متبقّي الكلّ = إجماليّه − مدفوعه');
        // ولا كسرَ أدقَّ من ثلاث منازل في أيّ رقم
        foreach (['total', 'paid', 'outstanding'] as $k) {
            $this->assertEquals(round($t[$k], 3), $t[$k]);
        }
        $cards = $this->props();
        $this->assertEquals(round($t['profit']['paid'], 3), (float) $cards['monthTotal']);
        $this->assertEquals(round($t['profit']['outstanding'], 3), (float) $cards['monthUnpaid']);
    }

    public function test_a_row_belongs_to_the_month_of_its_date_and_the_default_month_turns_at_midnight_in_muscat(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        $dec = $this->bill(['issued_at' => '2027-01-31', 'subtotal' => 10]);
        $feb = $this->bill(['issued_at' => '2027-02-01', 'subtotal' => 20]);

        $this->assertSame([$dec->id], array_column($this->props(['month' => '2027-01'])['supplierPurchases']['rows'], 'id'));
        $this->assertSame([$feb->id], array_column($this->props(['month' => '2027-02'])['supplierPurchases']['rows'], 'id'));

        // 20:30 UTC يوم 31 كانون الثاني = 00:30 بمسقط من 1 شباط — الشهرُ المعروض افتراضيًّا شباط
        Carbon::setTestNow(Carbon::parse('2027-01-31 20:30:00', 'UTC'));
        $this->assertSame('2027-02', $this->props([])['month']);
        $this->assertSame([$feb->id], array_column($this->props([])['supplierPurchases']['rows'], 'id'));
        // و19:59 UTC ما زالت 31 كانون الثاني بمسقط
        Carbon::setTestNow(Carbon::parse('2027-01-31 19:59:00', 'UTC'));
        $this->assertSame('2027-01', $this->props([])['month']);
    }

    public function test_a_monthly_shop_sees_settlement_groups_and_the_previous_months_settlement_link(): void
    {
        $this->openShop(false, SupplierBillMode::MONTHLY);
        $a = $this->bill(['issued_at' => '2027-01-10', 'subtotal' => 100]);
        $b = $this->bill(['issued_at' => '2027-01-20', 'subtotal' => 50, 'purchase_nature' => 'operating', 'expense_type' => 'صيانة']);

        // شباط: تسويةُ كانون الثاني جاهزةٌ للاعتماد — رابطُها ظاهرٌ في أعلى المصروفات ولو كان الشهرُ المعروض شباط
        $feb = $this->props(['month' => '2027-02']);
        $this->assertSame([], $feb['supplierPurchases']['rows']);
        $banner = $feb['supplierPurchases']['banner'];
        $this->assertSame('2027-01', $banner['month']);
        $this->assertTrue($banner['needs_approval']);
        $this->assertSame(150.0, (float) $banner['due']);
        $this->assertSame(route('admin.purchases.settlements.show', $banner['id']), $banner['url']);

        // وفي كانون الثاني: صفّا السندين تحت تسويةٍ واحدة بمجاميعها
        $jan = $this->props(['month' => '2027-01'])['supplierPurchases'];
        $this->assertCount(1, $jan['settlements']);
        $this->assertSame($banner['id'], $jan['settlements'][0]['id']);
        $this->assertSame(150.0, (float) $jan['settlements'][0]['total']);
        $this->assertSame([$jan['settlements'][0]['id']], array_values(array_unique(array_column(array_column($jan['rows'], 'settlement'), 'id'))));
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());

        // فإذا اعتُمدت وسُدّد بعضُها تغيّر المدفوع والمتبقّي في الصفّ والتسوية معًا — بلا صفٍّ جديد
        $this->post(route('admin.purchases.settlements.approve', $banner['id']))->assertSessionHasNoErrors();
        $this->post(route('admin.purchases.settlements.pay', $banner['id']), [
            'amount' => 60, 'from' => 'cash', 'request_key' => 'kk1', 'paid_at' => '2027-02-10',
        ])->assertSessionHasNoErrors();
        $jan = $this->props(['month' => '2027-01'])['supplierPurchases'];
        $this->assertSame(60.0, (float) $jan['settlements'][0]['paid']);
        $this->assertSame(90.0, (float) $jan['settlements'][0]['due']);
        $this->assertSame(60.0, (float) $jan['totals']['paid']);
        $this->assertSame(0, Expense::where('business_id', $this->shop->id)->count());
        $this->assertSame($a->fresh()->paid + $b->fresh()->paid, 60.0);
    }

    public function test_an_unchosen_shop_gets_the_page_it_always_had(): void
    {
        $this->openShop(false);
        Expense::create(['business_id' => $this->shop->id, 'type' => 'إيجار', 'amount' => 25, 'method' => 'نقدي', 'status' => Expense::PAID, 'spent_at' => '2027-02-03']);
        $props = $this->props();

        foreach (['supplierPurchases', 'overlapSuspects'] as $key) {
            $this->assertArrayNotHasKey($key, $props);
        }
        $this->assertSame(25.0, (float) $props['monthTotal']);
        $t = ExpenseTotals::of($this->shop->id, ListFilters::expensePeriod(Request::create('/', 'GET', ['month' => '2027-02'])), $this->owner);
        $this->assertNull($t['purchases']);
        $labels = array_column(ExpenseTotals::exportLines($t), 0);
        $this->assertNotEmpty(array_filter($labels, fn ($l) => str_starts_with($l, 'إجمالي المدفوع في الفترة')));
        $this->assertEmpty(array_filter($labels, fn ($l) => str_contains($l, 'يدخل الربح') || str_contains($l, 'مخزونية')), 'غير المختار بلا فصلٍ بالطبيعة');
    }

    public function test_the_screen_says_so_when_it_cuts_the_rows_but_the_totals_still_cover_every_bill(): void
    {
        $this->openShop(false, SupplierBillMode::DIRECT);
        config(['storefront.supplier_bill_expense_rows' => 3]);
        foreach ([10, 20, 30, 40, 50] as $n => $amount) {
            $this->bill(['subtotal' => $amount, 'issued_at' => '2027-02-0'.($n + 1)]);
        }

        $sp = $this->props()['supplierPurchases'];
        $this->assertCount(3, $sp['rows']);
        $this->assertSame(['shown' => 3, 'total' => 5], $sp['truncated']);
        // المجاميعُ لكلّ السندات لا للصفوف المعروضة
        $this->assertSame(5, $sp['totals']['count']);
        $this->assertEquals(150.0, $sp['totals']['total']);
        $this->assertEquals(30.0 + 40 + 50, collect($sp['rows'])->sum('total'), 'الصفوفُ الأحدثُ');

        // وبلا اقتطاعٍ لا تحذير
        config(['storefront.supplier_bill_expense_rows' => 500]);
        $this->assertNull($this->props()['supplierPurchases']['truncated']);
    }
}
