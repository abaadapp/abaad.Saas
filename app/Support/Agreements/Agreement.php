<?php

namespace App\Support\Agreements;

use App\Models\Business;
use App\Models\SubscriptionAgreement;
use App\Support\Addons\Catalog;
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
        $features = self::of($business)?->features;

        if (! is_array($features) || ! array_key_exists($key, $features) || ! is_bool($features[$key])) {
            return null;
        }

        return $features[$key];
    }

    /**
     * سقفُ الاتفاق لموردٍ — null إن تتبع الباقة، وإلّا ['unlimited' => bool, 'cap' => ?int].
     *
     * والصفرُ سقفٌ صفريّ لا «غيرُ محدود» — الفرقُ كلُّه في `unlimited` الصريح.
     *
     * @return array{unlimited: bool, cap: ?int}|null
     */
    public static function limit(?Business $business, string $key): ?array
    {
        $row = self::of($business)?->limits[$key] ?? null;

        return match ($row['mode'] ?? self::PLAN) {
            self::UNLIMITED => ['unlimited' => true, 'cap' => null],
            self::CUSTOM => isset($row['value']) && is_int($row['value']) && $row['value'] >= 0
                ? ['unlimited' => false, 'cap' => $row['value']]
                : null,
            default => null,
        };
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
            if (! in_array($key, self::customizable(), true)) {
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
