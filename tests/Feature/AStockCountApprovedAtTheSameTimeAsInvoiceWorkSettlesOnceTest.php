<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use App\Support\StockCounts;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * اعتمادُ جردٍ وإصدارُ فاتورةٍ وإلغاؤها وإعفاءُ فواتير قديمةٍ على تغطيةٍ واحدة — في عمليّاتٍ حقيقيّة باتّصالاتٍ منفصلة.
 * المطلوب: لا جمود (40P01)، ولا خصمَ مزدوج، ولا إعفاءَ فوق التغطية، والدفترُ متوازن.
 */
class AStockCountApprovedAtTheSameTimeAsInvoiceWorkSettlesOnceTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $company;

    private Product $vase;

    private const ISSUE = 'try { App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), $ids["owner"]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    private const CANCEL = 'try { App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), "تزامن", $ids["owner"]); return "cancelled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    private const APPROVE = 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); try { App\Support\StockCounts::approve(App\Models\User::findOrFail($ids["owner"]), App\Models\StockCount::findOrFail($ids["count"]), "سالم"); return "approved"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    private const EXEMPT = 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); $inv = App\Models\CustomerInvoice::findOrFail($ids["invoices"][$hand]); try { App\Support\CustomerInvoices::issue($inv, $ids["owner"], ["note" => "خرجت قبل الجرد", "exempt" => [$inv->items()->first()->id => 6]]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    private const EXEMPT_THREE = 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); $inv = App\Models\CustomerInvoice::findOrFail($ids["invoices"][$hand]); try { App\Support\CustomerInvoices::issue($inv, $ids["owner"], ["note" => "خرجت قبل الجرد", "exempt" => [$inv->items()->first()->id => 3]]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الجرد', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@conc-count.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->actingAs($this->owner);
        $this->policyOn((int) $this->shop->id, InvoiceStock::KEY, false);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function draft(int $qty): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->company, [], [
            ['product_id' => $this->vase->id, 'description' => 'مزهريّة', 'quantity' => $qty, 'unit_price' => 10],
        ], $this->owner->id);
    }

    private function shelf(): int
    {
        return (int) DB::table('products')->where('id', $this->vase->id)->value('quantity');
    }

    private function assertBooksBalanced(): void
    {
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->count(), 'قيدٌ غير متوازن');
    }

    /** جردٌ معتمدٌ فاعلٌ بفرقٍ `$counted` ثمّ سياسةٌ مشغّلة */
    private function baseline(int $counted, string $reason = 'unrecorded_cost'): void
    {
        $count = StockCounts::start($this->owner, $this->branch->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => $counted, 'reason' => $reason]]);
        StockCounts::approve($this->owner, $count, 'سالم');
        AccountingPolicies::set($this->shop->id, InvoiceStock::KEY, true, $this->owner, true);
    }

    public function test_approving_a_count_and_issuing_or_cancelling_an_invoice_at_once_keep_every_unit(): void
    {
        $this->baseline(100, 'loss');
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            foreach (['issue' => self::ISSUE, 'cancel' => self::CANCEL] as $kind => $hand) {
                DB::table('products')->where('id', $this->vase->id)->update(['quantity' => 100]);
                DB::table('branch_stocks')->delete();
                DB::table('inventory_movements')->delete();
                DB::table('stock_adjustments')->delete();
                $invoice = $this->draft(3);
                if ($kind === 'cancel') {
                    CustomerInvoices::issue($invoice, $this->owner->id);   // خرجت 3 ⇒ 97
                }
                $count = StockCounts::start($this->owner, $this->branch->id);
                StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => $kind === 'cancel' ? 87 : 90, 'reason' => 'loss']]);
                $ids = ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'count' => $count->id];

                $outs = $this->raceInProcesses([self::APPROVE, $hand], $ids, [InvoiceStock::KEY], [0.0, $gap]);

                $this->assertNotContains('deadlock', $outs, "جمودٌ ($kind) في الجولة $round");
                // الإصدار: 100 − 10 (فرق الجرد) − 3. والإلغاء: العدّ 87 عن دفتر 97 ⇒ −10 ثمّ تعود الثلاث = 90
                $this->assertSame($kind === 'issue' ? 87 : 90, $this->shelf(), "خسرنا وحدةً أو كرّرناها ($kind) في الجولة $round");
                $this->assertBooksBalanced();
                DB::table('stock_counts')->where('id', $count->id)->update(['status' => 'void']);
            }
        }
    }

    public function test_two_old_drafts_racing_for_the_same_coverage_exempt_only_what_the_count_covered(): void
    {
        $a = $this->draft(6);
        $b = $this->draft(6);
        DB::table('customer_invoices')->whereIn('id', [$a->id, $b->id])->update(['created_at' => now()->subHour()]);
        $this->baseline(94);   // نقص 6 يغطّي ستًّا
        $ids = ['invoices' => [$a->id, $b->id], 'owner' => $this->owner->id];

        $outs = $this->raceInProcesses([self::EXEMPT, self::EXEMPT], $ids, [InvoiceStock::KEY]);

        $this->assertNotContains('deadlock', $outs);
        $this->assertSame(['issued', 'refused'], collect($outs)->sort()->values()->all(), 'واحدةٌ تُعفى والأخرى تُرفض');
        $this->assertSame(6, (int) DB::table('stock_count_lines')->value('exempted_qty'));
        $this->assertSame(1, DB::table('customer_invoice_stock_exemptions')->count());
        $this->assertSame(94, $this->shelf(), 'لا خصمَ إضافيّ');
        $this->assertBooksBalanced();
    }

    public function test_two_approvals_of_one_count_apply_its_difference_once(): void
    {
        $count = StockCounts::start($this->owner, $this->branch->id);
        StockCounts::saveLines($this->owner, $count, [$this->vase->id => ['counted' => 90, 'reason' => 'damage']]);
        $outs = $this->raceInProcesses([self::APPROVE, self::APPROVE], ['owner' => $this->owner->id, 'count' => $count->id], [InvoiceStock::KEY]);
        $this->assertNotContains('deadlock', $outs);
        $this->assertSame(['approved', 'refused'], collect($outs)->sort()->values()->all());
        $this->assertSame(90, $this->shelf());
        $this->assertSame(1, DB::table('stock_adjustments')->count());
        $this->assertBooksBalanced();
    }

    public function test_partial_exemptions_of_two_invoices_and_a_repeated_one_at_once_use_the_coverage_exactly_once(): void
    {
        $a = $this->draft(3);
        $b = $this->draft(3);
        DB::table('customer_invoices')->whereIn('id', [$a->id, $b->id])->update(['created_at' => now()->subHour()]);
        $this->baseline(94);   // نقص 6: 3 للأولى و3 للثانية
        $ids = ['invoices' => [$a->id, $b->id, $a->id], 'owner' => $this->owner->id];

        $outs = $this->raceInProcesses([self::EXEMPT_THREE, self::EXEMPT_THREE, self::EXEMPT_THREE], $ids, [InvoiceStock::KEY]);

        $this->assertNotContains('deadlock', $outs);
        $this->assertSame(['issued', 'issued', 'issued'], $outs);
        $this->assertSame(6, (int) DB::table('stock_count_lines')->value('exempted_qty'), 'لا يُستهلك أكثرُ من التغطية ولا أقلّ');
        $this->assertSame(2, DB::table('customer_invoice_stock_exemptions')->count(), 'إعفاءٌ لكلّ فاتورةٍ مرّةً واحدة');
        $this->assertSame(94, $this->shelf(), 'لا خصمَ للكمّيّة المعفاة');
        $this->assertSame(0, DB::table('inventory_movements')->where('source_type', InvoiceStock::SOURCE)->count());
        $this->assertBooksBalanced();
    }
}
