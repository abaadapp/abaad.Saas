<?php

namespace App\Support\Addons;

use App\Models\AddonOrder;
use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\Plan;
use App\Models\SubscriptionAddon;
use App\Support\Agreements\Agreement;
use App\Support\Billing;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\Store\GiftOrders;
use App\Support\Tenancy;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppFeature;
use Illuminate\Support\Facades\DB;

/**
 * ما تقرؤه شاشاتُ الإضافات — لوحةُ المنصّة وشاشةُ التاجر.
 *
 * والتاجرُ لا يرى إلّا متجره: كلُّ استعلامٍ هنا بمعرّف متجرٍ يمرّره المتحكّم
 * من الجلسة. ولا يرى سعرَ تكلفةٍ ولا سببَ منحةٍ كتبه صاحبُ المنصّة.
 */
final class AddonViews
{
    /** صفُّ إضافةٍ في الكتالوج — بأماكن بيعها وعدد مشتركيها */
    public static function catalogRow(SubscriptionAddon $addon, array $subscribers): array
    {
        return [
            'id' => $addon->id,
            'code' => $addon->code,
            'name' => $addon->name,
            'name_en' => $addon->name_en,
            'description' => $addon->description,
            'description_en' => $addon->description_en,
            'capability' => $addon->capability,
            'pricing' => $addon->pricing,
            'unit' => $addon->unit,
            'monthly_price' => $addon->monthly_price === null ? null : (float) $addon->monthly_price,
            'semiannual_price' => $addon->monthly_price === null ? null : Catalog::unitPrice($addon, 'semiannual'),
            // المكتوبُ بعينه — والفراغُ يعني ستّةَ أشهرٍ بسعر الشهر
            'semiannual_own' => $addon->semiannual_price === null ? null : (float) $addon->semiannual_price,
            'yearly_price' => $addon->yearly_price === null ? null : (float) $addon->yearly_price,
            'setup_fee' => $addon->setup_fee === null ? null : (float) $addon->setup_fee,
            'kind' => $addon->kind,
            'app_status' => $addon->app_status,
            'activation_terms' => $addon->activation_terms,
            'renewal_terms' => $addon->renewal_terms,
            'sectors' => $addon->sectors->pluck('id')->all(),
            'for_sale' => (bool) $addon->for_sale,
            'for_new_merchants' => (bool) $addon->for_new_merchants,
            'sort' => (int) $addon->sort,
            'plans' => $addon->plans->mapWithKeys(fn (Plan $p) => [(string) $p->id => $p->pivot->mode])->all(),
            'subscribers' => (int) ($subscribers[$addon->id] ?? 0),
        ];
    }

    /** الكتالوجُ كلُّه لصاحب المنصّة */
    public static function catalog(): array
    {
        $subscribers = BusinessAddon::active()->selectRaw('subscription_addon_id, COUNT(DISTINCT business_id) as n')
            ->groupBy('subscription_addon_id')->pluck('n', 'subscription_addon_id')->map(fn ($n) => (int) $n)->all();

        return SubscriptionAddon::with(['plans:id,name', 'sectors:id,name'])->orderBy('sort')->orderBy('id')->get()
            ->map(fn (SubscriptionAddon $a) => self::catalogRow($a, $subscribers))->all();
    }

    /** الباقاتُ وسعرُ كلٍّ في السياستين */
    public static function plans(): array
    {
        $prices = DB::table('plan_policy_prices')->where('policy', PricingPolicy::ADDONS)->get()->keyBy('plan_id');

        return Plan::orderBy('id')->get()->map(fn (Plan $p) => [
            'id' => $p->id,
            'name' => $p->name,
            'code' => $p->code,
            'sector_id' => $p->sector_id,
            'offered' => (bool) $p->for_new_subscriptions,
            'legacy' => Plan::cyclePrices($p->monthly_price, $p->semiannual_price, $p->yearly_price),
            'addons' => isset($prices[$p->id])
                ? Plan::cyclePrices($prices[$p->id]->monthly_price, $prices[$p->id]->semiannual_price, $prices[$p->id]->yearly_price)
                : null,
            'capabilities_set' => is_array($p->capabilities),
            'businesses' => [
                'legacy' => Business::where('plan_id', $p->id)->where('pricing_policy', PricingPolicy::LEGACY)->count(),
                'addons' => Business::where('plan_id', $p->id)->where('pricing_policy', PricingPolicy::ADDONS)->count(),
            ],
        ])->all();
    }

