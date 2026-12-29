<?php

namespace App\Support\Platform;

use App\Models\Business;
use App\Models\Invoice;
use App\Models\PlatformDocument;
use App\Models\Setting;
use App\Models\SignupRequestDocument;
use App\Models\Subscription;
use App\Support\Activity;
use App\Support\Addons\Catalog;
use App\Support\Baisa;
use App\Support\Billing;
use App\Support\Digits;
use App\Support\Document\PaperSize;
use App\Support\Document\Theme;
use App\Support\Money;
use App\Support\Paper;
use App\Support\Pdf;
use App\Support\Signup\SignupDocuments;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * ورقةُ أبعاد — تُرسَم بالمحرّك نفسِه الذي يرسم فاتورةَ كلّ تاجرٍ لعميله.
 *
 * ═══ ما تفعله ═══
 *
 * تحوّل لقطةَ وثيقةٍ مجمَّدة (`SignupRequestDocument::snapshot`) إلى مصفوفاتٍ تقرؤها الجزئيّاتُ المشتركة
 * (`documents.v1.partials.*`) في القالب `documents.v1.platform-invoice`. فالوثيقةُ المبدئيّةُ والفاتورةُ الرسميّةُ
 * تخرجان بهيئة فاتورة التاجر نفسِها: الخيطُ والترويسةُ والرقمُ الأهمّ والجدولُ والمجاميعُ والخاتمة.
 *
 * ═══ وما لا تفعله ═══
 *
 * لا تحسب عرضًا: `snapshot['quote']` هو مصدرُ الحقيقة وهنا يُعرض. وما تضيفه من حسابٍ (توزيعُ الخصم والضريبة
 * على سطورٍ للعرض، والباقي) يمرّ من `Baisa` بالبيسات الصحيحة لا بكسرٍ عائم. ولا تنادي `CustomerInvoices`
 * ولا `Snapshot::capture` ولا دفترًا ولا مخزونًا ولا ولاءً ولا تكتب صفًّا في `customer_invoices`: فاتورةُ أبعاد
 * تبقى في `Billing`/`Invoice`/`SignupRequestDocument`، والمشتركُ مع التاجر قالبُ الرسم وحدَه.
 *
 * ═══ واللغةُ ═══
 *
 * تُبدَّل لغةُ الجلسة لمدّة الرسم ثمّ تُعاد (كما تفعل `InvoiceBranding::render`)، والأرقامُ غربيّة.
 */
final class PlatformPaper
{
    public const VERSION = 2;

    /**
     * @param  array<string, mixed>  $snapshot  لقطةُ الوثيقة (فيها `paper.design`)
     * @param  array<string, mixed>  $doc  kind/number/issued_at/due_at/status/paid/remaining/agreement_number/request_ref/payments/language
     * @param  array<string, mixed>  $with  خياراتُ الرسم: `paperUrl`
     */
    public static function html(array $snapshot, array $doc, array $with = []): string
    {
        $language = in_array($doc['language'] ?? null, ['ar', 'en'], true)
            ? $doc['language']
            : (($snapshot['paper']['design']['design']['language'] ?? 'ar') === 'en' ? 'en' : 'ar');

        $was = app()->getLocale();
        app()->setLocale($language);
        try {
            return (string) Digits::western(view('documents.v1.platform-invoice', self::data($snapshot, $doc, $with))->render());
        } finally {
            app()->setLocale($was);
        }
    }

    /**
     * رقمُ هاتفٍ داخل سطرٍ عربيّ: يُقرأ من اليسار والزائدُ أوّلُه («+968 9000 0000») في المعاينة وفي ملفّ PDF معًا.
     *
     * في سطرٍ عربيّ يتبع «+» اتّجاهَ السطر فيقع آخرَ الرقم. والحلُّ تضمينٌ يساريٌّ صريح (LRE … PDF): يفهمه
     * المتصفّحُ ويفهمه mpdf ويحذفه عند الرسم فلا يظهر. أمّا علامةُ الاتّجاه اليساريّ (LRM) فتظهر عند mpdf مربّعًا خاويًا.
     * وفراغاتُ الرقم تصير غيرَ فاصلة (NBSP) فتبقى مجموعاتُه سطرًا واحدًا. والرقمُ نفسُه لا يتغيّر — وقالبُ الورق المشترك لا يُمسّ.
     */
    private static function ltr(string $phone): string
    {
        $phone = trim($phone);

        $phone = str_replace(' ', "\u{00A0}", $phone);

        // الورقةُ الإنجليزيّة اتّجاهُها يساريّ أصلًا: التضمينُ فيها يُخرج سطرًا خاويًا عند mpdf
        return $phone === '' || ! Paper::rtl() ? $phone : "\u{202A}".$phone."\u{202C}";
    }

