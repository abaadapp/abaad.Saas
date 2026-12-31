<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSettlement;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * `boutique_invoice_dues` مشغّلةً (في الاختبار وحده) — فاتورةُ 30.000 لوكيلٍ عمولتُه 20٪ (نصيبُ البوتيك 24.000: مدين 4190 / دائن 2160) —
 * تسابقها عمليّتان حقيقيّتان باتّصالين منفصلين من حاجزٍ زمنيّ واحد، بتأخيراتٍ مختلفة بين اليدين (0 / 4 / 12 مللي):
 *
 *   ١. إصدارُها مقابل إلغائها.
 *   ٢. إصدارُها مقابل إرجاعٍ بالبنود لها.
 *   ٣. إصدارُها وتحصيلُها مقابل ورقة التسوية التي تحملها.
 *   ٤. إلغاؤها مقابل ورقةٍ تحملها، وإرجاعٌ بالبنود لها مقابل ورقةٍ تحملها (قرارُ F9: ما بعد الورقة يُرفض — فالرفضُ نتيجةٌ مشروعة).
 *
 * بأيّ ترتيبٍ انتهى: ميزانُ المراجعة متوازن، و4190 + 5900 = 2160 دائنًا (لا إيرادَ يتيمٌ ولا دَينٌ بلا حصّته)، وحصّةُ البوتيك
 * في الدفتر = ما بقي حيًّا من لقطة بنوده (غيرُ الملغى ناقصًا ما رُدّ)، وقيدُ استحقاقٍ حيٌّ واحدٌ على الأكثر للفاتورة، ولا جمودَ (40P01).
 * ويُسجَّل خليطُ النتائج لكلّ جولة (RACE_LOG) ليُرى أنّ الترتيبين وقعا. وعلى PostgreSQL وحدها.
 */
class AnInvoiceIssuedWhileItIsCancelledReturnedOrSettledAtOnceKeepsItsShareOnceTest extends TestCase
{
    use DatabaseTruncation, RacesInRealProcesses, TurnsAccountingPoliciesOn;

    private const POLICIES = [BoutiqueSwitches::INVOICE_DUES];

    private const ISSUE = 'try { App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), $ids["owner"]); return "issued"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "issue refused"; }';

    private const ISSUE_AND_PAY = 'try { $i = App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), $ids["owner"]); App\Support\CustomerPayments::record($ids["shop"], App\Models\Customer::findOrFail($ids["customer"]), 30, ["method" => "نقدي"], [$ids["invoice"] => 30], $ids["owner"]); return "issued+paid"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "issue refused: ".mb_substr($e->getMessage(), 0, 60); }';

    private const CANCEL = 'try { App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids["invoice"]), "خطأ", $ids["owner"]); return "cancelled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "cancel refused"; }';

    private const SETTLE = 'try { App\Support\Boutiques::settle(App\Models\Business::findOrFail($ids["shop"]), App\Models\Boutique::findOrFail($ids["boutique"]), $ids["period"]); return "settled"; } catch (Illuminate\Validation\ValidationException|RuntimeException $e) { return "sheet refused"; }';

    /** إرجاعٌ بالبنود لكلّ الكمّيّة من الباب الحقيقيّ (قطعٌ سليمةٌ تعود إلى الرفّ) — كما في `AManualInvoiceOwesEachBoutiqueLineOnceTest` */
    private const RETURN = <<<'PHP'
auth()->setUser(App\Models\User::findOrFail($ids['owner']));
app('session')->put('current_branch', $ids['branch']);
$request = Illuminate\Http\Request::create('/admin/customer-invoices/'.$ids['invoice'].'/credit-note', 'POST', [], [], [],
    ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'],
    json_encode(['amount' => 30, 'basis' => 'return', 'reason' => 'عادت', 'token' => uniqid('ret', true), 'pieces' => [(string) $ids['item'] => ['quantity' => 3, 'sellable' => 3]]]));
$response = app(Illuminate\Contracts\Http\Kernel::class)->handle($request);
return 'return '.$response->getStatusCode();
PHP;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $lama;

    private Customer $company;

    private Product $silver;

