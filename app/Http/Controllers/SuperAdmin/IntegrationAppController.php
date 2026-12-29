<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Sector;
use App\Models\SubscriptionAddon;
use App\Support\Activity;
use App\Support\Addons\AddonViews;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\IntegrationApps;
use App\Support\Contention;
use App\Support\Demo;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * التطبيقاتُ التكامليّة — كتالوجُها التجاريّ ومشتركوها.
 *
 * صفوفُها صفوفُ `subscription_addons` بنوع `integration`: فالشراءُ والمنحُ والتجديدُ والفاتورةُ والملحقُ كلُّها
 * من محرّك الإضافات القائم. وهذه الشاشةُ لا تلمس إعدادَ ربطٍ ولا تنادي مزوّدًا (`IntegrationApps`).
 */
class IntegrationAppController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Platform/Integrations/Index', [
            'currency' => Demo::displayCurrency(),
            'apps' => IntegrationApps::rows(),
            'plans' => Plan::orderBy('sector_id')->orderBy('monthly_price')->get(['id', 'name', 'sector_id'])->all(),
            'sectors' => Sector::orderBy('sort')->get(['id', 'name', 'name_en', 'active'])->all(),
            'orders' => array_values(array_filter(AddonViews::openOrders(), fn ($o) => ($o['addon']['kind'] ?? null) === Catalog::KIND_INTEGRATION)),
        ]);
    }

    /** تطبيقٌ جديد — خدمةٌ يقدّمها فريقُ أبعاد: لا يفتح شيئًا في النظام حتى يُبنى له باب */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request, null);
        $links = $this->links($request);

        $app = Contention::retry(fn () => SubscriptionAddon::create([
            'code' => Catalog::newCode(), 'kind' => Catalog::KIND_INTEGRATION, 'capability' => null, 'unit' => Catalog::UNIT_STORE,
        ] + $data), 3);
        $this->link($app, $links);
        Activity::log('created', 'أضاف تطبيقًا تكامليًّا: '.$app->name, ['business_id' => null, 'subject_id' => $app->id]);

        return back()->with('toast', ['msg' => __('أُضيف التطبيق'), 'type' => 'success']);
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $app = SubscriptionAddon::where('kind', Catalog::KIND_INTEGRATION)->findOrFail($id);
        $data = $this->validated($request, $app);
        $links = $this->links($request);
        /*
         * واتساب وإنستقرام إضافتان مدفوعتان في كلّ باقة (قرارُ المالك 2026-12-16): حارسُهما يقرأ الاشتراكَ
         * فيهما وحدَه. فتأشيرُ «مشمول» لا يفتح شيئًا، ويُقرأ وعدًا — فيُردّ.
         */
        if ($app->capability !== null && in_array(Catalog::INCLUDED, $links['plans'], true)) {
            throw ValidationException::withMessages(['plans' => __('«:n» اشتراكٌ مدفوعٌ مستقلّ في كلّ الباقات — لا يُشمل في باقة. امنحه لشركةٍ بعينها إن أردت.', ['n' => $app->name])]);
        }

        $app->update($data);
        $this->link($app, $links);
        Activity::log('updated', 'عدّل التطبيق التكامليّ: '.$app->name, ['business_id' => null, 'subject_id' => $app->id]);

        return back()->with('toast', ['msg' => __('حُفظ التطبيق — المشتركون فيه بأسعارهم ومددهم'), 'type' => 'success']);
    }

    /** @return array{plans: array<int, string>, sectors: list<int>} */
    private function links(Request $request): array
    {
        $data = $request->validate([
            'plans' => ['present', 'array'],
            'plans.*' => ['nullable', Rule::in(Catalog::MODES)],
            'sectors' => ['present', 'array'],
            'sectors.*' => ['integer', 'distinct', 'exists:sectors,id'],
        ]);
        $plans = collect($data['plans'])->filter()->mapWithKeys(fn ($mode, $planId) => [(int) $planId => $mode]);
        if (Plan::whereIn('id', $plans->keys())->count() !== $plans->count()) {
            throw ValidationException::withMessages(['plans' => __('باقةٌ غير موجودة.')]);
        }

        return ['plans' => $plans->all(), 'sectors' => array_map('intval', $data['sectors'])];
    }

    private function link(SubscriptionAddon $app, array $links): void
    {
        $app->plans()->sync(array_map(fn ($mode) => ['mode' => $mode], $links['plans']));
        $app->sectors()->sync($links['sectors']);
        Entitlements::flush();
    }

    private function validated(Request $request, ?SubscriptionAddon $app): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'name_en' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'description_en' => ['nullable', 'string', 'max:500'],
            'pricing' => ['required', Rule::in(Catalog::PRICING)],
            'monthly_price' => ['nullable', 'required_if:pricing,'.Catalog::PAID, 'numeric', 'min:0.001', 'max:100000', 'decimal:0,3'],
            'semiannual_price' => ['nullable', 'numeric', 'min:0.001', 'max:1000000', 'decimal:0,3'],
            'yearly_price' => ['nullable', 'required_if:pricing,'.Catalog::PAID, 'numeric', 'min:0.001', 'max:1000000', 'decimal:0,3'],
            'setup_fee' => ['nullable', 'numeric', 'min:0', 'max:100000', 'decimal:0,3'],
            'app_status' => ['required', Rule::in(IntegrationApps::STATUSES)],
            'for_sale' => ['required', 'boolean'],
            'activation_terms' => ['nullable', 'string', 'max:2000'],
            'renewal_terms' => ['nullable', 'string', 'max:2000'],
            'sort' => ['nullable', 'integer', 'min:0', 'max:10000'],
        ], [], [
            'name' => __('الاسم'), 'monthly_price' => __('السعر الشهري'), 'semiannual_price' => __('السعر نصف السنوي'),
            'yearly_price' => __('السعر السنوي'), 'setup_fee' => __('رسوم التأسيس'), 'app_status' => __('حالة التطبيق'),
        ]);

        // ما لم يُبنَ لا يُقال إنّه يعمل ولا يُباع — والحالةُ التقنيّة يقولها الكود
        $technical = $app ? IntegrationApps::technical($app) : IntegrationApps::SERVICE;
        if ($technical === IntegrationApps::PLANNED && ($data['app_status'] === IntegrationApps::AVAILABLE || $data['for_sale'])) {
            throw ValidationException::withMessages(['app_status' => __('هذا التطبيق لم يُنفَّذ تقنيًّا بعد — لا يُعرض متاحًا ولا يُباع.')]);
        }
        if ($technical === IntegrationApps::OPEN && $data['for_sale']) {
            throw ValidationException::withMessages(['for_sale' => __('هذا التطبيق مفتوحٌ لكلّ الباقات — لا يُباع.')]);
        }
        // والموقوفُ لا يُعرض للبيع — ومن اشترك فيه يبقى له حتى نهاية دورته
        $data['for_sale'] = $data['for_sale'] && $data['app_status'] === IntegrationApps::AVAILABLE;

        if ($data['pricing'] !== Catalog::PAID) {
            $data['monthly_price'] = $data['semiannual_price'] = $data['yearly_price'] = null;
        }
        $data['sort'] = (int) ($data['sort'] ?? $app?->sort ?? 0);
        // «يُباع» للتاجر الجديد من لوحته وللمنصّة معًا — مفتاحٌ واحدٌ في هذه الشاشة
        $data['for_new_merchants'] = $data['for_sale'];

        return $data;
    }
}
