<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\BoutiqueSheetHold;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\JournalEntry;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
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
 * متجرُ بوتيكاتٍ مفتاحُ مستحقّ الفواتير فيه مطفأ — وهو حالُ كلّ متجرٍ ما لم يُشعَل: كما main حرفًا.
 *
 * فاتورةُ عميلٍ فيها صنفُ بوتيكٍ تصدر وتُحصَّل وتُردّ وتُلغى، فلا لقطةَ ولا مستحقَّ ولا تعليقَ ولا
 * قيدَ للبوتيك، ولا تحملها ورقة. والشاشاتُ بنصوص main وأرقامه: لا ملاحظةَ بوتيكٍ على بند الفاتورة،
 * ولا بابَ مراجعة، ولا «فواتير عملاء» في تقرير المبيعات ولا في قسم البوتيك. وما صدر وهو مُشعَل
 * يبقى مستحقًّا يُقرأ إن أُطفئ بعده — يحرسه آخرُ اختبار.
 */
class AnInvoiceOwesNoBoutiqueWhileItsSwitchIsOffTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Boutique $lama;

    private Product $silver;

    private Customer $company;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر المفتاح', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'switch@test.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 6, 'cost' => 0, 'quantity' => 50, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92222222', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function invoice(float $qty = 2): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->company, [], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => $qty, 'unit_price' => 6],
        ], $this->owner->id), $this->owner->id);
    }

    private function payable(): float
    {
        return round(Ledger::balance($this->shop->id, 'boutique_payable'), 3) + 0.0;
    }

    public function test_the_switch_is_off_for_every_shop_unless_it_is_turned_on(): void
    {
        $this->assertFalse(BoutiqueSwitches::on((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES));
        $this->assertFalse(BoutiqueInvoiceDues::used((int) $this->shop->id));
        $fresh = Business::create(['name' => 'متجر جديد', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        $this->assertFalse(BoutiqueSwitches::on((int) $fresh->id, BoutiqueSwitches::INVOICE_DUES));
    }

    public function test_an_invoice_with_a_boutique_piece_owes_nothing_through_its_whole_life(): void
    {
        $invoice = $this->invoice();
        $payment = CustomerPayments::record($this->shop->id, $this->company, 12, ['method' => 'نقدي'], [$invoice->id => 12], $this->owner->id);
        CustomerInvoices::creditNote($invoice->fresh(), 6, 0.0, 'عادت', $this->owner->id, basis: CustomerCreditNote::RETURN);
        CustomerPayments::cancel($payment, 'خطأ', $this->owner->id);
        $other = $this->invoice(1);
        CustomerInvoices::cancel($other->fresh(), 'خطأ', $this->owner->id);

        $this->assertSame(0, BoutiqueInvoiceLine::count(), 'لقطةٌ والمفتاحُ مطفأ');
        $this->assertSame(0, BoutiqueSheetHold::count());
        $this->assertSame(0.0, $this->payable(), 'مستحقٌّ في 2160 والمفتاحُ مطفأ');
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count());

        Carbon::setTestNow('2027-03-02 09:00:00');
        // ولا ورقةَ تحملها: لا بيعَ للبوتيك في الشهر — كما في main
        try {
            Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
            $this->fail('صدرت ورقةٌ لبوتيكٍ لم يُبع له شيء والمفتاحُ مطفأ');
        } catch (\App\Exceptions\SettlementRefused $e) {
            $this->assertStringContainsString('لا تسوية بلا بيع', $e->getMessage());
        }
    }

    /** متجرٌ لا يُؤوي بوتيكات شغّل المفتاحين المعتمَدين: لا لقطةَ ولا قيدَ ولا ورقة — كما main حرفًا */
    public function test_a_shop_that_hosts_no_boutiques_gains_nothing_by_turning_the_two_approved_keys_on(): void
    {
        $this->shop->forceFill(['boutiques_enabled' => false])->save();
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING);
        $this->assertTrue(BoutiqueSwitches::on((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES));
        $this->assertTrue(BoutiqueSwitches::on((int) $this->shop->id, BoutiqueSwitches::LINE_ROUNDING));

        $invoice = $this->invoice();
        CustomerPayments::record($this->shop->id, $this->company, 12, ['method' => 'نقدي'], [$invoice->id => 12], $this->owner->id);

        $this->assertSame(0, BoutiqueInvoiceLine::count());
        $this->assertSame(0.0, $this->payable());
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('source', BoutiqueInvoiceDues::ACCRUAL)->count());
    }

    public function test_every_screen_reads_as_main_while_it_is_off(): void
    {
        $this->invoice();

        $props = $this->get(route('admin.boutiques.show', $this->lama->id))->assertOk()->viewData('page')['props'];
        // ولا مفتاحَ لمالِ الفواتير في الصفحة أصلًا — كما في main
        $this->assertArrayNotHasKey('invoice_dues', $props);
        $this->getJson(route('admin.boutiques.invoiceReview'))->assertNotFound();

        $summary = $this->getJson(route('admin.boutiques.sales.summary', ['period' => '2027-02']))->assertOk()->json();
        $this->assertArrayNotHasKey('invoices', $summary);

        $totals = Boutiques::soldTotals((int) $this->shop->id, $this->lama, Carbon::parse('2027-02-01'), null, null, Carbon::parse('2027-02-28 23:59:59'));
        $this->assertSame(['commission', 'gross', 'lines', 'net', 'orders', 'quantity'], collect($totals)->keys()->sort()->values()->all());

        $products = collect($this->get(route('admin.customerInvoices.create'))->assertOk()->viewData('page')['props']['products'] ?? []);
        $this->assertNotEmpty($products, 'الضابط: لم تُقرأ الأصناف');
        // ولا مفتاحَ لبوتيك الصنف في نموذج الفاتورة أصلًا — كما في main (`EveryBoutiquePageLooksAsOnMainWhileItsKeysAreOffTest`)
        $this->assertSame([], array_intersect(['boutique', 'boutique_rate'], array_keys($products->firstWhere('id', $this->silver->id))), 'ملاحظةُ بوتيكٍ على بند الفاتورة والمفتاحُ مطفأ');
    }

    /** ما صدر وهو مُشعَل يبقى مستحقًّا يُقرأ ويُسدَّد بعد إطفائه — ولا تُكتب لقطةٌ لما يصدر بعده */
    public function test_what_was_issued_while_it_was_on_stays_owed_after_it_is_off(): void
    {
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $during = $this->invoice();
        $this->assertSame(1, BoutiqueInvoiceLine::count());
        $owed = $this->payable();
        $this->assertGreaterThan(0, $owed);

        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES, false);
        $after = $this->invoice();
        $this->assertSame(1, BoutiqueInvoiceLine::count(), 'كُتبت لقطةٌ بعد الإطفاء');
        $this->assertSame($owed, $this->payable(), 'أُعيد حسابُ ما صدر وهو مُشعَل');
        $this->assertTrue(BoutiqueInvoiceDues::used((int) $this->shop->id), 'ما صدر وهو مُشعَل لم يعد يُقرأ');
        $this->assertTrue($this->get(route('admin.boutiques.show', $this->lama->id))->viewData('page')['props']['invoice_dues']);

        // وإشعارٌ على فاتورة «أثناءه» يُنقص مستحقَّها مرّةً؛ وعلى فاتورة «بعده» لا ينقص شيئًا لم يُستحقّ
        $item = (int) $during->items()->value('id');
        CustomerInvoices::creditNote($during->fresh(), 6, 0.0, 'عادت', $this->owner->id,
            items: BoutiqueInvoiceDues::noteItems($during, [$item => ['quantity' => 1]]), basis: CustomerCreditNote::RETURN);
        $this->assertSame(round($owed / 2, 3), $this->payable());
        CustomerInvoices::creditNote($after->fresh(), 6, 0.0, 'عادت', $this->owner->id, basis: CustomerCreditNote::RETURN);
        $this->assertSame(round($owed / 2, 3), $this->payable(), 'إشعارٌ على فاتورةٍ لا مستحقَّ لها أنقص مستحقًّا');
    }
}
