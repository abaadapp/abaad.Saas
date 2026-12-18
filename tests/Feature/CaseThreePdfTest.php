<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\CustomerInvoiceController;
use App\Models\CustomerCreditNote;
use App\Models\Setting;
use App\Support\CustomerPayments;
use App\Support\InvoiceBranding;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * ورقةُ فاتورةٍ أُلغي طلبُها وإشعاراتُها بملفّات PDF حقيقيّة (mPDF) — عربيةً وإنجليزيةً، قصيرةً (بندان) وطويلةً (٤٠ بندًا):
 * الرقمُ الكبير إجماليُّها كما صدرت، وسلّمُ التسوية ينزل تحت جدول المستندات، وبلا عدٍّ ولا رقمٍ مقصوص. وإن وُضع `PDF_OUT` كُتبت الملفّاتُ هناك للفحص بالعين.
 */
class CaseThreePdfTest extends TestCase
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

    public static function variants(): array
    {
        return ['short-ar' => [2, 'ar'], 'short-en' => [2, 'en'], 'long-ar' => [40, 'ar'], 'long-en' => [40, 'en']];
    }

    private function pdf(string $url): string
    {
        $r = $this->get($url);
        $this->assertSame(200, $r->getStatusCode());
        ob_start();
        $r->baseResponse->sendContent();

        return (string) ob_get_clean();
    }

    private static function pages(string $pdf): int
    {
        return count(self::textOpsPerPage($pdf));
    }

    /** @return list<int> عددُ أوامر عرض النصّ (TJ/Tj) في محتوى كلّ صفحة بترتيبها */
    private static function textOpsPerPage(string $pdf): array
    {
        preg_match_all('#(\d+) 0 obj(.*?)endobj#s', $pdf, $m, PREG_SET_ORDER);
        $objs = [];
        foreach ($m as $o) {
            $objs[(int) $o[1]] = $o[2];
        }
        $out = [];
        ksort($objs);
        foreach ($objs as $body) {
            if (! preg_match('#/Type\s*/Page(?!s)#', $body) || ! preg_match('#/Contents\s*(\d+) 0 R#', $body, $c)) {
                continue;
            }
            $raw = '';
            // `(.*)` لا `(.*?)`: المضغوطُ قد ينتهي بـ`\r`، والأقصرُ يتركه لـ`\r?` فيُبتر المحتوى — كما يقرأ `Tests\Support\PdfText`
            if (preg_match('#stream\r?\n(.*)\r?\nendstream#s', $objs[(int) $c[1]] ?? '', $sm)) {
                $raw = (string) (@gzuncompress($sm[1]) ?: $sm[1]);
            }
            $out[] = preg_match_all('#\bTJ\b|\bTj\b#', $raw);
        }

        return $out;
    }

    /**
     * محتوى الصفحة مضغوط، وآخرُ بايتٍ فيه قد يكون أيَّ بايت — ومنها `\r`.
     *
     * القارئُ كان يقتطع المحتوى بـ`(.*?)\r?\nendstream`: فإن انتهى المضغوطُ بـ`\r` أخذه
     * التعبيرُ نهايةَ سطرٍ لا بايتًا من المحتوى، فيفشل فكُّ الضغط وتُقرأ الصفحةُ بلا نصّ.
     * والمضغوطُ يتبدّل بتاريخ اليوم وأرقام الفاتورة، فيقع ذلك مرّةً من بضع مئات: اختبارٌ
     * يسقط على طلبٍ لم يمسّ الورق ثمّ ينجح في الإعادة.
     */
    public function test_a_page_whose_packed_content_ends_in_a_carriage_return_is_still_read(): void
    {
        $packed = null;
        for ($i = 0; $i < 20000 && $packed === null; $i++) {
            $try = (string) gzcompress("BT (line $i) Tj ET\nBT [(a) 2 (b)] TJ ET\n");
            $packed = str_ends_with($try, "\r") ? $try : null;
        }
        $this->assertNotNull($packed, 'لم يوجد محتوًى ينتهي مضغوطُه بـ\\r — الحارس لا يحرس شيئًا');

        $pdf = "%PDF-1.4\n"
            ."3 0 obj\n<< /Type /Page /Contents 4 0 R >>\nendobj\n"
            ."4 0 obj\n<< /Filter /FlateDecode /Length ".strlen($packed)." >>\nstream\n".$packed."\nendstream\nendobj\n";

        $this->assertSame([2], self::textOpsPerPage($pdf));
    }

    #[DataProvider('variants')]
    public function test_the_real_pdfs_of_a_cancelled_discounted_invoice_keep_their_figure_summary_and_numbers(int $lines, string $lang): void
    {
        Setting::updateOrCreate(['business_id' => $this->shop->id, 'key' => InvoiceBranding::LANGUAGE], ['value' => $lang]);
        $items = [[$this->bag, 1], [$this->rose, 4]];
        for ($i = 3; $i <= $lines; $i++) {
            $items[] = [$this->c3Product('صنف '.$i, 1), 1];
        }
        $invoice = $this->c3Billed($items);
        $order = $invoice->orders()->firstOrFail();
        $total = (float) $invoice->total;
        CustomerPayments::record($this->shop->id, $this->hotel, 50, ['method' => 'نقدي'], [$invoice->id => 50.0], $this->owner->id);
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id, 'reason' => 'خصم على الورد']));
        $this->assertNull($this->c3Cancel($order));
        $inv = $invoice->fresh();

        // الورقةُ (HTML الذي يُسلَّم إلى mPDF): الرقمُ الكبير إجماليُّها كما صدرت، وكلُّ رقمٍ مستندٍ حاضر
        $html = CustomerInvoiceController::paper($this->shop->id, $inv, $inv->paidTotal(), $inv->outstanding(), null)->render();
        $text = trim(preg_replace('/\s+/', ' ', strip_tags(preg_replace('#<style.*?</style>#s', '', $html))));
        $this->assertStringContainsString(number_format($total, 3), $text, 'the issued total is on the paper');
        foreach ([$inv->number, 'CN-000001', 'CN-000002'] as $needle) {
            $this->assertStringContainsString($needle, $text, $needle);
        }
        $this->assertMatchesRegularExpression('#<span class="lbl2" dir="ltr" style="white-space:nowrap">\\d{4}-\\d{2}-\\d{2}</span>#', $html, 'the print date never splits');
        $this->assertStringNotContainsString('width:18%" class="lblcell"', $html, 'the summary uses the wide label column');

        // وPDFٌ حقيقيّ
        $invoicePdf = $this->pdf(route('admin.customerInvoices.pdf', $inv->id));
        $this->assertStringStartsWith('%PDF', $invoicePdf);
        $notePdfs = [];
        foreach (CustomerCreditNote::orderBy('id')->get() as $n) {
            $notePdfs[$n->number] = $this->pdf(route('admin.customerInvoices.creditNotes.pdf', $n->id));
        }
        if ($dir = getenv('PDF_OUT')) {
            @mkdir($dir, 0775, true);
            file_put_contents("$dir/invoice-{$lines}-lines-$lang-cancelled.pdf", $invoicePdf);
            foreach ($notePdfs as $number => $pdf) {
                file_put_contents("$dir/credit-note-$number-{$lines}-lines-$lang.pdf", $pdf);
            }
        }

        // بنيةُ الصفحات من محتوى الـPDF نفسِه: عددُ أوامر النصّ في كلّ صفحة (لا قارئَ نصٍّ هنا فيُقاس الحجم لا المعنى)
        $ops = self::textOpsPerPage($invoicePdf);
        $pages = count($ops);
        if ($lines <= 2) {
            // الفاتورةُ القصيرة صفحةٌ واحدة: السلّمُ ورمزُ التحقّق معًا في الأولى (لا صفحةَ ثانيةً لرمزٍ وحدَه)
            $this->assertSame(1, $pages, 'a short invoice with its summary and QR is one page: '.json_encode($ops));
            $this->assertGreaterThan(90, $ops[0], 'the summary is on page 1: '.json_encode($ops));
        } else {
            // طويلة: الجدولُ يعبر الصفحات، والسلّمُ لا يتشظّى — يقع كلُّه في الأخيرة (٩ أسطر بتسمياتها) لا نصفُه في صفحةٍ ونصفُه في أخرى
            $this->assertGreaterThanOrEqual(2, $pages, json_encode($ops));
            $this->assertGreaterThanOrEqual(30, end($ops), 'the whole summary is on the last page: '.json_encode($ops));
        }
        foreach ($notePdfs as $number => $pdf) {
            $this->assertStringStartsWith('%PDF', $pdf);
            $this->assertSame(1, self::pages($pdf), $number);
        }
    }
}
