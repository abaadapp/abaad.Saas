<?php

namespace App\Http\Controllers;

use App\Support\Platform\PlatformPaper;
use App\Support\Platform\SubscriptionFile;
use Illuminate\Http\Response;

/**
 * الفاتورةُ النهائيّة لعميل أبعاد برابطها الآمن — بلا حساب.
 *
 * تُرسم من لقطتها المجمَّدة بمحرّك الورق نفسِه (`PlatformPaper::html`): ما يراه العميلُ هنا هو ما في معاينة
 * المدير وملفّ PDF. والمدفوعةُ يُقدَّم ملفُّها من الأصل المحفوظ. ورمزٌ خاطئٌ أو فاتورةٌ ملغاة: 404 بلا تفصيل.
 */
class PublicPlatformInvoiceController extends Controller
{
    public function show(string $token): Response
    {
        $invoice = PlatformPaper::findShared($token);
        abort_if($invoice === null, 404);
        [$snapshot, $doc] = PlatformPaper::forInvoice($invoice);

        return response(PlatformPaper::html($snapshot, $doc, ['pdfLink' => route('platform-invoice.pdf', $token)]))
            ->header('X-Robots-Tag', 'noindex, nofollow')->header('Cache-Control', 'private, no-store');
    }

    public function pdf(string $token): Response
    {
        $invoice = PlatformPaper::findShared($token);
        abort_if($invoice === null, 404);

        return response(SubscriptionFile::invoicePdf($invoice), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="invoice-'.$invoice->number.'.pdf"',
            'X-Robots-Tag' => 'noindex, nofollow', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store',
        ]);
    }
}
