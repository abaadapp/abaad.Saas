<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Setting;
use App\Models\WhatsAppConnection;
use App\Support\Addons\Catalog;
use App\Support\Addons\Entitlements;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\Agreement;

/**
 * من يملك أن يفعل ماذا — الإذن في موضعٍ واحد.
 *
 * ولا يُسأل عن اسم الباقة أبدًا. `if ($plan->name === 'احترافية')` يعني أنّ
 * إعادة تسمية باقةٍ تُطفئ ميزةً عند كلّ من فيها، وأنّ منح الميزة لتاجرٍ واحد
 * يستلزم نقله إلى باقةٍ كاملة. فالسؤال «هل هذا المتجر مأذونٌ له؟» لا «ما اسم
 * باقته؟» — والجواب من صفّ المتجر، يكتبه مدير المنصّة ببيعٍ أو بمنحة.
 *
 * وهذا أضيق ما يُنفَّذ اليوم وهو يكفي: حين تُبنى إضافاتٌ تُباع بدورة حياة
 * كاملة، يُوسَّع هذا الحلّال ليقرأ منها — ولا يتغيّر سطرٌ فيمن يسأله.
 */
class WhatsAppFeature
{
    /** إعداد المنصّة: هل واتساب مفعَّل أصلًا في كلّ النظام */
    public const GLOBAL_KEY = 'whatsapp_enabled';

    /** إعداد المنصّة: هل الرقم المشترك مسموحٌ باستعماله */
    public const SHARED_KEY = 'whatsapp_shared_enabled';

    /** مفتاح الميزة المدفوعة — يُقرأ من صفّ المتجر ويُباع لاحقًا كإضافة */
    public const OWN_NUMBER = 'whatsapp_own_number';

    private static function platformFlag(string $key, bool $default): bool
    {
        $raw = Setting::whereNull('business_id')->where('key', $key)->value('value');

        return $raw === null || $raw === '' ? $default : $raw !== '0';
    }

    /** واتساب مفعَّل على مستوى المنصّة كلّها */
    public static function globallyEnabled(): bool
    {
        return self::platformFlag(self::GLOBAL_KEY, false);
    }

    /** الرقم المشترك مسموحٌ به — إطفاؤه يوقف المشترك ولا يوقف من يملك رقمه */
    public static function sharedEnabled(): bool
    {
        return self::platformFlag(self::SHARED_KEY, true);
    }

    /**
     * هل يملك هذا المتجر ربط رقمه الخاص؟
     *
     * العمودُ يُمنح بالولادة ويُسحب ممّن أساء (`whatsapp_own_allowed`) — وهو كلُّ
     * الجواب لمتجر السياسة السابقة، كما كان.
     *
     * ومتجرُ سياسة الإضافات يحتاج فوقه إضافةَ «ربط واتساب برقم المتجر» — «حسب
     * الطلب»: لا تسري حتى يعتمدها صاحبُ المنصّة ويُسدَّد عرضُها (`Addons\AddonOrders`).
     * والسحبُ يبقى سحبًا: عمودٌ مطفأ يُغلق ولو سرت الإضافة.
     */
    public static function canUseOwnNumber(Business $business): bool
    {
        if (! $business->whatsapp_own_allowed) {
            return false;
        }

        // اتفاقٌ جديد: واتساب بزنس وAPI استحقاقان مستقلّان — إشعاراتُ واتساب لا تفتح أيًّا منهما
        if (Agreement::strictIntegrations($business)) {
            return self::apiPurchased($business) || self::businessAppPurchased($business);
        }

        return ! PricingPolicy::isAddons($business) || self::servicePurchased($business);
    }

