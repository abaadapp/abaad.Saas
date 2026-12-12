<?php

namespace App\Support;

use App\Models\Business;
use App\Models\User;
use App\Models\WhatsAppConnection;
use Illuminate\Support\Facades\Log;

/**
 * من كودٍ عمرُه ثلاثون ثانية إلى وصلةٍ تُرسل — بترتيبٍ لا يُقفز فيه خطوة.
 *
 * ═══ ولمَ «تمّ» في الشاشة ليست «تمّ» هنا ═══
 *
 * ميتا تُطلق حدثَ `FINISH` في المتصفّح حين يُغلق التاجرُ نافذتَها راضيًا.
 * وذلك يقول إنّه أتمّ الخطوات، لا إنّ لدينا رمزًا يعمل ولا إنّ الرقم الذي
 * اختاره يتبع حسابًا مُنحناه. فالنجاحُ يُقرَّر هنا وحدَه، بعد:
 *
 *   ١ · تبديلِ الكود برمز.
 *   ٢ · فحصِ الرمز: أصالحٌ هو؟ وأيّ صلاحياتٍ يحمل؟ ولأيّ حساباتٍ؟ ومتى ينتهي؟
 *   ٣ · تثبيتِ حساب الأعمال من **الرمز** لا من المتصفّح.
 *   ٤ · قراءةِ أرقام الحساب من ميتا، والتحقّقِ أنّ الرقم المختار منها.
 *   ٥ · معرفةِ نوع الرقم: مستقلٌّ أكّدته ميتا، أو على تطبيق الأعمال والتعايشُ
 *       مختار. ونوعٌ لم يُعرف يُردّ (`WhatsAppLinkCheck::numberType`).
 *   ٦ · الاشتراكِ في الإشعارات إن قالت قراءةٌ ناجحةٌ إنّه غائب — ثمّ قراءةِ
 *       `subscribed_apps` والتحقّقِ أنّ تطبيقَ أبعاد بعينه فيها
 *       (`WhatsAppLinkCheck::subscribe`). وقراءةٌ فشلت توقف الربط بلا نداء.
 *
 * والرمزُ يُفحص بالباب نفسه الذي يمرّ به الربطُ اليدويّ (`WhatsAppLinkCheck`):
 * مُصدرُه تطبيقُ أبعاد، وصلاحياتُه، وحسابُه. وما يُكتب في القاعدة يُكتب
 * بعد ذلك كلِّه — فربطٌ يفشل لا يمسّ وصلةً قائمة.
 *
 * وما دون ذلك يُردّ برسالةٍ عربيّةٍ تقول ما العمل، ولا يُكتب «متّصل».
 *
 * ═══ وما لا يُفعل هنا أبدًا ═══
 *
 * لا `register` للرقم. وثيقةُ ميتا لمسار تطبيق واتساب للأعمال تقول: تخطَّ
 * خطوةَ تسجيل الرقم. وتسجيلُه هو بعينه ما ينزع الرقمَ من التطبيق على
 * الهاتف — أي أن نكسر على التاجر واتسابَه اليوميّ لنربطه بنا.
 *
 * ولا حذفَ لرقمٍ ولا فكَّ ارتباطٍ عند ميتا في أيّ مسار. الفصلُ عندنا فصلٌ
 * محلّيّ: يبقى الرقمُ عند ميتا كما هو.
 */
class WhatsAppOnboarding
{
    /** ‏‏نوعُ الرقم الذي يُربط الآن — لـ`fail` وحدها؛ يُصفَّر مع كلّ `connect` */
    private static ?string $linkKind = null;

    /** رقمُ Cloud API مستقلّ — المسارُ الافتراضيّ */
    public const CLOUD_API = 'cloud_api';

    /** رقمٌ يبقى على تطبيق واتساب للأعمال في الهاتف — باختيارٍ صريح وحده */
    public const COEXISTENCE = 'coexistence';

    public const TYPES = [self::CLOUD_API, self::COEXISTENCE];

    /** رقمٌ رُبط ولم يُسجَّل في Cloud API بعد — ينتظر رمزَ التحقّق بخطوتين */
    public const NEEDS_REGISTRATION = 'needs_registration';