    /** طلباتٌ تنتظر صاحبَ المنصّة — الاعتمادَ أو السداد */
    public static function openOrders(): array
    {
        return AddonOrder::with(['addon:id,name,pricing,unit', 'business:id,name', 'invoice:id,number,status'])
            ->whereIn('status', AddonOrders::OPEN)->orderBy('id')->limit(200)->get()
            ->map(fn (AddonOrder $o) => self::orderRow($o) + ['business' => ['id' => $o->business_id, 'name' => $o->business?->name]])
            ->all();
    }

    /** المشتركون في الإضافات — الساري اليوم */
    public static function subscribers(): array
    {
        return BusinessAddon::with(['addon:id,name,code', 'business:id,name'])->active()
            ->orderBy('ends_at')->limit(500)->get()
            ->map(fn (BusinessAddon $e) => self::entitlementRow($e) + ['business' => ['id' => $e->business_id, 'name' => $e->business?->name]])
            ->all();
    }

    /** الإطلاقُ وشروطُه وما ينقصه — يُقرأ ولا يُكتب: زيارةُ الشاشة لا تمسّ المفتاح */
    public static function launch(): array
    {
        $checks = PricingPolicy::checks();

        return [
            'enabled' => PricingPolicy::enabled(),
            'checks' => $checks,
            'blockers' => PricingPolicy::blockers($checks),
            'counts' => [
                'legacy' => Business::where('pricing_policy', PricingPolicy::LEGACY)->count(),
                'addons' => Business::where('pricing_policy', PricingPolicy::ADDONS)->count(),
            ],
        ];
    }

    /** إضافاتُ متجرٍ في صفحته بلوحة المنصّة — كلُّ ما كان وما هو */
    public static function forBusiness(Business $business): array
    {
        return [
            'policy' => PricingPolicy::of($business),
            'entitlements' => BusinessAddon::with('addon:id,name,code,unit,kind')->where('business_id', $business->id)
                ->latest('id')->limit(100)->get()
                ->map(fn (BusinessAddon $e) => self::entitlementRow($e) + ['reason' => $e->reason])->all(),
            'orders' => AddonOrder::with(['addon:id,name,pricing,unit,kind', 'invoice:id,number,status'])
                ->where('business_id', $business->id)->latest('id')->limit(50)->get()
                ->map(fn (AddonOrder $o) => self::orderRow($o))->all(),
            'grantable' => SubscriptionAddon::orderBy('sort')->orderBy('id')->get(['id', 'code', 'name', 'unit', 'kind', 'capability', 'app_status'])
                // ما لم يُنفَّذ وما هو لكلّ الباقات لا يُمنح: منحةٌ لا تفتح شيئًا وعدٌ لا يُوفى
                ->reject(fn ($a) => in_array(IntegrationApps::technical($a), [IntegrationApps::PLANNED, IntegrationApps::OPEN], true))
                ->map(fn ($a) => ['id' => $a->id, 'name' => $a->name, 'kind' => $a->kind, 'counted' => Catalog::counted($a->unit)])->values()->all(),
            /*
             * ما يطلبه فريقُ أبعاد للتاجر بفاتورة — ما يُباع في باقته وحدها، ولمتجر
             * سياسة الإضافات وحده (`AddonOrders::orderFor` يحكم بها هو أيضًا).
             */
            'orderable' => PricingPolicy::isAddons($business) && $business->plan_id
                ? SubscriptionAddon::where('for_sale', true)->orderBy('sort')->orderBy('id')->get()
                    ->filter(fn (SubscriptionAddon $a) => AddonOrders::modeFor($business, $a) === Catalog::ELIGIBLE && AddonOrders::offeredTo($business, $a))
                    ->map(fn (SubscriptionAddon $a) => [
                        'id' => $a->id,
                        'name' => $a->name,
                        'pricing' => $a->pricing,
                        'counted' => Catalog::counted($a->unit),
                        'kind' => $a->kind,
                        'prices' => $a->pricing === Catalog::PAID ? Catalog::prices($a) : null,
                    ])->values()->all()
                : [],
        ];
    }

