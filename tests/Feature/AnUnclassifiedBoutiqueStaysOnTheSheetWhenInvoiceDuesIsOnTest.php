<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\BoutiqueSaleAccrual;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * ثغرةُ مراجعة #368: تشغيلُ `boutique_invoice_dues` (في الاختبار وحده) لمتجرٍ فيه بوتيكاتٌ غيرُ مصنَّفة لا يكتب قيدًا خاطئًا.
 *
 * بوتيكٌ غيرُ مصنَّف (أو يبيع باسمه) تُكتب له لقطةُ المستحقّ وتبقى على الورقة (كما كانت): لا قيدَ اعتراف ولا مساسَ بـ2160 ولا بـ4190/5110،
 * وردُّه أو إلغاؤه لا يكتب قيدًا عكسيًّا؛ والورقةُ تقيّده مرّةً واحدةً في حساب مصروفه. وتصنيفُه بعد الإصدار لا يجعل الورقةَ تقيّده ثانيةً
 * ولا يقيّده بأثر رجعيّ. بوتيكٌ مصنَّف في المتجر نفسه يُقيَّد كما كان — فلا يتأثّر أحدٌ بآخر.
 */
class AnUnclassifiedBoutiqueStaysOnTheSheetWhenInvoiceDuesIsOnTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Customer $customer;

    private Boutique $agent;

    private Boutique $unclassified;

    private Boutique $named;

    private Product $pAgent;

    private Product $pUnclassified;

    private Product $pNamed;

    protected function boutiquesStartUnclassified(): bool
    {
        return true;
    }

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر التصنيف', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'cls@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->agent = Boutique::create(['business_id' => $this->shop->id, 'name' => 'وكيل', 'commission_rate' => 20, 'active' => true]);
        $this->classifyAsAgent($this->agent);
        $this->unclassified = Boutique::create(['business_id' => $this->shop->id, 'name' => 'بلا تصنيف', 'commission_rate' => 10, 'active' => true]);
        $this->named = Boutique::create(['business_id' => $this->shop->id, 'name' => 'باسمها', 'commission_rate' => 10, 'active' => true]);
        $this->classifyAsAgent($this->named);
        $this->named->forceFill(['sold_in_name' => BoutiqueSaleAccrual::SOLD_BY_BOUTIQUE])->save();
        $this->pAgent = $this->product('وكيل-صنف', $this->agent);
        $this->pUnclassified = $this->product('بلا-تصنيف-صنف', $this->unclassified);
        $this->pNamed = $this->product('باسمها-صنف', $this->named);
        $this->customer = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223344', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function classifyAsAgent(Boutique $b): void
    {
        $b->classificationEffectiveFrom = '2000-01-01';
        foreach (['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6'] as $q) {
            $b->{$q} = Boutique::YES;
        }
        $b->contract_ref ??= 'ع 1';
        $b->save();
        $b->refreshClassification();
        $this->assertSame(Boutique::CLASS_AGENT, $b->fresh()->classAt(now()));
    }

    private function product(string $name, Boutique $b): Product
    {
        return Product::create(['business_id' => $this->shop->id, 'name' => $name, 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0,
            'active' => true, 'published' => true, 'boutique_id' => $b->id]);
    }

    private function issueAll(): CustomerInvoice
    {
        $lines = array_map(fn (Product $p) => ['product_id' => $p->id, 'description' => $p->name, 'quantity' => 3, 'unit_price' => 10], [$this->pAgent, $this->pUnclassified, $this->pNamed]);

        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->customer, ['branch_id' => $this->branch->id], $lines, $this->owner->id), $this->owner->id);
    }

    private function pay(CustomerInvoice $i): void
    {
        CustomerPayments::record($this->shop->id, $this->customer, (float) $i->fresh()->total, ['method' => 'نقدي'], [$i->id => (float) $i->fresh()->total], $this->owner->id);
    }

    private function net(string $code): float
    {
        foreach (Ledger::trialBalance((int) $this->shop->id)['accounts'] as $a) {
            if ($a['code'] === $code) {
                return round($a['debit'] - $a['credit'], 3) + 0.0;
            }
        }

        return 0.0;
    }

    private function balanced(): void
    {
        $t = Ledger::trialBalance((int) $this->shop->id);
        $this->assertSame(number_format($t['total_debit'], 3), number_format($t['total_credit'], 3));
        foreach (JournalEntry::where('business_id', $this->shop->id)->get() as $e) {
            $this->assertSame(round((float) $e->lines()->sum('debit'), 3), round((float) $e->lines()->sum('credit'), 3), 'قيدٌ غير متوازن '.$e->id);
        }
    }

    private function accruals(): int
    {
        return JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count();
    }

    public function test_only_the_classified_boutique_is_recognised_at_issue_the_rest_stay_on_the_sheet(): void
    {
        $inv = $this->issueAll();

        // اللقطاتُ الثلاث مكتوبة، والاعترافُ للوكيل المصنَّف وحده: 24 = 30 − 20٪
        $this->assertSame(3, BoutiqueInvoiceLine::where('customer_invoice_id', $inv->id)->count());
        $this->assertSame([$this->agent->id], BoutiqueInvoiceLine::where('customer_invoice_id', $inv->id)->whereNotNull('accrued_on')->pluck('boutique_id')->map(fn ($i) => (int) $i)->all());
        $this->assertSame(1, $this->accruals());
        $this->assertSame([24.0, -24.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')], 'غيرُ المصنَّف لا يمسّ 2160 ولا حسابَ العرض ولا 5900 يومَ الإصدار');
        $this->assertSame(0.0, $this->net('5110'));
        $this->balanced();

        // بعد التحصيل: ورقةُ كلٍّ تحمل لقطتَه؛ غيرُ المصنَّف يُقيَّد على الورقة مرّةً (30 − 10٪ = 27)
        $this->pay($inv);
        $a = Boutiques::settle($this->shop->fresh(), $this->agent, '2027-02');
        $this->assertSame([24.0, 24.0], [(float) $a->net, (float) $a->accrued_at_sale]);
        $u = Boutiques::settle($this->shop->fresh(), $this->unclassified, '2027-02');
        $n = Boutiques::settle($this->shop->fresh(), $this->named, '2027-02');
        $this->assertSame([30.0, 3.0, 27.0], [(float) $u->gross, (float) $u->commission, (float) $u->net]);
        $this->assertSame(0.0, (float) $u->accrued_at_sale);
        $this->assertSame(0.0, (float) $n->accrued_at_sale);
        $this->assertSame(1, $this->accruals(), 'لا قيدَ اعترافٍ جديدًا من الورقتين');
        $this->assertSame(24.0, $this->net('4190'), 'الورقتان لا تقيّدان في حساب العرض');
        // 2160: الوكيل 24 قُيّدت يومَ الإصدار (دائن)، وورقتا الآخَرَين لا تضيفان دائنًا بل مصروفًا مستحقًّا على حساب الورقة نفسه
        $this->assertSame(27.0, round((float) $n->net, 3));
        $this->balanced();
        $this->assertSame(3, \App\Models\BoutiqueSettlement::where('business_id', $this->shop->id)->count());
        // ولا ورقةَ ثانية لأيٍّ منها
        foreach ([$this->agent, $this->unclassified, $this->named] as $b) {
            try {
                Boutiques::settle($this->shop->fresh(), $b, '2027-02');
                $this->fail('ورقةٌ ثانية');
            } catch (\App\Exceptions\SettlementRefused) {
            }
        }
    }

    public function test_cancelling_or_returning_an_unclassified_line_writes_no_reversal_entry(): void
    {
        $inv = $this->issueAll();
        $entries = JournalEntry::where('business_id', $this->shop->id)->count();

        CustomerInvoices::cancel($inv->fresh(), 'خطأ', $this->owner->id);

        // لا قيدَ ردٍّ إلّا لما اعتُرف به (الوكيل)؛ ولا ردَّ مرّتين
        $this->assertSame(2, $this->accruals(), 'القيدُ الأصليّ للوكيل + ردُّه الواحد — لا ردَّ لبوتيكٍ لم يُقيَّد');
        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('2160')], 'ردُّ الوكيل وحده؛ وغيرُ المصنَّف لم يُقيَّد فلا يُردّ');
        $this->assertSame(0, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->whereNull('voided_at')->count());
        $this->assertGreaterThan($entries, JournalEntry::where('business_id', $this->shop->id)->count());
        $this->balanced();

        // الإلغاءُ ثانيةً لا يغيّر شيئًا
        $count = JournalEntry::where('business_id', $this->shop->id)->count();
        try {
            CustomerInvoices::cancel($inv->fresh(), 'مرّة ثانية', $this->owner->id);
        } catch (\Throwable) {
        }
        $this->assertSame($count, JournalEntry::where('business_id', $this->shop->id)->count());
    }

    public function test_classifying_after_issue_neither_recognises_late_nor_lets_the_sheet_post_it_twice(): void
    {
        $inv = $this->issueAll();
        $this->classifyAsAgent($this->unclassified);
        $this->pay($inv);

        $this->assertSame(1, $this->accruals(), 'التصنيفُ بعد الإصدار لا يقيّد بأثرٍ رجعيّ');
        $u = Boutiques::settle($this->shop->fresh(), $this->unclassified, '2027-02');
        $this->assertSame([27.0, 0.0], [(float) $u->net, (float) $u->accrued_at_sale]);
        $this->assertSame(24.0, $this->net('4190'), 'ما لم يُقيَّد يومَ الإصدار لا يدخل حسابَ العرض لاحقًا');
        $this->assertSame(1, $this->accruals());
        $this->balanced();
    }

    public function test_cancelling_after_the_books_are_closed_reverses_on_an_open_day_once(): void
    {
        $inv = $this->issueAll();
        Setting::create(['business_id' => $this->shop->id, 'key' => 'books_closed_through', 'value' => '2027-02-28']);
        Carbon::setTestNow('2027-03-05 10:00:00');

        CustomerInvoices::cancel($inv->fresh(), 'خطأ بعد الإقفال', $this->owner->id);

        $this->assertSame([0.0, 0.0], [$this->net('4190'), $this->net('2160')]);
        $reversal = JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->orderByDesc('id')->first();
        $this->assertGreaterThan('2027-02-28', Carbon::parse($reversal->entry_date)->toDateString(), 'الردُّ في يومٍ مفتوح لا في فترةٍ مقفلة');
        $this->assertSame(2, $this->accruals());
        $this->balanced();
    }
}