    /**
     * أمفتوحٌ مسارُ التعايش على هذا الخادم؟
     *
     * مطفأٌ ما لم يُشعَل: التعايشُ عند ميتا يحتاج حقولَ إشعاراتٍ في التطبيق
     * (`smb_message_echoes` و`history` و`smb_app_state_sync` و`account_update`)
     * ومزامنةً خلال أربعٍ وعشرين ساعة لا تُعاد — ولا شيءَ منها مبنيٌّ عندنا
     * بعد. وربطُ رقمٍ بالتعايش بلاها يُضيّع تاريخَ محادثاته مرّةً واحدةً
     * وإلى الأبد.
     */
    public static function coexistenceOpen(): bool
    {
        // ‏‏يُفتح من شاشة مدير المنصّة، وبلا قرارٍ منه ما في إعداد الخادم (`WhatsAppMerchantLink::coexistence`)
        return WhatsAppMerchantLink::coexistence();
    }

    /**
     * يربط رقمَ هذا المتجر بما أعادته ميتا.
     *
     * ومعرّفُ المتجر يصل من المتحكّم الذي قرأه من الجلسة — لا من الطلب.
     * وما يصل من المتصفّح (`$wabaId`, `$phoneNumberId`, `$type`) اقتراحٌ
     * يُفحص، لا أمرٌ يُنفَّذ.
     *
     * @return array{ok:bool, connection:?WhatsAppConnection, field:?string, message:?string, pending:bool, webhook:?string}
     */
    public static function connect(
        Business $business,
        ?User $actor,
        string $code,
        ?string $wabaId = null,
        ?string $phoneNumberId = null,
        string $type = self::CLOUD_API,
    ): array {
        self::$linkKind = null;

        // ‏‏النوعُ المطلوب — يكتب الربطُ في وصلته هو، لا في وصلة النوع الآخر
        $wantsApp = $type === self::COEXISTENCE && self::coexistenceOpen();
        $kindWanted = $wantsApp ? WhatsAppConnection::KIND_BUSINESS_APP : WhatsAppConnection::KIND_API;

        /*
         * ‏‏ووصلةُ تطبيق التاجر لا يبدّلها إذنٌ من تطبيق أبعاد — من أيّ بابٍ جاء، وقبل أيّ نداءٍ إلى ميتا.
         * ولا يُكتب عليها فشلٌ: لم يقع فيها شيء (`WhatsAppOwnApp::onOwnApp`).
         *
         * ولمحلٍّ برقمين تُقاس وصلةُ **النوع المطلوب**: متجرٌ رقمُ API عنده بتطبيقه الخاص يضيف رقمَ تطبيق الأعمال
         * عبر تطبيق أبعاد دون أن يمسّ ذاك.
         */
        if (WhatsAppOwnApp::holds(WhatsAppConnections::forBusinessKind($business->id, $kindWanted))) {
            return ['ok' => false, 'connection' => null, 'field' => 'code', 'pending' => false, 'webhook' => null,
                'message' => __('متجرك مربوط بتطبيقك الخاص على Meta — لا يبدّله الربط عبر تطبيق أبعاد. إن أردت الانتقال فافصل التكامل أوّلًا.')];
        }

        $exchange = WhatsAppEmbeddedSignup::exchange($code);

        if (! $exchange['ok']) {
            return self::fail($business, 'code', __('تعذّر إكمال الربط مع ميتا — أعد المحاولة.'), $exchange);
        }

        $token = (string) $exchange['token'];

        /*
         * ═══ الرمز: من تطبيق أبعاد، بصلاحياته، ولحسابٍ مُنحه ═══
         *
         * والكودُ بُدّل بسرّ تطبيقنا فرمزُه منّا — لكنّ الفحص لا يُفترض:
         * `debug_token` يقولها. والبابُ نفسُه يحرس الربطَ اليدويّ
         * (`WhatsAppLinkCheck::token`)، فلا يتباعد الطريقان.
         */
        $check = WhatsAppLinkCheck::token($token, $wabaId);

        if (! $check['ok']) {
            $field = $check['problem'] === WhatsAppLinkCheck::WABA_NOT_GRANTED ? 'waba_id' : 'code';
            $message = $check['problem'] === WhatsAppLinkCheck::UNVERIFIABLE
                ? __('تعذّر التحقّق من التفويض — أعد المحاولة.')
                : (string) $check['message'];

            return self::fail($business, $field, $message, $check['meta'] + ['problem' => $check['problem']]);
        }

        $waba = (string) $check['waba'];
        self::$linkKind = $kindWanted;
        $existing = WhatsAppConnections::forBusinessKind($business->id, $kindWanted);

        $numbers = WhatsAppEmbeddedSignup::phoneNumbers($waba, $token);

        if (! $numbers['ok']) {
            return self::fail($business, 'waba_id', __('تعذّرت قراءة أرقام حسابك من ميتا — أعد المحاولة.'), $numbers);
        }

        $chosen = self::pickNumber($numbers['numbers'], $phoneNumberId);

        /*
         * ورقمٌ **سُمّي** ولم يُوجد في الحساب تناقضٌ يُردّ — لا انتظار.
         *
         * الفرقُ بينه وبين «لم يظهر رقمٌ بعد» أنّ ذاك لم يُسمَّ فيه شيء:
         * التفويضُ تمّ والقائمةُ فارغة. وهذا سُمّي فيه رقمٌ ليس في القائمة —
         * وانتظارُه انتظارُ ما لا يأتي.
         */
        if ($chosen === null && filled($phoneNumberId)) {
            return self::fail($business, 'phone_number_id', WhatsAppLinkCheck::say(WhatsAppLinkCheck::NUMBER_NOT_IN_WABA), [
                'code' => 'number_mismatch',
                'message' => 'sent='.(string) $phoneNumberId,
            ]);
        }

        /*
         * ولا رقمَ بعد؟ — تُحفظ الوصلةُ «بانتظار ميتا» ولا يُقال «فشل».
         *
         * في مسار تطبيق واتساب للأعمال تُعيد ميتا حسابَ الأعمال أوّلًا، وقد
         * لا يظهر الرقمُ في قائمته إلّا بعد دقائق. والتفويضُ في يدنا صحيحٌ
         * كاملٌ — فضياعُه لأنّ قائمةً تأخّرت خسارةٌ بلا سبب.
         *
         * إلّا أن يكون للمتجر رقمٌ يُرسل اليوم: «بانتظار ميتا» فوقه يُطفئ
         * رسائلَه ليصير لا شيء. فيبقى ما كان، ويُقال للتاجر لماذا.
         */
        if ($chosen === null) {
            if ($existing?->isConnected()) {
                return self::fail($business, 'phone_number_id', __('تمّ التفويض، ولم يُظهر حسابك رقمًا بعد — بقي ربطك الحاليّ كما هو. أعد الربط بعد دقائق.'), [
                    'code' => 'no_number_yet', 'message' => 'kept existing connection',
                ]);
            }

            $hook = WhatsAppLinkCheck::subscribe($waba, $token);

            if ($refusal = WhatsAppLinkCheck::subscriptionRefusal($hook, $existing)) {
                return self::fail($business, 'code', WhatsAppLinkCheck::say($refusal), $hook['meta'] + ['problem' => $refusal]);
            }

            $connection = self::save($business, $actor, $existing, [
                'coexistence' => $wantsApp,
                'waba_id' => $waba,
                'meta_business_id' => WhatsAppEmbeddedSignup::ownerBusinessId($waba, $token),
                'access_token' => $token,
                'token_expires_at' => $check['expires_at'] ?? $exchange['expires_at'],
                'status' => WhatsAppConnection::PENDING,
                'last_error_code' => null,
                'last_error_message' => null,
                'last_error_at' => null,
            ] + WhatsAppLinkCheck::stamp($check['app_id'], $hook['state']));

            return ['ok' => true, 'connection' => $connection, 'field' => null, 'pending' => true, 'webhook' => $hook['state'],
                'message' => __('تمّ التفويض — وحسابك لم يُظهر رقمًا بعد. نتابع، وستكتمل خلال دقائق.')];
        }

        $numberId = (string) $chosen['id'];
        // ‏‏وإن كان هذا الرقمُ مربوطًا لهذا المحلّ أصلًا فصفُّه هو الذي يُحدَّث، أيًّا كان نوعُه
        $existing = WhatsAppConnections::forLinking($business->id, $kindWanted, $numberId);

        // ورقمٌ يملكه متجرٌ آخر لا يُنتزع منه — الحارسُ نفسُه في الربط اليدويّ
        if (WhatsAppLinkCheck::taken($numberId, $existing?->id)) {
            return self::fail($business, 'phone_number_id', WhatsAppLinkCheck::say(WhatsAppLinkCheck::NUMBER_TAKEN), [
                'code' => 'number_taken', 'message' => 'phone_number_id already bound',
            ]);
        }

        /*
         * ═══ والتعايشُ باختيارٍ صريحٍ وحده ═══
         *
         * ميتا منذ v4 تفتح مسارَ تطبيق الأعمال من تلقاء نفسها حين يُدخَل رقمٌ
         * عليه. فلا يُقرأ من الاختيار وحده: يُسأل الرقمُ نفسُه. ورقمٌ على
         * التطبيق والتاجرُ اختار «رقمًا مستقلًّا» — أو المسارُ مطفأٌ عندنا —
         * لا يُربط ولا يُعلن. ورقمٌ لم تقل ميتا ما نوعُه لا يُربط أصلًا.
         */
        $kind = WhatsAppLinkCheck::numberType($chosen, $token, $type === self::COEXISTENCE && self::coexistenceOpen());

        if ($kind['problem']) {
            return self::fail($business, 'code', WhatsAppLinkCheck::say($kind['problem']), [
                'code' => $kind['problem'], 'message' => 'type='.$type,
            ]);
        }

        /*
         * ═══ ورقمُ API يُربط كما يُربط رقمُ تطبيق الأعمال ═══
         *
         * قرارُ المالك 2026-12-12: لكلّ تاجرٍ رقمان منفصلان، فلا يُردّ رقمُ API لأنّ خيارَ تطبيق الأعمال مفتوح
         * (كان قرارُ 2026-12-11 يردّه). والنوعُ يحكمه اختيارُ التاجر، و`numberType` يردّ ما يناقضه (رقمٌ على
         * التطبيق والتاجر اختار API، أو العكس).
         */

        // ‏‏ومن اختار «التعايش» ورقمُه ليس على تطبيق الأعمال: لا يُربط رقمَ API باسم التعايش
        if ($wantsApp && $kind['on_app'] === false) {
            return self::fail($business, 'code', WhatsAppLinkCheck::say(WhatsAppLinkCheck::NOT_ON_BUSINESS_APP), [
                'code' => WhatsAppLinkCheck::NOT_ON_BUSINESS_APP, 'message' => 'type='.$type,
            ]);
        }

        /*
         * ═══ ورقمٌ جديدٌ على Cloud API يحتاج تسجيلًا ═══
         *
         * ميتا تقولها في الرقم نفسِه: `platform_type` = `NOT_APPLICABLE`.
         * فيُحفظ الربطُ «بانتظار التفعيل» ولا يُرسل، ويكتب التاجرُ رمزَ
         * التحقّق بخطوتين فيُسجَّل (`register`). ورقمٌ مسجَّلٌ أصلًا — رقمُ
         * تاجرٍ يعمل على تطبيقه الخاصّ — لا يُسجَّل ثانيةً: لا شيء يمسّ ما
         * يعمل عنده. ورقمُ التعايش لا يُسجَّل أبدًا (انظر رأس الملفّ).
         *
         * ولا يحلّ رقمٌ لم يُفعَّل محلَّ رقمٍ يُرسل اليوم — كما في «لا رقمَ بعد».
         */
        $unregistered = $kind['on_app'] === false
            && ($chosen['platform_type'] ?? null) === WhatsAppEmbeddedSignup::PLATFORM_NOT_APPLICABLE;

        if ($unregistered && $existing?->isConnected() && $existing->phone_number_id !== $numberId) {
            return self::fail($business, 'phone_number_id', __('الرقم الجديد لم يُفعَّل في واتساب للأعمال بعد — بقي ربطك الحاليّ كما هو. افصله ثمّ أعد الربط لتفعيل الرقم الجديد.'), [
                'code' => self::NEEDS_REGISTRATION, 'message' => 'kept existing connection',
            ]);
        }

        if ($why = self::wouldSilence($business, $existing, $waba, $numberId)) {
            return self::fail($business, 'phone_number_id', $why, ['code' => WhatsAppBillingLock::UNPROVEN, 'message' => 'kept existing connection']);
        }

        $hook = WhatsAppLinkCheck::subscribe($waba, $token);

        /*
         * ولا يُحفظ ربطٌ على اشتراكٍ لم يُقرأ، ولا يحلّ ربطٌ لم يثبت اشتراكُه
         * محلَّ ربطٍ يُرسل اليوم: لو حُفظ لَصار رقمُ المتجر يُرسل ولا يستقبل،
         * ولَضاع رمزُه القديم.
         */
        if ($refusal = WhatsAppLinkCheck::subscriptionRefusal($hook, $existing)) {
            return self::fail($business, 'code', WhatsAppLinkCheck::say($refusal), $hook['meta'] + ['problem' => $refusal]);
        }

        $connection = self::save($business, $actor, $existing, [
            'waba_id' => $waba,
            'meta_business_id' => WhatsAppEmbeddedSignup::ownerBusinessId($waba, $token),
            'phone_number_id' => $numberId,
            'display_phone_number' => $chosen['display_phone_number'] ?? null,
            'coexistence' => $kind['on_app'] === true,
            'access_token' => $token,
            'token_expires_at' => $check['expires_at'] ?? $exchange['expires_at'],
            'status' => $unregistered ? WhatsAppConnection::PENDING : WhatsAppConnection::ACTIVE,
            'last_error_code' => $unregistered ? self::NEEDS_REGISTRATION : null,
            'last_error_message' => null,
            'last_error_at' => null,
        ] + WhatsAppLinkCheck::stamp($check['app_id'], $hook['state'], WhatsAppLinkCheck::routing($numberId, $token)['state'])
          + ($existing && $existing->phone_number_id !== $numberId ? WhatsAppLinkHealth::UNHEARD : []));

        if ($hook['state'] !== WhatsAppLinkCheck::SUBSCRIBED) {
            self::log('subscribe_unproven', $business->id, $hook['meta'] + ['code' => $hook['state']]);
        }

        // قوالب المحلّ تُهيَّأ بأسمائها الافتراضية — كما في الربط اليدويّ
        WhatsAppTemplates::seedBusinessDefaults($business->id);

        // ‏‏ومتجرُه صريح: من ربط من رابطٍ لا حسابَ له في أبعاد، وسطرُه يبقى في سجلّ المتجر
        Activity::log('settings', 'واتساب — ربط رقم المتجر بالتسجيل المدمج ('
            .($chosen['display_phone_number'] ?? $numberId).')', ['business_id' => $business->id]);

        /*
         * ‏‏ورقمٌ بقي في تطبيق واتساب للأعمال: تُطلب جهاتُه ومحادثاتُه السابقة الآن — Meta تقبلها
         * مرّةً واحدة خلال ٢٤ ساعة من الربط (`WhatsAppCoexistence::start`).
         */
        WhatsAppCoexistence::start($connection);

        if ($unregistered) {
            return ['ok' => true, 'connection' => $connection, 'field' => null, 'pending' => true, 'webhook' => $hook['state'],
                'message' => __('تمّ التفويض — بقيت خطوةٌ واحدة: فعّل رقمك برمز التحقّق بخطوتين (ستّة أرقام) أدناه.')];
        }

        // ‏‏ويُفتح صفُّ جهة رسومه، ولا يُرسل قبل أن تثبت (`WhatsAppBillingLock`)
        WhatsAppBillingLock::linked($connection);

        // ‏‏ورقمٌ اكتمل ربطُه يصير رقمَ إرسال متجره حين تثبت جاهزيّتُه — بلا يدِ أحد (`WhatsAppSender`)
        WhatsAppSender::linked($connection, $actor === null ? WhatsAppSender::VIA_CLIENT_LINK : WhatsAppSender::VIA_EMBEDDED, $actor);

        return ['ok' => true, 'connection' => $connection, 'field' => null, 'pending' => false, 'webhook' => $hook['state'],
            'message' => self::withSender($business, self::linkedMessage($hook['state']))];
    }