    /**
     * شاشةُ «إضافات متجرك» — باقتُه وما يشمله، وما يُشترى بسعره، وما يسري.
     *
     * والسعرُ والشمولُ من القاعدة: الأزرارُ ترسم ما يقبله الخادم، ولا يقبل
     * الخادمُ إلّا ما يقرّره هو (`AddonOrders::request`).
     *
     * ═══ وللسياسة السابقة كتالوجٌ يُقرأ لا يُشترى ═══
     *
     * كانت تُعطى قائمةً فارغة، فيرى التاجرُ القديمُ صفحةً فيها سطرٌ واحد.
     * فصارت تُعطى `showcase`: خدماتُ أبعاد المعروضة باسمها ووصفها وحالتها
     * عنده — **بلا سعرٍ ولا رمزٍ ولا نوعِ تسعير**، فلا شيءَ في الصفحة يُشترى به.
     * والشراءُ مغلقٌ في الخادم لا في الصفحة (`AddonOrders::request`).
     */
    public static function forMerchant(Business $business): array
    {
        $policy = PricingPolicy::of($business);
        $plan = $business->plan;
        // التجربةُ المجّانيّة للعرض والاستفسار — التفعيلُ عبر فريق أبعاد، لا طلبٌ من هنا
        $trial = Tenancy::isUnpaidSelfSignup($business);
        $base = [
            'policy' => $policy,
            'trial' => $trial,
            'whatsapp_links' => self::whatsappLinks($business),
            // حالةُ الاشتراك كما يقرؤها `Business::scopeLive` — لا تخمينٌ من الشاشة
            'subscription' => [
                'status' => filled($business->status) ? __($business->status) : null,
                'live' => ! in_array($business->status, ['معطل', 'معطّل'], true)
                    && ($business->ends_at === null || $business->ends_at->gte(now()->startOfDay())),
                'ends_at' => $business->ends_at?->format('Y-m-d'),
            ],
        ];

        if ($policy !== PricingPolicy::ADDONS) {
            return $base + [
                'plan' => $plan ? ['name' => $plan->name, 'price' => null] : null,
                'showcase' => self::showcase($business),
                'included' => [],
                // شركةٌ جديدةٌ خُتمت على السابقة: تكاملاتُها المفصولة تُطلب من هنا — وحدَها، ولا شيءَ غيرُها
                'available' => self::separateOffers($business),
                'active' => [],
                'orders' => self::openOrders_($business)->map(fn (AddonOrder $o) => self::orderRow($o))->values()->all(),
                'addons_total' => ['monthly' => 0, 'semiannual' => 0, 'yearly' => 0],
                'may_request' => false,
            ];
        }

        $modes = $plan ? DB::table('subscription_addon_plans')->where('plan_id', $plan->id)->pluck('mode', 'subscription_addon_id')->all() : [];
        $active = BusinessAddon::with('addon:id,name,name_en,code,unit,capability')->where('business_id', $business->id)->active()->get();
        $open = self::openOrders_($business);

        $addons = SubscriptionAddon::whereIn('id', array_keys($modes))->orderBy('sort')->orderBy('id')->get();

        $planPrice = null;
        if ($plan) {
            try {
                $planPrice = ['monthly' => PricingPolicy::planPrice($business, 'monthly'), 'semiannual' => PricingPolicy::planPrice($business, 'semiannual'), 'yearly' => PricingPolicy::planPrice($business, 'yearly')];
            } catch (\DomainException) {
                $planPrice = null;
            }
        }

        $paid = $active->where('source', BusinessAddon::PURCHASE)->filter(fn ($e) => $e->cycle);

        return $base + [
            'plan' => $plan ? ['name' => $plan->name, 'price' => $planPrice] : null,
            'showcase' => [],
            // وتطبيقٌ غيرُ معروضٍ يُدار في لوحة المنصّة وحدَها — لا يظهر للتاجر
            'included' => $addons->filter(fn ($a) => ($modes[$a->id] ?? null) === Catalog::INCLUDED && ($a->for_sale || ! $a->isIntegration()))
                ->map(fn ($a) => self::merchantAddon($a))->values()->all(),
            'available' => $addons->filter(fn ($a) => ($modes[$a->id] ?? null) === Catalog::ELIGIBLE && $a->for_sale && $a->for_new_merchants && AddonOrders::offeredTo($business, $a))
                ->map(fn ($a) => self::merchantAddon($a) + [
                    'active' => ! Catalog::counted($a->unit) && $active->contains('subscription_addon_id', $a->id),
                    'pending' => $open->contains(fn ($o) => $o->subscription_addon_id === $a->id && $o->kind === AddonOrders::KIND_NEW),
                    // لكلّ إضافةٍ جوابُها: التجربةُ لا تطلب تفعيلًا، وتطلب عرضَ سعرٍ لتكاملٍ مفصول
                    'requestable' => ! $trial || AddonOrders::quoteOnly($business, $a),
                ])->values()->all(),
            'active' => $active->map(fn (BusinessAddon $e) => self::entitlementRow($e))->values()->all(),
            'orders' => $open->map(fn (AddonOrder $o) => self::orderRow($o))->values()->all(),
            // ما تدفعه الإضافاتُ السارية في دورتها — يُقرأ بجوار سعر الباقة، ولكلٍّ فاتورتُها
            'addons_total' => [
                'monthly' => round((float) $paid->where('cycle', 'monthly')->sum(fn ($e) => (float) $e->unit_price * $e->quantity), 3),
                'semiannual' => round((float) $paid->where('cycle', 'semiannual')->sum(fn ($e) => (float) $e->unit_price * $e->quantity), 3),
                'yearly' => round((float) $paid->where('cycle', 'yearly')->sum(fn ($e) => (float) $e->unit_price * $e->quantity), 3),
            ],
            'may_request' => ! $trial,
        ];
    }

