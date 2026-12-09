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
use App\Support\CustomerInvoices;
use App\Support\InvoiceStock;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * إصدارُ فاتورةٍ تُخرج بضاعتها من الرفّ (`invoice_stock`) تسابق — في عمليّتين حقيقيّتين باتّصالين منفصلين — إلغاءَها،
 * وبيعَ الصندوق للصنف نفسِه، وطلبَ إصدارٍ ثانيًا لها.
 *
 * لا محاكاةَ لنقطة إيداع: كلُّ يدٍ عمليّةُ PHP مستقلّة، تنطلقان من حاجزٍ زمنيّ واحد، ثمّ يُقرأ ما استقرّت عليه القاعدة.
 * والمطلوب: لا جمودَ (40P01) يصل إلى المستخدم، ولا حركةَ رفٍّ مكرّرة، ولا قيدَ تكلفةٍ مكرّرًا، والدفترُ متوازن.
 * والسياسةُ مشغّلةٌ في الاختبار وحده (`policyOn`) — وتُنظَّف القاعدةُ بعد كلّ اختبار.
 */
class AnInvoiceIssuedAtTheSameTimeAsOtherStockWorkSettlesOnceTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $company;

    private Product $vase;

    private const ISSUE = 'try { App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), $ids["owner"]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    private const CANCEL = 'try { App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), "تزامن", $ids["owner"]); return "cancelled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused"; }';

    /** بيعُ صندوقٍ بالباب الحقيقيّ (HTTP kernel) بمالكٍ وفرع */
    private const SALE = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids["owner"]));
