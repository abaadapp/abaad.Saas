<?php

namespace App\Support\Platform;

use App\Models\Invoice;
use App\Models\SignupRequestDocument;
use App\Models\Subscription;
use App\Support\Addons\Catalog;
use App\Support\Baisa;
use App\Support\Billing;
use App\Support\Digits;
use App\Support\Document\PaperSize;
use App\Support\Document\Theme;
use App\Support\Money;
use App\Support\Pdf;
use App\Support\Signup\SignupDocuments;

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
     * رقمُ هاتفٍ داخل سطرٍ عربيّ: فراغاتُه تصير غيرَ فاصلة (NBSP) فتبقى مجموعاتُه رقمًا واحدًا بترتيبه في معاينة
     * المتصفّح كما في ملفّ PDF. الرقمُ لا يتغيّر — وقالبُ الورق المشترك لا يُمسّ لأجل ذلك.
     */
    private static function ltr(string $phone): string
    {
        return str_replace(' ', "\u{00A0}", trim($phone));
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
            $status === 'waived' || $total <= 0 => __('بلا مقابل'),
            $status === 'paid' => __('مدفوع'),
            default => __('بانتظار السداد'),
        };

        $cells = array_values(array_filter([
            ['label' => $final ? 'رقم الفاتورة' : 'رقم المستند', 'value' => (string) $doc['number']],
            ['label' => 'تاريخ الإصدار', 'value' => (string) ($doc['issued_at'] ?? '')],
            filled($doc['due_at'] ?? null) ? ['label' => $final ? 'تاريخ الاستحقاق' : 'صالح حتى', 'value' => (string) $doc['due_at']] : null,
            ['label' => 'شروط الدفع', 'value' => __($final ? 'الدفع عند الإصدار' : 'الدفع مقدّمًا عند اعتماد الاشتراك')],
            ['label' => 'العملة', 'value' => $currency['code']],
            ['label' => 'الباقة', 'value' => (string) ($q['plan']['name'] ?? '—').(($snapshot['custom'] ?? false) ? ' ('.__('اشتراك مخصّص').')' : '')],
            ['label' => 'دورة الاشتراك', 'value' => __(Catalog::cycleLabel($q['cycle'] ?? null))],
            filled($doc['starts_at'] ?? null) ? ['label' => 'بداية الاشتراك', 'value' => (string) $doc['starts_at']] : null,
            filled($doc['ends_at'] ?? null) ? ['label' => 'نهاية الاشتراك', 'value' => (string) $doc['ends_at']] : null,
            filled($doc['agreement_number'] ?? null) ? ['label' => 'رقم الاتفاقية', 'value' => (string) $doc['agreement_number']] : null,
            filled($doc['request_ref'] ?? null) ? ['label' => 'مرجع طلب التسجيل', 'value' => (string) $doc['request_ref']] : null,
            ($snapshot['revision'] ?? 1) > 1 ? ['label' => 'المراجعة', 'value' => (string) $snapshot['revision']] : null,
        ]));

        $partyLines = array_values(array_filter([
            $c['company'] ?? null,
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
            'name' => (string) $l['name'], 'quantity' => $l['quantity'], 'unit' => (float) $l['unit'],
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
        $document = $invoice->signup_document_id ? SignupRequestDocument::with('request')->find($invoice->signup_document_id) : null;
        $snapshot = $document ? (array) $document->snapshot : [];
        if ((int) ($snapshot['paper']['version'] ?? 0) < self::VERSION) {
            return null;
        }

        $total = (float) $invoice->amount;
        $paid = $invoice->status === Billing::PAID;
        $waived = $total <= 0;
        $subscription = Subscription::where('invoice_id', $invoice->id)->first();

        return [$snapshot, [
            'kind' => 'final', 'number' => $invoice->number, 'language' => SignupDocuments::languageOf($document),
            'issued_at' => optional($invoice->issued_at)->format('Y-m-d'), 'due_at' => optional($invoice->issued_at)->format('Y-m-d'),
            'status' => $waived ? 'waived' : ($paid ? 'paid' : 'unpaid'),
            'paid' => $paid && ! $waived ? $total : 0.0, 'remaining' => $paid || $waived ? 0.0 : $total,
            'starts_at' => optional($subscription?->starts_at)->format('Y-m-d'), 'ends_at' => optional($subscription?->ends_at)->format('Y-m-d'),
            'agreement_number' => $document->request?->getAttribute('agreement_number'),
            'request_ref' => $document->request?->ref,
        ]];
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
