<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Plan;
use App\Models\Sector;
use App\Models\SubscriptionAddon;
use App\Support\Activity;
use App\Support\Addons\AddonOrders;
use App\Support\Addons\AddonViews;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\PricingPolicy;
use App\Support\Contention;
use App\Support\Demo;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * «إضافات الاشتراكات» في لوحة المنصّة — الكتالوجُ والطلباتُ والمشتركون والإطلاق.
 *
 * داخل `role:super_admin`. وكلُّ تغييرٍ في استحقاق متجرٍ يمرّ بـ`AddonOrders` —
 * لا كتابةَ مباشرةً في جداولها من هنا.
 */
class AddonController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Platform/Subscriptions/Addons', [
            'currency' => Demo::displayCurrency(),
            'catalog' => AddonViews::catalog(),
            'plans' => AddonViews::plans(),
            'sectors' => Sector::orderBy('sort')->get(['id', 'name', 'name_en'])->all(),
            'orders' => AddonViews::openOrders(),
            'subscribers' => AddonViews::subscribers(),
            'launch' => AddonViews::launch(),
            'capabilityOptions' => Catalog::capabilityOptions(),
            'options' => ['pricing' => Catalog::PRICING, 'units' => Catalog::UNITS, 'modes' => Catalog::MODES],
        ]);
    }

    /**
     * إضافةٌ جديدة — والرمزُ يولّده الخادم (`Catalog::newCode`).
     *
     * لا يُقرأ من الطلب ولو أُرسل: الرمزُ مفتاحٌ تقرؤه الطلباتُ والاستحقاقات،
     * ورمزٌ يختاره المرسلُ قد يكون رمزَ إضافةٍ أُخرى يومًا. وتصادمٌ نادرٌ بين
     * الفحص والكتابة (طلبان في اللحظة نفسها) يُعاد برمزٍ آخر.
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request, null);

        // كلُّ محاولةٍ في نقطة حفظها (`Contention::retry`) — ورمزٌ جديدٌ لكلٍّ منها
        $addon = Contention::retry(fn () => SubscriptionAddon::create(['code' => Catalog::newCode()] + $data), 3);
        Entitlements::flush();
        Activity::log('created', 'أضاف إضافة اشتراك: '.$addon->name.' ('.$addon->code.')', ['business_id' => null, 'subject_id' => $addon->id]);

        return back()->with('toast', ['msg' => __('أُضيفت الإضافة'), 'type' => 'success']);
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $addon = SubscriptionAddon::findOrFail($id);
        $data = $this->validated($request, $addon);

        /*
         * وما تفتحه لا يتبدّل تحت من اشتراها ولا تحت من طلبها: استحقاقٌ دُفع —
         * أو فاتورةٌ صدرت — ليفتح نقطةَ البيع لا يصير يفتح غيرَها. تُنشأ إضافةٌ
         * أخرى بدلها.
         */
        if (($data['capability'] ?? null) !== $addon->capability
            && ($addon->entitlements()->exists() || AddonOrder::where('subscription_addon_id', $addon->id)->whereIn('status', AddonOrders::OPEN)->exists())) {
            return back()->withErrors(['capability' => __('لهذه الإضافة استحقاقاتٌ أو طلباتٌ مفتوحة — لا يتغيّر ما تفتحه. أنشئ إضافةً أخرى.')]);
        }

        // والرمزُ ثابت: لا يُقرأ من الطلب أصلًا (`validated`)، فلا يتبدّل باسمٍ ولا بتعديل
        $refused = $this->keepingTheLaunch('addon', function () use ($addon, $data) {
            $addon->update($data);
            Activity::log('updated', 'عدّل إضافة الاشتراك: '.$addon->name, ['business_id' => null, 'subject_id' => $addon->id]);
        });
        if ($refused) {
            return $refused;
        }

        return back()->with('toast', ['msg' => __('حُفظت الإضافة — الطلبات والفواتير الصادرة بأسعارها'), 'type' => 'success']);
    }

    /**
     * أين تُباع الإضافة وأين تُشمل — باقةً باقة.
     *
     * والشمولُ لا يُسحب من باقةٍ عليها متاجرُ السياسة الجديدة: تفتح لهم ما
     * اعتمدوا عليه، وسحبُه يُغلقه عليهم في صمت.
     */
    public function plans(Request $request, int $id): RedirectResponse
    {
        $addon = SubscriptionAddon::findOrFail($id);
        $data = $request->validate([
            'plans' => ['present', 'array'],
            'plans.*' => ['nullable', Rule::in(Catalog::MODES)],
            // القطاعاتُ التي تُباع فيها — وما لم يُرسَل لا يُمسّ
            'sectors' => ['sometimes', 'array'],
            'sectors.*' => ['integer', 'distinct', 'exists:sectors,id'],
        ]);

        $wanted = collect($data['plans'])->filter()->mapWithKeys(fn ($mode, $planId) => [(int) $planId => $mode]);
        $known = Plan::whereIn('id', $wanted->keys())->pluck('id')->all();
        if (count($known) !== $wanted->count()) {
            return back()->withErrors(['plans' => __('باقةٌ غير موجودة.')]);
        }

        $current = DB::table('subscription_addon_plans')->where('subscription_addon_id', $addon->id)->pluck('mode', 'plan_id');

        foreach ($current as $planId => $mode) {
            if ($mode === Catalog::INCLUDED && ($wanted[$planId] ?? null) !== Catalog::INCLUDED
                && Business::where('plan_id', $planId)->where('pricing_policy', PricingPolicy::ADDONS)->exists()) {
                return back()->withErrors(['plans' => __('«:n» مشمولةٌ في باقةٍ عليها متاجرُ السياسة الجديدة — لا يُسحب شمولُها.', ['n' => $addon->name])]);
            }
        }

        $refused = $this->keepingTheLaunch('plans', function () use ($addon, $wanted, $data) {
            if (array_key_exists('sectors', $data)) {
                $addon->sectors()->sync($data['sectors']);
            }
            $addon->plans()->sync($wanted->map(fn ($mode) => ['mode' => $mode])->all());
            Activity::log('updated', 'عدّل باقات إضافة الاشتراك: '.$addon->name, ['business_id' => null, 'subject_id' => $addon->id]);
        });
        if ($refused) {
            return $refused;
        }

        return back()->with('toast', ['msg' => __('حُفظت باقات الإضافة'), 'type' => 'success']);
    }

    public function approve(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate([
            'unit_price' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        return $this->attempt(fn () => AddonOrders::approve(
            AddonOrder::findOrFail($id),
            isset($data['unit_price']) ? (float) $data['unit_price'] : null,
            $data['note'] ?? null,
        ), __('اعتُمد الطلب — وتسري الإضافة بتسجيل سداد فاتورتها'));
    }

    /**
     * طلبُ إضافةٍ مدفوعةٍ يكتبه فريقُ أبعاد للتاجر — ويُعتمد ويُفوتَر معًا.
     *
     * والإضافةُ تسري بسداد فاتورتها (`Billing::markPaid`)، لا بهذا الطلب.
     */
    public function order(Request $request, int $businessId): RedirectResponse
    {
        $data = $request->validate([
            'addon_id' => ['required', 'integer', 'exists:subscription_addons,id'],
            'cycle' => ['required', Rule::in(Catalog::CYCLES)],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:'.Catalog::MAX_QUANTITY],
            'unit_price' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        return $this->attempt(fn () => AddonOrders::orderFor(
            Business::findOrFail($businessId),
            SubscriptionAddon::findOrFail($data['addon_id']),
            $data['cycle'],
            (int) ($data['quantity'] ?? 1),
            $request->user(),
            isset($data['unit_price']) ? (float) $data['unit_price'] : null,
            $data['note'] ?? null,
        ), __('صدر طلب الإضافة وفاتورته — وتسري الإضافة بتسجيل سدادها'));
    }

    /**
     * عدّةُ إضافاتٍ في عمليّةٍ واحدة — فاتورةٌ واحدةٌ وملحقٌ واحد (`AddonOrders::orderManyFor`).
     */
    public function orderMany(Request $request, int $businessId): RedirectResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:20'],
            'items.*.addon_id' => ['required', 'integer', 'distinct', 'exists:subscription_addons,id'],
            'items.*.cycle' => ['required', Rule::in(Catalog::CYCLES)],
            'items.*.quantity' => ['nullable', 'integer', 'min:1', 'max:'.Catalog::MAX_QUANTITY],
            'items.*.unit_price' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'items.*.note' => ['nullable', 'string', 'max:500'],
        ]);

        return $this->attempt(fn () => AddonOrders::orderManyFor(
            Business::findOrFail($businessId),
            array_map(fn (array $i) => [
                'addon' => SubscriptionAddon::findOrFail($i['addon_id']), 'cycle' => $i['cycle'], 'quantity' => (int) ($i['quantity'] ?? 1),
                'unit_price' => isset($i['unit_price']) ? (float) $i['unit_price'] : null, 'note' => $i['note'] ?? null,
            ], array_values($data['items'])),
            $request->user(),
        ), __('صدرت فاتورةٌ واحدةٌ بالإضافات المختارة — وتسري بتسجيل سدادها'));
    }

    public function cancelOrder(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:500']]);

        return $this->attempt(fn () => AddonOrders::cancel(AddonOrder::findOrFail($id), $data['note'] ?? null), __('أُلغي الطلب'));
    }

    public function grant(Request $request, int $businessId): RedirectResponse
    {
        $data = $request->validate([
            'addon_id' => ['required', 'integer', 'exists:subscription_addons,id'],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:'.Catalog::MAX_QUANTITY],
            // المنحةُ مؤرّخة: لا تُفتح بلا نهاية (`AddonOrders::grant`)
            'ends_at' => ['required', 'date'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        return $this->attempt(fn () => AddonOrders::grant(
            Business::findOrFail($businessId),
            SubscriptionAddon::findOrFail($data['addon_id']),
            (int) ($data['quantity'] ?? 1),
            $data['ends_at'] ?? null,
            $data['reason'],
            $request->user(),
        ), __('مُنحت الإضافة'));
    }

    public function renew(int $id): RedirectResponse
    {
        return $this->attempt(fn () => AddonOrders::renew(BusinessAddon::findOrFail($id)), __('صدرت فاتورة التجديد — تُمدّ الإضافة بتسجيل سدادها'));
    }

    public function renews(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['renews' => ['required', 'boolean']]);

        return $this->attempt(fn () => AddonOrders::setRenews(BusinessAddon::findOrFail($id), (bool) $data['renews']), __('حُفظ'));
    }

    public function end(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:255']]);

        return $this->attempt(fn () => AddonOrders::end(BusinessAddon::findOrFail($id), $data['reason']), __('أُنهيت الإضافة — ولم يُحذف شيءٌ من بيانات المتجر'));
    }

    /**
     * يفتح الإطلاق أو يطفئه — والفتحُ بموافقةٍ صريحة تصل مع الطلب.
     *
     * والشروطُ تُفحص في `PricingPolicy::setEnabled`؛ والموافقةُ هنا تقول إنّ
     * صاحب المنصّة قرأ أثرَ الفتح في نافذته ووافق عليه، لا إنّ زرًّا ضُغط.
     */
    public function launch(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
            'acknowledged' => ['exclude_unless:enabled,1,true', 'accepted'],
        ], [
            'acknowledged.accepted' => __('أكّد أنك قرأت أثر التفعيل قبل تفعيل نظام الإضافات.'),
        ]);

        return $this->attempt(fn () => PricingPolicy::setEnabled((bool) $data['enabled']), $data['enabled']
            ? __('فُعّل نظام الإضافات للتسجيلات الجديدة — المتاجر القائمة كما هي')
            : __('أُوقف نظام الإضافات للتسجيلات الجديدة — ولم يُمسّ متجرٌ قائم ولا استحقاقه'));
    }

    public function planPrice(Request $request, int $planId): RedirectResponse
    {
        $data = $request->validate([
            'monthly' => ['required', 'numeric', 'min:0.001', 'max:100000'],
            'semiannual' => ['nullable', 'numeric', 'min:0.001', 'max:1000000', 'decimal:0,3'],
            'yearly' => ['required', 'numeric', 'min:0.001', 'max:1000000'],
            'apply_to_existing' => ['sometimes', 'boolean'],
        ]);

        return $this->attempt(fn () => PricingPolicy::setPlanPrice(Plan::findOrFail($planId), PricingPolicy::ADDONS, (float) $data['monthly'], (float) $data['yearly'],
            isset($data['semiannual']) ? (float) $data['semiannual'] : null, (bool) ($data['apply_to_existing'] ?? false)), __('اعتُمد سعر الباقة في سياسة الإضافات'));
    }

    /**
     * يحفظ تعديلَ الكتالوج — ويردّه كلَّه إن ترك الإطلاقَ المفتوحَ ناقصًا.
     *
     * والإطلاقُ لا يُفتح إلّا مكتملًا (`PricingPolicy::setEnabled`)؛ وهذا يُبقيه
     * مكتملًا ما دام مفتوحًا: نقطةُ بيعٍ تُشمل في الأساسيّة، أو تُرفع من بيعها،
     * أو إضافةٌ مدفوعةٌ بلا سعر — كلُّها تُرجع كلَّ متجرٍ جديدٍ إلى السابقة في
     * صمت. فإن أُريد شيءٌ منها أُطفئ الإطلاقُ أوّلًا، وهذا قرارٌ يُرى.
     */
    private function keepingTheLaunch(string $field, callable $change): ?RedirectResponse
    {
        try {
            DB::transaction(function () use ($change) {
                $change();
                Entitlements::flush();

                if (PricingPolicy::enabled() && ($blockers = PricingPolicy::blockers()) !== []) {
                    throw new DomainException(__('الإطلاق مفتوح وهذا التعديل يتركه ناقصًا: :list — أطفئ الإطلاق أوّلًا إن أردته.', ['list' => implode(' · ', $blockers)]));
                }
            });
        } catch (DomainException $e) {
            return back()->withErrors([$field => $e->getMessage()])->with('toast', ['msg' => $e->getMessage(), 'type' => 'danger']);
        } finally {
            Entitlements::flush();
        }

        return null;
    }

    /** يُنفّذ الفعلَ ويقول نتيجتَه — وسببُ الرفض يُرى في الشاشة */
    private function attempt(callable $action, string $ok): RedirectResponse
    {
        try {
            $action();
        } catch (DomainException $e) {
            return back()->with('toast', ['msg' => $e->getMessage(), 'type' => 'danger'])->withErrors(['addon' => $e->getMessage()]);
        }

        return back()->with('toast', ['msg' => $ok, 'type' => 'success']);
    }

    private function validated(Request $request, ?SubscriptionAddon $addon): array
    {
        $data = $request->validate([
            // والرمزُ لا قاعدةَ له هنا: لا يُكتب باليد ولا يُقرأ من الطلب — `store`
            'name' => ['required', 'string', 'max:100'],
            'name_en' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'description_en' => ['nullable', 'string', 'max:500'],
            'capability' => ['nullable', Rule::in(array_keys(Catalog::CAPABILITIES)), Rule::unique('subscription_addons', 'capability')->ignore($addon?->id)],
            'pricing' => ['required', Rule::in(Catalog::PRICING)],
            'unit' => ['required', Rule::in(Catalog::UNITS)],
            'monthly_price' => ['nullable', 'required_if:pricing,'.Catalog::PAID, 'numeric', 'min:0.001', 'max:100000'],
            'semiannual_price' => ['nullable', 'numeric', 'min:0.001', 'max:1000000', 'decimal:0,3'],
            'yearly_price' => ['nullable', 'required_if:pricing,'.Catalog::PAID, 'numeric', 'min:0.001', 'max:1000000'],
            'setup_fee' => ['nullable', 'numeric', 'min:0', 'max:100000', 'decimal:0,3'],
            // وإضافةٌ جديدةٌ لا تُعرض حتى تُعرض: بلا قيمةٍ = موقوفٌ بيعُها (`store`)
            'for_sale' => [$addon ? 'required' : 'nullable', 'boolean'],
            'for_new_merchants' => ['required', 'boolean'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ], [], [
            'name' => __('الاسم'), 'capability' => __('ما تفتحه'),
            'monthly_price' => __('السعر الشهري'), 'yearly_price' => __('السعر السنوي'),
        ]);

        // والفرعُ الإضافيّ يُباع بالفرع — والقدرةُ بالمتجر
        if (($data['capability'] ?? null) === Catalog::BRANCHES && $data['unit'] !== Catalog::UNIT_BRANCH) {
            throw ValidationException::withMessages(['unit' => __('الفروع الإضافيّة تُباع بالفرع.')]);
        }

        if ($data['pricing'] !== Catalog::PAID) {
            $data['monthly_price'] = $data['semiannual_price'] = $data['yearly_price'] = null;
        }

        $data['sort'] = (int) ($data['sort'] ?? 0);

        /*
         * والجديدةُ موقوفٌ بيعُها ما لم يُقل غيرُ ذلك صراحةً.
         *
         * «تُباع» تعني أنّها تُعرض في كتالوج كلّ تاجرٍ قديم فورًا (`AddonViews::showcase`)
         * وتُطلب في السياسة الجديدة — وخدمةٌ أُنشئت للتوّ لم تُكتب أوصافُها ولا
         * باقاتُها بعد. فعمودُ القاعدة (`default(true)`) لا يُترك يقرّر.
         */
        if ($addon === null) {
            $data['for_sale'] = (bool) ($data['for_sale'] ?? false);
        }

        return $data;
    }
}