app('session')->put('current_branch', $ids["branch"]);
$request = Illuminate\Http\Request::create('/pos/checkout', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['items' => [['id' => $ids["vase"], 'name' => 'مزهريّة', 'qty' => 2, 'price' => 10.0]], 'payment_method' => 'نقدي', 'client_uuid' => uniqid('conc', true)]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return "sale ".$response->getStatusCode();
PHP;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر التزامن', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'pay_credit', 'value' => '1']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'o@conc-stock.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 10, 'cost' => 4, 'quantity' => 100, 'alert_qty' => 0, 'active' => true, 'published' => true]);
        $this->policyOn((int) $this->shop->id, InvoiceStock::KEY);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function draft(int $qty = 3): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->company, [], [
            ['product_id' => $this->vase->id, 'description' => 'مزهريّة', 'quantity' => $qty, 'unit_price' => 10],
        ], $this->owner->id);
    }

    private function ids(CustomerInvoice $invoice): array
    {
        return ['invoice' => $invoice->id, 'owner' => $this->owner->id, 'branch' => $this->branch->id, 'vase' => $this->vase->id];
    }

    private function moves(CustomerInvoice $invoice, string $event): int
    {
        return DB::table('inventory_movements')->where('source_type', InvoiceStock::SOURCE)->where('source_id', $invoice->id)->where('source_event', $event)->count();
    }

    private function shelf(): float
    {
        return (float) DB::table('products')->where('id', $this->vase->id)->value('quantity');
    }

    /** كلُّ حسابٍ في الدفتر بمدينه ودائنه — والقيدُ الواحد متوازن */
    private function assertBooksBalanced(): void
    {
        $unbalanced = DB::table('journal_lines')->selectRaw('journal_entry_id, ROUND(SUM(debit) - SUM(credit), 3) AS d')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->count();
        $this->assertSame(0, $unbalanced, 'قيدٌ غير متوازن');
        $this->assertSame(0.0, (float) DB::table('journal_lines')->selectRaw('ROUND(SUM(debit) - SUM(credit), 3) AS d')->value('d'), 'الدفترُ كلُّه غيرُ متوازن');
    }

    private function entries(string $source): int
    {
        return DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', $source)->count();
    }

    /** @return array{0: int, 1: int} ما كُتب من قيود التكلفة، وما عُكس منها */
    private function costEntries(): array
    {
        $ids = DB::table('journal_entries')->where('business_id', $this->shop->id)->where('source', InvoiceStock::COST)->pluck('id');

        return [$ids->count(), DB::table('journal_entries')->whereIn('reverses_id', $ids)->count()];
    }

    public function test_issue_and_cancel_of_one_invoice_at_once_leave_the_shelf_and_books_consistent(): void
    {
        // ثلاثُ جولاتٍ بفرقٍ زمنيٍّ مختلف بين اليدين ليتداخلا بأكثر من ترتيب
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->draft();
            $outs = $this->raceInProcesses([self::ISSUE, self::CANCEL], $this->ids($invoice), [InvoiceStock::KEY], [0.0, $gap]);

            $this->assertNotContains('deadlock', $outs, 'جمودٌ وصل إلى المستخدم في الجولة '.$round);
            foreach ($outs as $o) {
                $this->assertContains($o, ['issued', 'cancelled', 'refused'], 'نتيجةٌ غير متوقّعة: '.$o);
            }
            $invoice = $invoice->fresh();
            $issued = $this->moves($invoice, InvoiceStock::ISSUE);
            $reversed = $this->moves($invoice, InvoiceStock::CANCEL);

            // إمّا خرجت ثمّ عادت، وإمّا لم تخرج أصلًا — لا خروجٌ بلا عودةٍ على ورقةٍ ملغاة، ولا عودةٌ بلا خروج
            $this->assertSame(CustomerInvoice::CANCELLED, $invoice->status, 'الإلغاءُ لا يضيع: '.json_encode($outs));
            $this->assertSame($issued, $reversed, "خروجٌ {$issued} وعودةٌ {$reversed}");
            $this->assertLessThanOrEqual(1, $issued, 'حركةٌ مكرّرة');
            $this->assertSame(100.0, $this->shelf(), 'الرفُّ يعود إلى ما كان — جولة '.$round);
        }

        [$written, $reversed] = $this->costEntries();
        $this->assertSame($written, $reversed, 'كلُّ قيد تكلفةٍ كُتب عُكس');
        $this->assertBooksBalanced();
        // ولا أثرَ ماليًّا صافيًا لورقاتٍ ملغاة كلِّها
        foreach (['cogs', 'inventory', 'ar', 'sales_revenue'] as $code) {
            $this->assertEqualsWithDelta(0.0, Ledger::balance($this->shop->id, $code), 0.0005, 'بقي أثرٌ في '.$code);
        }
    }

    public function test_issue_of_an_invoice_and_a_till_sale_of_the_same_product_at_once_take_both_from_the_shelf_with_one_cost_each(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->draft(3);
            $before = $this->shelf();
            $costsBefore = $this->entries(InvoiceStock::COST);
            $entriesBefore = DB::table('journal_entries')->where('business_id', $this->shop->id)->count();
            $outs = $this->raceInProcesses([self::ISSUE, self::SALE], $this->ids($invoice), [InvoiceStock::KEY], [0.0, $gap]);

            $this->assertSame(['issued', 'sale 200'], $outs, 'جولة '.$round);
            $this->assertSame($before - 3 - 2, $this->shelf(), 'الرفُّ = البداية − الاثنان');
            $this->assertSame(1, $this->moves($invoice->fresh(), InvoiceStock::ISSUE), 'حركةُ خروجٍ واحدةٌ للورقة');
            $this->assertSame($costsBefore + 1, $this->entries(InvoiceStock::COST), 'قيدُ تكلفةٍ واحدٌ للورقة');
            // قيدُ الورقة (إيراد) وقيدُ تكلفتها وقيدُ البيع بتكلفته — لا غير
            $this->assertSame($entriesBefore + 4, DB::table('journal_entries')->where('business_id', $this->shop->id)->count(), 'أربعةُ قيودٍ لا غير: إيرادُ الورقة وتكلفتُها، وإيرادُ البيع وتكلفتُه');
            $this->assertSame($round + 1, $this->entries('تكلفة مبيعات'), 'قيدُ تكلفةٍ واحدٌ للبيع');
        }
        $this->assertBooksBalanced();
    }

    public function test_the_same_issue_request_twice_at_once_takes_the_goods_and_books_the_cost_once(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            $invoice = $this->draft(3);
            $before = $this->shelf();
            $costsBefore = $this->entries(InvoiceStock::COST);
            $outs = $this->raceInProcesses([self::ISSUE, self::ISSUE], $this->ids($invoice), [InvoiceStock::KEY], [0.0, $gap]);

            $this->assertNotContains('deadlock', $outs);
            foreach ($outs as $o) {
                $this->assertContains($o, ['issued', 'refused'], 'جولة '.$round.': '.$o);
            }
            $this->assertContains('issued', $outs, 'يدٌ واحدةٌ على الأقلّ تصدرها');
            $this->assertSame(CustomerInvoice::ISSUED, $invoice->fresh()->status);
            $this->assertSame($before - 3, $this->shelf(), 'خرجت مرّةً واحدة');
            $this->assertSame(1, $this->moves($invoice->fresh(), InvoiceStock::ISSUE));
            $this->assertSame($costsBefore + 1, $this->entries(InvoiceStock::COST), 'قيدُ تكلفةٍ واحد');
            $this->assertSame(1, DB::table('journal_entries')->where('business_id', $this->shop->id)->where('sourceable_type', 'App\\Models\\CustomerInvoice')->where('sourceable_id', $invoice->id)->where('source', '<>', InvoiceStock::COST)->count(), 'قيدُ إيرادٍ واحد');
        }
        $this->assertBooksBalanced();
    }
}
