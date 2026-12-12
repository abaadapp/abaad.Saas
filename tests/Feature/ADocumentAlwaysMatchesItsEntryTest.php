<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Models\JournalEntry;
use App\Support\CustomerInvoices;
use App\Support\DocumentEntryMatch;
use App\Support\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * حارسٌ دائم: المستندُ الفعّال يطابق قيدَه — ولا يكفي أن يصحّ المجموع (قرار المالك على #382).
 */
class ADocumentAlwaysMatchesItsEntryTest extends TestCase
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

    private function discounted(): array
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));

        return [$invoice, $order];
    }

    public function test_the_honest_flow_matches_at_every_stage(): void
    {
        [$invoice, $order] = $this->discounted();
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
        $this->assertNull($this->c3Cancel($order));
        $this->assertSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
        $this->assertSame(2, CustomerCreditNote::count());
    }

    public function test_a_discount_reversed_without_an_offsetting_document_is_caught_though_every_total_is_right(): void
    {
        [$invoice, $order] = $this->discounted();
        $books = fn () => [$this->c3Book('receivable'), $this->c3Book('sales_returns'), $this->c3Book('sales')];
        $before = $books();

        // الطفرة: عكسُ قيد الإشعار بلا مستندٍ يقابله، وقيدٌ يدويٌّ يعيد الأرصدة كما كانت
        $note = CustomerCreditNote::sole();
        Ledger::reverse(JournalEntry::where('sourceable_type', CustomerCreditNote::class)->where('sourceable_id', $note->id)->whereNull('reversed_at')->firstOrFail());
        Ledger::post($this->shop->id, 'تسوية يدويّة', [['account' => 'sales_returns', 'debit' => 10], ['account' => 'receivable', 'credit' => 10]]);

        $this->assertSame($before, $books(), 'every total is still right');
        $this->assertNotSame([], DocumentEntryMatch::mismatches((int) $this->shop->id), 'but the document no longer matches its entry');
    }

    public function test_a_cancellation_note_that_differs_from_its_reversal_is_caught(): void
    {
        [$invoice, $order] = $this->discounted();
        $this->assertNull($this->c3Cancel($order));
        $cancel = CustomerCreditNote::where('source', CustomerInvoices::NOTE_ORDER_CANCELLED)->sole();
        DB::table('customer_credit_notes')->where('id', $cancel->id)->update(['amount' => 120]);

        $found = DocumentEntryMatch::mismatches((int) $this->shop->id);
        $this->assertNotSame([], $found);
        $this->assertStringContainsString($cancel->number, implode(' ', $found));
    }

    public function test_a_manual_note_whose_entry_differs_from_its_print_is_caught(): void
    {
        [$invoice, $order] = $this->discounted();
        DB::table('customer_credit_notes')->where('id', CustomerCreditNote::sole()->id)->update(['amount' => 12]);
        $this->assertNotSame([], DocumentEntryMatch::mismatches((int) $this->shop->id));
    }
}