    /**
     * ‏‏أيُسكت هذا الربطُ رقمًا يُرسل اليوم؟ — لا يحلّ حسابٌ لم تثبت جهةُ رسومه محلَّ رقمٍ يعمل.
     *
     * فيبقى ما كان ويُقال لماذا. ومن عاد إلى حسابه ورقمه قبل القفل، أو ثبت حسابُه، يمضي.
     */
    public static function wouldSilence(Business $business, ?WhatsAppConnection $existing, string $waba, string $phone): ?string
    {
        return $existing?->isUsable()
            && ! WhatsAppBillingLock::staysExempt($existing, $waba, $phone)
            && ! WhatsAppBillingLock::accountMaySend((int) $business->id, $waba, $phone)
            ? __('لم تثبت جهة رسوم هذا الحساب بعد — بقي ربطك الحاليّ كما هو لئلا تتوقف رسائلك. راجع أبعاد لإثباتها، أو افصل رقمك الحالي أولًا.')
            : null;
    }

    /** أينتظر رقمُ هذه الوصلة تسجيلَه في Cloud API؟ */
    public static function awaitsRegistration(?WhatsAppConnection $connection): bool
    {
        return $connection !== null
            && $connection->status === WhatsAppConnection::PENDING
            && $connection->last_error_code === self::NEEDS_REGISTRATION
            && filled($connection->phone_number_id)
            && filled($connection->access_token);
    }

