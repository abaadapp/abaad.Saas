<?php

namespace App\Support\Agreements;

use App\Models\Business;
use App\Models\Plan;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\Modules;
use App\Support\Addons\PricingPolicy;
use App\Support\PlanFeatures;
use Illuminate\Validation\ValidationException;
use WeakMap;

/**
 * اتفاقُ الشركة — ما فُرض لها وحدها فوق باقتها المرجعيّة.
 *
 * ═══ الأولويّة (تُقرأ هنا ولا تُخمَّن) ═══
 *
 *   1. إضافةٌ مشتراةٌ سارية أو منحة: **تُضيف دائمًا** — الاتفاقُ لا يسحبها (`PlanFeatures::allows`).
 *   2. الاتفاق: `true` تفتح، و`false` تُغلق ما تشمله الباقةُ وحدَها.
 *   3. الباقةُ المرجعيّة: ما لم يُذكر.
 *   مفتاحٌ مجهولٌ لا يُقبل، ولا فراغَ يفتح شيئًا.
 *
 * وغيابُ الاتفاق = السلوكُ القائمُ حرفًا بحرف: لا شركةٌ قائمةٌ تتغيّر.
 */
final class Agreement
{
    public const LIMIT_KEYS = ['branches', 'employees', 'products'];

    public const PLAN = 'plan';

    public const CUSTOM = 'custom';

    public const UNLIMITED = 'unlimited';

    /*
     * محفوظٌ لنسخة المتجر لا للعملية: عاملُ الطابور يعيش ساعاتٍ، ومتجرُه يُجلب من جديد لكلّ مهمّة.
     * وكلُّ كتابةٍ في الاتفاق تُبطل المحفوظ (`flush`).
     */
    private static ?WeakMap $memo = null;

    private static int $epoch = 0;

    public static function flush(): void
    {
        self::$epoch++;
    }

    /**
     * ما يُخصَّص — قدراتُ الباقة (لكلٍّ حارسٌ فعليّ في الخادم) ونقطةُ البيع.
     *
     * ومفاتيحُ التكاملات المدفوعة ليست هنا: تُشترى إضافاتٍ مستقلّةً ولا تُؤشَّر.
     *
     * @return list<string>
     */
    public static function customizable(): array
    {
        return array_values(array_unique([...PlanFeatures::keys(), Catalog::POS]));
    }

    /** كلُّ مفتاحٍ يُكتب في الاتفاق — المزايا، وأقسامُ النظام التي تُغلق لشركةٍ وحدها (`Addons\Modules`) */
    public static function writable(): array
    {
        return [...self::customizable(), ...Modules::keys()];
    }

    /** أأغلق اتفاقُ الشركة هذا القسم؟ — وبلا سطرٍ: مفتوح */
    public static function closed(?Business $business, string $module): bool
    {
        return (self::of($business)?->features[$module] ?? true) === false;
    }

    public static function of(?Business $business): ?SubscriptionAgreement
    {
        if ($business === null || ! $business->exists) {
            return null;
        }

        self::$memo ??= new WeakMap;
        $hit = self::$memo[$business] ?? null;
        if ($hit === null || $hit['epoch'] !== self::$epoch) {
            $hit = self::$memo[$business] = [
                'epoch' => self::$epoch,
                'row' => SubscriptionAgreement::where('business_id', $business->id)->first(),
            ];
        }

        return $hit['row'];
    }

    /** قيمةُ الاتفاق لقدرةٍ — null إن لم يذكرها (تتبع الباقة) */
    public static function feature(?Business $business, string $key): ?bool
    {
        $row = self::of($business);
        $features = $row?->features;

        if (! is_array($features) || ! array_key_exists($key, $features) || ! is_bool($features[$key])) {
            return null;
        }

        // ما جُمِّد «من الباقة» يتبع الباقةَ الجديدة إن رُقّيت الشركة — والمخصَّصُ يبقى كما اتُّفق
        if (self::sourceOf($row, 'sources', $key) === self::PLAN && (int) $row->reference_plan_id !== (int) $business->plan_id) {
            return self::planGives($business->plan, $key, PricingPolicy::of($business));
        }

        return $features[$key];
    }