    /**
     * اشترى المتجرُ خدمة واتساب من أبعاد؟ — ضمن باقته أو إضافةً، أيُّهما.
     *
     * والخدمةُ اليوم ربطُ رقمه بتطبيقه هو (`WhatsAppOwnApp`). فمن في باقته
     * «إشعارات واتساب» لا يُطلب منه شراءُ «ربط واتساب برقم المتجر» فوقها، ومن
     * اشترى الإضافة وحدها لا يُردّ لأنّ باقته لا تسمّي واتساب. شراءٌ واحدٌ يكفي.
     */
    public static function servicePurchased(Business $business): bool
    {
        if (Agreement::strictIntegrations($business)) {
            return self::apiPurchased($business) || self::businessAppPurchased($business);
        }

        return PlanFeatures::allows($business, 'whatsapp')
            || (PricingPolicy::isAddons($business) && Entitlements::has($business, Catalog::OWN_NUMBER));
    }

    /**
     * استحقاقُ «واتساب بزنس» — في الاتفاق الجديد: إضافتُه أو القديمةُ (`OWN_NUMBER`) التي كانت تفتح التطبيقين.
     * وللقائم قبل الاتفاقات: ما كان (`canUseOwnNumber`).
     */
    public static function businessAppPurchased(Business $business): bool
    {
        if (! Agreement::strictIntegrations($business)) {
            return self::canUseOwnNumber($business);
        }

        return (bool) $business->whatsapp_own_allowed
            && (Entitlements::active($business, Catalog::WA_BUSINESS_APP) || Entitlements::active($business, Catalog::OWN_NUMBER));
    }

    /** استحقاقُ «واتساب API» — مستقلٌّ عن تطبيق الأعمال في الاتفاق الجديد */
    public static function apiPurchased(Business $business): bool
    {
        if (! Agreement::strictIntegrations($business)) {
            return self::canUseOwnNumber($business);
        }

        return (bool) $business->whatsapp_own_allowed
            && (Entitlements::active($business, Catalog::WA_API) || Entitlements::active($business, Catalog::OWN_NUMBER));
    }

    /**
     * أتفتح إضافةٌ مشتراةٌ أبوابَ واتساب على باقةٍ لا تسمّيه؟ — «واتساب بزنس» أو «واتساب API».
     *
     * الإضافتان تُباعان لكلّ باقة، والمُرسِلُ يكتفي بهما (`blockReason`)، وكانت الشاشاتُ تُردّ بباقتها: يدفع
     * التاجر ولا يبلغ إعداداتِه ولا محادثاتِه. وهي لمن فُصلت له التكاملاتُ باتفاقه وحدَه — لا يشتريهما
     * غيرُه (`AddonOrders::offeredTo`) — فلا يتبدّل لمن قبله شيء.
     */
    public static function openedByAddon(?Business $business): bool
    {
        return $business !== null && Agreement::strictIntegrations($business) && self::servicePurchased($business);
    }

    /** أتُفتح شاشاتُ واتساب لهذا المتجر؟ — بباقته أو بإضافته */
    public static function opens(?Business $business): bool
    {
        return PlanFeatures::allows($business, 'whatsapp') || self::openedByAddon($business);
    }

    /** متجرُ سياسة الإضافات لم يشترِ واتساب بعد — لا في باقته ولا إضافةً */
    public static function needsOwnNumberAddon(Business $business): bool
    {
        return PricingPolicy::isAddons($business) && ! self::servicePurchased($business);
    }

    /**
     * هل يُرسل هذا المتجر من رقم أبعاد المشترك أصلًا؟
     *
     * مفتوحٌ لكلّ متجرٍ افتراضًا، ويُغلقه مديرُ المنصّة لمتجرٍ بعينه. والعمودُ
     * الغائب يُقرأ مفتوحًا: متجرٌ يُنشأ في الذاكرة لم يُغلق عنه شيء — وما
     * يُغلق يُكتب `false` صريحًا.
     */
    public static function canUseShared(Business $business): bool
    {
        return $business->whatsapp_shared_allowed === null || (bool) $business->whatsapp_shared_allowed;
    }