    /** عبارةٌ بلغتين في سطرٍ واحد — لغةُ الورقة أوّلًا (`Paper::pair`)، وتبقى واحدةً إن لم تُترجَم */
    private static function both(string $key): string
    {
        return implode(' · ', array_filter(Paper::pair($key), fn ($t) => $t !== ''));
    }

    /**
     * كلمةٌ طويلةٌ بلا فراغ (اسمُ باقةٍ بشرطاتٍ مثلًا) تُعطى مواضعَ كسر.
     *
     * mpdf يعدّها كلمةً واحدةً فيوسّع عمودَها في ترويسة الورقة ويركب على العمود المجاور — ولا يكسرها `overflow-wrap`
     * داخل جداول الترويسة المتداخلة، ولا يفهم الفاصلَ صفريَّ العرض ولا الوصلةَ الناعمة (يرسمهما مربّعًا أو شرطتين).
     * فيُوضع فراغٌ عاديّ بعد كلّ شرطة، وكلَّ ١٤ حرفًا في ما لا شرطةَ فيه. وما كان أقصرَ من ١٦ حرفًا لا يُمسّ.
     */
    private static function breakable(string $text): string
    {
        return (string) preg_replace_callback('/\S{16,}/u', function (array $m): string {
            $out = '';
            $run = 0;
            foreach (preg_split('//u', $m[0], -1, PREG_SPLIT_NO_EMPTY) ?: [] as $ch) {
                $out .= $ch;
                $run++;
                if ($ch === '-' || $ch === '_' || $run >= 14) {
                    $out .= ' ';
                    $run = 0;
                }
            }

            return rtrim($out);
        }, $text);
    }

    /** @param  array<string, mixed>  $with */
    public static function pdf(array $snapshot, array $doc, array $with = [], ?string $name = null)
    {
        return Pdf::sheet(self::html($snapshot, $doc, $with), $name ?: 'document-'.($doc['number'] ?? 'x'), PaperSize::A4);
    }

