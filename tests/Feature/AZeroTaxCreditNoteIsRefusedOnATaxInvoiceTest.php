<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\FinancialCorrection;
use App\Models\Setting;
use App\Models\User;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\FinancialCorrections;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * إشعارُ دائنٍ بضريبةٍ صفرٍ على فاتورةٍ ضريبيةٍ ممنوع (اللائحة التنفيذية م155: الإشعار يحمل تعديلَ الضريبة).
 *
 * كان المحرّك يقبله فتبقى ضريبةُ الفاتورة في 2300 بلا ما يقابلها. والقاعدةُ تُسأل حيث تُسأل كلُّ رفوض الإشعار الدائن
 * (`ManualInvoiceAdjustments::assertCreditNote`) — فيمرّ بها الإصدارُ المباشر وطلبُ الاعتماد معًا. ولا تمسّ فاتورةً غيرَ ضريبية،
 * ولا إشعارًا يسمّي بنودَه (تُحسب ضريبتُه من نسب بنوده)، ولا فاتورةً فيها بندٌ بنسبة صفر.
 */
class AZeroTaxCreditNoteIsRefusedOnATaxInvoiceTest extends TestCase
{
    use RefreshDatabase;
    use TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-02-10 10:00:00');
        $this->shop = Business::create(['name' => 'متجر الضريبة', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'zt@tax.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'phone' => '92111111', 'language' => 'ar', 'allow_credit_sales' => true]);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function vat(bool $on): void
    {
        foreach (['vat_enabled' => $on ? '1' : '0', 'vat_rate' => '5', 'tax_mode' => 'exclusive'] as $k => $v) {
            Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => $k], ['value' => $v]);
        }
    }

