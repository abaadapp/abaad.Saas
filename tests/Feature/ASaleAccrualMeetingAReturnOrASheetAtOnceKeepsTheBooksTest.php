<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\BoutiquePartialReturns;
use App\Support\BoutiqueReturns;
use App\Support\Boutiques;
use App\Support\BoutiqueSaleAccrual;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_sale_accrual` مشغّلةً (في الاختبار وحده) — بيعٌ آجلٌ 10.000 لوكيلٍ عمولتُه 20٪ (حصّتُه 8.000 في 4190 / 2160 يومَ البيع) —
 * تسابقه عمليّتان حقيقيّتان باتّصالين منفصلين من حاجزٍ زمنيّ واحد:
 *
 *   ١. تصحيحُ كمّيّة بند الطلب (يعكس القيدَ ويُعيد قيدَه بما يصير إليه) ومعه إرجاعٌ بالبنود لفاتورة الطلب.
 *   ٢. إصدارُ ورقة التسوية ومعها إرجاعٌ بالبنود لفاتورة الطلب.
 *
 * بأيّ ترتيبٍ انتهى: الدفترُ متوازن، و4190 يقابل 2160 تمامًا (لا −8.000 إيرادًا يتيمًا)، وقيدُ يوم البيع الحيّ لا يزيد على واحدٍ للبند،
 * ولا خطأَ خادمٍ ولا جمودَ (40P01). وعلى PostgreSQL وحدها.
 */
class ASaleAccrualMeetingAReturnOrASheetAtOnceKeepsTheBooksTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $main;

    private Boutique $agent;

    private Product $ten;

    private Customer $company;

    private const POLICIES = [BoutiqueSwitches::INVOICE_DUES, BoutiqueSwitches::SALE_ACCRUAL, InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY, BoutiquePartialReturns::NETTING];

    /** إرجاعٌ بالبنود لفاتورة الطلب من الباب الحقيقيّ */
    private const RETURN = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['basis' => 'return', 'reason' => 'عادت', 'token' => uniqid('ret', true), 'lines' => [['key' => $ids['key'], 'quantity' => $ids['qty'], 'pieces' => [['due' => null, 'back' => $ids['qty']]]]]]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return 'return '.$response->getStatusCode();
PHP;

    private const SETTLE = 'try { $s = App\Support\Boutiques::settle(App\Models\Business::findOrFail($ids["shop"]), App\Models\Boutique::findOrFail($ids["boutique"]), $ids["period"]); return "settled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused: ".$e->getMessage(); }';

    private const CORRECT = 'auth()->setUser(App\Models\User::findOrFail($ids["owner"])); try { $o = App\Models\Order::findOrFail($ids["order"]); App\Support\OrderCorrection::setQuantity($o, App\Models\OrderItem::where("order_id", $o->id)->firstOrFail(), 1, "عاد واحد", "refunded", "نقدي"); return "corrected"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "refused: ".$e->getMessage(); }';

    protected function boutiquesStartUnclassified(): bool
    {
        return true;
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الحساب الواحد', 'type' => 'محل ورد', 'status' => 'نشط', 'boutiques_enabled' => true, 'order_notes_and_edits_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->main = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'acc@conc.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->agent = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true,
            'contract_ref' => 'ع 7', 'accrual_q1' => 'yes', 'accrual_q2' => 'yes', 'accrual_q3' => 'yes', 'accrual_q4' => 'yes', 'accrual_q5' => 'yes', 'accrual_q6' => 'yes',
            'returns_terms' => BoutiqueReturns::TERMS_ALL, 'returns_terms_ref' => 'ع 1']);
        $this->ten = Product::create(['business_id' => $this->shop->id, 'name' => 'صنف عشرة', 'price' => 10, 'cost' => 0, 'quantity' => 100, 'alert_qty' => 1, 'active' => true, 'published' => true, 'boutique_id' => $this->agent->id]);
        BranchStock::create(['business_id' => $this->shop->id, 'branch_id' => $this->main->id, 'product_id' => $this->ten->id, 'quantity' => 50]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        foreach (self::POLICIES as $key) {
            $this->enable((int) $this->shop->id, $key);
        }
    }

    private function enable(int $businessId, string $key): void
    {
        AccountingPolicies::fake(array_map(fn (array $e) => ['available' => true] + $e, AccountingPolicies::REGISTRY));
        DB::table('settings')->where('business_id', $businessId)->where('key', AccountingPolicies::PREFIX.$key)->delete();
        DB::table('settings')->insert(['business_id' => $businessId, 'key' => AccountingPolicies::PREFIX.$key,
            'value' => now()->subMinute()->startOfSecond()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]);
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    /** بيعٌ آجلٌ لشركة، وفاتورتُه صادرة */
    private function sold(int $qty): array
    {
        $this->withSession(['current_branch' => $this->main->id])->postJson('/pos/checkout', [
            'items' => [['id' => $this->ten->id, 'name' => 'صنف عشرة', 'qty' => $qty, 'price' => 10.0]],
            'payment_method' => 'نقدي', 'credit' => true, 'paid_now' => 0, 'customer_id' => $this->company->id, 'client_uuid' => uniqid('s', true),
        ])->assertOk();
        $order = Order::where('business_id', $this->shop->id)->latest('id')->firstOrFail();
        $invoice = CustomerInvoices::issue(CustomerInvoices::fromOrder($order, [], $this->owner->id), $this->owner->id)->fresh();

        return [$order, $invoice];
    }

    private function ids(Order $order, CustomerInvoice $invoice, int $qty): array
    {
        return ['owner' => $this->owner->id, 'branch' => $this->main->id, 'order' => $order->id, 'invoice' => $invoice->id, 'qty' => $qty,
            'key' => (string) collect(CustomerInvoiceEdits::state($invoice)['lines'])->first()['key'],
            'shop' => $this->shop->id, 'boutique' => $this->agent->id, 'period' => now()->format('Y-m')];
    }

    private function net(string $code): float
    {
        foreach (Ledger::trialBalance($this->shop->id)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    private function assertBooksBalanced(string $why): void
    {
        $this->assertTrue(Ledger::trialBalance((int) $this->shop->id)['balanced'], 'ميزانُ المراجعة مختلّ — '.$why);
        $bad = DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count();
        $this->assertSame(0, $bad, 'قيدٌ غير متوازن — '.$why);
    }

    private function live(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueSaleAccrual::SOURCE)->whereNull('reverses_id')->whereNull('reversed_at')->count();
    }

    public function test_a_quantity_correction_and_a_return_by_lines_of_one_order_at_once_leave_one_live_accrual_that_matches_its_payable(): void
    {
        foreach ([0.0, 0.004, 0.012] as $round => $gap) {
            [$order, $invoice] = $this->sold(2);
            $this->assertSame(1, $this->live() - $round, 'بيعُ الجولة قيّد حصّتَه مرّةً');
            $outs = $this->raceInProcesses([self::CORRECT, self::RETURN], $this->ids($order, $invoice, 1), self::POLICIES, [0.0, $gap]);

            $this->assertNotContains('deadlock', $outs, 'جولة '.$round);
            foreach ($outs as $o) {
                $this->assertDoesNotMatchRegularExpression('/ 5\d\d$|Error|Exception/', $o, 'جولة '.$round.': '.json_encode($outs));
            }
            // الحصّةُ في 4190 تقابل 2160 تمامًا بأيّ ترتيب
            $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('2160'), 0.0005, 'جولة '.$round.' '.json_encode($outs));
            $this->assertLessThanOrEqual($round + 1, $this->live(), 'قيدُ يوم بيعٍ حيٌّ زائد — جولة '.$round);
            $this->assertBooksBalanced('جولة '.$round);
        }
    }

    /** @return array<string, array{0: float, 1: float}> */
    public static function gaps(): array
    {
        // [تأخيرُ الورقة، تأخيرُ الإرجاع] بالثواني — كلٌّ بعد الحاجز نفسِه
        return ['معًا' => [0.0, 0.0], 'الإرجاعُ بعد 4 مللي' => [0.0, 0.004], 'الإرجاعُ بعد 12 مللي' => [0.0, 0.012], 'الورقةُ بعد 4 مللي' => [0.004, 0.0], 'الورقةُ بعد 12 مللي' => [0.012, 0.0], 'الورقةُ بعد 30 مللي' => [0.030, 0.0]];
    }

    #[DataProvider('gaps')]
    public function test_a_settlement_sheet_and_a_full_return_by_lines_at_once_leave_no_orphan_revenue_or_payable(float $settleGap, float $returnGap): void
    {
        [$order, $invoice] = $this->sold(1);
        $this->assertSame([8.0, -8.0, -10.0], [$this->net('4190'), $this->net('2160'), $this->net('4100')]);

        $outs = $this->raceInProcesses([self::SETTLE, self::RETURN], $this->ids($order, $invoice, 1), self::POLICIES, [$settleGap, $returnGap]);

        $notes = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count();
        $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->count();
        $state = json_encode(['outs' => $outs, 'notes' => $notes, 'sheet' => $sheet, '4190' => $this->net('4190'), '2160' => $this->net('2160'), '4100' => $this->net('4100'), '4900' => $this->net('4900'), '5900' => $this->net('5900')]);
        $this->assertNotContains('deadlock', $outs, $state);
        $this->assertLessThanOrEqual(1, $notes, 'إشعارٌ واحد على الأكثر '.$state);
        $this->assertLessThanOrEqual(1, $sheet, 'ورقةٌ واحدة على الأكثر '.$state);
        // لا حصّةَ في 4190 بلا ما يقابلها في 2160 ما لم تُسدَّد الورقة — ولا إيرادَ يتيمًا (−8.000)
        $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('2160'), 0.0005, 'حصّةٌ بلا دَينها '.$state);
        // وورقةٌ رُدّت لأنّ المبيعات تغيّرت قبل لحظة (حارسُ الكشف القديم) تُصدَر ثانيةً فتستقرّ الأرقامُ كما لو جاءت بعد الإرجاع
        if ($sheet === 0) {
            $this->assertStringContainsString('refused', $outs[0], $state);
            Boutiques::settle($this->shop->fresh(), $this->agent->fresh(), now()->format('Y-m'));
            $sheet = BoutiqueSettlement::where('business_id', $this->shop->id)->count();
        }
        // الإرجاعُ كلُّه قبل الورقة وقد صدرت: لا يبقى دَينٌ ولا حصّةٌ ولا إيراد — صافي الإيراد (4100 + 4900) صفر لا −8.000
        if ($notes === 1) {
            $this->assertSame(1, $sheet, $state);
            $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('2160') + $this->net('5900') + $this->net('4100') + $this->net('4900'), 0.0005, 'إيرادٌ أو دَينٌ يتيم '.$state);
        }
        $this->assertBooksBalanced($state);
    }
}
