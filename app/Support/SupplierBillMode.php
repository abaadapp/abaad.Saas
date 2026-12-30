<?php

namespace App\Support;

use App\Models\Business;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * طريقةُ سندات الموردين لكلّ متجر: «صرف مباشر» أو «تسوية شهرية» — أو لم يُختر شيء.
 *
 * ═══ إعدادُ مشتريات مستقلّ لا سياسةٌ في السجلّ ═══
 *
 * صفُّ `settings` بمفتاح `supplier_bills.mode` قيمتُه JSON `{"mode":"direct|monthly","since":"ISO"}`.
 * ويُقرأ ويُكتب من هذا الصنف وحده. والانضباطُ نفسُه انضباطُ السياسات: مطفأٌ افتراضًا (غيابُ الصفّ أو
 * عطبُ قراءته = لم يُختر)، والتبديلُ تحت قفل المتجر، وبتأكيدٍ صريح، ومن يملك `ACCOUNTING_POLICY_TOGGLE`،
 * ويُقيَّد في سجلّ النشاط من/إلى. ولا هجرةٌ ولا كودٌ يختار وضعًا لأحد.
 *
 * ═══ ولمن لم يختر ═══
 *
 * `legacy`: السلوكُ كما كان حرفًا. ومتجرُ سعود المسمّى في الإعدادات `legacy_saud`: سلوكُه الحاليّ
 * (`SaudPurchases`) حتى يختار. والسندُ يحمل لقطةَ الوضع عند اعتماده (`settlement_mode`) — ما اعتُمد قبل
 * التبديل يبقى بوضعه.
 */
final class SupplierBillMode
{
    public const KEY = 'supplier_bills.mode';

    public const MONTHLY = 'monthly';

    public const DIRECT = 'direct';

    public const LEGACY_SAUD = 'legacy_saud';

    public const LEGACY = 'legacy';

    /** الوضعُ المختار فعلًا — `null` إن لم يُختر (أو تعذّرت قراءتُه) */
    public static function chosen(int $businessId): ?string
    {
        if (! (bool) config('storefront.supplier_bill_modes_enabled', true)) {
            return null;
        }

        try {
            $value = DB::table('settings')->where('business_id', $businessId)->where('key', self::KEY)
                ->orderByDesc('id')->value('value');
        } catch (Throwable) {
            return null;
        }

        return self::parse($value)['mode'] ?? null;
    }

    /** متى اختير الوضعُ الحاليّ (ISO) — `null` إن لم يُختر */
    public static function since(int $businessId): ?string
    {
        if (self::chosen($businessId) === null) {
            return null;
        }

        $value = DB::table('settings')->where('business_id', $businessId)->where('key', self::KEY)
            ->orderByDesc('id')->value('value');

        return self::parse($value)['since'];
    }

    /** الوضعُ الفعليّ: المختارُ، وإلّا سعودُ القائمةِ بسلوكه، وإلّا ما كان */
    public static function of(int $businessId): string
    {
        return self::chosen($businessId)
            ?? (SaudPurchases::allowed($businessId) ? self::LEGACY_SAUD : self::LEGACY);
    }

    /**
     * متجرٌ جديدٌ يختار طريقتَه قبل أوّل سند — فلا يُقيَّد له سندٌ بلا طبيعة.
     *
     * «الجديد» بتاريخ إنشائه لا بمعرّفه: `storefront.supplier_bill_mode_required_from`. وفارغُه (الافتراض) لا يُلزم أحدًا؛
     * يُكتب يومَ النشر بقرار المالك، فلا يتغيّر شيءٌ على متجرٍ سبقه.
     */
    public static function mustChooseFirst(int $businessId): bool
    {
        $from = config('storefront.supplier_bill_mode_required_from');

        return $from !== null && $from !== '' && self::of($businessId) === self::LEGACY
            && Business::whereKey($businessId)->where('created_at', '>=', $from)->exists();
    }

    /** أيُخصم السدادُ من حسابٍ ماليّ يُختار (بنكٍ أو صندوق) ويُعتمد معه؟ — المباشرُ وسعودُ القائمة */
    public static function paysFromChosenAccount(int $businessId): bool
    {
        return in_array(self::of($businessId), [self::DIRECT, self::LEGACY_SAUD], true);
    }