    /**
     * الوضع الفعّال — وهو غير الوضع المحفوظ.
     *
     * متجرٌ اختار رقمه ثمّ سُحبت منه الميزة يبقى في صفّه `business_own`؛
     * والوصلة لا تُحذف ولا يُعبَث بالعمود. لكنّه لا يُرسل من رقمه، ولا
     * يُدفَع إلى الرقم المشترك بصمت — يقف. وسحبُ إذنٍ لا يُتلف بيانات:
     * إعادةُ المنح تُعيد كلّ شيء كما كان.
     *
     * ═══ ومتجرٌ أُغلق عنه رقمُ أبعاد على رقمه وحده ═══
     *
     * أيًّا كان المحفوظُ في صفّه. فصفٌّ بقي `abaad_shared` منذ أُنشئ — وهو
     * حالُ كلّ متجرٍ لم يربط رقمه — لا يُرجعه إلى رقم أبعاد. والوضعُ الخاصّ
     * بلا وصلةٍ يعني «غير مربوط»: لا رسالة حتّى يربط رقمه.
     */
    public static function effectiveMode(Business $business): string
    {
        if (! self::canUseShared($business)) {
            return WhatsAppMode::BUSINESS_OWN;
        }

        if ($business->whatsapp_mode === WhatsAppMode::BUSINESS_OWN && self::canUseOwnNumber($business)) {
            return WhatsAppMode::BUSINESS_OWN;
        }

        return $business->whatsapp_mode === WhatsAppMode::BUSINESS_OWN
            ? WhatsAppMode::BUSINESS_OWN   // مأذونٌ سُحب إذنه: يبقى في وضعه ويُمتنع، لا يُحوَّل
            : WhatsAppMode::ABAAD_SHARED;
    }

