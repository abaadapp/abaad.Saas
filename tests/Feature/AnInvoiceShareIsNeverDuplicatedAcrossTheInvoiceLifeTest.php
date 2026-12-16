<?php

namespace Tests\Feature;

use App\Models\Boutique;
use App\Models\BoutiqueInvoiceLine;
use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerInvoiceRevision;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\BoutiqueInvoiceDues;
use App\Support\Boutiques;
use App\Support\BoutiqueSwitches;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * #368 — حصّةُ البوتيك من فاتورة العميل لا تتكرّر عبر حياة الفاتورة: إصدارٌ فتصحيحٌ فإرجاعٌ فاستبدالٌ فإلغاءٌ فورقةٌ فسداد.
 * فاتورةُ 3 × 10.000 لوكيلٍ عمولتُه 20٪ (حصّة 8.000 للقطعة). بعد كلّ خطوةٍ: 4190 = ما بقي حيًّا من اللقطة، و2160 = −4190 قبل السداد،
 * وقيدُ استحقاقٍ مدينٌ واحدٌ لـ4190 للفاتورة الواحدة، وميزانُ المراجعة متوازن.
 */
class AnInvoiceShareIsNeverDuplicatedAcrossTheInvoiceLifeTest extends TestCase
{
    use RefreshDatabase, TurnsAccountingPoliciesOn;

    private Business $shop;

    private User $owner;

    private Branch $branch;

    private Boutique $lama;

    private Product $silver;

    private Customer $company;