    /**
     * يُسجّل رقمَ المتجر في Cloud API برمزٍ يكتبه صاحبُه — ثمّ يُرسل منه.
     *
     * لا يُنادى إلّا لوصلةٍ قال الربطُ إنّ رقمها ينتظر (`awaitsRegistration`):
     * فلا يُسجَّل رقمٌ يعمل، ولا رقمُ متجرٍ آخر — الوصلةُ وصلةُ متجر الجلسة.
     *
     * @return array{ok:bool, message:string}
     */
    public static function register(Business $business, string $pin): array
    {
        // ‏‏الوصلةُ التي تنتظر الرمز — أيًّا كان ترتيبُها بين وصلتَي المحلّ
        $connection = WhatsAppConnections::allForBusiness($business->id)->first(fn (WhatsAppConnection $c) => self::awaitsRegistration($c))
            ?? WhatsAppConnections::forBusiness($business->id);

        if (! self::awaitsRegistration($connection)) {
            return ['ok' => false, 'message' => __('لا رقمَ ينتظر التفعيل — أعد الربط من زرّ «ربط واتساب API».')];
        }

        $done = WhatsAppEmbeddedSignup::register((string) $connection->phone_number_id, (string) $connection->access_token, $pin);

        if (! $done['ok']) {
            self::log('register_failed', $business->id, ['code' => $done['code'], 'message' => $done['message']]);

            return ['ok' => false, 'message' => $done['code'] === WhatsAppEmbeddedSignup::PIN_MISMATCH
                ? __('الرمز لا يطابق رمز التحقّق بخطوتين المضبوط لرقمك — اكتب رمزه الحاليّ.')
                : __('لم تقبل ميتا تفعيل الرقم — لم يتغيّر شيء. أعد المحاولة بعد قليل.')];
        }

        $connection->update([
            'status' => WhatsAppConnection::ACTIVE,
            'last_error_code' => null,
            'last_error_message' => null,
            'last_error_at' => null,
        ]);

        Activity::log('settings', 'واتساب — تفعيل رقم المتجر في Cloud API ('
            .($connection->display_phone_number ?? $connection->phone_number_id).')', ['business_id' => $business->id]);

        WhatsAppBillingLock::linked($connection->refresh());
        WhatsAppSender::linked($connection, WhatsAppSender::VIA_REGISTERED, auth()->user());

        return ['ok' => true, 'message' => self::withSender($business, self::linkedMessage((string) $connection->webhook_state))];
    }