    /** @var list<string> */
    private array $mix = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'سباقُ الفاتورة', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'race@conc.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->actingAs($this->owner);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222224', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        foreach (self::POLICIES as $key) {
            $this->policyOn((int) $this->shop->id, $key, true, now()->subDay()->toDateString());
        }
    }

    protected function tearDown(): void
    {
        if ($this->mix !== [] && ($log = getenv('RACE_LOG'))) {
            file_put_contents($log, static::class.'::'.$this->name().' '.json_encode($this->mix, JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);
        }
        if (DB::connection()->getDriverName() === 'pgsql') {
            Artisan::call('migrate:fresh', ['--force' => true]);
        }
        parent::tearDown();
    }

    private function draft(): CustomerInvoice
    {
        return CustomerInvoices::create($this->shop->id, $this->company, ['branch_id' => $this->branch->id], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10],
        ], $this->owner->id);
    }

    private function issued(bool $paid = false): CustomerInvoice
    {
        $invoice = CustomerInvoices::issue($this->draft(), $this->owner->id)->fresh();
        if ($paid) {
            CustomerPayments::record($this->shop->id, $this->company, 30, ['method' => 'نقدي'], [$invoice->id => 30], $this->owner->id);
        }

        return $invoice;
    }

    /** @return array<string, mixed> */
    private function ids(CustomerInvoice $invoice): array
    {
        return ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'invoice' => $invoice->id, 'customer' => $this->company->id,
            'item' => (int) $invoice->items()->value('id'), 'shop' => $this->shop->id, 'boutique' => $this->lama->id, 'period' => now()->format('Y-m')];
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

    private function liveEntries(): int
    {
        // قيودُ الاستحقاق التي مدّنت 4190 — واحدٌ للفاتورة الواحدة (ما بعده تعديلٌ دائنٌ لا قيدٌ ثانٍ)
        return DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $this->shop->id)->where('journal_entries.source', BoutiqueInvoiceDues::ACCRUAL)
            ->where('accounts.code', '4190')->where('journal_lines.debit', '>', 0)->count();
    }

    /** ما بقي حيًّا من لقطات البنود: غيرُ الملغى ناقصًا ما رُدّ */
    private function liveShare(): float
    {
        return round((float) BoutiqueInvoiceLine::where('business_id', $this->shop->id)->whereNull('voided_at')->get()->sum(fn ($l) => (float) $l->net - (float) $l->returned_net), 3);
    }

    private function assertConsistent(string $state): void
    {
        $t = Ledger::trialBalance((int) $this->shop->id);
        $this->assertTrue($t['balanced'], 'ميزانُ المراجعة مختلّ — '.$state);
        $this->assertSame(0, DB::table('journal_lines')->selectRaw('journal_entry_id')->groupBy('journal_entry_id')->havingRaw('ROUND(SUM(debit) - SUM(credit), 3) <> 0')->get()->count(), 'قيدٌ غير متوازن — '.$state);
        // لا حصّةَ بلا دَينها ولا دَينَ بلا حصّته (لا سدادَ هنا)
        $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('5900') + $this->net('2160'), 0.0005, '4190+5900 ≠ 2160 — '.$state);
        // وحصّتُه في الدفتر = ما بقي حيًّا من لقطة البنود
        $this->assertEqualsWithDelta($this->liveShare(), $this->net('4190') + $this->net('5900'), 0.0005, 'الدفترُ ≠ لقطةُ البنود — '.$state);
        $this->assertLessThanOrEqual(1, $this->liveEntries(), 'قيدُ استحقاقٍ حيٌّ زائد — '.$state);
        $this->assertLessThanOrEqual(1, BoutiqueSettlement::where('business_id', $this->shop->id)->count(), 'ورقتان — '.$state);
    }

    /** @param  list<string>  $outs */
    private function noCrash(array $outs, string $why): void
    {
        $this->assertNotContains('deadlock', $outs, $why);
        foreach ($outs as $o) {
            $this->assertDoesNotMatchRegularExpression('/Error|Exception|SQLSTATE| 5\d\d$/', $o, $why.' '.json_encode($outs, JSON_UNESCAPED_UNICODE));
        }
    }

    /** @return array<string, array{0: float, 1: float}> */
    public static function gaps(): array
    {
        // العمليّتان تقلعان وتجهّزان قبل الحاجز؛ فالورقةُ تنتهي عادةً قبل أن يفرغ إصدارٌ وتحصيل، فتُباعَد لتقع في الترتيبين
        return ['معًا' => [0.0, 0.0], 'الثانية +4' => [0.0, 0.004], 'الثانية +12' => [0.0, 0.012], 'الثانية +30' => [0.0, 0.030], 'الثانية +60' => [0.0, 0.060],
            'الأولى +4' => [0.004, 0.0], 'الأولى +12' => [0.012, 0.0], 'الأولى +30' => [0.030, 0.0],
            'الثانية +120' => [0.0, 0.120], 'الثانية +250' => [0.0, 0.250], 'الثانية +400' => [0.0, 0.400]];
    }

    #[DataProvider('gaps')]
    public function test_issuing_an_invoice_while_it_is_cancelled_leaves_its_share_zero_or_once(float $g0, float $g1): void
    {
        $invoice = $this->draft();
        $outs = $this->raceInProcesses([self::ISSUE, self::CANCEL], $this->ids($invoice), self::POLICIES, [$g0, $g1]);
        $this->mix = $outs;
        $this->noCrash($outs, 'إصدار ∥ إلغاء');

        $state = json_encode([$outs, $invoice->fresh()->status, $this->net('4190'), $this->net('2160'), $this->liveShare()], JSON_UNESCAPED_UNICODE);
        $this->assertConsistent($state);
        if ($invoice->fresh()->status === CustomerInvoice::ISSUED) {
            $this->assertEqualsWithDelta(24.0, $this->net('4190'), 0.0005, 'صدرت ولم تُلغَ: 24.000 مرّةً '.$state);
        } else {
            $this->assertEqualsWithDelta(0.0, $this->net('4190'), 0.0005, 'أُلغيت: لا حصّةَ باقية '.$state);
            $this->assertSame(0.0, $this->liveShare(), $state);
        }
    }

    #[DataProvider('gaps')]
    public function test_issuing_an_invoice_while_it_is_returned_by_lines_reduces_its_share_at_most_once(float $g0, float $g1): void
    {
        $invoice = $this->draft();
        $outs = $this->raceInProcesses([self::ISSUE, self::RETURN], $this->ids($invoice), self::POLICIES, [$g0, $g1]);
        $this->noCrash($outs, 'إصدار ∥ إرجاع');

        $notes = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count();
        $this->mix = [...$outs, 'notes='.$notes];
        $state = json_encode([$outs, $notes, $this->net('4190'), $this->net('2160'), $this->liveShare()], JSON_UNESCAPED_UNICODE);
        $this->assertLessThanOrEqual(1, $notes, $state);
        $this->assertConsistent($state);
        // إشعارٌ واحدٌ بكلّ الكمّيّة يُنقص كلَّ الحصّة مرّةً: صفر لا −24.000
        if ($notes === 1) {
            $this->assertEqualsWithDelta(0.0, $this->net('4190'), 0.0005, 'الإرجاعُ الكامل: لا حصّةَ باقية '.$state);
        } elseif ($invoice->fresh()->status === CustomerInvoice::ISSUED) {
            $this->assertEqualsWithDelta(24.0, $this->net('4190'), 0.0005, $state);
        }
    }

    #[DataProvider('gaps')]
    public function test_issuing_and_collecting_an_invoice_while_its_sheet_is_issued_carries_it_once(float $g0, float $g1): void
    {
        $invoice = $this->draft();
        $outs = $this->raceInProcesses([self::ISSUE_AND_PAY, self::SETTLE], $this->ids($invoice), self::POLICIES, [$g0, $g1]);
        $this->noCrash($outs, 'إصدار وتحصيل ∥ ورقة');

        $sheets = BoutiqueSettlement::where('business_id', $this->shop->id)->count();
        $this->mix = [...$outs, 'sheets='.$sheets];
        $state = json_encode([$outs, $sheets, $this->net('4190'), $this->net('2160'), $this->net('5900')], JSON_UNESCAPED_UNICODE);
        $this->assertConsistent($state);
        $this->assertContains($outs[1], ['settled', 'sheet refused'], $state);
        // وما فاتته الورقةُ (سبقها الإصدارُ أو التحصيل) تحمله ورقةٌ تالية مرّةً واحدة — لا يتيمًا ولا مكرّرًا
        if ($sheets === 0) {
            $sheet = Boutiques::settle($this->shop->fresh(), $this->lama->fresh(), now()->format('Y-m'));
            $this->assertSame([24.0, 24.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale], $state);
        }
        $this->assertSame(1, BoutiqueSettlement::where('business_id', $this->shop->id)->count(), $state);
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->whereNotNull('boutique_settlement_id')->count(), 'حملته ورقةٌ واحدة '.$state);
        $this->assertSame([24.0, -24.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')], 'قُيّد مرّةً، ولم تقيّده الورقةُ ثانيةً '.$state);
        $this->assertConsistent($state);
    }

    #[DataProvider('gaps')]
    public function test_cancelling_a_collected_invoice_while_its_sheet_is_issued_is_one_or_the_other(float $g0, float $g1): void
    {
        $invoice = $this->issued(true);
        $outs = $this->raceInProcesses([self::CANCEL, self::SETTLE], $this->ids($invoice), self::POLICIES, [$g0, $g1]);
        $this->noCrash($outs, 'إلغاء ∥ ورقة');

        $sheets = BoutiqueSettlement::where('business_id', $this->shop->id)->count();
        $this->mix = [...$outs, 'sheets='.$sheets];
        $state = json_encode([$outs, $sheets, $invoice->fresh()->status, $this->net('4190'), $this->net('2160'), $this->net('5900'), $this->liveShare()], JSON_UNESCAPED_UNICODE);
        $this->assertConsistent($state);
        if ($sheets === 1) {
            // الورقةُ سبقت: حملت 24.000 المقيَّدة. وما بعدها (إلغاءٌ) قرارُ F9: مرفوضٌ أو مكتوبٌ مرتجعًا بإشعار — لا تكرارَ ولا فقد
            $this->assertEqualsWithDelta(24.0, (float) BoutiqueSettlement::where('business_id', $this->shop->id)->value('accrued_at_sale'), 0.0005, $state);
        } else {
            // الإلغاءُ سبق: لا حصّةَ ولا ورقة
            $this->assertSame('cancelled', $invoice->fresh()->status === CustomerInvoice::CANCELLED ? 'cancelled' : $invoice->fresh()->status, $state);
            $this->assertEqualsWithDelta(0.0, $this->net('4190'), 0.0005, $state);
        }
    }

    #[DataProvider('gaps')]
    public function test_returning_a_collected_invoice_by_lines_while_its_sheet_is_issued_is_one_or_the_other(float $g0, float $g1): void
    {
        $invoice = $this->issued(true);
        $outs = $this->raceInProcesses([self::RETURN, self::SETTLE], $this->ids($invoice), self::POLICIES, [$g0, $g1]);
        $this->noCrash($outs, 'إرجاع ∥ ورقة');

        $sheets = BoutiqueSettlement::where('business_id', $this->shop->id)->count();
        $notes = CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count();
        $this->mix = [...$outs, 'sheets='.$sheets, 'notes='.$notes];
        $state = json_encode([$outs, $sheets, $notes, $this->net('4190'), $this->net('2160'), $this->net('5900'), $this->liveShare()], JSON_UNESCAPED_UNICODE);
        $this->assertLessThanOrEqual(1, $notes, $state);
        $this->assertConsistent($state);
        // أحدُهما سبق: إرجاعٌ كاملٌ قبل الورقة (لا حصّةَ ولا ورقة)، أو ورقةٌ حملتها قبله فرُفض الإرجاعُ بعدها (F9) وبقيت كما هي — لا يتجاوران ولا يضيع أحدُهما
        $this->assertTrue($notes === 1 xor $sheets === 1, 'يجب أن يسبق أحدُهما الآخر '.$state);
        if ($notes === 1) {
            $this->assertEqualsWithDelta(0.0, $this->net('4190') + $this->net('5900'), 0.0005, $state);
        } else {
            $this->assertEqualsWithDelta(24.0, $this->net('4190'), 0.0005, $state);
        }
    }
}