    /**
     * ما يقرؤه القالبُ — مفاتيحُه هي نفسُها التي تقرؤها فاتورةُ العميل (`CustomerInvoiceController::paper`).
     *
     * @return array<string, mixed>
     */
    public static function data(array $snapshot, array $doc, array $with = []): array
    {
        $frozen = (array) ($snapshot['paper']['design'] ?? PlatformInvoiceDesign::snapshot());
        $design = (array) $frozen['design'];
        $seller = (array) $frozen['seller'];
        $q = (array) $snapshot['quote'];
        $c = (array) ($snapshot['customer'] ?? []);

        $currency = ['code' => (string) ($q['currency'] ?? 'OMR'), 'symbol' => $q['currency'] === 'OMR' ? 'ر.ع' : (string) ($q['currency'] ?? 'OMR'), 'rate' => 1.0, 'is_base' => true, 'decimals' => 3, 'before' => false];
        $amount = fn ($v) => Money::amount((float) $v, $currency);
        $money = fn ($v) => Money::format((float) $v, $currency);

        $final = ($doc['kind'] ?? 'preliminary') === 'final';
        $total = (float) $q['total'];
        $paid = (float) ($doc['paid'] ?? 0);
        $remaining = (float) ($doc['remaining'] ?? max(0, Baisa::toMoney(Baisa::of($total) - Baisa::of($paid))));
        $status = (string) ($doc['status'] ?? 'unpaid');

        $name = $design['display_name'] !== '' ? $design['display_name'] : ($seller['trade_name'] ?: ($seller['legal_name'] ?: $seller['app_name']));
        $business = [
            'name' => $name, 'name_en' => $name,
            // الاسمُ القانونيّ لا يُخفى: ما خالف المعروضَ (تجاريًّا كان أو مختارًا) كُتب سطرَ تعريفٍ تحته
            'type' => $seller['legal_name'] !== '' && $seller['legal_name'] !== $name ? $seller['legal_name'] : '',
            'city' => '', 'address' => $seller['address'], 'phone' => self::ltr((string) $seller['phone']), 'email' => $seller['email'],
            'logo' => $design['show_logo'] ? ($frozen['logo'] ?? null) : null,
        ];

        // الرقمُ الضريبيّ: متى ضُبطت نسبةٌ وجب، وإلّا حسب المقبض — والسجلُّ التجاريّ دائمًا إن كُتب
        $vatNumber = ($design['show_vat_no'] || (float) ($frozen['vat_rate'] ?? 0) > 0) ? trim((string) $seller['vat_number']) : '';
        $crNumber = trim((string) $seller['cr']);

        $rows = self::lines($q);
        $showDiscount = collect($rows)->contains(fn ($r) => $r['discount'] > 0);
        $showTax = (bool) ($q['tax']['applicable'] ?? false);

        $totals = [];
        $discount = (float) ($q['discount']['amount'] ?? 0);
        if ($discount > 0 || $showTax || count($rows) > 1) {
            $totals[] = ['label' => 'المجموع الفرعي', 'value' => $amount($q['subtotal'])];
        }
        $rb = $q['renewal_breakdown'] ?? null;
        if ($rb && (float) $rb['one_time'] > 0) {
            $totals[] = ['label' => 'رسوم التأسيس', 'hint' => __('ضمن المجموع'), 'value' => $amount($rb['one_time'])];
        }
        if ($discount > 0) {
            $totals[] = ['label' => 'الخصم', 'value' => '− '.$amount($discount)];
        }
        if ($showTax) {
            $totals[] = ['label' => 'ضريبة القيمة المضافة', 'hint' => $q['tax']['rate'].'%', 'value' => $amount($q['tax']['amount'])];
        }
        $totals[] = ['label' => 'الإجمالي', 'value' => $money($total), 'grand' => true];
        $totals[] = ['label' => 'المسدَّد', 'value' => $amount($paid)];
        $totals[] = ['label' => 'الباقي', 'value' => $money($remaining), 'due' => $remaining > 0];

        $statusLabel = match (true) {
            $status === 'waived' || $total <= 0 => self::both('بلا مقابل'),
            $status === 'paid' => self::both('مدفوع'),
            default => self::both('بانتظار السداد'),
        };

        $cells = array_values(array_filter([
            ['label' => $final ? 'رقم الفاتورة' : 'رقم المستند', 'value' => (string) $doc['number']],
            ['label' => 'تاريخ الإصدار', 'value' => (string) ($doc['issued_at'] ?? '')],
            filled($doc['due_at'] ?? null) ? ['label' => $final ? 'تاريخ الاستحقاق' : 'صالح حتى', 'value' => (string) $doc['due_at']] : null,
            ['label' => 'شروط الدفع', 'value' => __($final ? 'الدفع عند الإصدار' : 'الدفع مقدّمًا عند اعتماد الاشتراك')],
            ['label' => 'العملة', 'value' => $currency['code']],
            ['label' => 'الباقة', 'value' => self::breakable((string) ($q['plan']['name'] ?? '—')).(($snapshot['custom'] ?? false) ? ' ('.__('اشتراك مخصّص').')' : '')],
            ['label' => 'دورة الاشتراك', 'value' => __(Catalog::cycleLabel($q['cycle'] ?? null))],
            filled($doc['starts_at'] ?? null) ? ['label' => 'بداية الاشتراك', 'value' => (string) $doc['starts_at']] : null,
            filled($doc['ends_at'] ?? null) ? ['label' => 'نهاية الاشتراك', 'value' => (string) $doc['ends_at']] : null,
            filled($doc['agreement_number'] ?? null) ? ['label' => 'رقم الاتفاقية', 'value' => (string) $doc['agreement_number']] : null,
            // مرجعٌ طويلٌ بلا فراغ يوسّع عمودَه فيركب على عمود البائع (في المتصفّح وmpdf): يُعطى موضعَ كسر
            filled($doc['request_ref'] ?? null) ? ['label' => 'مرجع طلب التسجيل', 'value' => implode(' ', str_split((string) $doc['request_ref'], 9))] : null,
            ($snapshot['revision'] ?? 1) > 1 ? ['label' => 'المراجعة', 'value' => (string) $snapshot['revision']] : null,
        ]));

        $partyLines = array_values(array_filter([
            // الورقةُ الإنجليزيّة باسم الشركة الإنجليزيّ إن كُتب
            app()->getLocale() === 'en' && filled($c['company_en'] ?? null) ? $c['company_en'] : ($c['company'] ?? null),
            ($c['owner'] ?? null),
            filled($c['vat_number'] ?? null) ? __('الرقم الضريبي').': '.$c['vat_number'] : null,
            filled($c['cr'] ?? null) ? __('السجل التجاري').': '.$c['cr'] : null,
            filled($c['address'] ?? null) ? $c['address'] : ($c['city'] ?? null),
            filled($c['phone'] ?? null) ? __('هاتف').': '.self::ltr((string) $c['phone']) : null,
            $c['email'] ?? null,
        ]));

        $bank = $design['show_bank'] ? (array) ($frozen['bank'] ?? []) : [];
        $panels = [];
        if ($design['show_notes'] && filled($snapshot['notes'] ?? null)) {
            $panels[] = ['cap' => 'ملاحظات الاتفاق', 'text' => (string) $snapshot['notes']];
        }
        $features = collect($q['features'] ?? [])->pluck('label')->filter()->implode(' · ');
        if ($features !== '') {
            $panels[] = ['cap' => 'المزايا والخدمات المشمولة', 'text' => $features];
        }
        if (count($q['limits'] ?? [])) {
            $panels[] = ['cap' => 'الحدود', 'rows' => array_map(
                fn ($l) => ['label' => (string) $l['label'], 'value' => $l['unlimited'] ? __('غير محدود') : (string) $l['value']],
                $q['limits'],
            )];
        }
        if ($rb) {
            $renewRows = [['label' => __('تجديد الباقة'), 'value' => $money($rb['plan'])]];
            foreach ($rb['addons'] as $a) {
                $renewRows[] = ['label' => __('تجديد').' '.$a['name'].((int) ($a['quantity'] ?? 1) > 1 ? ' × '.$a['quantity'] : ''), 'value' => $money($a['amount'])];
            }
            // البنودُ الماليّة المخصّصة المتكرّرة تتجدّد مع الدورة — وما كان مرّةً واحدةً لا يدخل هذا اللوح
            foreach ((array) ($rb['custom'] ?? []) as $cl) {
                $renewRows[] = ['label' => __('تجديد').' '.$cl['name'].((int) ($cl['quantity'] ?? 1) > 1 ? ' × '.$cl['quantity'] : ''), 'value' => $money($cl['amount'])];
            }
            $renewRows[] = ['label' => __('مبلغ التجديد'), 'value' => $money($rb['total'])];
            $panels[] = ['cap' => 'التجديد القادم', 'rows' => $renewRows];
        }
        foreach (($q['usage'] ?? []) as $u) {
            $panels[] = ['cap' => 'رسوم استخدام', 'text' => '«'.$u['name'].'»: '.$money($u['rate']).($u['per'] ? ' / '.$u['per'] : '').' — '.__('تُحتسب بما يُستعمل فعلًا وليست ضمن هذا الإجمالي')];
        }
        $instructions = trim((string) ($frozen['payment_instructions'] ?? ''));
        if ($instructions !== '') {
            $panels[] = ['cap' => 'طرق الدفع المعتمدة', 'text' => $instructions];
        }
        if ($bank) {
            $panels[] = ['cap' => 'بيانات الحساب البنكي', 'rows' => [
                ! empty($bank['bank']) ? ['label' => __('البنك'), 'value' => $bank['bank']] : [],
                ! empty($bank['name']) ? ['label' => __('اسم الحساب'), 'value' => $bank['name']] : [],
                ! empty($bank['number']) ? ['label' => __('رقم الحساب'), 'value' => $bank['number'], 'ltr' => true] : [],
                ! empty($bank['iban']) ? ['label' => 'IBAN', 'value' => $bank['iban'], 'ltr' => true] : [],
            ]];
        }
        if (! $final) {
            // المستندُ المبدئيّ ليس فاتورةً ضريبيّةً ولا إيرادًا — بنصّه الذي كتبته الورقةُ القديمة
            $panels[] = ['cap' => 'تنبيه', 'text' => __('هذا عرض اشتراكٍ مبدئيّ صادرٌ عن أبعاد، وليس فاتورةً ضريبية. تصدر الفاتورة الرسمية عند اعتماد الاشتراك.')];
        }

        $tin = (array) ($frozen['tokens_input'] ?? ['primary' => $design['primary'], 'accent' => $design['accent'], 'scale' => 1.0]);

        return [
            'final' => $final,
            'currency' => $currency,
            'tokens' => Theme::tokens(Theme::normalize(['primary' => $tin['primary'], 'accent' => $tin['accent']]), (float) $tin['scale']),
            'coverImage' => null,
            'paper' => PaperSize::A4,
            'paperUrl' => $with['paperUrl'] ?? '',
            'business' => $business,
            'headerNote' => $design['header'],
            'footerNote' => $frozen['footer'] ?? '',
            'vatNumber' => $vatNumber,
            'crNumber' => $crNumber,
            'doc' => ['number' => (string) $doc['number'], 'status' => ''],
            'metaCells' => $cells,
            'partyLines' => $partyLines,
            'rows' => $rows,
            'showDiscount' => $showDiscount,
            'showTax' => $showTax,
            'totals' => $totals,
            'panels' => $panels,
            'figureLabel' => $final ? ($remaining > 0 ? 'الرصيد المستحق' : 'الإجمالي') : 'الإجمالي المستحق',
            'figureValue' => $final && $remaining <= 0 ? $money($total) : $money($remaining > 0 ? $remaining : $total),
            'statusLabel' => $statusLabel,
            'amount' => $amount,
            'generatedAt' => now()->format('Y-m-d H:i'),
        ];
    }

