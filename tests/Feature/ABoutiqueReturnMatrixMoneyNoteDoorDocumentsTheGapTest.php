<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BoutiqueReturnMatrix;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مصفوفةُ مرتجع البوتيك · الباب (ج): إشعارُ دائنٍ بمبلغٍ وسببُه «إرجاع» على فاتورةٍ مصدرُها طلب — بيانات اصطناعيّة.
 *
 * ═══ ما يقوله الاختبارُ (وهو سلوكُ اليوم، لا ما يجب أن يكون) ═══
 *
 * قرارُ اللجنة (R12 وG6 وEx3): مرتجعُ قطعةِ بوتيك قبل الورقة يعكس حصّةَ البوتيك مرّة، وبعد الورقة قبل السداد
 * تبقى الحصّةُ ويُخفَّض به ما يُدفع للبوتيك، وبعد السداد يصير مطالبةً على البوتيك (1370) لا يُسقَط بصمت.
 *
 * والإشعارُ بمبلغٍ **لا يقرأ البوتيك أصلًا** (`CustomerInvoices::creditNote` — «الإشعارُ بمبلغٍ لا يقرؤهما: هو main حرفًا»،
 * والسياستان تُقرآن للإرجاع بالبنود وحده). فمن أيّ توقيتٍ ومن أيّ مفتاحٍ:
 *   - لا تنقص ورقةُ البوتيك ولا كشفُه ولا 2160، ولا مطالبةَ في 1370، ولا تعود القطعةُ إلى الرفّ؛
 *   - والمتجرُ يردّ للعميل ماله ويبقى مدينًا للبوتيك بثمن قطعةٍ رُدّت.
 * فكلُّ اختبارٍ هنا اسمُه `documents_the_gap`: يثبّت السلوكَ الحاليَّ ليُرى، ولا يعدّه سليمًا.
 *
 * ولا مفتاحَ يغلق هذه الثغرة — يُثبَت أنّ تشغيلَ كلّ المفاتيح (بما فيها قيدُ يوم البيع) لا يغيّرها.
 */
class ABoutiqueReturnMatrixMoneyNoteDoorDocumentsTheGapTest extends TestCase
{
    use BoutiqueReturnMatrix, RefreshDatabase, TurnsAccountingPoliciesOn;

    protected function setUp(): void
    {
        parent::setUp();
        $this->buildShop('mx-money@abaad.om');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** @return array<string, array{string, string, float}> */
    public static function cells(): array
    {
        $cells = [];
        foreach (['keys off (production today)' => 'off', 'keys on (returns+netting+rounding)' => 'on', 'keys on + sale accrual' => 'accrual'] as $label => $keys) {
            foreach (['before the sheet' => 'before', 'after the sheet, unpaid' => 'after', 'after payout' => 'paid'] as $when => $timing) {
                foreach (['partial 50' => 50.0, 'full 120' => 120.0] as $shape => $amount) {
                    $cells["$label | $when | $shape"] = [$keys, $timing, $amount];
                }
            }
        }

        return $cells;
    }

    #[DataProvider('cells')]
    public function test_a_money_only_return_note_documents_the_gap_the_boutique_share_and_shelf_do_not_move(string $keys, string $timing, float $amount): void
    {
        $keys !== 'off' && $this->keysOn(accrual: $keys === 'accrual');
        $invoice = $this->creditInvoice();          // حقيبتان (١٠٠) وورد (٢٠) = ١٢٠ آجلًا للفندق
        $this->till([['bag', 1]]);                  // وحقيبةٌ نقدًا — ثلاثُ حقائب: إجماليّ ١٥٠ وعمولة ١٥ وصافٍ ١٣٥
        $accrued = $keys === 'accrual';
        $this->assertSame($accrued ? 135.0 : 0.0, $this->bal('boutique_payable'), 'ما يُقيَّد يومَ البيع');

        $sheet = null;
        if ($timing !== 'before') {
            $sheet = $this->issueSheet();
            $timing === 'paid' && $this->payExpense($sheet);
        }
        $this->returnDay($timing !== 'before');
        $before = $this->snap();

        $this->moneyNote($invoice, $amount, 'mx-'.$timing)->assertSessionHasNoErrors();
        $once = $this->snap();

        // ما يتحرّك: إشعارٌ واحد، ومردودُ مبيعاتٍ، وذمّةُ العميل — وكلُّ ما للبوتيك والرفّ يبقى كما كان
        $this->assertSame([
            'sales_returns' => [0.0, $amount],
            'receivable' => [120.0, 120.0 - $amount],
            'customer' => [120.0, 120.0 - $amount],
            'entries' => [$before['entries'], $before['entries'] + 1],
            'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 2],
            'notes' => [0, 1],
        ], $this->moved($before, $once));
        // ثغرة: قطعةٌ رُدّت ولا أثرَ لها عند البوتيك
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['1370'], $before['bag'], $before['nettings'], $before['boutique_returns'], $before['payable']],
            [$once['statement'], $once['sheets'], $once['2160'], $once['1370'], $once['bag'], $once['nettings'], $once['boutique_returns'], $once['payable']],
            'ثغرة معروفة: إشعارُ المبلغ لا يمسّ حصّةَ البوتيك ولا رفَّه');
        $this->assertSame(0.0, $once['tax']);

