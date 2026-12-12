<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\CustomerInvoiceController;
use App\Models\CustomerCreditNote;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\DocumentPaper;
use App\Support\InvoiceAfterDocuments;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * ورقةُ فاتورةٍ أُلغي طلبُها أو سُمّي عن طلبها خصمٌ: تحمل حالَها ومستنداتِها وتسويتَها — والفاتورةُ نفسُها كما صدرت.
 * وورقةُ ما لا إشعارَ له ولا إشعارَ يدويًّا بلا طلب تبقى ورقةَ main (حارسُها `AnInvoiceWithAManualCreditNoteLooksAsOnMainWhileCorrectionsAreOffTest`).
 */
class CaseThreePaperTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public static function fundings(): array
    {
        return ['unpaid' => [0.0], 'part_paid_50' => [50.0], 'fully_paid_120' => [120.0]];
    }

    private function text($invoice): string
    {
        $inv = $invoice->fresh();
        $html = CustomerInvoiceController::paper($this->shop->id, $inv, $inv->paidTotal(), $inv->outstanding(), null)->render();

        // والفراغُ غيرُ القابل للكسر في تسمية السلّم (يمنع التفافَ «حتى تاريخ الطباعة») يُقرأ فراغًا عاديًّا
        return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', strip_tags(preg_replace('#<style.*?</style>#s', '', $html))));
    }

    #[DataProvider('fundings')]
    public function test_a_cancelled_discounted_invoice_paper_states_its_documents_and_reconciles(float $paid): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        if ($paid > 0) {
            CustomerPayments::record($this->shop->id, $this->hotel, $paid, ['method' => 'نقدي'], [$invoice->id => $paid], $this->owner->id);
        }
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id, 'reason' => 'خصم على الورد']));
        $this->assertNull($this->c3Cancel($order));
        $total = $invoice->fresh()->total;

        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame(InvoiceAfterDocuments::CANCELLED, $after['state']);
        // التسوية: الإجمالي − الإشعارات = الصافي، والمسدَّد − الصافي = رصيد العميل الدائن، والمردود نقدًا 0
        $this->assertSame([120.0, 120.0, 0.0, $paid, 0.0, 0.0, $paid], [$after['total'], $after['credited'], $after['net'], $after['paid'], $after['refunded'], $after['outstanding'], $after['customer_credit']]);
        $this->assertSame($after['net'], round($after['total'] - $after['credited'], 3));
        $this->assertSame($after['customer_credit'], round($after['paid'] - $after['net'], 3));

        $t = $this->text($invoice);
        foreach (['CN-000001', 'CN-000002', 'خصم على الورد', 'إشعارات دائنة', 'ملغاة', 'المردود نقدًا للعميل'] as $needle) {
            $this->assertStringContainsString($needle, $t, $needle);
        }
        $this->assertSame($total, $invoice->fresh()->total, 'the issued invoice is untouched');
        $this->assertSame(120.0, round((float) $invoice->fresh()->items()->sum('line_total'), 3), 'its lines are untouched');
        if ($paid > 0) {
            $this->assertStringContainsString('رصيد العميل الدائن', $t);
        } else {
            $this->assertStringNotContainsString('رصيد العميل الدائن', $t);
        }
    }

    public function test_a_discount_alone_names_the_partly_cancelled_state_only_after_a_cancellation_and_still_shows_its_note(): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));

        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame(InvoiceAfterDocuments::ISSUED, $after['state']);
        $this->assertSame(110.0, $after['net']);
        $this->assertStringContainsString('CN-000001', $this->text($invoice));
    }

    public function test_an_invoice_without_notes_or_with_an_unnamed_manual_note_keeps_main_s_paper(): void
    {
        $plain = $this->c3Billed([[$this->rose, 4]]);
        $this->assertNull(InvoiceAfterDocuments::for($plain->fresh()));
        $this->assertStringNotContainsString('data-after-documents', CustomerInvoiceController::paper($this->shop->id, $plain->fresh(), 0.0, 40.0, null)->render());

        $this->assertSame([], $this->c3Door($plain, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertNull(InvoiceAfterDocuments::for($plain->fresh()), 'an unnamed manual note is main\'s paper');
        $inv = $plain->fresh();
        $this->assertStringNotContainsString('data-after-documents', CustomerInvoiceController::paper($this->shop->id, $inv, 0.0, $inv->outstanding(), null)->render());
    }

    public function test_a_partly_cancelled_consolidated_invoice_says_so(): void
    {
        $this->hotel->update(['monthly_billing' => true, 'payment_terms_days' => 30]);
        $a = $this->c3Sale([[$this->bag, 1], [$this->rose, 4]]);
        $b = $this->c3Sale([[$this->rose, 3]]);
        $invoice = CustomerInvoices::consolidate($this->hotel, [$a->id, $b->id], [], $this->owner->id)->fresh();
        $this->assertNull($this->c3Cancel($b));

        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame(InvoiceAfterDocuments::PARTLY_CANCELLED, $after['state']);
        $this->assertSame(120.0, $after['net']);
        $this->assertStringContainsString('ملغاة جزئيًّا', $this->text($invoice));
    }

    private function cancelledWithFifty(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        CustomerPayments::record($this->shop->id, $this->hotel, 50, ['method' => 'نقدي'], [$invoice->id => 50.0], $this->owner->id);
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $this->assertNull($this->c3Cancel($order));

        return [$invoice, $order];
    }

    public function test_the_credit_this_invoice_created_is_told_apart_from_the_customers_total_credit_and_debts_elsewhere(): void
    {
        [$invoice] = $this->cancelledWithFifty();

        // وحده: ما نشأ عن هذه الفاتورة = المسدَّد − الصافي − المردود نقدًا = 50، وهو الكلّيّ أيضًا
        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame([50.0, 50.0, 0.0], [$after['customer_credit'], $after['customer_credit_total'], $after['owed_elsewhere']]);

        // دَينٌ على فاتورةٍ أخرى: يظهر بذاته ولا يُطرح من الرصيد ولا من ما نشأ عن هذه
        $other = $this->c3Billed([[$this->rose, 4]]);
        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame([50.0, 50.0, 40.0], [$after['customer_credit'], $after['customer_credit_total'], $after['owed_elsewhere']]);
        $t = $this->text($invoice);
        foreach (['رصيد دائن نشأ عن هذه الفاتورة', 'رصيد العميل الدائن الكلّي', 'المستحق على العميل في غير هذه الفاتورة', 'حتى تاريخ الطباعة'] as $needle) {
            $this->assertStringContainsString($needle, $t, $needle);
        }

        // فاتورةٌ أخرى سُدّدت من دفعةٍ لها: لا تمسّ شيئًا من الرقمين
        CustomerPayments::record($this->shop->id, $this->hotel, 40, ['method' => 'نقدي'], [$other->id => 40.0], $this->owner->id);
        $after = InvoiceAfterDocuments::for($invoice->fresh());
        $this->assertSame([50.0, 50.0, 0.0], [$after['customer_credit'], $after['customer_credit_total'], $after['owed_elsewhere']]);
    }

    public function test_the_total_credit_changes_with_time_while_the_credit_of_the_invoice_does_not(): void
    {
        [$invoice] = $this->cancelledWithFifty();
        $before = InvoiceAfterDocuments::for($invoice->fresh());

        // دفعةٌ لاحقةٌ بلا فاتورة: رصيدُ العميل الكلّيّ يزيد 30، وما نشأ عن هذه الفاتورة كما هو
        CustomerPayments::record($this->shop->id, $this->hotel, 30, ['method' => 'نقدي', 'auto_allocate' => false], [], $this->owner->id);
        $later = InvoiceAfterDocuments::for($invoice->fresh());

        $this->assertSame([50.0, 50.0], [$before['customer_credit'], $before['customer_credit_total']]);
        $this->assertSame([50.0, 80.0], [$later['customer_credit'], $later['customer_credit_total']]);
        $this->assertSame(Carbon::now()->format('Y-m-d'), $later['as_of']);
    }

    public function test_the_big_figure_stays_the_issued_total_and_the_net_is_only_in_the_summary(): void
    {
        [$invoice] = $this->cancelledWithFifty();
        $inv = $invoice->fresh();
        $html = CustomerInvoiceController::paper($this->shop->id, $inv, $inv->paidTotal(), $inv->outstanding(), null)->render();

        $this->assertMatchesRegularExpression('#class="fig">\s*120\.000#u', $html, 'the heading is the invoice total as issued');
        $this->assertStringContainsString('ملغاة', $html, 'and its status sits beside it');
        // والصافي (0.000) في سلّم التسوية وحده
        $this->assertDoesNotMatchRegularExpression('#class="fig">\s*0\.000#u', $html);
        $this->assertStringContainsString('صافي الفاتورة بعد الإشعارات', $html);
    }

    public function test_a_credit_note_named_to_an_order_says_its_type_and_an_unnamed_one_stays_as_on_main(): void
    {
        [$invoice, $order] = $this->cancelledWithFifty();
        [$discount, $cancel] = CustomerCreditNote::orderBy('id')->get()->all();
        $kind = fn ($n) => collect(DocumentPaper::forCreditNote($n->fresh('invoice'))['meta'])->firstWhere('label', 'نوع الإشعار')['value'] ?? null;

        $this->assertSame('خصم على بنود الطلب '.$order->number, $kind($discount));
        $this->assertSame('إلغاء الطلب '.$order->number, $kind($cancel));

        // إشعارٌ بلا طلب (فاتورةٌ أخرى): لا سطرَ للنوع — ورقتُه ورقةُ main
        $plain = $this->c3Billed([[$this->rose, 4]]);
        $this->assertSame([], $this->c3Door($plain, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertNull($kind(CustomerCreditNote::where('customer_invoice_id', $plain->id)->sole()));
    }
}
