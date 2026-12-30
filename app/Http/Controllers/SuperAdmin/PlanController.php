<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\Plan;
use App\Support\Activity;
use App\Support\Addons\PricingPolicy;
use App\Support\PlanFeatures;
use App\Support\Sectors;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PlanController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'name_en' => ['nullable', 'string', 'max:100'],
            'monthly_price' => ['required', 'numeric', 'min:0'],
            // نصفُ السنة سعرُه المستقلّ — وفارغًا ستّةُ أشهرٍ بسعر الشهر
            'semiannual_price' => ['nullable', 'numeric', 'min:0', 'decimal:0,3'],
            'yearly_price' => ['required', 'numeric', 'min:0'],
            'for_new_subscriptions' => ['sometimes', 'boolean'],
            'for_combined' => ['sometimes', 'boolean'],
            'color' => ['nullable', 'string', 'max:30'],
            'features' => ['nullable', 'string'],
            'is_popular' => ['nullable', 'boolean'],
            /*
             * سقوف الباقة — لم يكن لها حقلٌ في هذه الشاشة أصلًا.
             *
             * `PlanLimits` تفرضها عند الإنشاء، لكنّ الباقة المصنوعة من هنا
             * تُولد بأعمدةٍ فارغة، و`cap()` تقرأ الفارغ «لا سقف». فتُباع باقةٌ
             * مكتوبٌ في مزاياها «فرع واحد» ولا شيء يمنع فتح عشرة. والسقوف
             * الوحيدة العاملة اليوم هي التي زُرعت مع النظام.
             *
             * والفارغ يبقى مسموحًا ويعني «بلا حدّ» صراحةً — لا سهوًا.
             */
            /*
             * ما تفتحه الباقة فعلًا — لا نصًّا تسويقيًّا وحده.
             *
             * `features` سطورٌ حرّة تُعرض في صفحة التسعير ولا يقرؤها حارس:
             * «تقارير متقدمة» كلمةٌ تُقرأ ولا تعمل. فصار للباقة قائمةٌ مغلقة
             * يقرؤها `CheckPlanFeature` — انظر `PlanFeatures`.
             *
             * والغياب يعني «كلّ شيء مفتوح» لا «لا شيء»: باقةٌ تُحفظ من شاشةٍ
             * لا ترسل الحقل يجب ألّا تُقفل على أصحابها في صمت.
             */
            'capabilities' => ['sometimes', 'array'],
            'capabilities.*' => ['string', Rule::in(PlanFeatures::keys())],
            'max_branches' => ['nullable', 'integer', 'min:1'],
            'max_employees' => ['nullable', 'integer', 'min:1'],
            'max_products' => ['nullable', 'integer', 'min:1'],
            /*
             * وقطاعُ الباقة — من صفحة القطاع يصل معها، ومن صفحة الباقات يُختار
             * حين يتعدّد القطاع. ويُختم مرّةً: التعديلُ لا يقبله (`Plan::booted`).
             */
            'sector_id' => ['nullable', 'integer', 'exists:sectors,id'],
        ], [], ['sector_id' => __('القطاع')]);

        $sector = $data['sector_id'] ?? Sectors::only()?->id;

        if (! $sector) {
            return back()->withInput()->withErrors(['sector_id' => __('اختر قطاع الباقة.')]);
        }

        Plan::create([
            'sector_id' => $sector,
            'name' => $data['name'],
            'name_en' => filled($data['name_en'] ?? null) ? trim($data['name_en']) : null,
            'max_branches' => $data['max_branches'] ?? null,
            'max_employees' => $data['max_employees'] ?? null,
            'max_products' => $data['max_products'] ?? null,
            'monthly_price' => $data['monthly_price'],
            'semiannual_price' => $data['semiannual_price'] ?? null,
            'yearly_price' => $data['yearly_price'],
            'for_new_subscriptions' => $data['for_new_subscriptions'] ?? true,
            'for_combined' => $data['for_combined'] ?? false,
            'color' => $data['color'] ?? 'primary',
            'is_popular' => $request->boolean('is_popular'),
            'features' => array_values(array_filter(array_map('trim', explode("\n", (string) ($data['features'] ?? ''))))),
            'capabilities' => array_key_exists('capabilities', $data) ? array_values($data['capabilities']) : null,
        ]);
        Activity::log('created', 'أضاف باقة جديدة: '.$data['name']);

        return back()->with('toast', ['msg' => __('تمت إضافة الباقة بنجاح'), 'type' => 'success']);
    }

    /**
     * تعديل باقة قائمة.
     *
     * لم يكن لها مسار: نافذة «تعديل الباقة» في القالب كانت بقيم ثابتة وبلا
     * action، وزرّ الحفظ يعرض toast نجاح دون أن يكتب شيئًا.
     */
    public function update(Request $request, $id)
    {
        $plan = Plan::findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'name_en' => ['nullable', 'string', 'max:100'],
            'monthly_price' => ['required', 'numeric', 'min:0'],
            // نصفُ السنة سعرُه المستقلّ — وفارغًا ستّةُ أشهرٍ بسعر الشهر
            'semiannual_price' => ['nullable', 'numeric', 'min:0', 'decimal:0,3'],
            'yearly_price' => ['required', 'numeric', 'min:0'],
            'for_new_subscriptions' => ['sometimes', 'boolean'],
            'for_combined' => ['sometimes', 'boolean'],
            'color' => ['nullable', 'string', 'max:30'],
            'features' => ['nullable', 'string'],
            'is_popular' => ['nullable', 'boolean'],
            /*
             * ما تفتحه الباقة فعلًا — لا نصًّا تسويقيًّا وحده.
             *
             * `features` سطورٌ حرّة تُعرض في صفحة التسعير ولا يقرؤها حارس:
             * «تقارير متقدمة» كلمةٌ تُقرأ ولا تعمل. فصار للباقة قائمةٌ مغلقة
             * يقرؤها `CheckPlanFeature` — انظر `PlanFeatures`.
             *
             * والغياب يعني «كلّ شيء مفتوح» لا «لا شيء»: باقةٌ تُحفظ من شاشةٍ
             * لا ترسل الحقل يجب ألّا تُقفل على أصحابها في صمت.
             */
            'capabilities' => ['sometimes', 'array'],
            'capabilities.*' => ['string', Rule::in(PlanFeatures::keys())],
            // السعرُ الجديد للاشتراك الجديد وحدَه ما لم يُطلب غيرُه صراحةً (`PricingPolicy::repricing`)
            'apply_price_to_existing' => ['sometimes', 'boolean'],
            // وتضييقُ الباقة على من هو عليها يُؤكَّد — لا يقع بصمت
            'confirm_existing' => ['sometimes', 'boolean'],
            // السقوف كما في الإنشاء — انظر التعليق هناك
            'max_branches' => ['nullable', 'integer', 'min:1'],
            'max_employees' => ['nullable', 'integer', 'min:1'],
            'max_products' => ['nullable', 'integer', 'min:1'],
        ]);
        /*
         * وما لم يُذكر في الطلب لا يُمسّ.
         *
         * `?? null` كان يعني أن نموذجًا لا يرسل السقوف يمحوها: تُعدَّل باقةٌ
         * لتغيير سعرها فتفقد حدودها كلَّها بلا أن يظهر ذلك في شاشة.
         */
        $capabilities = array_key_exists('capabilities', $data)
            ? ['capabilities' => array_values($data['capabilities'])]
            : [];

        $limits = collect(['max_branches', 'max_employees', 'max_products'])
            ->filter(fn ($k) => array_key_exists($k, $data))
            ->mapWithKeys(fn ($k) => [$k => $data[$k]])
            ->all();

        if (! $request->boolean('confirm_existing') && ($hit = self::narrows($plan, $capabilities + $limits)) > 0) {
            throw ValidationException::withMessages(['confirm_existing' => __('هذا التعديل يُنقص ما تفتحه الباقة لـ:n شركةٍ عليها الآن بلا اتفاقٍ يحميها. أكّد أنّك تريده لها أيضًا، أو أنشئ باقةً أخرى للجديد وأوقف عرض هذه.', ['n' => $hit])]);
        }
        $offer = collect(['semiannual_price', 'for_new_subscriptions', 'for_combined'])
            ->filter(fn ($k) => array_key_exists($k, $data))->mapWithKeys(fn ($k) => [$k => $data[$k]])->all();

        // سعرُ الاشتراك الجديد في نظام الإضافات — من النافذة نفسِها، فلا يُبحث عنه في شاشةٍ أخرى
        $new = $request->validate([
            'new_price' => ['sometimes', 'nullable', 'array'],
            'new_price.monthly' => ['required_with:new_price', 'numeric', 'min:0.001', 'decimal:0,3'],
            'new_price.semiannual' => ['nullable', 'numeric', 'min:0.001', 'decimal:0,3'],
            'new_price.yearly' => ['required_with:new_price', 'numeric', 'min:0.001', 'decimal:0,3'],
        ])['new_price'] ?? null;
        $change = fn () => $plan->update($capabilities + $limits + $offer + [
            'name' => $data['name'],
            'name_en' => filled($data['name_en'] ?? null) ? trim($data['name_en']) : null,
            'monthly_price' => $data['monthly_price'],
            'yearly_price' => $data['yearly_price'],
            'color' => $data['color'] ?? $plan->color,
            'is_popular' => $request->boolean('is_popular'),
            'features' => array_values(array_filter(array_map('trim', explode("\n", (string) ($data['features'] ?? ''))))),
        ]);
        DB::transaction(function () use ($plan, $request, $change, $new) {
            PricingPolicy::repricing($plan, $request->boolean('apply_price_to_existing'), $change);
            if ($new) {
                PricingPolicy::setPlanPrice($plan->fresh(), PricingPolicy::ADDONS, (float) $new['monthly'], (float) $new['yearly'],
                    isset($new['semiannual']) ? (float) $new['semiannual'] : null, $request->boolean('apply_price_to_existing'));
            }
        });
        Activity::log('updated', 'عدّل الباقة: '.$plan->name.($request->boolean('apply_price_to_existing') ? ' — وسعرُها على المشتركين الحاليّين عند تجديدهم' : ''), ['subject_id' => $plan->id]);

        return back()->with('toast', ['msg' => __('تم حفظ تعديلات الباقة بنجاح'), 'type' => 'success']);
    }

    /**
     * كم شركةً يُنقصها هذا التعديلُ شيئًا الآن؟
     *
     * من له اتفاقٌ على هذه الباقة مجمَّدٌ على ما اتُّفق (`Agreement::feature`)، فلا يمسّه. والباقون
     * يقرؤون الباقةَ مباشرةً: قدرةٌ تُسحب تُغلق عليهم في الطلب التالي، وحدٌّ يُخفض يوقف إضافتَهم.
     */
    private static function narrows(Plan $plan, array $change): int
    {
        $lost = array_key_exists('capabilities', $change)
            && array_diff($plan->capabilities ?? PlanFeatures::baseKeys(), $change['capabilities']) !== [];
        foreach (['max_branches', 'max_employees', 'max_products'] as $cap) {
            if (array_key_exists($cap, $change) && $change[$cap] && (! $plan->{$cap} || (int) $change[$cap] < (int) $plan->{$cap})) {
                $lost = true;
            }
        }

        return ! $lost ? 0 : Business::real()->where('plan_id', $plan->id)
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('subscription_agreements as a')
                ->whereColumn('a.business_id', 'businesses.id')->where('a.reference_plan_id', $plan->id)->where('a.strict_integrations', true))
            ->count();
    }
}