        // والضغطةُ المكرّرة بالرمز نفسِه لا تكتب شيئًا
        $this->moneyNote($invoice, $amount, 'mx-'.$timing)->assertSessionHasNoErrors();
        $this->assertSame($once, $this->snap(), 'المكرَّر كتب');
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());

        // وما بقي للبوتيك على ورقته ما كان — أيَّ توقيتٍ: الورقةُ التي ستصدر أو صدرت تحمل القطعة المردودة
        if ($timing === 'before') {
            $sheet = $this->issueSheet();
            $this->assertSame([150.0, 15.0, 135.0], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net], 'ثغرة: الورقةُ تحمل القطعة التي ردّها الفندق');
        }
        if ($timing !== 'paid') {
            $this->payExpense($sheet);
            $this->assertSame(865.0, $this->bank(), 'ثغرة: خرج للبوتيك ١٣٥ بما فيها ثمنُ القطعة المردودة');
        } else {
            $this->assertSame(0.0, $once['1370'], 'ثغرة: بعد السداد لا مطالبةَ على البوتيك بما رُدّ');
            $this->assertSame(865.0, $this->bank());
        }
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('boutique_receivable'));
        $this->assertBooksSound('بعد إشعار المبلغ وسداد الورقة');
    }

    /**
     * إشعارُ «خصمٍ متّفقٍ عليه» لا يُرجع قطعةً: يخفّض السعرَ فيتحمّله المتجرُ وحدَه (قرارُ المالك والمحاسب لم يُتّخذ بعدُ:
     * عمولةٌ على السعر المخفَّض، أو سعرٌ متّفقٌ عليه للبوتيك). فيُثبَّت السلوكُ ولا يُعدّ سليمًا: الورقةُ كما هي.
     */
    #[DataProvider('discountTimings')]
    public function test_a_discount_note_documents_the_gap_the_shop_alone_bears_it_pending_the_owners_decision(string $timing): void
    {
        $invoice = $this->creditInvoice();
        $this->till([['bag', 1]]);
        $sheet = null;
        if ($timing !== 'before') {
            $sheet = $this->issueSheet();
            $timing === 'paid' && $this->payExpense($sheet);
        }
        $this->returnDay($timing !== 'before');
        $before = $this->snap();

        $this->moneyNote($invoice, 50.0, 'mx-d-'.$timing, CustomerCreditNote::DISCOUNT)->assertSessionHasNoErrors();
        $once = $this->snap();
        $this->assertSame(['sales_returns', 'receivable', 'customer', 'entries', 'journal_lines', 'notes'], array_keys($this->moved($before, $once)));
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['1370'], $before['bag']], [$once['statement'], $once['sheets'], $once['2160'], $once['1370'], $once['bag']], 'الخصمُ لا يمسّ البوتيك ولا الرفّ');

        $this->moneyNote($invoice, 50.0, 'mx-d-'.$timing, CustomerCreditNote::DISCOUNT)->assertSessionHasNoErrors();
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->where('basis', CustomerCreditNote::DISCOUNT)->count(), 'الرمزُ المكرَّر أصدر ثانيًا');
        $this->assertBooksSound('بعد إشعار خصم');
    }

    /** @return array<string, array{string}> */
    public static function discountTimings(): array
    {
        return ['before the sheet' => ['before'], 'after the sheet, unpaid' => ['after'], 'after payout' => ['paid']];
    }

    /**
     * والضريبةُ (٥٪) تتبع الإشعارَ وحدَه: تنقص 2300 بنسبة ما رُدّ، والبوتيك لا يعلم — الثغرةُ نفسُها بأرقام الضريبة.
     */
    #[DataProvider('afterTimings')]
    public function test_a_taxed_money_only_return_note_documents_the_gap_tax_moves_but_the_boutique_does_not(string $timing): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $invoice = $this->creditInvoice();
        $this->till([['bag', 1]]);
        $sheet = $this->issueSheet();
        $timing === 'paid' && $this->payExpense($sheet);
        $this->returnDay(true);
        $before = $this->snap();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 52.5, 'tax_amount' => 2.5, 'reason' => 'إرجاع', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mx-vat'])->assertSessionHasNoErrors();
        $once = $this->snap();
        $this->assertSame([
            'sales_returns' => [0.0, 50.0], 'tax' => [8.5, 6.0], 'receivable' => [126.0, 73.5], 'customer' => [126.0, 73.5],
            'entries' => [$before['entries'], $before['entries'] + 1], 'journal_lines' => [$before['journal_lines'], $before['journal_lines'] + 3], 'notes' => [0, 1],
        ], $this->moved($before, $once), 'الضريبةُ تنقص بنسبة ما رُدّ (٢٫٥) والإيرادُ بالصافي (٥٠)');
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['1370'], $before['bag']], [$once['statement'], $once['sheets'], $once['2160'], $once['1370'], $once['bag']], 'ثغرة معروفة');
        $this->assertBooksSound('بعد إشعار مرتجع بضريبة');
    }

    /** @return array<string, array{string}> */
    public static function afterTimings(): array
    {
        return ['after the sheet, unpaid' => ['after'], 'after payout' => ['paid']];
    }
}
