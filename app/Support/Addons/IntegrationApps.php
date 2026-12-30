<?php

namespace App\Support\Addons;

use App\Models\Business;
use App\Models\BusinessAddon;
use App\Models\SubscriptionAddon;
use App\Models\SubscriptionAgreement;
use App\Support\Billing;
use App\Support\NewMerchantSubscription;
use App\Support\Tenancy;
use DomainException;

/**
 * التطبيقاتُ التكامليّة — استحقاقُها التجاريّ وحدَه؛ والربطُ التقنيّ في شاشته.
 *
 * ═══ شيئان لا يختلطان ═══
 *
 *   - **الاستحقاق** (هنا): أيُّ تطبيقٍ يُباع، لأيّ قطاعٍ وباقة، وبكم، ومن اشترك فيه وحتى متى.
 *   - **الربط**: رقمُ واتساب ورموزُ Meta ومفاتيحُ Paymob — يضبطها التاجرُ من لوحته أو فريقُ أبعاد من
 *     «الإعدادات». واختيارُ تطبيقٍ هنا **لا يربط شيئًا ولا ينادي مزوّدًا**: يفتح الاستحقاقَ فتُفتح شاشةُ الربط.
 *
 * ═══ والحالةُ التقنيّة يقولها الكودُ لا المدير ═══
 *
 * `technical` من هذه القائمة: ما له حارسٌ في النظام «يعمل»، وما لا بابَ له «خدمةٌ يقدّمها الفريق»، وما لم
 * يُبنَ «غيرُ منفَّذ» — ولا يُعرض متاحًا ولا يُباع، ولو أراد المدير.
 */
final class IntegrationApps
{
    public const GATEWAYS = 'payment_gateways';

    public const SHIPPING = 'shipping_companies';

    public const AVAILABLE = 'available';

    public const PAUSED = 'paused';

    public const COMING_SOON = 'coming_soon';

    public const STATUSES = [self::AVAILABLE, self::PAUSED, self::COMING_SOON];

    /** يعمل: في الخادم حارسٌ يفتحه الاستحقاق */
    public const LIVE = 'live';

    /** يعمل في كلّ باقة بلا استحقاق — بنيةُ دفعٍ لا أداةُ نموّ (`CheckPlanFeature::OPEN_INTEGRATIONS`) */
    public const OPEN = 'open';

    /** لا بابَ له في النظام: يُفوتَر ويُقدَّم باليد */
    public const SERVICE = 'service';

    /** لم يُبنَ بعد */
    public const PLANNED = 'planned';

    public static function technical(SubscriptionAddon $app): string
    {
        return match (true) {
            $app->capability !== null => self::LIVE,
            $app->code === self::GATEWAYS => self::OPEN,
            $app->code === self::SHIPPING => self::PLANNED,
            default => self::SERVICE,
        };
    }

    /** أيُباع الآن؟ — والموقوفُ يبقى لمن اشترك فيه */
    public static function sellable(SubscriptionAddon $addon): bool
    {
        return ! $addon->isIntegration()
            || ($addon->app_status === self::AVAILABLE && ! in_array(self::technical($addon), [self::PLANNED, self::OPEN], true));
    }

    public static function assertSellable(SubscriptionAddon $addon): void
    {
        if (! self::sellable($addon)) {
            throw new DomainException(match (true) {
                self::technical($addon) === self::PLANNED => __('«:n» لم يُنفَّذ في النظام بعد — لا يُضاف إلى اشتراك.', ['n' => $addon->name]),
                self::technical($addon) === self::OPEN => __('«:n» متاحةٌ لكلّ الباقات — لا تُشترى.', ['n' => $addon->name]),
                default => __('«:n» موقوفٌ عن الاشتراك الجديد.', ['n' => $addon->name]),
            });
        }
    }

    /**
     * أللشركة اشتراكٌ فعّالٌ في أبعاد؟ — شرطُ كلّ تطبيقٍ مدفوع: لا يُباع تطبيقٌ وحدَه.
     *
     * ساريةٌ وليست في تجربة. والتجربةُ: من سجّل بنفسه ولم يدفع، أو فُتحت له تجربةٌ من معالج المنصّة ولم
     * يدفع. وشركةٌ قديمةٌ بلا ختمٍ ولا فاتورةٍ مشتركةٌ كما كانت تُعامَل.
     */
    public static function subscribed(Business $business): bool
    {
        if (in_array((string) $business->status, ['معطل', 'معطّل', 'منتهي', Business::AWAITING_PAYMENT], true) || Tenancy::expired($business)) {
            return false;
        }

        return ! self::onTrial($business);
    }

    public static function onTrial(Business $business): bool
    {
        if (Billing::hasPaidSubscription($business)) {
            return false;
        }

        return Tenancy::isUnpaidSelfSignup($business)
            || (SubscriptionAgreement::where('business_id', $business->id)->first()?->terms['mode'] ?? null) === NewMerchantSubscription::TRIAL;
    }

    public static function assertSubscribed(Business $business, SubscriptionAddon $addon): void
    {
        if ($addon->isIntegration() && ! self::subscribed($business)) {
            throw new DomainException(__('«:n» يحتاج اشتراكًا فعّالًا في أبعاد — رقِّ التجربة أو جدّد الاشتراك أوّلًا.', ['n' => $addon->name]));
        }
    }

    /** أيُباع لهذه القطاعات؟ — بلا قطاعٍ مكتوب: كلُّها */
    public static function fitsSectors(SubscriptionAddon $addon, array $sectorIds): bool
    {
        $allowed = $addon->sectors()->pluck('sectors.id')->map(fn ($id) => (int) $id)->all();

        return $allowed === [] || $sectorIds === [] || array_intersect($allowed, $sectorIds) !== [];
    }

    /** صفُّ التطبيق في قسمه — كتالوجُه وحالتُه التقنيّة ومشتركوه */
    public static function rows(): array
    {
        $entitlements = BusinessAddon::with('business:id,name,status,ends_at')
            ->whereHas('addon', fn ($q) => $q->where('kind', Catalog::KIND_INTEGRATION))
            ->orderByDesc('ends_at')->limit(1000)->get()->groupBy('subscription_addon_id');

        return SubscriptionAddon::with(['plans:id,name', 'sectors:id,name'])->where('kind', Catalog::KIND_INTEGRATION)
            ->orderBy('sort')->orderBy('id')->get()
            ->map(function (SubscriptionAddon $a) use ($entitlements) {
                $held = $entitlements->get($a->id, collect());

                return AddonViews::catalogRow($a, [$a->id => $held->filter->isActive()->pluck('business_id')->unique()->count()]) + [
                    'technical' => self::technical($a),
                    'sellable' => self::sellable($a),
                    'companies' => $held->map(fn (BusinessAddon $e) => AddonViews::entitlementRow($e) + [
                        'business' => ['id' => $e->business_id, 'name' => $e->business?->name],
                    ])->values()->all(),
                ];
            })->all();
    }
}