    /** ‏‏ومن بقيت رسائلُه من رقم أبعاد حتى يجهز رقمُه يُقال له */
    public static function withSender(Business $business, string $message): string
    {
        return trim($message.' '.WhatsAppSender::said($business));
    }

    /** ما يُقال بعد ربطٍ قُبل — والاستقبالُ لا يُدّعى قبل أن يثبت */
    public static function linkedMessage(string $webhook): string
    {
        return $webhook === WhatsAppLinkCheck::SUBSCRIBED
            ? __('تمّ ربط رقمك بنجاح، وتطبيق أبعاد مشترك في إشعاراته. يثبت استقبال الرسائل بأوّل رسالةٍ تصل.')
            : __('رُبط رقمك للإرسال، لكنّ اشتراك أبعاد في إشعاراته لم يثبت — رسائل زبائنك لن تصل بعد. اضغط «فحص الربط» أو أعد الربط.');
    }

    /**
     * الرقمُ المقصود من قائمة ميتا — وما لا يُطابق لا يُخمَّن.
     *
     * @param  list<array<string, mixed>>  $numbers
     * @return array<string, mixed>|null
     */
    public static function pickNumber(array $numbers, ?string $wanted): ?array
    {
        if ($numbers === []) {
            return null;
        }

        if (filled($wanted)) {
            foreach ($numbers as $number) {
                if ((string) ($number['id'] ?? '') === (string) $wanted) {
                    return $number;
                }
            }

            /*
             * ورقمٌ أرسله المتصفّح وليس في قائمة الحساب **يُردّ** ولا يُستبدل
             * بغيره. فلو أُخذ «أوّلُ رقمٍ في القائمة» بدلًا منه لَرُبط التاجر
             * برقمٍ لم يختره — وقرأه زبائنُه وردّوا عليه.
             */
            return null;
        }

        return count($numbers) === 1 ? $numbers[0] : null;
    }