    /**
     * إعداداتُ واتساب المشترى إضافةً — لمن باقتُه بلا صفحة «التطبيقات التكامليّة» فلا يصلها من القائمة.
     *
     * وكلُّ نوعٍ باستحقاقه، ولا يُدلّ موظّفٌ على بابٍ يُردّ عنه (قسمُ «التكاملات»).
     *
     * @return list<array{label: string, url: string}>
     */
    private static function whatsappLinks(Business $business): array
    {
        if (! WhatsAppFeature::openedByAddon($business) || PlanFeatures::allows($business, 'integrations') || ! auth()->user()?->allows('integrations')) {
            return [];
        }

        return array_values(array_filter([
            WhatsAppBusinessApp::visible($business) ? ['label' => __('واتساب بزنس'), 'url' => route('admin.integrations.whatsapp.business')] : null,
            WhatsAppFeature::apiPurchased($business) ? ['label' => __('واتساب API'), 'url' => route('admin.integrations.whatsapp')] : null,
        ]));
    }

    /** طلباتُ المتجر المفتوحة — الأحدثُ أوّلًا */
    private static function openOrders_(Business $business)
    {
        return AddonOrder::with(['addon:id,name,name_en,pricing,unit', 'invoice:id,number,status'])
            ->where('business_id', $business->id)->whereIn('status', AddonOrders::OPEN)->latest('id')->get();
    }

    /**
     * التكاملاتُ المدفوعة المفصولة لهذه الشركة — كلٌّ بحاله: ساريةٌ، أو طلبُها قائم، أو تُطلب.
     *
     * مصدرٌ واحدٌ لمتجر الإضافات (في السياسة السابقة) ولصفحات الربط: الصفحةُ لا تعرض ربطًا ثمّ تردّه،
     * بل تقول إنّها إضافةٌ مدفوعةٌ مستقلّة وتدلّ على طلبها. وفارغةٌ لمن لم تُفصل له (الشركاتُ القائمة).
     *
     * @return list<array<string, mixed>>
     */
    public static function separateOffers(Business $business): array
    {
        if (! $business->plan_id || ! Agreement::strictIntegrations($business)) {
            return [];
        }

        $trial = Tenancy::isUnpaidSelfSignup($business);
        $active = BusinessAddon::where('business_id', $business->id)->active()->pluck('subscription_addon_id');
        $open = self::openOrders_($business);

        return SubscriptionAddon::whereIn('capability', Catalog::INTEGRATIONS)
            ->where('for_sale', true)->where('for_new_merchants', true)->orderBy('sort')->orderBy('id')->get()
            ->filter(fn (SubscriptionAddon $a) => AddonOrders::modeFor($business, $a) === Catalog::ELIGIBLE)
            ->map(fn (SubscriptionAddon $a) => self::merchantAddon($a) + [
                'active' => $active->contains($a->id),
                'pending' => $open->contains(fn ($o) => $o->subscription_addon_id === $a->id && $o->kind === AddonOrders::KIND_NEW),
                'requestable' => ! $trial || AddonOrders::quoteOnly($business, $a),
            ])->values()->all();
    }