    /**
     * سطورُ الجدول — كما في اللقطة، مع توزيعِ الخصم والضريبة للعرض بالبيسات الصحيحة.
     *
     * والتوزيعُ عرضٌ لا حساب: مجاميعُ الورقة من اللقطة نفسِها، وهذه الأعمدةُ تُجمع إلى مبلغَي الخصم
     * والضريبة بالضبط (`Baisa::spread`).
     *
     * @return list<array{name: string, quantity: mixed, unit: float, discount: float, tax: float, total: float}>
     */
    private static function lines(array $q): array
    {
        $lines = array_values(array_filter((array) $q['lines'], fn ($l) => ($l['type'] ?? '') !== 'discount'));
        $weights = array_map(fn ($l) => Baisa::of((float) $l['total']), $lines);
        $discount = Baisa::spread(Baisa::of((float) ($q['discount']['amount'] ?? 0)), $weights);
        $tax = ($q['tax']['applicable'] ?? false)
            ? Baisa::spread(Baisa::of((float) $q['tax']['amount']), array_map(fn ($w, $d) => $w - $d, $weights, $discount))
            : array_map(fn () => 0, $weights);

        return array_map(fn ($l, $i) => [
            'name' => self::breakable((string) $l['name']), 'quantity' => $l['quantity'], 'unit' => (float) $l['unit'],
            'discount' => Baisa::toMoney($discount[$i]), 'tax' => Baisa::toMoney($tax[$i]), 'total' => (float) $l['total'],
        ], $lines, array_keys($lines));
    }

