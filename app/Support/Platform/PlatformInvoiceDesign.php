<?php

namespace App\Support\Platform;

use App\Models\Setting;
use App\Support\Document\Theme;
use App\Support\DocumentRenderer;
use App\Support\DocumentTemplates;
use App\Support\PlatformBilling;
use App\Support\PlatformDocuments;

/**
 * تصميمُ ورقة أبعاد نفسِها — وثائقُ اشتراكها (الوثيقةُ المبدئيّة والفاتورةُ الرسميّة).
 *
 * ═══ ولمَ ليس من إعدادات أيّ متجر ═══
 *
 * التاجرُ يضبط ورقتَه في `invoice_*` و`tpl_customer_invoice_*` بمعرّف متجره. وأبعادُ بائعٌ لا متجرَ له:
 * تصميمُها صفوفٌ في `settings` بـ`business_id = null` ومفاتيحُها كلُّها تبدأ بـ`platform_invoice_`. فلا يقرأ
 * هذا الصنفُ إعدادَ متجرٍ ولا يكتب فيه، ولا يتأثّر تصميمُ أبعاد بتغيّر تصميم أيّ تاجر.
 *
 * ═══ وما لا يُخزَّن هنا ═══
 *
 * الشعارُ وبياناتُ المُصدِر والحسابُ البنكيّ لها أصحابُها (`PlatformBilling`, `PlatformDocuments::provider`)؛
 * ونسخُها هنا يُنتج مصدرين يفترقان. فهذا الصنفُ يقرؤها ولا يحفظها، وفي `snapshot()` تُجمَّد مع التصميم.
 *
 * ═══ ما لا يُخفى بحال ═══
 *
 * ما يوجبه النظامُ على كلّ ورقةٍ ماليّة لا مقبضَ يُسقطه: اسمُ المُصدِر القانونيّ، والسجلُّ التجاريّ إن كُتب،
 * والرقمُ الضريبيّ متى ضُبطت نسبةُ ضريبةٍ للمنصّة، ورقمُ المستند وتاريخُ الإصدار والمجاميع. والمقبضان
 * `show_cr` و`show_vat_no` يبقيان في الشاشة لاتّساقها مع ورقة التاجر، لكنّ `save` تُجبرهما على التشغيل
 * و`settings` تعيدهما مشغَّلَين متى وجب الإظهار — فمقبضٌ قُلب قبل ضبط الضريبة لا يُسقط الرقمَ بعدها.
 * والباقي (الشعار، الملاحظات، الحساب البنكيّ) خيارٌ يُطفأ.
 *
 * ═══ والتجميدُ ═══
 *
 * `snapshot()` تُنسخ في لقطة كلّ وثيقةٍ يومَ إصدارها (`paper.design`)، فتغيُّرُ التصميم بعدها لا يمسّ ما صدر.
 */
final class PlatformInvoiceDesign
{
    public const PREFIX = 'platform_invoice_';

    public const FIELDS = [
        'display_name', 'language', 'primary', 'accent', 'header', 'footer', 'font_scale',
        'show_logo', 'show_vat_no', 'show_cr', 'show_notes', 'show_bank', 'payment_instructions',
    ];

    private const BOOLS = ['show_logo', 'show_vat_no', 'show_cr', 'show_notes', 'show_bank'];

