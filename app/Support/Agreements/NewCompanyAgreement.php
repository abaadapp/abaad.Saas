<?php

namespace App\Support\Agreements;

use App\Models\Business;
use App\Models\SubscriptionAgreement;
use App\Models\User;
use App\Support\Addons\PricingPolicy;

/**
 * سياسةٌ واحدةٌ لكلّ شركةٍ **جديدة** — أيًّا كان البابُ الذي أُنشئت منه.
 *
 * ═══ ما كان ═══
 *
 * ثلاثةُ أبوابٍ تُنشئ شركة: طلبُ التسجيل (معالج «إضافة شركة»)، والتسجيلُ الذاتيّ، والنموذجُ السابق.
 * الأوّلُ وحدَه كان يكتب اتفاقًا (`strict_integrations`)، فالشركةُ نفسُها بالباقة نفسِها تخرج باستحقاقاتٍ
 * مختلفة بحسب الباب: من النموذج السابق على «الاحترافيّة» يُفتح لها ربطُ واتساب وإنستقرام بلا شراء،
 * ومن المعالج لا. والبابُ ليس قرارًا تجاريًّا.
 *
 * ═══ ما صار ═══
 *
 * كلُّ بابٍ يختم الشركةَ بالاتفاق نفسِه (`seal`)، محلولًا بالدالّة نفسِها التي يعرض بها المعالجُ ويحكم
 * بها الحارس (`Agreement::resolve`). وقراراتُ المالك (2026-12-16) تخرج منه لا من البابِ:
 *
 *   ١. نقطةُ البيع والموقعُ إضافتان مستقلّتان في الأساسيّة — لا تفتح إحداهما الأخرى ولا تفتحهما الباقة.
 *   ٢–٤. واتساب بزنس، وواتساب API، وإنستقرام: كلٌّ إضافةٌ مدفوعةٌ مستقلّة في **كلّ** الباقات
 *        (`strict_integrations`) — «إشعارات واتساب» في الباقة لا تفتح أيًّا منها.
 *   ٥. الهدايا والطلباتُ المخصّصة إضافةٌ مدفوعة (`GiftOrders::on` يقرأ الإضافة وحدَها للجديد).
 *   ٦. التكاملُ الخارجيّ API «حسب الطلب» — لا قدرةَ له تُفتح حتى تُبنى.
 *   ٧. «المؤسّسات» لا تفتح تكاملًا مدفوعًا تلقائيًّا: الاتفاقُ الصارم يقرأ الإضافةَ الساريةَ وحدَها.
 *
 * ═══ ومن لا يمسّه ═══
 *
 * الشركاتُ القائمة: لا يُكتب لها شيءٌ هنا ولا بهجرة. من لا اتفاقَ له يبقى كما كان حرفًا بحرف
 * (`Agreement::strictIntegrations` يردّ `false`)، واتفاقُ شركةٍ قديمةٍ عُدّل من ملفّها يبقى غيرَ صارم
 * (`AgreementEditor`). والاتفاقُ يفتح ولا يسحب: إضافةٌ مشتراةٌ أو منحةٌ ساريةٌ تبقى تفتح فوقه
 * (`PlanFeatures::allows`). والمتاجرُ التجريبيّة (`is_demo`) والبذورُ ليست عملاء فلا تُختم.
 *
 * ═══ والباقةُ بعد الإنشاء ═══
 *
 * ما جُمِّد «من الباقة» يتبع الباقةَ الجديدة إن رُقّيت الشركة (`Agreement::feature`/`limit`) — فالمسجِّلُ
 * بنفسه على تجربة الأساسيّة ينتقل إلى «الاحترافيّة» بمزاياها وحدودها، والتكاملاتُ المدفوعة تبقى تُشترى.
 */
final class NewCompanyAgreement
{
    public const SELF_SIGNUP = 'self_signup';

    public const PLATFORM_FORM = 'platform_form';

    /**
     * يختم شركةً أُنشئت للتوّ — داخل معاملة إنشائها. ومن له اتفاقٌ (كتبه طلبُ التسجيل) لا يُمسّ.
     */
    public static function seal(Business $business, string $path, ?string $mode = null, ?User $by = null): SubscriptionAgreement
    {
        if ($existing = SubscriptionAgreement::where('business_id', $business->id)->first()) {
            return $existing;
        }

        $policy = in_array($business->pricing_policy, PricingPolicy::POLICIES, true)
            ? $business->pricing_policy
            : PricingPolicy::forNewMerchant();
        $resolved = Agreement::resolve($business->plan()->first(), $policy);

        $row = SubscriptionAgreement::create([
            'business_id' => $business->id, 'reference_plan_id' => $business->plan_id,
            'features' => $resolved['features'], 'limits' => $resolved['limits'],
            'strict_integrations' => true,
            'created_by' => $by?->id,
            'version' => 1,
            'terms' => [
                'sources' => $resolved['sources'], 'limit_sources' => $resolved['limit_sources'],
                'policy' => $policy, 'custom' => false, 'mode' => $mode, 'path' => $path,
                'document' => null, 'quote' => null,
            ],
        ]);
        AgreementEditor::record($row, 'signup', null, [], $by);
        Agreement::flush();

        return $row;
    }
}