    public static function limit(?Business $business, string $key): ?array
    {
        $agreement = self::of($business);
        $row = $agreement?->limits[$key] ?? null;

        if ($agreement !== null && self::sourceOf($agreement, 'limit_sources', $key) === self::PLAN
            && (int) $agreement->reference_plan_id !== (int) $business->plan_id) {
            return null;
        }

        return match ($row['mode'] ?? self::PLAN) {
            self::UNLIMITED => ['unlimited' => true, 'cap' => null],
            self::CUSTOM => isset($row['value']) && is_int($row['value']) && $row['value'] >= 0
                ? ['unlimited' => false, 'cap' => $row['value']]
                : null,
            default => null,
        };
    }

    /** مصدرُ قيمةٍ في الاتفاق: `plan` (جُمِّدت من الباقة يومَ الاتفاق) أو `custom` (كُتبت بعينها) */
    public static function sourceOf(?SubscriptionAgreement $row, string $map, string $key): string
    {
        return ($row?->terms[$map][$key] ?? self::CUSTOM) === self::PLAN ? self::PLAN : self::CUSTOM;
    }

    /**
     * ما تعطيه الباقةُ وحدَها لشركةٍ **جديدة** — مصدرٌ واحدٌ للعرض قبل الإنشاء وللحارس بعده.
     *
     * ═══ نقطةُ البيع ═══
     *
     * ليست في الباقة الأساسيّة لعميلٍ جديدٍ أيًّا كان حالُ مفتاح الإضافات: تُشترى أو تُمنح أو تُكتب في
     * اتفاقٍ مخصّص. وفي غير الأساسيّة: مشمولةٌ في السياسة السابقة، وفي سياسة الإضافات ما يقوله الكتالوج.
     *
     * ═══ وسواها ═══
     *
     * ما يُباع إضافةً (`Catalog::FEATURE_KEYS`) في سياسة الإضافات يُقرأ من «مشمولٌ في الباقة»، وغيرُه
     * من قدرات الباقة كما يقرؤها `PlanFeatures::allowedBy` — وهو ما يحكم به الحارسُ نفسُه.
     */
    public static function planGives(?Plan $plan, string $key, string $policy): bool
    {
        if ($key === Catalog::POS) {
            if ($plan === null || $plan->isBasic()) {
                return false;
            }

            return $policy === PricingPolicy::ADDONS ? Entitlements::included($plan, Catalog::POS) : true;
        }

        if ($policy === PricingPolicy::ADDONS && in_array($key, Catalog::FEATURE_KEYS, true)) {
            return Entitlements::included($plan, $key);
        }

        return PlanFeatures::allowedBy($plan, $key);
    }