    /**
     * خطواتُ الربط والتفعيل — بترتيبها، وحالُ كلِّ خطوة.
     *
     * وهذا أوّلُ ما يُعرض في شاشة الإشعارات لأنّه شرطُ كلِّ ما بعده: مقابضُ
     * «متى تُرسل الرسالة» لا تُرسل حرفًا قبل أن تكتمل هذه الخطوات، ومن رآها
     * أوّلًا ظنّ أنّ إطفاءها وإشعالها هو الإعداد كلُّه.
     *
     * والحالُ يُشتقّ من الدوالّ التي يسألها المُرسِل نفسه — `blockReason`
     * و`WhatsAppConnections::resolve` — لا من فحصٍ ثانٍ يُكتب هنا. ولو كُتب
     * ثانٍ لَافترقا يومًا: تقول الشاشة «جاهز» ويمتنع المُرسِل، فينتظر التاجر
     * رسائل لا تخرج ولا شيء يقول له لماذا.
     *
     * @return array{ready:bool, steps:list<array{key:string, label:string, done:bool, detail:?string, fix:?string, theirs:bool}>}
     */
    public static function readiness(Business $business): array
    {
        $mode = self::effectiveMode($business);
        $own = $mode === WhatsAppMode::BUSINESS_OWN;
        $ownAllowed = self::canUseOwnNumber($business);

        /*
         * والإذنُ يدخل في حال الخطوة، لا الوصلةُ وحدها.
         *
         * متجرٌ ربط رقمه ثمّ سُحبت منه الميزة تبقى وصلتُه صالحة ويبقى وضعُه
         * `business_own` — لا يُدفع إلى الرقم المشترك بصمت. فلو قيست الخطوة
         * بالوصلة وحدها لَبدت تامّة، ولَقرأ التاجر أربع علاماتٍ خضراء تحت
         * رأسٍ يقول «غير جاهز» ولا سببَ يُقرأ — وهو العطب نفسه الذي بُنيت
         * هذه الشاشة لإزالته، في صورةٍ أخرى.
         */
        $connected = WhatsAppConnections::resolve($business) !== null
            && ($ownAllowed || ! $own);

        $steps = [
            Integration::step(
                'platform',
                'واتساب مفعَّل في المنصّة',
                self::globallyEnabled(),
                fix: 'هذا إعدادُ أبعاد لا إعدادُك — راجعنا لتفعيله.',
                theirs: true,
            ),
            Integration::step(
                'account',
                'واتساب مفعَّل لحسابك',
                (bool) $business->whatsapp_enabled,
                fix: 'التفعيل يفتحه أبعاد لحسابك — راجعنا.',
                theirs: true,
            ),
            Integration::step(
                'plan',
                'باقتك تشمل إشعارات واتساب',
                self::servicePurchased($business),
                fix: PlanFeatures::refusal($business, 'whatsapp'),
                theirs: true,
            ),
            Integration::step(
                $own ? 'own' : 'shared',
                $own ? 'رقم متجرك مربوطٌ ويعمل' : 'الرقم المشترك جاهز',
                $connected,
                detail: $own ? null : __('تخرج الرسائل من رقم أبعاد المعتمَد.'),
                /*
                 * وربطُ الرقم وحده هو ما بيد التاجر من هذه الخطوات.
                 *
                 * والفرق يُقال: خطوةٌ ينتظر فيها أبعاد لا يُطلب منه إصلاحها،
                 * وخطوةٌ بيده تُقال له بصيغة الأمر. ولو خُلطتا لَبقي ينتظر
                 * ما عليه أن يفعله، أو حاول ما لا يملكه.
                 */
                fix: match (true) {
                    /* ومن أُغلق عنه رقمُ أبعاد لا يُدَلّ عليه — ذاك بابٌ لا يُفتح له */
                    $own && ! $ownAllowed && ! self::canUseShared($business) => 'ربطُ رقم المتجر غير مفعّلٍ لحسابك — راجعنا لتفعيله.',
                    $own && ! self::canUseShared($business) => 'اربط رقم متجرك أدناه — تخرج الرسائل منه وحده.',
                    // لم تُفعَّل إضافتُه بعد — متجرٌ جديدٌ يبدأ على رقمه ولم يُسحب منه شيء
                    $own && ! $ownAllowed && $business->whatsapp_own_allowed => 'ربطُ رقم متجرك إضافةٌ لم تُفعَّل لحسابك بعد — اطلبها من أبعاد، أو بدّل الإرسال إلى رقم أبعاد أدناه.',
                    // سُحبت الميزة وهو عليها: يُقال ما جرى، ويُدَلّ على المخرج
                    $own && ! $ownAllowed => 'ميزةُ رقم المتجر سُحبت من حسابك — بدّل الإرسال إلى رقم أبعاد أدناه، أو راجعنا لإعادتها.',
                    $own => 'اربط رقم متجرك أدناه — أو بدّل الإرسال إلى رقم أبعاد.',
                    default => 'الرقم المشترك غير متاح الآن — راجع أبعاد.',
                },
                theirs: ! $own,
            ),
        ];

        /*
         * ═══ وربطُ التاجر بتطبيقه: فوترتُه وإشعاراتُ تطبيقه خطوتان بيده ═══
         *
         * «مربوط» لا يقولهما: وصلةٌ لم تثبت فوترتُها لا تُرسل، ووصلةٌ تُرسل ولم
         * تُضبط إشعاراتُ تطبيقها لا يصلنا منها ما يكتبه الزبائن ولا «وصلت».
         */
        $link = $own ? WhatsAppConnections::forBusiness($business->id) : null;

        // ‏‏ووصلةٌ عبر تطبيق أبعاد لا تُرسل قبل أن تثبت جهةُ رسومها — خطوةٌ تُقال لا «انقطع الربط»
        if (WhatsAppBillingLock::applies($link) && $link->status !== WhatsAppConnection::INACTIVE) {
            $stop = WhatsAppBillingLock::stop($link);

            $steps[] = Integration::step(
                'billing',
                'رسوم ميتا على حسابك أنت',
                $stop === null,
                detail: WhatsAppBillingLock::proven($link) && filled(WhatsAppBillingLock::row($link)?->owner_name)
                    ? __('راجع فريق أبعاد دليلها — تُحتسب على: :owner', ['owner' => WhatsAppBillingLock::row($link)->owner_name]) : null,
                fix: $stop !== null ? WhatsAppBillingLock::says($stop)['text'] : null,
                theirs: $stop !== null && WhatsAppBillingLock::says($stop)['who'] === 'abaad',
            );
        }

        if (WhatsAppOwnApp::is($link) && $link->status !== WhatsAppConnection::INACTIVE) {
            // وفوترةٌ رُوجعت ولا يُعرف بأمان حسابُ رسائلها لا تُعدّ تامّة — الرسالةُ لا تخرج
            $account = WhatsAppOwnApp::sendAccount($link)['problem'];

            $steps[] = Integration::step(
                'billing',
                'رسوم ميتا على حسابك أنت',
                WhatsAppOwnApp::billed($link) && $account === null,
                detail: WhatsAppOwnApp::billed($link) && filled($link->billing_owner_name)
                    ? __('راجع فريق أبعاد دليلها — تُحتسب على: :owner', ['owner' => $link->billing_owner_name]) : null,
                fix: WhatsAppOwnApp::billed($link) && $account !== null
                    ? WhatsAppOwnApp::say($account)
                    : 'لم يُراجَع بعدُ دليلٌ من ميتا على أنّ رسائل حسابك تُحتسب عليك — أرسل لفريق أبعاد فاتورة ميتا لهذا الحساب أو صفحة «الفوترة والمدفوعات» تُظهر وسيلة دفعك عليه. ولا يُرسل الربط قبل مراجعته.',
            );

            $heard = $link->webhook_verified_at !== null || $link->last_webhook_at !== null;

            $steps[] = Integration::step(
                'webhook',
                'إشعارات تطبيقك تصل أبعاد',
                $heard,
                fix: 'الصق عنوان الإشعارات ورمز التحقّق في لوحة تطبيقك (WhatsApp ‹ Configuration)، واشترك في حقل messages.',
            );
        }

        /*
         * ═══ وخطوةُ القالب — آخرُ حلقةٍ قبل أن تخرج الرسالة ═══
         *
         * ميتا لا تقبل نصًّا حرًّا في رسالةٍ يبدؤها العمل: قالبًا معتمَدًا
         * باسمه. و`enabled` في جدولنا مقبضُنا نحن لا اعتمادُها هي.
         *
         * فكان التاجر يقرأ أربعَ علاماتٍ خضراء و«جاهز» فوقها، وكلُّ قوالب
         * أبعاد الستّة `PENDING` عند ميتا — أي أنّ أوّلَ طلبٍ يُؤكَّد تُردّ
         * رسالتُه. والخطوةُ الخامسة القديمة («رسائلك تصل») لا تظهر إلّا
         * **بعد** أن يُحاول الإرسال ويفشل: فهي تكشف العطب بعد أن يقع
         * بزبونٍ حقيقيّ، وهذه تكشفه قبله.
         *
         * وثلاثُ حالاتٍ لا اثنتان: معتمَدةٌ كلُّها، أو فيها ما ليس معتمَدًا،
         * أو **لم تُسأل ميتا بعد**. والثالثةُ تُقال كما هي: «لا نعرف» غير
         * «لا» — وادّعاءُ أحدهما مكانَ الآخر هو العطبُ نفسُه في صورةٍ أخرى.
         */
        if ($connected) {
            $approved = WhatsAppTemplates::approvalState(
                $own ? WhatsAppMode::OWNER_BUSINESS : WhatsAppMode::OWNER_PLATFORM,
                $own ? $business->id : null,
            );

            $steps[] = Integration::step(
                'templates',
                'قوالب رسائلك معتمَدةٌ لدى واتساب',
                $approved === true,
                detail: $approved === true ? __('تقبلها واتساب، فتخرج الرسالة.') : null,
                fix: match ($approved) {
                    false => $own
                        ? __('واتساب لم يعتمد قوالبك بعد — تُراجَع من حساب أعمالك، ولا تخرج رسالةٌ قبل اعتمادها.')
                        : __('قوالب أبعاد قيد المراجعة لدى واتساب — لا تخرج رسالةٌ قبل اعتمادها، ونحن نتابعها.'),
                    default => __('لم نقرأ حال القوالب من واتساب بعد — تُقرأ تلقائيًّا كلّ ساعة.'),
                },
                /* واعتمادُ قوالب أبعاد شأنُنا؛ وقوالبُ من ربط رقمه شأنُه */
                theirs: ! $own,
            );
        }

        /*
         * ═══ والخطوةُ التالية تقرأ نتيجةً لا إعدادًا ═══
         *
         * الأربعُ فوقها تقول «مربوط». وهذه وحدها تقول «يصل».
         *
         * وحين حجبت Meta التطبيق بقيت الأربعُ خضراء و«جاهز» فوقها، وكلُّ
         * رسالةٍ تُردّ وتُكتب `failed` في جدولٍ لا تفتحه شاشة. فيبيع التاجر
         * ولا يصل زبونَه شيء، وتطمئنه لوحتُه — ولا يعرف حتّى يسأل.
         *
         * ولا تُضاف إن لم تُجرَّب: متجرٌ لم يُرسل شيئًا بعد لا يُقال له «لا
         * تصل رسائلك» — لم تُرسَل رسالةٌ لتصل.
         */
        $delivery = WhatsAppHealth::delivery($business->id);

        if ($delivery['state'] !== WhatsAppHealth::UNTESTED) {
            $alert = WhatsAppHealth::alertFor($delivery);

            /*
             * والمرحلةُ تُطفأ حين لا يصل شيء — لا حين لا يستقبل رقمُ عميل.
             *
             * رسالتان لم تصلا عميلًا واحدًا (131026) وكلُّ رقمٍ آخر تصله
             * رسائلُه: الربطُ يعمل، والعميلُ يُقال في قائمة التسليم تحتها
             * (`WhatsAppHealth::delivery`). ورسائلُ خرجت ولم يؤكَّد تسليمُ
             * شيءٍ منها لا تُقال «تصل»: القبولُ عند Meta ليس وصولًا.
             */
            $steps[] = Integration::step(
                'delivery',
                'رسائلك تصل زبائنك',
                in_array($delivery['state'], [WhatsAppHealth::OK, WhatsAppHealth::PARTIAL], true),
                detail: match ($delivery['state']) {
                    WhatsAppHealth::PARTIAL => __('واتساب يعمل — وصلت :n رسالة، ولم تصل :f رسالة إلى :c عميل. التفاصيل أدناه.', [
                        'n' => $delivery['delivered'], 'f' => $delivery['failed'], 'c' => $delivery['customers'],
                    ]),
                    default => __('تأكّد وصول :n من :t في آخر يوم.', ['n' => $delivery['delivered'], 't' => $delivery['attempts']]),
                },
                fix: $delivery['state'] === WhatsAppHealth::UNCONFIRMED
                    ? __('خرجت :n رسالة ولم يؤكّد واتساب تسليم أيٍّ منها بعد — لا تُعدّ واصلةً قبل تأكيده.', ['n' => $delivery['attempts']])
                    : ($alert['text'] ?? null),
                /* والعطبُ يُنسب إلى صاحبه: تطبيقٌ محجوبٌ ليس خطأ التاجر، وتأكيدٌ لم يصل انتظارٌ لا عطب */
                theirs: $delivery['state'] === WhatsAppHealth::UNCONFIRMED || (bool) ($alert['ours'] ?? false),
            );
        }

        return [
            /*
             * و«بدأ» غير «تمّ».
             *
             * البوّابة تُقاس بالأوّل: تاجرٌ جديد لم يُفتح له واتساب بعدُ ولا
             * ربط رقمًا لم يبدأ شيئًا — فيُعرض له بابٌ وزرّ، لا قائمةُ
             * مراحلَ لم يطلبها ولا مقابضُ أحداثٍ لا تُرسل حرفًا.
             *
             * والتفعيلُ لحسابه علامةُ البدء لا الوصلةُ المشتركة: تلك مربوطةٌ
             * للمنصّة كلِّها، فلو قيست بها لَما رأى الباب أحد.
             */
            'connected' => MarketingSettings::group($business->id, 'connect')['wa_setup_started'] === '1'
                || self::blockReason($business) === null && $connected
                || WhatsAppConnections::forBusiness($business->id) !== null,
            /*
             * و«جاهز» تُشتقّ من الخطوات نفسِها — لا تُكتب بجانبها.
             *
             * كانت تقرأ الربط وحده، فتُكتب «تمّ الربط — رسائلك تخرج» فوق
             * أربع علاماتٍ خضراء بينما لا يخرج شيء. فأُضيف إليها الوصول.
             *
             * ═══ ثمّ افترق المقياسان ═══
             *
             * ويومَ أُضيفت خطوةُ «قوالبك معتمَدة» ظهرت حمراءَ في القائمة
             * و«جاهز» خضراءُ فوقها — لأنّ هذا السطر يعدّ شروطًا مكتوبةً بيده
             * والقائمةُ تعدّ خطواتٍ أخرى. وفحصان لسؤالٍ واحد يفترقان يوم
             * يُبدَّل أحدهما.
             *
             * فصارت تُقرأ من `$steps`: خطوةٌ تُضاف غدًا تدخل الحسابَ وحدَها،
             * ولا يُقال «جاهز» فوق علامةٍ حمراء أبدًا.
             *
             * و`blockReason` تبقى معها لأنّها تحرس ما لا خطوةَ له: إطفاءُ
             * الرقم المشترك في المنصّة يمنع الإرسال ولا يُرسم سطرًا هنا.
             */
            'ready' => self::blockReason($business) === null
                && collect($steps)->every(fn ($step) => $step['done'] === true),
            'steps' => $steps,
        ];
    }