    /**
     * وثيقةُ فاتورةٍ رسميّةٍ لها لقطةٌ بتصميمٍ مجمَّد — وإلّا `null` فيبقى الطريقُ القديم حرفًا.
     *
     * @return array{0: array<string, mixed>, 1: array<string, mixed>}|null [اللقطة، وصفُ الفاتورة]
     */
    public static function forInvoice(Invoice $invoice): ?array
    {
        // الفاتورةُ التي جمّدت ورقتَها يومَ صدرت تُرسم منها وحدَها — لا من وثيقةٍ ولا من كتالوجِ اليوم
        $own = is_array($invoice->paper) ? $invoice->paper : [];
        $document = $invoice->signup_document_id ? SignupRequestDocument::with('request')->find($invoice->signup_document_id) : null;
        $snapshot = $own !== [] ? $own : ($document ? (array) $document->snapshot : []);
        if ((int) ($snapshot['paper']['version'] ?? 0) < self::VERSION) {
            return null;
        }

        $total = (float) $invoice->amount;
        $paid = $invoice->status === Billing::PAID;
        $waived = $total <= 0;
        $subscription = Subscription::where('invoice_id', $invoice->id)->first();
        $agreement = $invoice->agreement_document_id ? PlatformDocument::find($invoice->agreement_document_id) : null;

        return [$snapshot, [
            'kind' => 'final', 'number' => $invoice->number,
            'language' => $own !== [] ? (($own['language'] ?? 'ar') === 'en' ? 'en' : 'ar') : SignupDocuments::languageOf($document),
            'issued_at' => optional($invoice->issued_at)->format('Y-m-d'), 'due_at' => optional($invoice->issued_at)->format('Y-m-d'),
            'status' => $waived ? 'waived' : ($paid ? 'paid' : 'unpaid'),
            'paid' => $paid && ! $waived ? $total : 0.0, 'remaining' => $paid || $waived ? 0.0 : $total,
            'starts_at' => optional($subscription?->starts_at)->format('Y-m-d'), 'ends_at' => optional($subscription?->ends_at)->format('Y-m-d'),
            'agreement_number' => $agreement?->number ?? $document?->request?->getAttribute('agreement_number'),
            'request_ref' => $document?->request?->ref,
            'purpose' => $own['purpose'] ?? null,
        ]];
    }

    /**
     * عبارةٌ تُكتب في لقطة فاتورةٍ **بلغة الورقة** (إعدادُ المنصّة يومَ الإصدار) لا بلغة جلسة من أصدرها.
     *
     * @param  array<string, string>  $replace
     */
    public static function worded(string $key, array $replace = []): string
    {
        $was = app()->getLocale();
        app()->setLocale(PlatformInvoiceDesign::language());
        try {
            return (string) __($key, $replace);
        } finally {
            app()->setLocale($was);
        }
    }

    /** ما تصدر له الفاتورة — يُكتب في لقطتها */
    public const PURPOSES = ['renewal', 'upgrade', 'addon', 'addon_renewal', 'messages'];

