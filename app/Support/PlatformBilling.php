<?php

namespace App\Support;

use App\Models\Setting;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * إعداداتُ فوترة المنصّة — ما يُطبع على وثيقة الاشتراك المبدئيّة وفاتورتها.
 *
 * ═══ ما يُعاد استعمالُه وما أُضيف ═══
 *
 * الاسمُ القانونيّ والسجلُّ والعنوانُ والهاتفُ والبريدُ تُقرأ من مفاتيحها القائمة (`legal_*`، `phone`،
 * `official_email` — `PlatformDocuments::provider`) ولا تُكرَّر هنا. والمضافُ ما لم يكن له مفتاح:
 * الشعارُ، وطرقُ الدفع، وبياناتُ الحساب البنكيّ، والرقمُ الضريبيّ ونسبةُ الضريبة، وإعداداتُ الوثيقة.
 *
 * ═══ ولا قيمةَ تُخترع ═══
 *
 * كلُّها فارغةٌ حتى يكتبها صاحبُ المنصّة: نسبةُ الضريبة صفرٌ (لا ضريبةَ على الوثيقة) حتى تُعتمد، وما لم
 * يُكتب لا يُطبع. و`vat_rate` القائمُ هو ضريبةُ المتاجر الافتراضيّة — شيءٌ آخر لا يُقرأ هنا.
 */
final class PlatformBilling
{
    public const LOGO = 'billing_logo';

    /** @var array<string, array<int, string>> */
    public const RULES = [
        'platform_vat_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
        'billing_vat_number' => ['nullable', 'string', 'max:40'],
        'invoice_payment_methods' => ['nullable', 'string', 'max:1000'],
        'billing_bank_name' => ['nullable', 'string', 'max:120'],
        'billing_bank_account_name' => ['nullable', 'string', 'max:150'],
        'billing_bank_account_number' => ['nullable', 'string', 'max:40'],
        'billing_bank_iban' => ['nullable', 'string', 'max:40'],
        'signup_quote_valid_days' => ['nullable', 'integer', 'min:1', 'max:90'],
        'signup_quote_language' => ['nullable', 'in:ar,en'],
        'signup_quote_footer' => ['nullable', 'string', 'max:500'],
        // اتفاقيةٌ موقّعةٌ شرطًا لإنشاء حساب الاشتراك المدفوع — الأصلُ مطفأ؛ ولا تُصدر اتفاقيةٌ ملزمةٌ من شروطٍ غير معتمدة
        'signup_agreement_required' => ['nullable', 'in:0,1'],
    ];

    private const INLINE_MAX = 1024 * 1024;

    /** @return array<string, ?string> */
    public static function settings(): array
    {
        $rows = Setting::whereNull('business_id')->whereIn('key', [...array_keys(self::RULES), self::LOGO, 'app_name'])->pluck('value', 'key');
        $out = [];
        foreach ([...array_keys(self::RULES), self::LOGO, 'app_name'] as $key) {
            $value = trim((string) $rows->get($key));
            $out[$key] = $value === '' ? null : $value;
        }

        return $out;
    }

    /** نسبةُ ضريبة وثائق المنصّة — صفرٌ ما لم تُضبط */
    public static function vatRate(): float
    {
        return max(0.0, (float) Tenancy::platform('platform_vat_rate', 0));
    }

    public static function validDays(): int
    {
        return max(1, min(90, (int) (Tenancy::platform('signup_quote_valid_days', 0) ?: 30)));
    }

    /**
     * ما يُجمَّد في لقطة الوثيقة من هذه الإعدادات يومَ إصدارها.
     *
     * @return array<string, mixed>
     */
    public static function snapshot(): array
    {
        $s = self::settings();
        $bank = array_filter([
            'bank' => $s['billing_bank_name'], 'name' => $s['billing_bank_account_name'],
            'number' => $s['billing_bank_account_number'], 'iban' => $s['billing_bank_iban'],
        ]);

        return [
            'app_name' => $s['app_name'] ?: __('أبعاد'),
            'logo' => $s[self::LOGO],
            'payment_methods' => $s['invoice_payment_methods'],
            'bank' => $bank ?: null,
            'vat_number' => $s['billing_vat_number'],
            'footer' => $s['signup_quote_footer'],
        ];
    }

    /** الشعارُ مضمَّنًا للورقة — المحرّكُ لا يجلب صورةً من الشبكة */
    public static function logoData(?string $path): ?string
    {
        $path = trim((string) $path);
        if ($path === '') {
            return null;
        }
        if (str_starts_with($path, 'data:')) {
            return $path;
        }

        try {
            $disk = Storage::disk('public');
            if ($disk->exists($path) && $disk->size($path) <= self::INLINE_MAX) {
                return 'data:'.($disk->mimeType($path) ?: 'image/png').';base64,'.base64_encode($disk->get($path));
            }
        } catch (\Throwable) {
        }

        return null;
    }

    public static function logoUrl(): ?string
    {
        $path = self::settings()[self::LOGO];

        return $path ? Storage::disk('public')->url($path) : null;
    }

    /** يكتب شعارَ الفوترة أو يزيله — صورةٌ على القرص العامّ كشعار المتجر */
    public static function storeLogo(?UploadedFile $file, bool $remove): void
    {
        $current = self::settings()[self::LOGO];

        if ($remove || $file) {
            if ($current && ! str_starts_with($current, 'data:')) {
                Storage::disk('public')->delete($current);
            }
            $path = $file ? $file->store('platform', 'public') : '';
            Setting::updateOrCreate(['business_id' => null, 'key' => self::LOGO], ['value' => $path]);
        }
    }
}