    /** ما لم يملكه بعدُ من تكاملاته المفصولة — لبطاقات «إضافة مدفوعة مستقلّة» في صفحات الربط */
    public static function missingIntegrations(Business $business): array
    {
        return array_values(array_filter(self::separateOffers($business), fn (array $o) => ! $o['active']));
    }

    /** في الاشتراك — يقوله حارسُ القدرة نفسُه */
    public const SHOWN_INCLUDED = 'included';

    /** لا يُعرف من مصدرٍ موثوق — «تعرّف على الخدمة» */
    public const SHOWN_LEARN = 'learn';

    /** باقتُه لا تفتحها — يقوله حارسُ القدرة نفسُه */
    public const SHOWN_NOT_INCLUDED = 'not_included';

    /**
     * خدماتُ أبعاد لمتجر السياسة السابقة — تعريفٌ بلا شراء.
     *
     * المعروضةُ للبيع (`for_sale`)، وما يملكه المتجرُ منها بمنحةٍ ساريةٍ ولو
     * أُوقف بيعُها. وحالةُ كلٍّ من الحارس الذي يفتح بابَها أو يُغلقه (`state`)،
     * لا من غياب صفٍّ في `business_addons`: متجرٌ قديمٌ لم يشترِ شيئًا يملك
     * نقطةَ البيع وكلَّ ما في باقته.
     *
     * @return list<array{id: int, capability: ?string, name: string, description: ?string, state: string, note: ?string}>
     */
    public static function showcase(Business $business): array
    {
        $held = Entitlements::rows($business)->pluck('subscription_addon_id')->unique()->all();
        $en = app()->getLocale() === 'en';

        return SubscriptionAddon::query()
            ->where(fn ($q) => $q->where('for_sale', true)->orWhereIn('id', $held))
            ->orderBy('sort')->orderBy('id')
            ->get(['id', 'name', 'name_en', 'description', 'description_en', 'capability'])
            // ما لا يُعرض على هذا المتجر لا يُعرَّف به — إلّا ما يملكه
            ->filter(fn (SubscriptionAddon $a) => in_array($a->id, $held, true) || AddonOrders::offeredTo($business, $a))
            ->map(function (SubscriptionAddon $a) use ($business, $held, $en) {
                [$state, $note] = self::state($business, $a, in_array($a->id, $held, true));

                return [
                    'id' => $a->id,
                    'capability' => $a->capability,
                    'name' => $en && filled($a->name_en) ? $a->name_en : $a->name,
                    'description' => Catalog::describe($a, $en),
                    'state' => $state,
                    'note' => $note,
                ];
            })->values()->all();
    }

