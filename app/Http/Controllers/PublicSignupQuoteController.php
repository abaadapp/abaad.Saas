<?php

namespace App\Http\Controllers;

use App\Support\Signup\SignupDocuments;
use Illuminate\Http\Response;

/**
 * الوثيقةُ المبدئيّة للعميل — برابطٍ آمنٍ بلا حساب.
 *
 * الرمزُ ٤٨ حرفًا عشوائيًّا يُجزَّأ في القاعدة، وينتهي ويُلغى. وكلُّ رفضٍ 404 واحد: رمزٌ مجهول أو
 * منتهٍ أو ملغى أو لمراجعةٍ استُبدلت لا يُفرَّق بينها — فلا يُعرف منها شيء. والمُعرِّفُ الرقميّ ورقمُ
 * الوثيقة لا يفتحان شيئًا هنا.
 */
class PublicSignupQuoteController extends Controller
{
    public function show(string $token): Response
    {
        $doc = SignupDocuments::find($token);
        abort_if($doc === null, 404);

        // بلغة الورقة لا بلغة متصفّح الزائر — كما أُرشفت
        return response(SignupDocuments::html($doc, ['pdfLink' => route('signup-quote.pdf', $token)]));
    }

    public function pdf(string $token)
    {
        $doc = SignupDocuments::find($token);
        abort_if($doc === null, 404);

        return SignupDocuments::render($doc);
    }
}