    /**
     * الاتفاقُ محلولًا: قيمةٌ صريحةٌ لكلّ ميزةٍ ولكلّ حدّ، مع مصدرها.
     *
     * يُحسب مرّةً يومَ الإصدار ويُجمَّد في الوثيقة، ثمّ يُكتب كما هو في اتفاق الشركة: فالمعروضُ على
     * العميل هو ما يحكم به `PlanFeatures::allows` و`PlanLimits::cap` بعد الإنشاء، ولا يغيّره تعديلُ
     * الباقة العامّة بعده.
     *
     * @param  array<string, mixed>  $customFeatures  {key: bool} — ما كُتب في الاتفاق المخصّص
     * @param  array<string, mixed>  $customLimits
     * @return array{features: array<string, bool>, sources: array<string, string>, limits: array<string, array<string, mixed>>, limit_sources: array<string, string>}
     */
    public static function resolve(?Plan $plan, string $policy, array $customFeatures = [], array $customLimits = []): array
    {
        $features = $sources = $limits = $limitSources = [];

        foreach (self::customizable() as $key) {
            if (array_key_exists($key, $customFeatures) && is_bool($customFeatures[$key])) {
                [$features[$key], $sources[$key]] = [$customFeatures[$key], self::CUSTOM];
            } else {
                [$features[$key], $sources[$key]] = [self::planGives($plan, $key, $policy), self::PLAN];
            }
        }

        // أقسامُ النظام مفتوحةٌ أصلًا: لا يُكتب منها إلّا ما أُغلق
        foreach (Modules::keys() as $key) {
            if (($customFeatures[$key] ?? null) === false) {
                [$features[$key], $sources[$key]] = [false, self::CUSTOM];
            }
        }

        $columns = ['branches' => 'max_branches', 'employees' => 'max_employees', 'products' => 'max_products'];
        foreach (self::LIMIT_KEYS as $key) {
            $row = $customLimits[$key] ?? null;
            $mode = is_array($row) ? ($row['mode'] ?? self::PLAN) : self::PLAN;

            if ($mode === self::UNLIMITED) {
                [$limits[$key], $limitSources[$key]] = [['mode' => self::UNLIMITED], self::CUSTOM];
            } elseif ($mode === self::CUSTOM) {
                [$limits[$key], $limitSources[$key]] = [['mode' => self::CUSTOM, 'value' => (int) $row['value']], self::CUSTOM];
            } else {
                $cap = $plan?->{$columns[$key]};
                $limits[$key] = $cap ? ['mode' => self::CUSTOM, 'value' => (int) $cap] : ['mode' => self::UNLIMITED];
                $limitSources[$key] = self::PLAN;
            }
        }

        return ['features' => $features, 'sources' => $sources, 'limits' => $limits, 'limit_sources' => $limitSources];
    }

    public static function strictIntegrations(?Business $business): bool
    {
        return (bool) self::of($business)?->strict_integrations;
    }

    /**
     * تحقّقٌ من ما يُكتب في الاتفاق — يرمي خطأ تحقّقٍ على الحقل المسبِّب.
     *
     * @param  array<string, mixed>  $features
     * @param  array<string, mixed>  $limits
     */
    public static function validate(array $features, array $limits, string $field = 'agreement'): void
    {
        $errors = [];

        foreach ($features as $key => $value) {
            if (! in_array($key, self::writable(), true)) {
                $errors["$field.features.$key"] = __('«:k» ليست ميزةً قابلةً للتخصيص.', ['k' => $key]);
            } elseif (! is_bool($value)) {
                $errors["$field.features.$key"] = __('قيمةُ الميزة نعم أو لا.');
            }
        }

        foreach ($limits as $key => $row) {
            if (! in_array($key, self::LIMIT_KEYS, true)) {
                $errors["$field.limits.$key"] = __('حدٌّ غيرُ معروف.');

                continue;
            }
            $mode = is_array($row) ? ($row['mode'] ?? null) : null;
            if (! in_array($mode, [self::PLAN, self::CUSTOM, self::UNLIMITED], true)) {
                $errors["$field.limits.$key"] = __('اختر: حسب الباقة أو مخصّص أو غير محدود.');
            } elseif ($mode === self::CUSTOM && (! isset($row['value']) || ! is_int($row['value']) || $row['value'] < 0 || $row['value'] > 1000000)) {
                $errors["$field.limits.$key"] = __('اكتب عددًا صحيحًا من صفرٍ فأكثر.');
            }
        }

        // اعتمادٌ حقيقيّ: قدراتُ الفروع المتعدّدة بلا فروعٍ متعدّدةٍ لا تعمل
        $branches = $limits['branches'] ?? null;
        $single = is_array($branches) && ($branches['mode'] ?? null) === self::CUSTOM && ($branches['value'] ?? 2) <= 1;
        foreach (PlanFeatures::ENTERPRISE as $key) {
            if ($single && ($features[$key] ?? false) === true) {
                $errors["$field.features.$key"] = __('هذه الميزةُ تحتاج أكثر من فرعٍ واحد — ارفع حدّ الفروع أو أغلقها.');
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }
}
