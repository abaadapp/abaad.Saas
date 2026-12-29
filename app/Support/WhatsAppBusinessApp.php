<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\Business;
use App\Models\WhatsAppConnection;

/**
 * ‏‏«واتساب بزنس» تطبيقٌ مستقلّ عن «واتساب API» — رقمُ تطبيق واتساب للأعمال يبقى على هاتف التاجر ويصل أبعاد معه.
 *
 * (WA-LAUNCH) قرارُ المالك 2026-12-12: يميّز التاجرُ بين الرقمين كتطبيقين منفصلين في «التطبيقات التكاملية»،
 * لكلٍّ صفحتُه وحالُه وربطُه وفصلُه. وهذا الطريقُ يمرّ بتطبيق أبعاد وحدَه (التعايش لا تتيحه Meta إلا عبر شريكٍ تقنيّ)،
 * مستقلًّا عن طريق «واتساب API» — فمن ربط API بتطبيقه الخاص يضيف رقمَ تطبيق الأعمال دون أن يمسّ ذاك.
 */
final class WhatsAppBusinessApp
{
    /**
     * أيُفتح ربطُ رقمٍ جديدٍ لهذا المتجر؟ — الطريقُ مفتوحٌ للمتجر (متجرُ التجربة، ثمّ الجميعُ بعد الإطلاق)،
     * والتعايشُ مفتوحٌ، والتسجيلُ المدمج مهيّأٌ على الخادم.
     */
    public static function available(Business $business): bool
    {
        return WhatsAppFeature::businessAppPurchased($business)
            && WhatsAppEmbeddedSignup::configured()
            && WhatsAppOnboarding::coexistenceOpen()
            && ! WhatsAppMerchantLink::ownAppFor((int) $business->id);
    }

    /** ‏‏وصلةُ رقم تطبيق الأعمال لهذا المتجر — أيًّا كان حالها، أو `null` */
    public static function line(Business $business): ?WhatsAppConnection
    {
        return WhatsAppConnections::forBusinessKind((int) $business->id, WhatsAppConnection::KIND_BUSINESS_APP);
    }

    /**
     * أيُّ تطبيقَي واتساب «بيتُ» هذا المتجر في الصفحات المشتركة (الحملات والقوالب والردود التلقائية)؟ — `api` أو `business`.
     *
     * تلك الصفحاتُ مشتركةٌ بين الرقمين (يخرج الردُّ من الرقم الذي راسله العميل)، فرابطُ «الرجوع» وتبويبُ «الإعدادات» فيها
     * يعودان إلى التطبيق الذي يملكه التاجر: من لا رقمَ API مربوطًا له وله رقمُ تطبيق أعمال يعود إلى «واتساب بزنس»،
     * وغيرُه إلى «واتساب API» (وبرقمين: API).
     *
     * ‏‏و`$from` من أيّ تطبيقٍ فُتحت الصفحة (`?app=business`): صاحبُ الرقمين الذي جاء من «واتساب بزنس» يعود إليها، لا إلى
     * API. ولا يُصدَّق كما وصل: يُقبل لتطبيقٍ يملكه المتجر وحده، وما سواه كما لو لم يُكتب.
     */
    public static function home(Business $business, mixed $from = null): string
    {
        $api = WhatsAppConnections::forBusinessKind((int) $business->id, WhatsAppConnection::KIND_API);
        $hasApi = $api !== null && $api->status !== WhatsAppConnection::INACTIVE;

        return (! $hasApi || $from === 'business') && self::visible($business) ? 'business' : 'api';
    }

    /**
     * أرقامُ المتجر المربوطة بنوعها — تقولها صفحةُ الردود التلقائية: الردُّ يخرج من الرقم الذي كتب إليه الزبون.
     *
     * @return list<array{kind: string, number: ?string}>
     */
    public static function lines(Business $business): array
    {
        return WhatsAppConnections::allForBusiness((int) $business->id)
            ->where('status', '!=', WhatsAppConnection::INACTIVE)->unique(fn (WhatsAppConnection $c) => $c->kind())
            ->map(fn (WhatsAppConnection $c) => ['kind' => $c->kind(), 'number' => $c->display_phone_number])->values()->all();
    }

    /** ‏‏صفحةُ إعدادات رقمٍ بعينه — خبرٌ عن رقم تطبيق الأعمال لا يفتح صفحةَ «واتساب API» */
    public static function urlFor(?WhatsAppConnection $line): string
    {
        return route($line?->kind() === WhatsAppConnection::KIND_BUSINESS_APP
            ? 'admin.integrations.whatsapp.business'
            : 'admin.integrations.whatsapp');
    }

    /**
     * أتُرسم بطاقةُ التطبيق وبابُه؟ — لمن يُفتح له الربطُ، ولمن له رقمٌ مربوطٌ فعلًا (فلا يُخفى عنه رقمُه).
     * بطاقةٌ لبابٍ مغلقٍ تكذب على من يضغطها.
     */
    public static function visible(Business $business): bool
    {
        $line = self::line($business);

        return self::available($business) || ($line !== null && $line->status !== WhatsAppConnection::INACTIVE);
    }

    /**
     * ما تقرؤه الصفحة — بلا رمزٍ ولا معرّف.
     *
     * @return array<string, mixed>
     */
    public static function view(Business $business, bool $mayManage): array
    {
        $line = self::line($business);
        $linked = $line !== null && $line->status !== WhatsAppConnection::INACTIVE;

        return [
            'embedded' => WhatsAppEmbeddedSignup::publicConfig(),
            'link' => WhatsAppLink::view($line),
            'health' => $line !== null ? WhatsAppLinkHealth::view($line) : null,
            'billing' => WhatsAppBillingLock::merchantLine($line),
            'sends' => $line !== null && WhatsAppConnections::resolveConnection($business, $line) !== null,
            'available' => self::available($business),
            'may_manage' => $mayManage,
            // ‏‏وما يُضبط من رقم الإشعارات والحملات يبقى في صفحة «واتساب API» حيث الرقمان معًا
            'api_url' => route('admin.integrations.whatsapp'),
            // ‏‏وتبويباتُ الصفحات المشتركة — تظهر لمن فُتحت له وحده (مفتاحُ المنصّة)
            'campaigns' => WhatsAppCampaigns::available($business),
            'automations' => ChannelAutomations::available($business),
            /*
             * ‏‏ورسالةُ الترحيب تُعدَّل من هنا أيضًا: كان محرّرُها في صفحة «واتساب API» وحدها، فمن لا رقمَ API له يُرسَل إلى
             * صفحةٍ ليست له. والنصُّ واحدٌ للمتجر، والحالُ حالُ هذا الرقم.
             */
            'auto_reply' => $linked ? WhatsAppAutoReply::settings((int) $business->id) : null,
            'auto_reply_state' => $linked ? WhatsAppAutoReply::state($business, $line) : null,
            'auto_reply_defaults' => $linked ? [
                'ar' => WhatsAppAutoReply::defaultText((int) $business->id, 'ar'),
                'en' => WhatsAppAutoReply::defaultText((int) $business->id, 'en'),
            ] : null,
            'branches' => $linked ? Branch::where('business_id', $business->id)->orderBy('name')->get(['id', 'name'])->all() : [],
        ];
    }
}