    /**
     * كتابةُ الوصلة — تحديثًا لصفّ المتجر أو إنشاءً له.
     *
     * والرمزُ يمرّ بـ`encrypted` cast قبل أن يمسّ القاعدة (انظر
     * `WhatsAppConnection::$casts`)، ولا يُكتب في سجلٍّ ولا يعود إلى شاشة.
     *
     * @param  array<string, mixed>  $attributes
     */
    private static function save(Business $business, ?User $actor, ?WhatsAppConnection $existing, array $attributes): WhatsAppConnection
    {
        // ‏‏ومن فصل تطبيقه يُنزع من صفّه ما يخصّ تطبيقه (`leave`) — فلا تصير الوصلةُ نصفين
        $attributes = array_merge([
            'owner_type' => WhatsAppMode::OWNER_BUSINESS,
            'business_id' => $business->id,
            'provider' => 'meta_cloud',
            'purpose' => WhatsAppMode::PURPOSE_NOTIFICATIONS,
            'connected_at' => now(),
            // ‏‏وبلا مستخدمٍ: رُبط من رابطٍ أرسله فريقُ أبعاد (`WhatsAppClientLinks`)
            'connected_by_user_id' => $actor?->id,
            'disconnected_at' => null,
            // ‏‏وكلُّ ربطٍ مقفلٌ حتى تثبت جهةُ رسومه — إلّا ما كان قبل القفل وعاد إلى حسابه ورقمه
            'billing_exempt' => WhatsAppBillingLock::staysExempt($existing, (string) ($attributes['waba_id'] ?? ''), (string) ($attributes['phone_number_id'] ?? '')),
        ], WhatsAppOwnApp::leave($existing), $attributes);

        return $existing ? tap($existing)->update($attributes) : WhatsAppConnection::create($attributes);
    }