    private int $tokens = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-02-10 10:00:00');
        app()->setLocale('ar');
        $this->shop = Business::create(['name' => 'متجر الحياة', 'type' => 'عام', 'status' => 'نشط', 'boutiques_enabled' => true]);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $this->branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'life@dues.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        $this->lama = Boutique::create(['business_id' => $this->shop->id, 'name' => 'لمى', 'commission_rate' => 20, 'active' => true]);
        $this->silver = Product::create(['business_id' => $this->shop->id, 'name' => 'فضّة', 'price' => 10, 'cost' => 0, 'quantity' => 500, 'alert_qty' => 0, 'active' => true, 'published' => true, 'boutique_id' => $this->lama->id]);
        $this->company = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة', 'phone' => '92223399', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $this->policyOn((int) $this->shop->id, BoutiqueSwitches::INVOICE_DUES);
        $this->policyOn((int) $this->shop->id, CustomerInvoiceEdits::POLICY);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function issued(?Customer $customer = null): CustomerInvoice
    {
        return CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $customer ?? $this->company, ['branch_id' => $this->branch->id], [
            ['product_id' => $this->silver->id, 'description' => 'فضّة', 'quantity' => 3, 'unit_price' => 10],
        ], $this->owner->id), $this->owner->id)->fresh();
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

    private function liveShare(): float
    {
        return round((float) BoutiqueInvoiceLine::where('business_id', $this->shop->id)->whereNull('voided_at')->get()->sum(fn ($l) => (float) $l->net - (float) $l->returned_net), 3);
    }

    private function check(string $step, ?float $expected = null): void
    {
        $this->assertSame($this->liveShare(), $this->net('4190') + $this->net('5900'), '4190 ≠ ما بقي حيًّا — '.$step);
        $this->assertSame(0.0, round($this->net('4190') + $this->net('5900') + $this->net('2160'), 3), '2160 ≠ الحصّة — '.$step);
        $debits = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')->where('journal_entries.business_id', $this->shop->id)
            ->where('journal_entries.source', BoutiqueInvoiceDues::ACCRUAL)->where('accounts.code', '4190')->where('journal_lines.debit', '>', 0)->count();
        $this->assertLessThanOrEqual(CustomerInvoice::where('business_id', $this->shop->id)->count(), $debits, 'قيدُ استحقاقٍ مكرّر — '.$step);
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced'], 'ميزانٌ مختلّ — '.$step);
        if ($expected !== null) {
            $this->assertSame($expected, $this->net('4190') + $this->net('5900'), $step);
        }
    }

    private function form(CustomerInvoice $invoice, float $qty): array
    {
        $invoice = $invoice->fresh('items');

        return [
            'expected_revision' => (int) $invoice->revision, 'edit_token' => 'life-'.(++$this->tokens), 'customer_id' => $invoice->customer_id,
            'issued_at' => $invoice->issued_at->toDateString(), 'due_at' => optional($invoice->due_at)->toDateString(),
            'payment_terms_days' => $invoice->payment_terms_days, 'branch_id' => $invoice->branch_id, 'reason' => 'تصحيح الكمية', 'basis' => CustomerInvoiceRevision::ERROR,
            'items' => $invoice->items->map(fn ($i) => ['item_id' => $i->id, 'description' => $i->description, 'quantity' => $qty,
                'unit_price' => (float) $i->unit_price, 'discount' => (float) $i->discount, 'tax_rate' => (float) $i->tax_rate])->all(),
        ];
    }

    public function test_issue_correction_collection_sheet_and_payment_recognise_the_share_once(): void
    {
        $invoice = $this->issued();
        $this->check('إصدار', 24.0);

        CustomerInvoiceEdits::apply($invoice->fresh(), $this->form($invoice, 2), $this->owner);
        $this->check('تصحيح الكمّيّة إلى 2', 16.0);
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count(), 'لا لقطةَ ثانية');

        CustomerPayments::record($this->shop->id, $this->company, (float) $invoice->fresh()->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->fresh()->total], $this->owner->id);
        $this->check('تحصيل', 16.0);

        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->assertSame([16.0, 16.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale], 'حملت المقيَّد ولم تقيّده ثانيةً');
        $this->check('ورقة', 16.0);
        $this->assertSame([16.0, 0.0], [$this->net('4190'), $this->net('5900')]);

        $this->post("/admin/expenses/{$sheet->expense_id}/paid", ['method' => 'نقدي'])->assertSessionHasNoErrors();
        $this->assertSame([16.0, 0.0, 0.0], [$this->net('4190'), $this->net('2160'), $this->net('5900')], 'السداد يُطفئ 2160 ولا يعدّ الحصّة ثانيةً');
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_issue_itemised_return_and_cancel_never_reduce_the_share_twice(): void
    {
        $invoice = $this->issued();
        $item = (int) $invoice->items()->value('id');
        foreach ([1, 2] as $_) {
            $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 10, 'reason' => 'عادت قطعة', 'basis' => CustomerCreditNote::RETURN,
                'pieces' => [$item => ['quantity' => 1, 'sellable' => 1]], 'token' => 'same-form'])->assertSessionHasNoErrors();
        }
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->check('إرجاع قطعة (النموذجُ نفسُه مرّتين)', 16.0);

        // وإلغاءُ فاتورةٍ عليها إشعارٌ مرفوضٌ بحارسٍ قائم (لا يُنقص مرّتين) — فالدفترُ لا يتحرّك
        try {
            CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
            $this->fail('أُلغيت فاتورةٌ عليها إشعار');
        } catch (\Throwable $e) {
            $this->assertStringContainsString('إشعار', $e->getMessage());
        }
        $this->check('إلغاء مرفوض', 16.0);
    }

    public function test_cancelling_an_issued_invoice_removes_its_share_once_and_a_second_cancel_changes_nothing(): void
    {
        $invoice = $this->issued();
        CustomerInvoices::cancel($invoice->fresh(), 'خطأ', $this->owner->id);
        $this->check('إلغاء', 0.0);
        try {
            CustomerInvoices::cancel($invoice->fresh(), 'مرّةً ثانية', $this->owner->id);
        } catch (\Throwable) {
        }
        $this->check('إلغاءٌ ثانٍ', 0.0);
        $this->assertSame(0.0, $this->net('2160'));
        $this->assertSame(1, BoutiqueInvoiceLine::where('business_id', $this->shop->id)->count());
    }

    public function test_a_replaced_invoice_moves_its_share_once_and_the_new_one_is_settled_once(): void
    {
        $other = Customer::create(['language' => 'ar', 'business_id' => $this->shop->id, 'name' => 'شركة ثانية', 'phone' => '92225577', 'allow_credit_sales' => true, 'payment_terms_days' => 30]);
        $old = $this->issued();
        $draft = CustomerInvoiceEdits::replace($old->fresh(), $other, 'العميل الصحيح', $this->owner);
        $this->check('القديمةُ أُبطلت', 0.0);

        $new = CustomerInvoices::issue($draft->fresh(), $this->owner->id)->fresh();
        $this->check('الجديدةُ صدرت', 24.0);
        CustomerPayments::record($this->shop->id, $other, (float) $new->total, ['method' => 'نقدي'], [$new->id => (float) $new->total], $this->owner->id);
        $sheet = Boutiques::settle($this->shop->fresh(), $this->lama, '2027-02');
        $this->assertSame([24.0, 24.0], [(float) $sheet->net, (float) $sheet->accrued_at_sale]);
        $this->check('ورقة', 24.0);
    }
}
