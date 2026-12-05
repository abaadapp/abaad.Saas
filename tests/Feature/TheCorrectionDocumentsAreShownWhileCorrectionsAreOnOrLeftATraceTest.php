<?php

namespace Tests\Feature;

use App\Http\Controllers\PdfController;
use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\Setting;
use App\Models\User;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoiceEdits;
use App\Support\DocumentPaper;
use App\Support\DocumentRenderer;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * مستنداتُ التصحيح على ورقة الفاتورة وصفحتها وورقة إشعارها — متى تُعرض (`CustomerInvoiceEdits::correctionsShown`).
 *
 *   - مطفأةً ولا أثرَ تصحيحٍ على الفاتورة: كما في main حرفًا
 *     (`AnInvoiceWithAManualCreditNoteLooksAsOnMainWhileCorrectionsAreOffTest`).
 *   - مشغّلةً: تُعرض، والإشعارُ الدائنُ اليدويُّ منها — بين الإجماليّ والمسدَّد.
 *   - أُطفئت وعلى الفاتورة إشعارٌ مدين: يبقى سطرُه، فما صدر وهي مشغّلة يبقى كما صدر.
 *   - أُطفئت ولا أثر: تعود ورقةَ main.
 *   - و«جميع المبيعات» لا يقول `debited` إلّا لفاتورةٍ عليها إشعارٌ مدين.
 */
class TheCorrectionDocumentsAreShownWhileCorrectionsAreOnOrLeftATraceTest extends TestCase
{
    use RefreshDatabase, TurnsOnAccountingPolicies;

    private Business $shop;

    private User $owner;

    private Customer $hotel;

    protected function setUp(): void
    {
        parent::setUp();
        app()->setLocale('ar');
        Carbon::setTestNow('2027-03-10 10:00:00');

        $this->shop = Business::create(['name' => 'متجر المستندات', 'type' => 'عام', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال عماني', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '0']);
        $this->owner = User::create([
            'business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'shown@corrections.om',
            'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط',
        ]);
        $this->hotel = Customer::create(['business_id' => $this->shop->id, 'name' => 'فندق', 'language' => 'ar']);
        $this->actingAs($this->owner);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** فاتورةٌ صادرةٌ بـ250 عليها إشعارٌ دائنٌ يدويّ بـ25 — صفّان كما يكتبهما main */
    private function invoiceWithAManualNote(string $number): array
    {
        $invoice = CustomerInvoice::create([
            'business_id' => $this->shop->id, 'customer_id' => $this->hotel->id, 'customer_name' => $this->hotel->name, 'number' => $number,
            'status' => CustomerInvoice::ISSUED, 'issued_at' => now()->toDateString(), 'due_at' => now()->toDateString(),
            'subtotal' => 250, 'tax_total' => 0, 'total' => 250,
        ]);
        $note = CustomerCreditNote::create([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'CN-'.$number, 'amount' => 25, 'tax_amount' => 0,
            'issued_at' => now()->toDateString(), 'reason' => 'خصم', 'basis' => CustomerCreditNote::DISCOUNT,
        ]);

        return [$invoice->fresh(), $note->fresh()];
    }

    /** ما يُرى من مستندات التصحيح على الورقتين والصفحة */
    private function seen(CustomerInvoice $invoice, CustomerCreditNote $note): array
    {
        $bid = (int) $this->shop->id;
        $paper = PdfController::customerInvoiceHtml($bid, $invoice->fresh());
        $notePaper = DocumentRenderer::generic($bid, 'credit_note', DocumentPaper::forCreditNote($note->fresh()));
        $props = $this->get(route('admin.customerInvoices.show', $invoice->id))->assertOk()->viewData('page')['props'];

        return [
            'paper_credits' => str_contains($paper, 'إشعارات دائنة'),
            'paper_debits' => str_contains($paper, 'إشعارات مدينة'),
            'note_paper_meta' => str_contains($notePaper, 'تاريخ الفاتورة الأصلية') && str_contains($notePaper, 'أساس التصحيح'),
            'effective_total' => $props['invoice']['effective_total'] ?? 'absent',
            'debit_notes' => array_key_exists('debit_notes', $props['invoice']) ? count($props['invoice']['debit_notes']) : 'absent',
            'revisions' => array_key_exists('revisions', $props) ? 'sent' : 'absent',
        ];
    }

    private function turnOff(): void
    {
        AccountingPolicies::set((int) $this->shop->id, CustomerInvoiceEdits::POLICY, false, $this->owner, true);
        $this->assertFalse(CustomerInvoiceEdits::on((int) $this->shop->id));
    }

    public function test_while_on_the_manual_note_is_shown_between_the_total_and_what_was_paid(): void
    {
        [$invoice, $note] = $this->invoiceWithAManualNote('CINV-ON');
        $off = $this->seen($invoice, $note);

        $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY);
        $on = $this->seen($invoice, $note);

        $this->assertSame(['paper_credits' => false, 'paper_debits' => false, 'note_paper_meta' => false, 'effective_total' => 'absent', 'debit_notes' => 'absent', 'revisions' => 'absent'], $off);
        $this->assertSame(['paper_credits' => true, 'paper_debits' => false, 'note_paper_meta' => true, 'effective_total' => 225.0, 'debit_notes' => 0, 'revisions' => 'sent'], $on);

        // وإطفاؤها ولا أثرَ تصحيحٍ على الفاتورة يعيدها ورقةَ main
        $this->turnOff();
        $this->assertSame($off, $this->seen($invoice, $note));
    }

    public function test_after_turning_off_a_debit_note_keeps_its_line_and_its_page(): void
    {
        [$invoice, $note] = $this->invoiceWithAManualNote('CINV-DN');
        $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY);
        // إشعارٌ مدينٌ صدر وهي مشغّلة — شاهدُ الأثر
        DB::table('customer_debit_notes')->insert([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $invoice->id, 'number' => 'DN-000001', 'amount' => 10, 'tax_amount' => 0,
            'issued_at' => now()->toDateString(), 'reason' => 'زيادة', 'created_at' => now(), 'updated_at' => now(),
        ]);
        $on = $this->seen($invoice, $note);

        $this->turnOff();

        $this->assertSame(['paper_credits' => true, 'paper_debits' => true, 'note_paper_meta' => true, 'effective_total' => 235.0, 'debit_notes' => 1, 'revisions' => 'sent'], $on);
        $this->assertSame($on, $this->seen($invoice, $note), 'أُطفئت فاختفى إشعارٌ مدينٌ صدر وهي مشغّلة');
    }

    public function test_the_sales_row_says_debited_only_for_an_invoice_with_a_debit_note(): void
    {
        [$plain] = $this->invoiceWithAManualNote('CINV-PLAIN');
        [$raised] = $this->invoiceWithAManualNote('CINV-RAISED');
        DB::table('customer_debit_notes')->insert([
            'business_id' => $this->shop->id, 'customer_invoice_id' => $raised->id, 'number' => 'DN-000002', 'amount' => 10, 'tax_amount' => 0,
            'issued_at' => now()->toDateString(), 'reason' => 'زيادة', 'created_at' => now(), 'updated_at' => now(),
        ]);

        $rows = collect($this->get(route('admin.customerInvoices.sales'))->assertOk()->viewData('page')['props']['rows'])->keyBy('number');

        $this->assertArrayNotHasKey('debited', $rows[$plain->number], 'سطرُ فاتورةٍ بلا إشعارٍ مدين ليس سطرَ main');
        $this->assertSame(10.0, $rows[$raised->number]['debited']);
    }
}