    /**
     * يجمّد ورقةَ فاتورةٍ يومَ إصدارها — تجديدًا كانت أو ترقيةً أو إضافةً أو حزمةَ رسائل.
     *
     * البنودُ تُعطى بأسعارها التي فُوتِرت (لا تُقرأ من الكتالوج بعدها أبدًا)، والبائعُ والتصميمُ والشعارُ واللغةُ
     * من إعداد المنصّة **الآن**، والعميلُ من ملفّ شركته **الآن**. ومجموعُها مبلغُ الفاتورة نفسُه: لا ضريبةَ تُضاف
     * هنا ولا خصمَ يُحسب — ما فُوتِر هو ما يُرسم.
     *
     * **لا فاتورةَ جديدةً بلا لقطة:** تعذّرُ التجميد يُسقط الإصدارَ كلَّه بسببٍ يُقرأ. كلُّ من يستدعيها داخل معاملةِ
     * إصداره، فتتراجع الفاتورةُ ورقمُها معها — لا فاتورةَ يتيمةً بالقالب القديم، ولا رقمَ يُحرق، وإعادةُ المحاولة
     * تُصدر فاتورةً واحدةً بالمبلغ نفسه. والفواتيرُ التي صدرت قبل هذا لا تُمسّ.
     *
     * @param  list<array{name: string, quantity?: int, unit: float|int|string, type?: string, code?: ?string, capability?: ?string, recurring?: bool}>  $lines
     */
    public static function freeze(Invoice $invoice, string $purpose, array $lines, ?string $cycle = null, ?string $planName = null): Invoice
    {
        try {
            $business = Business::with('plan')->find($invoice->business_id);
            $language = PlatformInvoiceDesign::language();
            $rows = [];
            $sum = 0;
            foreach ($lines as $l) {
                $q = max(1, (int) ($l['quantity'] ?? 1));
                $unit = Baisa::of((float) $l['unit']);
                $rows[] = [
                    'type' => (string) ($l['type'] ?? 'custom'), 'code' => $l['code'] ?? null, 'capability' => $l['capability'] ?? null,
                    'name' => (string) $l['name'], 'quantity' => $q, 'unit' => Baisa::toMoney($unit), 'total' => Baisa::toMoney($unit * $q),
                    'recurring' => (bool) ($l['recurring'] ?? true),
                ];
                $sum += $unit * $q;
            }
            $total = (float) $invoice->amount;
            // سطورٌ لا تبلغ مبلغَ الفاتورة لا تُجمَّد: ورقةٌ تخالف دفترَها أسوأُ من ورقةٍ بالقالب القديم
            if ($rows === [] || $sum !== Baisa::of($total)) {
                throw new \DomainException(__('بنودُ الفاتورة :n لا تساوي مبلغَها — لم تصدر. راجع السعرَ وأعد المحاولة.', ['n' => $invoice->number]));
            }
            $recurring = Baisa::toMoney(array_sum(array_map(fn ($r) => $r['recurring'] ? Baisa::of($r['total']) : 0, $rows)));

            $invoice->forceFill(['paper' => [
                'revision' => 1, 'language' => $language, 'purpose' => in_array($purpose, self::PURPOSES, true) ? $purpose : 'renewal',
                'issued_at' => optional($invoice->issued_at)->format('Y-m-d') ?? now()->toDateString(),
                'customer' => [
                    'company' => $business?->name, 'type' => $business?->type, 'city' => $business?->city, 'address' => $business?->address,
                    'owner' => $business?->owner_name, 'phone' => $business?->phone, 'email' => $business?->email,
                ],
                'paper' => ['version' => self::VERSION, 'design' => PlatformInvoiceDesign::snapshot()],
                'custom' => false, 'notes' => null,
                'quote' => [
                    'mode' => 'paid', 'cycle' => $cycle, 'policy' => null,
                    'plan' => ['id' => $invoice->plan_id ?? $business?->plan_id, 'name' => $planName ?? $business?->plan?->nameIn($language)],
                    'lines' => $rows, 'usage' => [], 'subtotal' => $total,
                    'discount' => ['type' => null, 'value' => null, 'amount' => 0.0],
                    'tax' => ['rate' => 0.0, 'amount' => 0.0, 'applicable' => false],
                    'total' => $total, 'renewal' => $recurring, 'currency' => 'OMR', 'limits' => [], 'features' => [],
                ],
            ]])->save();
        } catch (\DomainException $e) {
            Log::error('platform invoice paper not frozen', ['invoice' => $invoice->number, 'error' => $e->getMessage()]);
            throw $e;
        } catch (\Throwable $e) {
            Log::error('platform invoice paper not frozen', ['invoice' => $invoice->number, 'error' => $e->getMessage()]);
            throw new \DomainException(__('تعذّر تثبيتُ بيانات الفاتورة :n فلم تصدر — لم يُكتب شيء. أعد المحاولة.', ['n' => $invoice->number]), 0, $e);
        }

        return $invoice;
    }

    // ──────────────────────────────── الرابطُ الآمنُ للفاتورة النهائيّة ────────────────────────────────

    /** إعدادُ المنصّة: كم يومًا يعيش رابطُ الفاتورة من يوم إصداره */
    public const LINK_DAYS_SETTING = 'platform_invoice_link_days';

    public const LINK_DAYS_DEFAULT = 30;

    public const LINK_DAYS_MAX = 365;

    /** عمرُ الرابط بالأيّام — من الإعداد، أو الافتراضيّ */
    public static function linkDays(?int $days = null): int
    {
        $days ??= (int) Setting::whereNull('business_id')->where('key', self::LINK_DAYS_SETTING)->value('value');

        return $days >= 1 ? min(self::LINK_DAYS_MAX, $days) : self::LINK_DAYS_DEFAULT;
    }