    /**
     * فشلٌ يُقال للتاجر مختصرًا، ويُقيَّد للمشرف كاملًا.
     *
     * ═══ والرسالتان مختلفتان عمدًا ═══
     *
     * التاجر يقرأ «أعد المحاولة» — ورمزُ خطأ ميتا ونصُّه لا يعنيانه ولا
     * يُصلح بهما شيئًا. والسجلُّ يقرأ الرمزَ والنصَّ لأنّ من يُصلح يحتاجهما.
     * ولا شيء من الاعتماد في أيٍّ منهما.
     *
     * @param  array{code:?string, message:?string}  $meta
     * @return array{ok:bool, connection:null, field:string, message:string, pending:bool}
     */
    private static function fail(Business $business, string $field, string $message, array $meta): array
    {
        self::log('onboarding_failed', $business->id, $meta);

        // ‏‏والفشلُ يُكتب على وصلة النوع الذي كان يُربط، لا على وصلة النوع الآخر السليمة
        $connection = self::$linkKind !== null
            ? WhatsAppConnections::forBusinessKind($business->id, self::$linkKind)
            : WhatsAppConnections::forBusiness($business->id);

        if ($connection) {
            $connection->forceFill([
                'last_error_code' => (string) ($meta['code'] ?? 'unknown'),
                'last_error_message' => mb_substr((string) ($meta['message'] ?? ''), 0, 500),
                'last_error_at' => now(),
            ])->save();
        }

        return ['ok' => false, 'connection' => null, 'field' => $field, 'message' => $message, 'pending' => false];
    }

    /**
     * @param  array{code:?string, message:?string}  $meta
     */
    private static function log(string $event, ?int $businessId, array $meta): void
    {
        Log::warning('whatsapp.'.$event, [
            'business_id' => $businessId,
            'meta_code' => $meta['code'] ?? null,
            /* والنصُّ يُقصّ: رسائلُ ميتا تحمل أحيانًا عناوينَ طلبٍ طويلة */
            'meta_message' => mb_substr((string) ($meta['message'] ?? ''), 0, 300),
        ]);
    }
}