    /**
     * أهذه الخدمةُ في اشتراك متجر السياسة السابقة؟ — من بابها لا من اسمها.
     *
     *   - منحةٌ ساريةٌ لها: في اشتراكه.
     *   - قدراتُ الباقة (`Catalog::FEATURE_KEYS`): `PlanFeatures::allows` — ما
     *     يفتح الصفحةَ أو يردّها بـ403. فـ«في اشتراكك» و«ليست في باقتك» كلاهما
     *     من الحارس نفسه. ونقطةُ البيع مفتوحةٌ للسابقة دائمًا.
     *   - الهدايا: عمودُها أو إضافتُها (`GiftOrders::on`). ومغلقًا لا يُقال
     *     «ليست في باقتك»: الطلباتُ المخصّصة في الإضافة نفسها مفتوحةٌ للسابقة.
     *   - الرقمُ الخاصّ: `canUseOwnNumber` وإشعاراتُ واتساب معًا.
     *   - الفروع: سقفٌ لا قدرة — يُقال حدُّ الباقة كما يحسبه `PlanLimits`.
     *   - خدمةٌ بلا باب: لا مصدرَ يقول، فـ«تعرّف على الخدمة».
     *
     * @return array{0: string, 1: ?string}
     */
    private static function state(Business $business, SubscriptionAddon $addon, bool $held): array
    {
        $capability = $addon->capability;

        if ($held) {
            return [self::SHOWN_INCLUDED, null];
        }

        if (in_array($capability, Catalog::FEATURE_KEYS, true)) {
            return [PlanFeatures::allows($business, $capability) ? self::SHOWN_INCLUDED : self::SHOWN_NOT_INCLUDED, null];
        }

        return match ($capability) {
            Catalog::GIFT_ORDERS => [GiftOrders::on($business->id) ? self::SHOWN_INCLUDED : self::SHOWN_LEARN, null],
            Catalog::OWN_NUMBER => [WhatsAppFeature::canUseOwnNumber($business) && PlanFeatures::allows($business, 'whatsapp')
                ? self::SHOWN_INCLUDED : self::SHOWN_LEARN, null],
            Catalog::BRANCHES => [self::SHOWN_LEARN, ($cap = PlanLimits::cap($business, 'branches')) === null
                ? __('باقتك بلا حدٍّ لعدد الفروع.')
                : __('حدّ الفروع في باقتك: :n', ['n' => $cap])],
            default => [self::SHOWN_LEARN, null],
        };
    }

    private static function merchantAddon(SubscriptionAddon $a): array
    {
        $en = app()->getLocale() === 'en';

        return [
            'code' => $a->code,
            'capability' => $a->capability,
            'name' => $en && filled($a->name_en) ? $a->name_en : $a->name,
            'description' => Catalog::describe($a, $en),
            'pricing' => $a->pricing,
            // اشتراكٌ مستقلٌّ يُقال صراحةً — لا يُظنّ ضمن الباقة ولا مجّانيًّا، ورسومُ الاستخدام خارجَه
            'note' => isset(Catalog::SEPARATE_NOTES[$a->capability ?? '']) ? __(Catalog::SEPARATE_NOTES[$a->capability]) : null,
            'unit' => $a->unit,
            'counted' => Catalog::counted($a->unit),
            'monthly_price' => $a->monthly_price === null ? null : (float) $a->monthly_price,
            'semiannual_price' => $a->monthly_price === null ? null : Catalog::unitPrice($a, 'semiannual'),
            'yearly_price' => $a->yearly_price === null ? null : (float) $a->yearly_price,
        ];
    }

    public static function entitlementRow(BusinessAddon $e): array
    {
        return [
            'id' => $e->id,
            'addon' => ['id' => $e->subscription_addon_id, 'name' => $e->addon?->name, 'code' => $e->addon?->code] + ($e->addon?->kind ? ['kind' => $e->addon->kind] : []),
            'quantity' => (int) $e->quantity,
            'source' => $e->source,
            'cycle' => $e->cycle,
            'unit_price' => (float) $e->unit_price,
            'starts_at' => $e->starts_at?->format('Y-m-d'),
            'ends_at' => $e->ends_at?->format('Y-m-d'),
            'renews' => (bool) $e->renews,
            'cancelled_at' => $e->cancelled_at?->format('Y-m-d'),
            'active' => $e->isActive(),
        ];
    }

    public static function orderRow(AddonOrder $o): array
    {
        return [
            'id' => $o->id,
            // نوعُ التسعير كما ثُبّت في الطلب — لا كما صار في الكتالوج
            'addon' => ['id' => $o->subscription_addon_id, 'name' => $o->addon?->name, 'pricing' => $o->pricing] + ($o->addon?->kind ? ['kind' => $o->addon->kind] : []),
            'kind' => $o->kind,
            'cycle' => $o->cycle,
            'quantity' => (int) $o->quantity,
            'unit_price' => $o->unit_price === null ? null : (float) $o->unit_price,
            'amount' => $o->amount === null ? null : (float) $o->amount,
            'status' => $o->status,
            'invoice' => $o->invoice ? ['id' => $o->invoice->id, 'number' => $o->invoice->number, 'paid' => $o->invoice->status === Billing::PAID] : null,
            'requested_by' => $o->requested_by_name,
            'created_at' => $o->created_at?->format('Y-m-d'),
        ];
    }
}