    /**
     * حالُ رابط الفاتورة: `unavailable` (ليست نهائيّةً مدفوعةً بلقطة)، `none` (لم يُنشأ بعد)، `active`،
     * `expired` (انتهت صلاحيّتُه)، `revoked` (ألغاه المدير).
     */
    public static function shareState(Invoice $invoice): string
    {
        if ($invoice->status !== Billing::PAID || self::forInvoice($invoice) === null) {
            return 'unavailable';
        }
        if ($invoice->share_token_enc === null) {
            return $invoice->share_revoked_at !== null ? 'revoked' : 'none';
        }

        return $invoice->share_expires_at !== null && $invoice->share_expires_at->isPast() ? 'expired' : 'active';
    }

    /**
     * رابطُ الفاتورة **النهائيّة المدفوعة** للعميل — بلا حساب، برمزٍ طويلٍ عشوائيّ يُنشأ عند أوّل طلبٍ له.
     *
     * للمدفوعة التي تُرسم بمحرّك الورق وحدَها (لها لقطة). والرمزُ يُحفظ مبصومًا للبحث ومشفَّرًا لإعادة العرض —
     * لا نصًّا صريحًا — وله عمرٌ (`linkDays`). رابطٌ أُلغي أو انتهى لا يعود وحدَه: يُعاد إصدارُه (`reissueShare`).
     * والرابطُ بابُ وصولٍ لا غير: إلغاؤه وتجديدُه لا يمسّان لقطةَ الفاتورة ولا أصلَها المحفوظ ولا بصمتَه.
     */
    public static function shareUrl(Invoice $invoice): ?string
    {
        $state = self::shareState($invoice);
        if ($state === 'none') {
            $token = Str::random(48);
            // من سبق إلى الرمز هو الرمز: ضغطتان معًا لا تُنشئان رابطين
            Invoice::whereKey($invoice->id)->whereNull('share_token_hash')->whereNull('share_revoked_at')->update([
                'share_token_hash' => hash('sha256', $token), 'share_token_enc' => Crypt::encryptString($token),
                'share_expires_at' => now()->addDays(self::linkDays())->endOfDay(),
            ]);
            $invoice->refresh();
            $state = self::shareState($invoice);
        }

        return $state === 'active'
            ? route('platform-invoice.show', ['token' => Crypt::decryptString((string) $invoice->share_token_enc)])
            : null;
    }

    /** يُلغي المديرُ رابطَ الفاتورة: الرمزُ يُمحى فلا يفتح شيئًا بعدها، ولا يُنشأ غيرُه حتى يُعاد إصدارُه */
    public static function revokeShare(Invoice $invoice): Invoice
    {
        return DB::transaction(function () use ($invoice) {
            $invoice = Invoice::whereKey($invoice->id)->lockForUpdate()->firstOrFail();
            $had = $invoice->share_token_hash !== null;
            $invoice->forceFill([
                'share_token_hash' => null, 'share_token_enc' => null, 'share_expires_at' => null, 'share_revoked_at' => now(),
            ])->save();
            if ($had) {
                Activity::log('updated', 'ألغى الرابطَ الآمن للفاتورة '.$invoice->number.' — لم يعد يفتحها', [
                    'business_id' => null, 'subject_id' => $invoice->business_id, 'subject_type' => 'business',
                ]);
            }

            return $invoice;
        });
    }

    /**
     * رابطٌ جديدٌ للفاتورة يُبطل السابق: رمزٌ آخر وعمرٌ جديد. للمدفوعة ذاتِ اللقطة وحدَها.
     *
     * @throws \DomainException إن لم تكن الفاتورةُ نهائيّةً مدفوعة
     */
    public static function reissueShare(Invoice $invoice, ?int $days = null): string
    {
        return DB::transaction(function () use ($invoice, $days) {
            $invoice = Invoice::whereKey($invoice->id)->lockForUpdate()->firstOrFail();
            if (self::shareState($invoice) === 'unavailable') {
                throw new \DomainException(self::shareBlocker($invoice) ?? __('لا رابطَ لهذه الفاتورة.'));
            }
            $token = Str::random(48);
            $invoice->forceFill([
                'share_token_hash' => hash('sha256', $token), 'share_token_enc' => Crypt::encryptString($token),
                'share_expires_at' => now()->addDays(self::linkDays($days))->endOfDay(), 'share_revoked_at' => null,
            ])->save();
            Activity::log('updated', 'أصدر رابطًا آمنًا جديدًا للفاتورة '.$invoice->number.' — الرابط السابق لم يعد يعمل', [
                'business_id' => null, 'subject_id' => $invoice->business_id, 'subject_type' => 'business',
            ]);

            return route('platform-invoice.show', ['token' => $token]);
        });
    }