    /**
     * هل يُسمح بالإرسال الآن؟ ولمَ لا إن لم يُسمح.
     *
     * @return string|null سبب المنع، أو null إن سلِم
     */
    public static function blockReason(Business $business): ?string
    {
        if (! self::globallyEnabled()) {
            return WhatsAppStatus::SKIP_AUTOMATION_OFF;
        }

        if (! $business->whatsapp_enabled) {
            return WhatsAppStatus::SKIP_AUTOMATION_OFF;
        }

        /*
         * والباقة تُسأل قبل الإرسال لا بعده.
         *
         * القدرة تُغلق الشاشة، والشاشةُ ليست البابَ الوحيد: الإشعار يُرسل من
         * الطلب حين تتغيّر حالته، لا من زرٍّ يضغطه أحد. فقفلٌ في الشاشة وحدها
         * يعني رسائل تُرسَل — وتُحاسَب على المنصّة — لباقةٍ لا تشملها.
         *
         * والسبب يُكتب في السجلّ باسمه: «امتنع لأنّ الباقة لا تشمله» يُقرأ
         * ويُرقّى، و«الأتمتة مطفأة» يُبحث عن مفتاحٍ لا وجود له.
         */
        if (! self::servicePurchased($business)) {
            return WhatsAppStatus::SKIP_PLAN;
        }

        $mode = self::effectiveMode($business);

        /*
         * ‏‏والمتجرُ التجريبيّ لا يُرسل من رقم أبعاد المشترك أبدًا.
         *
         * عملاؤه أرقامُ جوّالٍ عشوائيّة (`DemoStore`) قد تكون لأناسٍ حقيقيّين، وطلباتُه تتحرّك في العروض.
         * ومن رقمه هو لا تصل رسالةٌ إلّا رقمَ اختبارٍ في تجربةٍ مفتوحة — يُحرس عند آخر باب
         * (`WhatsAppBillingTrials::recipient`)، لا هنا: فالبابُ يرى المستلم.
         */
        if ($business->is_demo && $mode !== WhatsAppMode::BUSINESS_OWN) {
            return WhatsAppStatus::SKIP_DEMO;
        }

        if ($mode === WhatsAppMode::BUSINESS_OWN && ! self::canUseOwnNumber($business)) {
            return WhatsAppStatus::SKIP_OWN_NOT_ALLOWED;
        }

        if ($mode === WhatsAppMode::ABAAD_SHARED && ! self::sharedEnabled()) {
            return WhatsAppStatus::SKIP_AUTOMATION_OFF;
        }

        return null;
    }
}