    /** مئةٌ بضريبة خمسةٍ بالمئة = ١٠٥ */
    private function invoice(array $lines = null): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, [], $lines ?? [
            ['description' => 'سلعة', 'quantity' => 1, 'unit_price' => 100],
        ], $this->owner->id), $this->owner->id)->fresh();
    }

    private function note(CustomerInvoice $invoice, float $amount, float $tax, string $basis = CustomerCreditNote::DISCOUNT, ?string $token = null)
    {
        return $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'amount' => $amount, 'tax_amount' => $tax, 'reason' => 'سبب', 'basis' => $basis, 'token' => $token ?? 'zt-'.uniqid(),
        ]);
    }

    public function test_a_zero_tax_note_on_a_taxed_invoice_is_refused_in_arabic_and_nothing_is_written(): void
    {
        $this->vat(true);
        $invoice = $this->invoice();
        $this->assertSame(5.0, round((float) $invoice->tax_total, 3));
        $tax = Ledger::balance($this->shop->id, 'tax_payable');

        $this->note($invoice, 21, 0)->assertSessionHasErrors('tax_amount');

        $this->assertMatchesRegularExpression('/م155/u', implode(' ', session('errors')->all()));
        $this->assertSame(0, CustomerCreditNote::count());
        $this->assertEqualsWithDelta($tax, Ledger::balance($this->shop->id, 'tax_payable'), 0.0005);
    }

    public function test_every_basis_is_asked_the_same(): void
    {
        $this->vat(true);
        $invoice = $this->invoice();

        foreach ([CustomerCreditNote::DISCOUNT, CustomerCreditNote::ERROR, CustomerCreditNote::RETURN] as $basis) {
            $this->note($invoice, 21, 0, $basis)->assertSessionHasErrors('tax_amount');
        }
        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_the_same_note_with_its_tax_is_accepted_and_reverses_2300_by_that_tax(): void
    {
        $this->vat(true);
        $invoice = $this->invoice();
        $tax = Ledger::balance($this->shop->id, 'tax_payable');

        $this->note($invoice, 21, 1)->assertSessionHasNoErrors();

        $this->assertSame([21.0, 1.0], [round((float) CustomerCreditNote::sole()->amount, 3), round((float) CustomerCreditNote::sole()->tax_amount, 3)]);
        $this->assertEqualsWithDelta($tax - 1.0, Ledger::balance($this->shop->id, 'tax_payable'), 0.0005);
    }

    public function test_an_untaxed_invoice_still_takes_a_zero_tax_note(): void
    {
        $this->vat(false);
        $invoice = $this->invoice();
        $this->assertSame(0.0, round((float) $invoice->tax_total, 3));

        $this->note($invoice, 20, 0)->assertSessionHasNoErrors();

        $this->assertSame(1, CustomerCreditNote::count());
    }

    public function test_an_invoice_with_a_zero_rated_line_still_takes_a_zero_tax_note(): void
    {
        $this->vat(true);
        $invoice = $this->invoice([
            ['description' => 'خاضعة', 'quantity' => 1, 'unit_price' => 100],
            ['description' => 'بنسبة صفر', 'quantity' => 1, 'unit_price' => 50, 'tax_rate' => 0],
        ]);
        $this->assertSame(0.0, (float) $invoice->items()->min('tax_rate'), 'الضابط: فيها بندٌ بنسبة صفر');

        $this->note($invoice, 10, 0)->assertSessionHasNoErrors();

        $this->assertSame(1, CustomerCreditNote::count());
    }

    public function test_a_note_whose_tax_is_below_a_baisa_passes(): void
    {
        $this->vat(true);
        $invoice = $this->invoice();

        $this->note($invoice, 0.01, 0)->assertSessionHasNoErrors();

        $this->assertSame(1, CustomerCreditNote::count());
    }

    public function test_a_return_by_lines_carries_its_own_tax_and_is_not_asked(): void
    {
        $this->vat(true);
        $this->turnOnPolicy($this->shop->id, InvoiceLoyalty::RETURN_RULES);
        $invoice = $this->invoice();
        $key = collect(CustomerInvoiceEdits::state($invoice)['lines'])->first()['key'];

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', [
            'reason' => 'عادت', 'basis' => CustomerCreditNote::RETURN, 'token' => 'zt-lines', 'lines' => [['key' => $key, 'quantity' => 1]],
        ])->assertSessionHasNoErrors();

        $this->assertSame([105.0, 5.0], [round((float) CustomerCreditNote::sole()->amount, 3), round((float) CustomerCreditNote::sole()->tax_amount, 3)]);
    }

    public function test_with_dual_approval_a_zero_tax_request_is_refused_before_it_is_written(): void
    {
        $this->vat(true);
        User::create([
            'business_id' => $this->shop->id, 'name' => 'المحاسبة', 'email' => 'acc@tax.om', 'password' => bcrypt('x'), 'role' => 'accountant', 'status' => 'نشط',
            'permissions' => ['dashboard', 'orders', Permissions::FINANCIAL_CORRECTION_APPROVE],
        ]);
        Setting::create(['business_id' => $this->shop->id, 'key' => FinancialCorrections::SETTING, 'value' => '1']);
        $invoice = $this->invoice();

        $this->note($invoice, 21, 0)->assertSessionHasErrors();
        $this->assertSame(0, FinancialCorrection::count());

        // ومع ضريبته يُكتب الطلب وينتظر
        $this->note($invoice, 21, 1)->assertSessionHasNoErrors();
        $this->assertSame(1, FinancialCorrection::count());
        $this->assertSame(0, CustomerCreditNote::count());
    }

    public function test_when_no_tax_is_left_on_the_invoice_a_note_carries_none(): void
    {
        $this->vat(true);
        $invoice = $this->invoice();
        // ضريبةُ الفاتورة كلُّها أُنزلت (هنا بتصفيرها مباشرةً): لا ما يُعدَّل
        \DB::table('customer_invoices')->where('id', $invoice->id)->update(['tax_total' => 0]);
        $this->assertEqualsWithDelta(0.0, $invoice->fresh()->taxLeft(), 0.0005);

        $this->note($invoice->fresh(), 10, 0)->assertSessionHasNoErrors();

        $this->assertSame(1, CustomerCreditNote::count());
    }
}
