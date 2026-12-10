<?php

namespace Tests\Feature;

use App\Models\BoutiqueReturn;
use App\Models\BoutiqueSettlement;
use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Support\BoutiquePartialReturns;
use App\Support\BoutiqueReturns;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\InvoiceLoyalty;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BoutiqueReturnMatrix;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مصفوفةُ مرتجع البوتيك · الباب (ب): إشعارُ دائنٍ بالبنود يسمّي قطعةَ البوتيك وحالَها — بيانات اصطناعيّة.
 *
 * الفاتورةُ: حقيبتان (١٠٠) وورد (٢٠) آجلًا للفندق، وحقيبةٌ نقدًا من الصندوق. الحصّةُ: عمولةُ ١٠٪ فللحقيبة ٤٥ صافيًا.
 * المفاتيحُ التي يحتاجها هذا البابُ ثلاثة (`CustomerInvoices::creditNote`): قواعدُ نقاط الإرجاع، وإرجاعُ القطع، وخصمُها
 * من الورقة القادمة. وهي مطفأةٌ في الإنتاج اليوم — فالبابُ مردودٌ ولا يكتب شيئًا.
 *
 *  - قبل الورقة (مفاتيحُ مشغّلة): يُخصم من ورقتها القادمة مرّة، وتعود القطعةُ إلى الرفّ — صحيح.
 *  - بعد الورقة، قبل السداد: مرتجعٌ على الورقة؛ بشرط اتّفاقيةٍ موثّقٍ يُخفَّض ما يُدفع (2160) وإلّا ينتظر المحاسب
 *    ويبقى المستحقُّ كاملًا حتى يُحسم (نافذةُ خطر موثّقة: `...waits_for_the_accountant...`) — لا يُسقَط.
 *  - بعد السداد: مطالبةٌ على البوتيك (1370) — صحيح، لا تُسقَط.
 */