    /**
     * أتُفتح شاشاتُ التسوية الشهريّة وأفعالُها؟ — لمتجرٍ اختار طريقةً، ولمن له تسويةٌ قائمة (اختار ثمّ بدّل):
     * فما اعتُمد في تسويةٍ يبقى يُسدَّد منها. وغيرُه 404 — سعودُ القائمةِ بلا اختيارٍ كما كان.
     */
    public static function hasSettlements(int $businessId): bool
    {
        return self::chosen($businessId) !== null
            || DB::table('supplier_settlements')->where('business_id', $businessId)->exists();
    }

    /** أيُعكس السدادُ من الشاشة؟ — كلُّ متجرٍ اختار وضعًا، وسعودُ القائمة */
    public static function canReversePayments(int $businessId): bool
    {
        return self::of($businessId) !== self::LEGACY;
    }

    /**
     * @return array{mode: ?string, since: ?string}
     */
    private static function parse(mixed $raw): array
    {
        $data = is_string($raw) ? json_decode($raw, true) : null;
        $mode = is_array($data) ? ($data['mode'] ?? null) : null;

        if (! in_array($mode, [self::MONTHLY, self::DIRECT], true)) {
            return ['mode' => null, 'since' => null];
        }

        return ['mode' => $mode, 'since' => is_string($data['since'] ?? null) ? $data['since'] : null];
    }

    /**
     * يختار المتجرُ طريقته — أو يعود إلى «لم يُختر» بـ`null`.
     *
     * @throws AuthorizationException|ValidationException
     */
    public static function set(int $businessId, ?string $mode, User $by, bool $confirmed): ?string
    {
        if ((int) $by->business_id !== $businessId || ! $by->may(Permissions::ACCOUNTING_POLICY_TOGGLE)) {
            throw new AuthorizationException(__('اختيارُ طريقة سندات الموردين لصاحب النشاط، أو لمن مُنح ذلك باسمه.'));
        }

        if ($mode !== null && ! in_array($mode, [self::MONTHLY, self::DIRECT], true)) {
            throw ValidationException::withMessages(['mode' => __('طريقةٌ غير معروفة لسندات الموردين.')]);
        }

        if (! $confirmed) {
            throw ValidationException::withMessages(['confirm' => __('اقرأ التحذير وأكّده قبل أن تغيّر طريقة سندات الموردين.')]);
        }

        if ($mode !== null && ! (bool) config('storefront.supplier_bill_modes_enabled', true)) {
            throw ValidationException::withMessages(['mode' => __('أوقفت إدارةُ المنصّة هذه الميزة — لا تُشغَّل الآن.')]);
        }

        return DB::transaction(function () use ($businessId, $mode) {
            // قفلُ المتجر أوّلًا — قبل أيّ قراءة، كما تأخذه كلُّ عمليّةٍ ماليّة
            Business::whereKey($businessId)->lockForUpdate()->firstOrFail();

            $row = DB::table('settings')->where('business_id', $businessId)->where('key', self::KEY)
                ->orderByDesc('id')->first(['id', 'value']);
            $was = self::parse($row?->value)['mode'];

            if ($was === $mode) {
                return $mode;
            }

            $value = $mode === null ? null
                : json_encode(['mode' => $mode, 'since' => now()->startOfSecond()->format('Y-m-d\TH:i:sP')]);

            if ($row) {
                DB::table('settings')->where('id', $row->id)->update(['value' => $value, 'updated_at' => now()]);
            } else {
                DB::table('settings')->insert([
                    'business_id' => $businessId, 'key' => self::KEY, 'value' => $value,
                    'created_at' => now(), 'updated_at' => now(),
                ]);
            }

            Activity::log('settings', 'غيّر طريقة سندات الموردين: من «'.($was ?? 'لم تُختر').'» إلى «'.($mode ?? 'لم تُختر').'» — تسري على السندات الجديدة وحدها', [
                'subject_id' => $businessId, 'subject_type' => 'business',
            ]);

            return $mode;
        });
    }
}