    /** لماذا لا رابطَ يُعطى لهذه الفاتورة الآن — أو null إن كان لها رابطٌ يعمل (أو يُنشأ عند الطلب) */
    public static function shareBlocker(Invoice $invoice): ?string
    {
        if ($invoice->status === Billing::CANCELLED) {
            return __('الفاتورة ملغاة.');
        }
        if (self::forInvoice($invoice) === null) {
            return __('هذه فاتورةٌ قديمةٌ بلا لقطةٍ مجمَّدة — لا رابطَ آمنًا لها؛ أرسل ملفَّها.');
        }
        if ($invoice->status !== Billing::PAID) {
            return __('الفاتورة :n لم تُسدَّد بعد — رابطُ الفاتورة النهائيّة يُعطى بعد تأكيد السداد.', ['n' => $invoice->number]);
        }

        return match (self::shareState($invoice)) {
            'revoked' => __('رابطُ هذه الفاتورة ملغى — أعد إصدارَه أوّلًا.'),
            'expired' => __('انتهت صلاحيّةُ رابط هذه الفاتورة — أعد إصدارَه أوّلًا.'),
            default => null,
        };
    }

    /** الفاتورةُ برمز رابطها — أو null بلا كشفٍ لسبب الرفض (رمزٌ خاطئ، ملغًى، منتهٍ، أو فاتورةٌ لم تعد نهائيّة) */
    public static function findShared(string $token): ?Invoice
    {
        if (strlen($token) !== 48 || ! ctype_alnum($token)) {
            return null;
        }
        $invoice = Invoice::where('share_token_hash', hash('sha256', $token))->first();

        return $invoice && self::shareState($invoice) === 'active' ? $invoice : null;
    }

    /**
     * ورقةُ عيّنةٍ بأرقامٍ وهميّةٍ — لنافذة «تخصيص التصميم» وهي ترى أثرَ ما لم يُحفظ.
     *
     * تمرّ من `data()` نفسِها فلا تفترق عن الورقة الحقيقيّة، ولا تقرأ كتالوجًا ولا تكتب شيئًا.
     *
     * @param  array<string, mixed>|null  $override  قيمُ التصميم التي لم تُحفظ
     */
    public static function sample(?array $override = null): string
    {
        $frozen = PlatformInvoiceDesign::snapshot($override);
        $language = $frozen['design']['language'];

        $was = app()->getLocale();
        app()->setLocale($language);
        try {
            $line = fn (string $name, int $q, float $unit, string $type = 'addon') => ['type' => $type, 'name' => $name, 'quantity' => $q, 'unit' => $unit, 'total' => round($q * $unit, 3)];
            $lines = [$line(__('الباقة الأساسيّة'), 1, 25.0, 'plan'), $line(__('إضافة تجريبيّة'), 2, 5.0)];
            $quote = [
                'mode' => 'paid', 'cycle' => 'monthly', 'policy' => 'standard', 'plan' => ['id' => 0, 'name' => __('الباقة الأساسيّة'), 'code' => 'sample'],
                'lines' => $lines, 'usage' => [], 'subtotal' => 35.0, 'discount' => ['type' => null, 'value' => null, 'amount' => 0.0],
                'tax' => ['rate' => 0.0, 'amount' => 0.0, 'applicable' => false], 'total' => 35.0, 'renewal' => 35.0, 'plan_renewal' => 25.0,
                'renewal_breakdown' => ['cycle' => 'monthly', 'plan' => 25.0, 'addons' => [['name' => __('إضافة تجريبيّة'), 'quantity' => 2, 'amount' => 10.0]], 'addons_total' => 10.0, 'total' => 35.0, 'one_time' => 0.0, 'first_cycle_discount' => 0.0, 'tax_on_renewal' => false],
                'currency' => 'OMR', 'limits' => [], 'features' => [],
            ];
            $snapshot = [
                'revision' => 1, 'language' => $language, 'issued_at' => now()->toDateString(), 'valid_until' => now()->addDays(30)->toDateString(),
                'customer' => ['company' => __('شركة نموذجيّة'), 'owner' => __('اسم المسؤول'), 'phone' => '9000 0000', 'email' => 'sample@example.com'],
                'custom' => false, 'notes' => __('ملاحظةٌ نموذجيّة تظهر هنا.'), 'quote' => $quote,
                'paper' => ['version' => self::VERSION, 'design' => $frozen],
            ];

            return self::html($snapshot, [
                'kind' => 'preliminary', 'number' => 'QT-P-0000', 'language' => $language, 'issued_at' => $snapshot['issued_at'],
                'due_at' => $snapshot['valid_until'], 'status' => 'unpaid', 'paid' => 0.0, 'remaining' => 35.0,
            ]);
        } finally {
            app()->setLocale($was);
        }
    }
}