class ABoutiqueReturnMatrixLinesNoteDoorTest extends TestCase
{
    use BoutiqueReturnMatrix, RefreshDatabase, TurnsAccountingPoliciesOn;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildShop('mx-lines@abaad.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function terms(bool $on): void
    {
        $this->lama->update($on ? ['returns_terms' => BoutiqueReturns::TERMS_SELLABLE, 'returns_terms_ref' => 'ع 1'] : ['returns_terms' => null, 'returns_terms_ref' => null]);
    }

    private function prepare(string $timing): CustomerInvoice
    {
        $invoice = $this->creditInvoice();
        $this->till([['bag', 1]]);
        $this->assertSame(['qty' => 3.0, 'gross' => 150.0, 'commission' => 15.0, 'net' => 135.0, 'lines' => 1], $this->statement());
        if ($timing !== 'before') {
            $sheet = $this->issueSheet();
            $timing === 'paid' && $this->payExpense($sheet);
        }
        $this->returnDay($timing !== 'before');

        return $invoice;
    }

    /* ═══ المفاتيح مطفأة (الإنتاج اليوم) ومفاتيحُ ناقصة: يُردّ ولا يُكتب شيء ═══ */

    /** @return array<string, array{string, string, int}> */
    public static function refusedCells(): array
    {
        $cells = [];
        foreach (['all keys off (production today)' => 'off', 'return rules only' => 'rules', 'rules + partial returns, netting off' => 'no_netting'] as $label => $keys) {
            foreach (['before the sheet' => 'before', 'after the sheet' => 'after', 'after payout' => 'paid'] as $when => $timing) {
                foreach (['partial 1' => 1, 'full 2' => 2] as $shape => $qty) {
                    // الخصمُ من الورقة القادمة لا يُسأل عنه بعد أن حملت الورقةُ القطعةَ — فيمرّ فيما بعد الورقة
                    if ($keys === 'no_netting' && $timing !== 'before') {
                        continue;
                    }
                    $cells["$label | $when | $shape"] = [$keys, $timing, $qty];
                }
            }
        }

        return $cells;
    }

    #[DataProvider('refusedCells')]
    public function test_the_lines_door_is_refused_safely_and_writes_nothing_while_a_key_is_off(string $keys, string $timing, int $qty): void
    {
        match ($keys) {
            'rules' => $this->policyOn((int) $this->shop->id, InvoiceLoyalty::RETURN_RULES, true, '2027-02-01'),
            'no_netting' => array_map(fn ($k) => $this->policyOn((int) $this->shop->id, $k, true, '2027-02-01'), [InvoiceLoyalty::RETURN_RULES, BoutiquePartialReturns::POLICY]),
            default => null,
        };
        $invoice = $this->prepare($timing);
        $before = $this->snap();

        $this->linesNote($invoice, $qty, 'mx-r')->assertSessionHasErrors('lines');
        $this->assertSame($before, $this->snap(), 'كتب البابُ المردودُ شيئًا');
        $this->linesNote($invoice, $qty, 'mx-r')->assertSessionHasErrors('lines');
        $this->assertSame($before, $this->snap(), 'كتب المكرَّرُ شيئًا');
        $this->assertBooksSound('بعد ردّ الإرجاع بالبنود');
    }

    /* ═══ المفاتيح مشغّلة ═══ */

    /** @return array<string, array{int}> */
    public static function quantities(): array
    {
        return ['partial 1' => [1], 'full 2' => [2]];
    }

    #[DataProvider('quantities')]
    public function test_before_the_sheet_the_piece_is_netted_from_its_sheet_once_and_goes_back_to_the_shelf(int $qty): void
    {
        $this->keysOn();
        $invoice = $this->prepare('before');
        $before = $this->snap();
        $left = 3 - $qty;     // ما يبقى من الحقائب: غير المرتجعة

        $this->linesNote($invoice, $qty, 'mx-b')->assertSessionHasNoErrors();
        $once = $this->snap();

        $this->assertSame([
            'statement' => [$before['statement'], ['qty' => (float) $left, 'gross' => 50.0 * $left, 'commission' => 5.0 * $left, 'net' => 45.0 * $left, 'lines' => 1]],
            'sales_returns' => [0.0, 50.0 * $qty],
            'receivable' => [120.0, 120.0 - 50.0 * $qty],
            'customer' => [120.0, 120.0 - 50.0 * $qty],
            'bag' => [47, 47 + $qty],
            'entries' => [$before['entries'], $before['entries'] + 1],
            'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 2],
            'notes' => [0, 1],
            'nettings' => [0, 1],
        ], $this->moved($before, $once));
        $this->assertSame([$before['sheets'], $before['2160'], $before['1370'], $before['boutique_returns']], [$once['sheets'], $once['2160'], $once['1370'], $once['boutique_returns']], 'قبل الورقة: لا ورقة ولا مطالبة ولا مرتجعَ ما بعد الورقة');

        $this->linesNote($invoice, $qty, 'mx-b')->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());

        // والورقةُ تحمل ما بقي بالبيسة، وتختم الخصمَ مرّة
        $sheet = $this->issueSheet();
        $this->assertSame([50.0 * $left, 5.0 * $left, 45.0 * $left], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net]);
        $this->assertSame(45.0 * $left, $this->bal('boutique_payable'));
        $this->payExpense($sheet);
        $this->assertSame([1000.0 - 45.0 * $left, 0.0, 0.0], [$this->bank(), $this->bal('boutique_payable'), $this->bal('boutique_receivable')]);
        $this->assertBooksSound('بعد خصم المرتجع من الورقة وسدادها');
    }

    #[DataProvider('quantities')]
    public function test_after_the_sheet_with_documented_terms_the_unpaid_sheet_pays_only_what_stayed(int $qty): void
    {
        $this->keysOn();
        $this->terms(true);
        $invoice = $this->prepare('after');
        $before = $this->snap();

        $this->linesNote($invoice, $qty, 'mx-a')->assertSessionHasNoErrors();
        $once = $this->snap();

        $this->assertSame([
            '2160' => [135.0, 135.0 - 45.0 * $qty],
            'sales_returns' => [0.0, 50.0 * $qty],
            'receivable' => [120.0, 120.0 - 50.0 * $qty],
            'customer' => [120.0, 120.0 - 50.0 * $qty],
            'bag' => [47, 47 + $qty],
            'entries' => [$before['entries'], $before['entries'] + 2],
            'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 4],
            'notes' => [0, 1],
            'boutique_returns' => [0, 1],
            'payable' => [[135.0], [135.0 - 45.0 * $qty]],
            'return_notes' => [[], [[BoutiqueReturn::REDUCED, 45.0 * $qty, BoutiqueReturn::SELLABLE]]],
        ], $this->moved($before, $once));
        $this->assertSame([$before['sheets'], $before['statement'], $before['1370']], [$once['sheets'], $once['statement'], $once['1370']], 'الورقةُ كما صدرت');

        $this->linesNote($invoice, $qty, 'mx-a')->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');

        $this->payExpense(BoutiqueSettlement::firstOrFail());
        $this->assertSame([1000.0 - (135.0 - 45.0 * $qty), 0.0, 0.0], [$this->bank(), $this->bal('boutique_payable'), $this->bal('boutique_receivable')]);
        $this->assertBooksSound('بعد المرتجع على ورقة غير مسدّدة وسدادها');
    }

    #[DataProvider('quantities')]
    public function test_after_payout_with_documented_terms_the_return_is_a_claim_on_the_boutique_not_dropped(int $qty): void
    {
        $this->keysOn();
        $this->terms(true);
        $invoice = $this->prepare('paid');
        $before = $this->snap();
        $this->assertSame([865.0, 0.0], [$before['bank'], $before['2160']]);

        $this->linesNote($invoice, $qty, 'mx-p')->assertSessionHasNoErrors();
        $once = $this->snap();

        $this->assertSame([
            '1370' => [0.0, 45.0 * $qty],
            'sales_returns' => [0.0, 50.0 * $qty],
            'receivable' => [120.0, 120.0 - 50.0 * $qty],
            'customer' => [120.0, 120.0 - 50.0 * $qty],
            'bag' => [47, 47 + $qty],
            'entries' => [$before['entries'], $before['entries'] + 2],
            'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 4],
            'notes' => [0, 1],
            'boutique_returns' => [0, 1],
            'return_notes' => [[], [[BoutiqueReturn::CLAIM, 45.0 * $qty, BoutiqueReturn::SELLABLE]]],
        ], $this->moved($before, $once));

        $this->linesNote($invoice, $qty, 'mx-p')->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');
        $this->assertBooksSound('بعد المرتجع على ورقة مسدّدة');
    }

    /**
     * نافذةُ خطرٍ موثّقة (ليست ثغرةَ إسقاط): بلا شرطِ اتّفاقيةٍ موثّقٍ للبوتيك يُكتب المرتجعُ «ينتظر المحاسب» ولا ينقص
     * مستحقُّ الورقة غيرِ المسدَّدة، فتُدفع كاملةً بما فيها ثمنُ القطعة المردودة؛ ثمّ يتحوّل ما حُسم إلى مطالبةٍ على البوتيك.
     */
    public function test_after_the_sheet_without_terms_it_waits_for_the_accountant_and_an_unpaid_sheet_still_shows_the_full_payable(): void
    {
        $this->keysOn();
        $invoice = $this->prepare('after');
        $before = $this->snap();

        $this->linesNote($invoice, 1, 'mx-w')->assertSessionHasNoErrors();
        $once = $this->snap();

        $this->assertSame([
            'sales_returns' => [0.0, 50.0], 'receivable' => [120.0, 70.0], 'customer' => [120.0, 70.0], 'bag' => [47, 48],
            'entries' => [$before['entries'], $before['entries'] + 1], 'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 2],
            'notes' => [0, 1], 'boutique_returns' => [0, 1],
            'return_notes' => [[], [[BoutiqueReturn::REVIEW, 45.0, BoutiqueReturn::SELLABLE]]],
        ], $this->moved($before, $once));
        $this->assertSame([135.0, [135.0]], [$once['2160'], $once['payable']], 'مستحقُّ الورقة كاملٌ ما دام المرتجعُ ينتظر');

        // يُدفع كاملًا — ثمّ يُحسم المرتجعُ على البوتيك فيصير مطالبةً (لا يُسقَط)
        $sheet = BoutiqueSettlement::firstOrFail();
        $this->payExpense($sheet);
        $this->assertSame([865.0, 0.0, 0.0], [$this->bank(), $this->bal('boutique_payable'), $this->bal('boutique_receivable')]);
        BoutiqueReturns::review(BoutiqueReturn::firstOrFail(), 'boutique', 'قرار المحاسب');
        $this->assertSame([45.0, BoutiqueReturn::CLAIM], [$this->bal('boutique_receivable'), BoutiqueReturn::firstOrFail()->status]);
        $this->assertBooksSound('بعد حسم المرتجع');
    }

    /** وما لا يمرّ بالمفاتيح يبقى: قطعةُ متجرٍ آخر لا يُسأل عنها بوتيك — ورقُ المتجر يُرجَع كما كان بلا قطع */
    public function test_the_shops_own_line_is_returned_by_lines_without_any_boutique_effect(): void
    {
        $this->keysOn();
        $invoice = $this->prepare('before');
        $before = $this->snap();
        $key = $this->lineKey($invoice, 'rose');

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['reason' => 'ورد', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mx-rose', 'lines' => [['key' => $key, 'quantity' => 1]]])->assertSessionHasNoErrors();
        $once = $this->snap();
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['nettings'], $before['bag']], [$once['statement'], $once['sheets'], $once['2160'], $once['nettings'], $once['bag']]);
        $this->assertSame([0.0, 10.0, 110.0], [$before['sales_returns'], $once['sales_returns'], $once['customer']]);
        $this->assertBooksSound('بعد إرجاع ورد المتجر');
    }

    /* ═══ مفتاحُ قيد يوم البيع: الخصمُ من الورقة القادمة يبقى صحيحًا ═══ */

    public function test_with_sale_accrual_a_piece_netted_before_its_sheet_is_trimmed_off_2160_when_the_sheet_issues(): void
    {
        $this->keysOn(accrual: true);
        $invoice = $this->prepare('before');
        $this->assertSame(135.0, $this->bal('boutique_payable'), 'استُحقّ يومَ البيع');
        $this->linesNote($invoice, 1, 'mx-acc')->assertSessionHasNoErrors();
        // قبل الورقة: القيدُ يومَ البيع كما كان — والخصمُ يُسوّى حين تصدر الورقة (لا قيدَ للمرتجع قبلها)
        $this->assertSame(135.0, $this->bal('boutique_payable'));

        $sheet = $this->issueSheet();
        $this->assertSame([100.0, 10.0, 90.0], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net]);
        $this->assertSame(90.0, $this->bal('boutique_payable'), 'الورقةُ عدّلت المستحقَّ إلى صافيها');
        $this->payExpense($sheet);
        $this->assertSame([910.0, 0.0], [$this->bank(), $this->bal('boutique_payable')]);
        $this->assertBooksSound('بعد خصم المرتجع مع قيد يوم البيع');
    }

    /* ═══ مستحقُّ فواتير العملاء (فاتورةٌ بلا طلب): بابُها بالقطع مردودٌ بعد الورقة ═══ */

    private function directInvoice(): CustomerInvoice
    {
        $invoice = CustomerInvoices::issue(CustomerInvoices::create($this->shop->id, $this->hotel, ['branch_id' => $this->branch->id], array_map(
            fn ($l) => ['product_id' => $this->{$l[0]}->id, 'description' => $this->{$l[0]}->name, 'quantity' => $l[1], 'unit_price' => (float) $this->{$l[0]}->price],
            [['bag', 2], ['rose', 2]]), $this->owner->id), $this->owner->id);
        CustomerPayments::record($this->shop->id, $this->hotel, 120.0, ['method' => 'نقدي'], [$invoice->id => 120.0], $this->owner->id);

        return $invoice;
    }

    /** @return array<string, array{string}> */
    public static function timings(): array
    {
        return ['before the sheet' => ['before'], 'after the sheet, unpaid' => ['after'], 'after payout' => ['paid']];
    }

    #[DataProvider('timings')]
    public function test_with_invoice_dues_a_money_only_return_note_on_a_direct_invoice_is_refused_safely_it_must_name_its_pieces(string $timing): void
    {
        $this->keysOn(dues: true);
        $invoice = $this->directInvoice();
        if ($timing !== 'before') {
            $sheet = $this->issueSheet();
            $timing === 'paid' && $this->payExpense($sheet);
        }
        $this->returnDay($timing !== 'before');
        $before = $this->snap();

        $this->moneyNote($invoice, 50.0, 'mx-dm')->assertSessionHasErrors('pieces');
        $this->assertSame($before, $this->snap(), 'كتب البابُ المردودُ شيئًا');
        $this->assertBooksSound('بعد ردّ إشعار المبلغ');
    }

    public function test_with_invoice_dues_naming_the_piece_before_its_sheet_reverses_the_boutique_due_once(): void
    {
        $this->keysOn(dues: true);
        $invoice = $this->directInvoice();
        $this->assertSame(90.0, $this->bal('boutique_payable'), 'استُحقّ يومَ إصدار الفاتورة');
        $this->returnDay(false);
        $before = $this->snap();
        $item = (int) $invoice->items()->where('product_id', $this->bag->id)->value('id');
        $door = fn () => $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 50, 'reason' => 'إرجاع', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mx-dp', 'pieces' => [$item => ['quantity' => 1, 'sellable' => 1]]]);

        $door()->assertSessionHasNoErrors();
        $once = $this->snap();
        $expect = [
            '2160' => [90.0, 45.0], 'sales_returns' => [0.0, 50.0], 'receivable' => [0.0, -50.0],
            'entries' => [$before['entries'], $before['entries'] + 2], 'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 4],
            'notes' => [0, 1], 'invoice_returns' => [0, 1],
            'invoice_lines' => [$before['invoice_lines'], [['returned_quantity' => 1.0, 'returned_net' => 45.0, 'voided_at' => null, 'boutique_settlement_id' => null]]],
            'statement' => [['qty' => 2.0, 'gross' => 100.0, 'commission' => 10.0, 'net' => 90.0, 'lines' => 1], ['qty' => 1.0, 'gross' => 50.0, 'commission' => 5.0, 'net' => 45.0, 'lines' => 1]],
        ];
        $moved = $this->moved($before, $once);
        ksort($expect);
        ksort($moved);
        $this->assertSame($expect, $moved);
        $this->assertSame($before['bag'], $once['bag'], 'فاتورةٌ بلا طلب: لا مخزونَ تحرّك عند بيعها ولا عند ردّها');

        $door()->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');
        $sheet = $this->issueSheet();
        $this->assertSame([50.0, 5.0, 45.0], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net]);
        $this->assertBooksSound('بعد إرجاع قطعة فاتورة قبل ورقتها');
    }

    /** @return array<string, array{string}> */
    public static function afterTimings(): array
    {
        return ['after the sheet, unpaid' => ['after'], 'after payout' => ['paid']];
    }

    #[DataProvider('afterTimings')]
    public function test_with_invoice_dues_naming_a_piece_its_sheet_carried_is_refused_safely_pending_the_owners_decision(string $timing): void
    {
        $this->keysOn(dues: true);
        $invoice = $this->directInvoice();
        $sheet = $this->issueSheet();
        $timing === 'paid' && $this->payExpense($sheet);
        $this->returnDay(true);
        $before = $this->snap();
        $item = (int) $invoice->items()->where('product_id', $this->bag->id)->value('id');

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 50, 'reason' => 'إرجاع', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mx-dq', 'pieces' => [$item => ['quantity' => 1, 'sellable' => 1]]])
            ->assertSessionHasErrors('amount');
        $this->assertSame($before, $this->snap(), 'كتب البابُ المردودُ شيئًا');
        $this->assertBooksSound('بعد ردّ مرتجع بند حملته ورقة');
    }

    /** الخصمُ المتّفقُ عليه على فاتورةٍ بلا طلب لا يمسّ البوتيك — القرارُ بيد المالك (مثلُ الباب بمبلغ على طلب) */
    public function test_with_invoice_dues_a_discount_note_documents_the_gap_the_boutiques_line_is_untouched(): void
    {
        $this->keysOn(dues: true);
        $invoice = $this->directInvoice();
        $sheet = $this->issueSheet();
        $this->returnDay(true);
        $before = $this->snap();

        // الخيار «ب» (قرار المالك 2026-12-09 — `BoutiqueAmountCap`): خصمٌ بمبلغٍ فوق ما بقي للورد (20.000) يُردّ ولا يكتب شيئًا
        $this->moneyNote($invoice, 50.0, 'mx-dd-over', CustomerCreditNote::DISCOUNT)->assertSessionHasErrors();
        $this->assertSame($before, $this->snap(), 'كتب الخصمُ المردودُ شيئًا');
        $this->moneyNote($invoice, 20.0, 'mx-dd', CustomerCreditNote::DISCOUNT)->assertSessionHasNoErrors();
        $once = $this->snap();
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['invoice_lines'], $before['invoice_returns']], [$once['statement'], $once['sheets'], $once['2160'], $once['invoice_lines'], $once['invoice_returns']]);
        $this->moneyNote($invoice, 20.0, 'mx-dd', CustomerCreditNote::DISCOUNT)->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap());
        $this->assertSame(90.0, (float) $sheet->net);
    }
}
