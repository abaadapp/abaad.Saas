<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Models\Setting;
use App\Support\CustomerInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\BoutiqueReturnMatrix;
use Tests\Support\TurnsAccountingPoliciesOn;
use Tests\TestCase;

/**
 * مصفوفةُ مرتجع البوتيك · الباب (ج): إشعارُ دائنٍ بمبلغٍ وسببُه «إرجاع» على فاتورةٍ مصدرُها طلب — بيانات اصطناعيّة.
 *
 * ═══ ما يقوله الاختبارُ ═══
 *
 * قرارُ اللجنة (R12 وG6 وEx3): مرتجعُ قطعةِ بوتيك قبل الورقة يعكس حصّةَ البوتيك مرّة، وبعد الورقة قبل السداد
 * تبقى الحصّةُ ويُخفَّض به ما يُدفع للبوتيك، وبعد السداد يصير مطالبةً على البوتيك (1370) لا يُسقَط بصمت.
 *
 * وإشعارُ المبلغ لا يقرأ البوتيك، فكان الفندقُ يردّ للعميل ماله ويُدفع للبوتيك ثمنُ قطعةٍ رُدّت (الثغرة ١).
 * قرارُ المالك: **يُردّ** إشعارُ المبلغ بسببِ «إرجاع» على فاتورةٍ تغطّي طلبًا فيه قطعةُ بوتيك — يُسمّى المُرجَع بالبنود
 * أو يُلغى الطلب. فالخلايا الثمانيَ عشرةَ هنا تُثبت الردَّ وأنّ شيئًا لم يُكتب (لقطةٌ قبل = بعد) من أيّ توقيتٍ ومن أيّ مفتاح.
 *
 * ولا يزال موثَّقًا كما هو (ثغرةٌ مفتوحة): إشعارُ «الخصم» (الثغرة ٢: قرارُ المالك والمحاسب لم يُتّخذ).
 * وإشعارُ الضريبة ٥٪ سببُه «إرجاع» فيدخل في الردّ نفسِه — خلاياه تثبت الردّ وأنّ الضريبة لم تتحرّك.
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
    public function test_a_money_only_return_note_is_refused_and_writes_nothing(string $keys, string $timing, float $amount): void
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

        // الباب HTTP: يُردّ بخطأ تحقّقٍ على حقل المبلغ، ولا يُكتب شيء
        $this->moneyNote($invoice, $amount, 'mx-'.$timing)->assertSessionHasErrors('amount');
        $this->assertSame($before, $this->snap(), 'الإشعارُ المردود كتب');
        $this->assertSame(0, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());

        // والباب المباشر: الاستثناءُ نفسُه وبلا كتابة
        try {
            CustomerInvoices::creditNote($invoice->fresh(), $amount, 0.0, 'إرجاع', null, CustomerInvoices::NOTE_MANUAL, null, CustomerCreditNote::RETURN);
            $this->fail('كان يجب أن يُردّ');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('قطعة بوتيك', $e->getMessage());
        }
        $this->assertSame($before, $this->snap(), 'الاستدعاءُ المباشر كتب');

        // والرمزُ لم يُحرَق: لا يُحفظ إلّا بعد نجاح الإصدار
        $this->assertNull(Cache::get('credit-note:'.$this->shop->id.':mx-'.$timing));

        // فالورقةُ والبنكُ كما كانا: لا إرجاعَ جرى فلا مطالبة
        if ($timing === 'before') {
            $sheet = $this->issueSheet();
            $this->assertSame([150.0, 15.0, 135.0], [(float) $sheet->gross, (float) $sheet->commission, (float) $sheet->net], 'لم يُرجَع شيء فالورقةُ كاملة');
        }
        if ($timing !== 'paid') {
            $this->payExpense($sheet);
        }
        $this->assertSame(865.0, $this->bank());
        $this->assertSame(0.0, $this->bal('boutique_payable'));
        $this->assertSame(0.0, $this->bal('boutique_receivable'));
        $this->assertBooksSound('بعد إشعارٍ مردود وسداد الورقة');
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

    /** فاتورةٌ مصدرُها طلبٌ لا بوتيكَ فيه: إشعارُ المبلغ بسببِ «إرجاع» يمرّ كما كان */
    public function test_a_money_return_on_an_order_invoice_without_boutique_items_still_works(): void
    {
        $invoice = $this->creditInvoice([['rose', 3]]);   // ورد فقط = ٣٠
        $this->assertTrue($invoice->coversOrders());
        $before = $this->snap();

        $this->moneyNote($invoice, 10.0, 'mx-plain')->assertSessionHasNoErrors();
        $once = $this->snap();
        $this->assertSame(1, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertSame([0.0, 10.0], $this->moved($before, $once)['sales_returns']);
        $this->assertSame([$before['statement'], $before['sheets'], $before['2160'], $before['1370']], [$once['statement'], $once['sheets'], $once['2160'], $once['1370']]);

        $this->moneyNote($invoice, 10.0, 'mx-plain')->assertSessionHasNoErrors();   // المكرَّر لا يكتب
        $this->assertSame($once, $this->snap());
        $this->assertBooksSound('بعد إشعار إرجاع على فاتورةٍ بلا بوتيك');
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
    public function test_a_taxed_money_only_return_note_is_refused_and_tax_does_not_move(string $timing): void
    {
        Setting::where('business_id', $this->shop->id)->where('key', 'vat_enabled')->update(['value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $invoice = $this->creditInvoice();
        $this->till([['bag', 1]]);
        $sheet = $this->issueSheet();
        $timing === 'paid' && $this->payExpense($sheet);
        $this->returnDay(true);
        $before = $this->snap();

        $this->post('/admin/customer-invoices/'.$invoice->id.'/credit-note', ['amount' => 52.5, 'tax_amount' => 2.5, 'reason' => 'إرجاع', 'basis' => CustomerCreditNote::RETURN, 'token' => 'mx-vat'])->assertSessionHasErrors();
        $this->assertSame($before, $this->snap(), 'الإشعارُ المردود كتب (والضريبةُ لم تتحرّك)');
        $this->assertSame(0, CustomerCreditNote::where('customer_invoice_id', $invoice->id)->count());
        $this->assertBooksSound('بعد إشعار مردود بضريبة');
    }

    /** @return array<string, array{string}> */
    public static function afterTimings(): array
    {
        return ['after the sheet, unpaid' => ['after'], 'after payout' => ['paid']];
    }
}