    /** @return array<string, array<int, mixed>> */
    public static function rules(): array
    {
        $hex = ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'];

        return [
            'display_name' => ['nullable', 'string', 'max:120'],
            'language' => ['nullable', 'in:ar,en'],
            'primary' => $hex,
            'accent' => $hex,
            'header' => ['nullable', 'string', 'max:200'],
            'footer' => ['nullable', 'string', 'max:500'],
            'font_scale' => ['nullable', 'in:'.implode(',', DocumentTemplates::FONTS)],
            'show_logo' => ['sometimes', 'boolean'],
            'show_vat_no' => ['sometimes', 'boolean'],
            'show_cr' => ['sometimes', 'boolean'],
            'show_notes' => ['sometimes', 'boolean'],
            'show_bank' => ['sometimes', 'boolean'],
            'payment_instructions' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * التصميمُ الفعليّ — الافتراضيُّ لما لم يُضبط، والمقبضاتُ الإلزاميّةُ مشغَّلةٌ متى وجب.
     *
     * @return array<string, mixed>
     */
    public static function settings(): array
    {
        $rows = Setting::whereNull('business_id')
            ->whereIn('key', array_map(fn ($f) => self::PREFIX.$f, self::FIELDS))
            ->pluck('value', 'key');
        $get = fn (string $f) => trim((string) $rows->get(self::PREFIX.$f));
        $flag = fn (string $f) => ($v = $rows->get(self::PREFIX.$f)) === null || $v === '' ? true : filter_var($v, FILTER_VALIDATE_BOOLEAN);

        $out = [
            'display_name' => $get('display_name'),
            // اللغةُ غيرُ المضبوطة تتبع إعدادَ لغة وثائق التسجيل القائمَ — فلا تتبدّل لغةُ ما يصدر بمجرّد نشر هذا الصنف
            'language' => in_array($get('language'), ['ar', 'en'], true) ? $get('language') : (PlatformBilling::settings()['signup_quote_language'] === 'en' ? 'en' : 'ar'),
            'primary' => Theme::normalize(['primary' => $get('primary') ?: null])['primary'],
            'accent' => Theme::normalize(['accent' => $get('accent')])['accent'],
            'header' => $get('header'),
            'footer' => $get('footer'),
            'font_scale' => in_array($get('font_scale'), DocumentTemplates::FONTS, true) ? $get('font_scale') : 'عادي',
            'payment_instructions' => $get('payment_instructions'),
        ];
        foreach (self::BOOLS as $f) {
            $out[$f] = $flag($f);
        }

        return self::mandatory($out);
    }

    /**
     * يحفظ ما اعتُمد — ولا يقبل إخفاءَ ما هو إلزاميّ.
     *
     * @param  array<string, mixed>  $validated  ما خرج من `rules()`
     */
    public static function save(array $validated): void
    {
        $in = array_intersect_key($validated, array_flip(self::FIELDS));
        foreach (self::BOOLS as $f) {
            if (array_key_exists($f, $in)) {
                $in[$f] = (bool) filter_var($in[$f], FILTER_VALIDATE_BOOLEAN);
            }
        }
        // الإلزاميُّ يُكتب مشغَّلًا مهما أُرسل — لا يُرفض الطلبُ كلُّه من أجله
        if (array_key_exists('show_cr', $in)) {
            $in['show_cr'] = true;
        }
        if (array_key_exists('show_vat_no', $in) && PlatformBilling::vatRate() > 0) {
            $in['show_vat_no'] = true;
        }

        foreach ($in as $field => $value) {
            Setting::updateOrCreate(
                ['business_id' => null, 'key' => self::PREFIX.$field],
                ['value' => is_bool($value) ? ($value ? '1' : '0') : trim((string) $value)],
            );
        }
    }

    /** اللغةُ التي تُرسم بها وثيقةٌ تصدر الآن */
    public static function language(): string
    {
        return self::settings()['language'];
    }

    /**
     * كلُّ ما تحتاجه الورقةُ مجمَّدًا — يُنسخ في لقطة الوثيقة.
     *
     * `$override` قيمُ تصميمٍ لم تُحفظ بعد — لمعاينة نافذة «تخصيص التصميم» قبل حفظها.
     *
     * @param  array<string, mixed>|null  $override
     * @return array<string, mixed>
     */
    public static function snapshot(?array $override = null): array
    {
        $design = self::settings();
        if ($override) {
            $clean = array_intersect_key($override, array_flip(self::FIELDS));
            foreach ($clean as $k => $v) {
                if (in_array($k, self::BOOLS, true)) {
                    $design[$k] = (bool) filter_var($v, FILTER_VALIDATE_BOOLEAN);
                } elseif ($k === 'primary') {
                    $design[$k] = Theme::normalize(['primary' => $v ?: null])['primary'];
                } elseif ($k === 'accent') {
                    $design[$k] = Theme::normalize(['accent' => (string) $v])['accent'];
                } elseif ($k === 'language') {
                    $design[$k] = $v === 'en' ? 'en' : 'ar';
                } elseif ($k === 'font_scale') {
                    $design[$k] = in_array($v, DocumentTemplates::FONTS, true) ? $v : 'عادي';
                } else {
                    $design[$k] = trim((string) $v);
                }
            }
            $design = self::mandatory($design);
        }

        $platform = PlatformBilling::snapshot();
        $provider = PlatformDocuments::provider();

        return [
            'design' => $design,
            'seller' => [
                'legal_name' => $provider['legal_name'], 'trade_name' => $provider['trade_name'], 'cr' => $provider['cr'],
                'address' => $provider['address'], 'email' => $provider['email'], 'phone' => $provider['phone'],
                'website' => $provider['website'], 'app_name' => $platform['app_name'], 'vat_number' => (string) $platform['vat_number'],
            ],
            // مضمَّنًا لا مسارًا: استبدالُ الملفّ بعد الإصدار يمحو القديم من القرص فيتغيّر ما صدر
            'logo' => $design['show_logo'] ? PlatformBilling::logoData($platform['logo'] ?? null) : null,
            'bank' => $platform['bank'],
            'payment_instructions' => $design['payment_instructions'] !== '' ? $design['payment_instructions'] : (string) $platform['payment_methods'],
            'footer' => $design['footer'] !== '' ? $design['footer'] : (string) $platform['footer'],
            'vat_rate' => PlatformBilling::vatRate(),
            // رموزُ الرسم تُشتقّ يومَ الرسم من لونَي التصميم المجمَّدَين ومعاملِ الخطّ — لا من إعدادٍ حيّ
            'tokens_input' => ['primary' => $design['primary'], 'accent' => $design['accent'], 'scale' => DocumentRenderer::scale($design['font_scale'])],
        ];
    }

    /** @param  array<string, mixed>  $d */
    private static function mandatory(array $d): array
    {
        // السجلُّ التجاريّ إن كُتب، والرقمُ الضريبيّ متى ضُبطت نسبةٌ — لا يُسقطهما مقبض
        $d['show_cr'] = true;
        if (PlatformBilling::vatRate() > 0) {
            $d['show_vat_no'] = true;
        }

        return $d;
    }
}
