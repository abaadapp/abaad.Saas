<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Plan;
use App\Models\Product;
use App\Models\User;
use App\Support\Addons\Entitlements;
use App\Support\Agreements\Agreement;
use Illuminate\Validation\ValidationException;

/**
 * حدود الباقة — تُفرَض عند الإنشاء لا تُعرَض في شاشة.
 *
 * كانت `max_branches` و`max_employees` و`max_products` أعمدةً لا يقرؤها شيء
 * خارج البذور ونموذج التعديل: تُباع «الباقة الأساسية: فرعٌ واحد» ولا شيء
 * يمنع فتح عشرة. والحدّ الذي لا يُفرَض ليس حدًّا، وإنما وعدٌ يكسره أول من
 * ينتبه إليه — ويُكافأ عليه.
 *
 * والمنع عند الإنشاء لا عند الاستعمال: من فتح فرعه العاشر ثم مُنع من البيع
 * فيه يخسر عمله، ومن مُنع من فتحه أصلًا يُرقّي باقته.
 */
class PlanLimits
{
    /** المفتاح في جدول الباقات → عادّه، وتسميته كما تُقال للتاجر */
    private const LIMITS = [
        'branches' => ['column' => 'max_branches', 'label' => 'الفروع'],
        'employees' => ['column' => 'max_employees', 'label' => 'الموظفين'],
        'products' => ['column' => 'max_products', 'label' => 'المنتجات'],
    ];

    /** العدد المستعمل الآن من هذا المورد */
    public static function used(int $businessId, string $key): int
    {
        return match ($key) {
            'branches' => Branch::where('business_id', $businessId)->count(),
            /*
             * ═══ والمعطَّلُ لا يشغل مقعدًا ═══
             *
             * لا مسارَ حذفٍ للموظّف في النظام — والصحيح ألّا يكون: `orders.user_id`
             * و`shifts` و`payroll_lines` وسجلُّ النشاط كلُّها تشير إليه، ومحوُه
             * يمحو نسبةَ ما باع إليه. فالتعطيلُ هو ما يفعله التاجرُ حين يترك
             * موظّفٌ العمل، وهو المقبض الوحيد الذي أُعطي له.
             *
             * وكان العدُّ يشمله. فمتجرٌ بلغ سقفَه يعطّل من تركه ثمّ يوظّف بديلًا
             * فيُردّ: «بلغت حدّ باقتك: ٣ من الموظفين» — وهو ينظر إلى اثنين
             * يعملان. ولا مخرجَ له إلّا ترقيةُ الباقة، أو أن يُعيد استعمال
             * حساب الراحل باسمٍ آخر — فتُنسب مبيعاتُ الأوّل إلى الثاني.
             *
             * والباقةُ تبيع موظّفين يعملون، لا صفوفًا في جدول. فيُعدّ النشطون.
             *
             * وإعادةُ التفعيل تُقاس بالسقف كذلك — وإلّا كان التعطيلُ بابًا
             * يُلتفّ به عليه: عطِّل، وظِّف، ثمّ أعِد التفعيل.
             * انظر `EmployeeController::toggleStatus`.
             */
            'employees' => User::where('business_id', $businessId)->where('status', 'نشط')->count(),
            'products' => Product::where('business_id', $businessId)->count(),
            default => 0,
        };
    }

    /**
     * سقف الباقة لهذا المورد — null إن لا باقة أو لا سقف.
     *
     * بلا باقة لا سقف: متجرٌ أُنشئ قبل الباقات لا يُقفل لأن حقلًا فيه فارغ.
     */
    public static function cap(?Business $business, string $key): ?int
    {
        $column = self::LIMITS[$key]['column'] ?? null;

        // اتفاقُ الشركة: غيرُ محدودٍ صريحٌ يرفع السقف كلَّه، والصفرُ صفرٌ — لا يُقرأ «فارغًا»
        if ($column && ($agreed = Agreement::limit($business, $key)) !== null) {
            return $agreed['unlimited'] ? null : $agreed['cap'] + self::extra($business, $key);
        }

        $cap = $column ? $business?->plan?->{$column} : null;

        return $cap ? (int) $cap + self::extra($business, $key) : null;
    }

    /**
     * ما فوق سقف الباقة من إضافاتٍ سارية — «فرعٌ إضافيّ» يرفع سقف الفروع وحده.
     *
     * ولا يُنشئ فرعًا. وانقضاؤه يُنزل السقفَ ولا يمسّ فرعًا قائمًا: المنعُ عند
     * الإنشاء وحده (`enforce`)، فيبقى ما فُتح ويُمنع الجديد.
     */
    private static function extra(?Business $business, string $key): int
    {
        return $key === 'branches' && $business !== null ? Entitlements::extraBranches($business) : 0;
    }

    /** هل بلغ المتجر سقفه؟ */
    public static function reached(?Business $business, string $key): bool
    {
        $cap = self::cap($business, $key);

        return $cap !== null && self::used($business->id, $key) >= $cap;
    }

    /**
     * يرمي خطأ تحقّقٍ إن بلغ السقف.
     *
     * خطأُ تحقّقٍ لا 403: الرسالة تظهر فوق النموذج الذي يملأه التاجر، وتقول
     * الباقة والسقف — «403» وحدها لا تخبره بما يفعل.
     */
    public static function enforce(?Business $business, string $key, string $field = 'name'): void
    {
        if (! self::reached($business, $key)) {
            return;
        }

        throw ValidationException::withMessages([
            $field => __('بلغت حدّ باقة «:plan»: :cap من :label. رقِّ الباقة لإضافة المزيد.', [
                'plan' => $business->plan->name,
                'cap' => self::cap($business, $key),
                'label' => __(self::LIMITS[$key]['label']),
            ]),
        ]);
    }

    /**
     * ما يتجاوز به المتجرُ باقةً بعينها — قائمةٌ تُقرأ، وفارغةٌ إن وسِعته.
     *
     * تُسأل قبل تنزيل الباقة: `reached` تحرس الإنشاء وتقيس السقف الحاليّ،
     * وهذه تقيس سقفًا مقترَحًا على استهلاكٍ قائم.
     *
     * @return list<string>
     */
    public static function exceededBy(Business $business, Plan $plan): array
    {
        $over = [];

        foreach (self::LIMITS as $key => $meta) {
            $cap = $plan->{$meta['column']};
            if (! $cap) {
                continue;
            }

            $cap = (int) $cap + self::extra($business, $key);
            $used = self::used($business->id, $key);
            if ($used > $cap) {
                $over[] = __(':label :used من :cap', [
                    'label' => __($meta['label']), 'used' => $used, 'cap' => $cap,
                ]);
            }
        }

        return $over;
    }

    /** الاستهلاك مقابل السقف — تعرضه لوحة المنصة في صفحة الشركة */
    public static function usage(Business $business): array
    {
        return collect(self::LIMITS)->map(fn ($meta, $key) => [
            'key' => $key,
            'label' => __($meta['label']),
            'used' => self::used($business->id, $key),
            'cap' => self::cap($business, $key),
        ])->values()->all();
    }
}
