<?php

namespace App\Support;

use App\Models\Business;
use App\Models\WhatsAppConnection;
use App\Support\Agreements\Agreement;
use App\Support\Store\PaymobSettings;

/**
 * دليلُ التطبيقات التكاملية — قائمةٌ مغلقة يقرؤها بابٌ واحد.
 *
 * التكاملُ أداةٌ خارج النظام يُربط بها المتجر: خرائط Google تُعرّف بمحلّه،
 * وواتساب يحمل خبرَ الطلب إلى زبونه، وبوّابةُ الدفع تُدخل المال إلى حسابه.
 * وثلاثتها تُربط بالطريقة نفسها — بابٌ مغلقٌ حتى تُفتح مراحلُه — فشكلُ الربط
 * واحدٌ منذ `App\Support\Integration`.
 *
 * وما نقص هنا أنّ الأدوات كانت مبعثرة: خرائط Google تحت «أدوات التسويق»،
 * وواتساب معها، ومن يبحث عن «ما الذي ربطتُه؟» لا يجد شاشةً تجيب. فصارت
 * لها لوحةٌ واحدة، وصار «الربط» قسمًا مستقلًّا عن «الاستعمال»: مفاتيحُ
 * الأداة ومراحلُها هنا، ومقابضُ ما تفعله في قسمها — إشعاراتُ واتساب تبقى
 * في «أدوات التسويق» لأنّها تسويقٌ لا ربط.
 *
 * والقائمة مغلقة: لا يُضاف إليها مفتاحٌ بالكتابة الحرّة. أداةٌ تُعرض ولا
 * حارسَ لها ولا بابَ تفتحه هي بطاقةٌ تكذب على من يضغطها.
 */
class Integrations
{
    public const GOOGLE = 'google';

    public const WHATSAPP = 'whatsapp';

    /** ‏‏رقمُ تطبيق واتساب للأعمال — تطبيقٌ مستقلّ عن «واتساب API» (`WhatsAppBusinessApp`) */
    public const WHATSAPP_BUSINESS = 'whatsapp_business';

    public const PAYMOB = 'paymob';

    public const INSTAGRAM = 'instagram';

    /** الترتيب ترتيبُ العرض — الأقربُ إلى عمل المتجر أوّلًا */
    public const ALL = [self::GOOGLE, self::WHATSAPP, self::WHATSAPP_BUSINESS, self::INSTAGRAM, self::PAYMOB];

    /**
     * ما يُعرّف الأداة ولا يتبدّل بمتجر: اسمُها وموقعُها ولونُها وبابُها.
     *
     * و`route` هو الفارق بين أداةٍ تُربط وأداةٍ في الدليل ولمّا تُبنَ: بلا
     * بابٍ لا يُرسم زرٌّ يفتح شيئًا. انظر `built`.
     */
    public const CATALOG = [
        self::GOOGLE => [
            'name' => 'خرائط Google',
            'site' => 'google.com/maps',
            'line' => 'حدِّد محلّك على الخرائط: يصل إليه الزبون، وتُقرأ تقييماتُه هنا، ويُطبع رمزُ التقييم على الإيصال.',
            'category' => 'الظهور والوصول',
            'tint' => '#ea4335',
            'route' => 'admin.integrations.google',
            'feature' => null,
        ],
        self::WHATSAPP => [
            'name' => 'واتساب API',
            'site' => 'business.whatsapp.com',
            'line' => 'رقمٌ مخصّصٌ للنظام — يصل العميل خبرُ طلبه على واتساب لحظةَ تغيّره، بلا أن يتّصل به أحد.',
            'category' => 'التواصل',
            'tint' => '#25d366',
            'route' => 'admin.integrations.whatsapp',
            'feature' => 'whatsapp',
        ],
        /*
         * ‏‏وواتساب بزنس: رقمُ تطبيق واتساب للأعمال يبقى على هاتفك ويصل أبعاد معه — وبطاقتُه لمن يُفتح له وحده
         * (`WhatsAppBusinessApp::visible`) — انظر `cards`.
         */
        self::WHATSAPP_BUSINESS => [
            'name' => 'واتساب بزنس',
            'site' => 'business.whatsapp.com',
            'line' => 'أبقِ رقمك على تطبيق واتساب للأعمال في هاتفك — ويصل أبعاد معه، فتردّ من الهاتف ومن النظام.',
            'category' => 'التواصل',
            'tint' => '#25d366',
            'route' => 'admin.integrations.whatsapp.business',
            'feature' => 'whatsapp',
        ],
        /*
         * ‏‏وإنستقرام لا تُرسم بطاقتُه إلّا لمتجرٍ فتحته له المنصّة (`InstagramLink::available`) — انظر `cards`.
         * وبابُه بقدرة التكاملات كصفحتها (`CheckPlanFeature`)، ولا سعرَ خاصًّا به بعد.
         */
        self::INSTAGRAM => [
            'name' => 'إنستقرام',
            'site' => 'instagram.com',
            'line' => 'اربط حساب متجرك الاحترافي بضغطة — لتصل تعليقاتُه ورسائلُه أبعاد.',
            'category' => 'التواصل',
            'tint' => '#e1306c',
            'route' => 'admin.integrations.instagram',
            'feature' => null,
        ],
        self::PAYMOB => [
            'name' => 'Paymob',
            'site' => 'paymob.com',
            'line' => 'يدفع زبونُك على موقعك بالبطاقة — وبـApple Pay إن فعّلته Paymob لحسابك. المفاتيحُ مفاتيحُك، والمالُ يصل حسابَك.',
            'category' => 'المدفوعات',
            'tint' => '#1a3fbf',
            'route' => 'admin.integrations.paymob',
            /*
             * ولا باقةَ تحرسها: لا ميزةَ مدفوعة في الباقات اسمُها بوّابةُ
             * الدفع، ولا يُخترع لها قيدٌ هنا. واستعمالُها على الموقع يحرسه
             * شرطٌ آخر — سلّةٌ حقيقيّة (`Store\Paymob::enabled`).
             */
            'feature' => null,
        ],
    ];

    /** أُبنيت الأداة فعلًا؟ — ما لا بابَ له لم يُبنَ */
    public static function built(string $key): bool
    {
        return (self::CATALOG[$key]['route'] ?? null) !== null;
    }

    /**
     * حالُ الأداة عند هذا المتجر — بلا نداءٍ خارج النظام.
     *
     * واللوحةُ لا تسأل Google عن التقييمات لترسم بطاقة: نداءٌ شبكيّ في كلّ
     * فتحةٍ يجعل صفحةً تُفتح كلَّ يومٍ تنتظر خادمًا لا نملكه. فالبطاقةُ تقول
     * ما يُقرأ من القاعدة — «مربوط» أو «لم يكتمل» أو «غير مربوط» — والتفصيلُ
     * وراءها في شاشة الأداة، وهي وحدها التي تسأل.
     *
     * @return array{state:string, label:string}
     */
    public static function status(string $key, Business $business): array
    {
        return match ($key) {
            self::GOOGLE => self::googleStatus($business),
            self::WHATSAPP => self::whatsappStatus($business),
            self::WHATSAPP_BUSINESS => self::whatsappBusinessStatus($business),
            self::INSTAGRAM => self::state(match (InstagramLink::view(InstagramLink::forBusiness((int) $business->id))['state'] ?? null) {
                'connected' => 'ready',
                'needs_relink' => 'partial',
                default => 'off',
            }),
            // من صفّ هذا المتجر وحده — ولا تسأل عن سلّة الموقع: الربطُ غيرُ الاستعمال
            self::PAYMOB => self::state(PaymobSettings::state((int) $business->id)),
            // ولا حالَ لما لم يُبنَ: لا مفتاحَ يُقرأ ولا مرحلةَ تُقاس
            default => self::state('unbuilt'),
        };
    }

    /**
     * خرائط Google — مفتاحٌ يقرأ، ومحلٌّ يُقرأ عنه.
     *
     * و«مربوط» تعني أنّ الاثنين حاضران: مفتاحٌ بلا محلٍّ لا يقرأ شيئًا،
     * ومحلٌّ بلا مفتاحٍ لا يُقرأ. وأيُّهما وحده «لم يكتمل» لا «مربوط».
     */
    private static function googleStatus(Business $business): array
    {
        $placeId = GoogleReviews::forBusiness($business->id)['place_id'];
        $key = GoogleReviews::apiKey($business->id);
        $started = MarketingSettings::group($business->id, 'connect')['google_setup_started'] === '1';

        if ($placeId !== null && $key !== null) {
            return self::state('ready');
        }

        // بدأ: ضغط الزرّ، أو حدّد محلَّه قبل أن يوجد الزرّ — كما في GoogleReviews::readiness
        return self::state($started || $placeId !== null ? 'partial' : 'off');
    }

    /**
     * واتساب — مراحلُه كلُّها تُقرأ من القاعدة، فتُقاس كاملةً بلا كلفة.
     */
    private static function whatsappBusinessStatus(Business $business): array
    {
        $line = WhatsAppBusinessApp::line($business);

        if ($line === null || $line->status === WhatsAppConnection::INACTIVE) {
            return self::state('off');
        }

        return self::state(WhatsAppConnections::resolveConnection($business, $line) !== null ? 'ready' : 'partial');
    }

    private static function whatsappStatus(Business $business): array
    {
        $readiness = WhatsAppFeature::readiness($business);
        $app = WhatsAppBusinessApp::line($business);

        /*
         * ‏‏ولمتجرٍ برقمين حالُ رقم API وحده: `readiness` تسأل عن المتجر كلِّه، فكان رقمُ بزنس العامل يُظهر بطاقةَ API
         * «مربوط» ورقمُها معطوب. ومتجرُ الرقم الواحد كما كان.
         */
        if ($app !== null && $app->status !== WhatsAppConnection::INACTIVE && self::hasOwnApiNumber($business)) {
            $api = WhatsAppConnections::forBusinessKind((int) $business->id, WhatsAppConnection::KIND_API);

            return self::state($readiness['ready'] && WhatsAppConnections::resolveConnection($business, $api) !== null ? 'ready' : 'partial');
        }

        if ($readiness['ready']) {
            return self::state('ready');
        }

        return self::state($readiness['connected'] ? 'partial' : 'off');
    }

    /** الحالُ واسمُها معًا — فلا تخمّن الشاشة اسمًا من مفتاح */
    private static function state(string $state): array
    {
        return [
            'state' => $state,
            'label' => __(match ($state) {
                'ready' => 'مربوط',
                'partial' => 'لم يكتمل',
                'off' => 'غير مربوط',
                default => 'لم يُهيّأ بعد',
            }),
        ];
    }

    /**
     * بطاقاتُ اللوحة — الدليلُ مقروءًا عند متجرٍ بعينه.
     *
     * و`licensed` سؤالٌ فوق الحال: باقةُ المتجر قد لا تفتح الأداة أصلًا.
     * وإخفاؤها عندها كان يعني أنّ من لم يشترِها لا يعرف أنّها موجودة —
     * فتُعرض ويُقال إنّها خارج باقته، وهو خبرٌ يفيده لا يحجبه.
     *
     * @return list<array<string,mixed>>
     */
    /** رقمُ API خاصٌّ بالمتجر مربوطٌ فعلًا (لا رقمُ تطبيق الأعمال، ولا رقمٌ فُصل) */
    private static function hasOwnApiNumber(Business $business): bool
    {
        $line = WhatsAppConnections::forBusinessKind((int) $business->id, WhatsAppConnection::KIND_API);

        return $line !== null && $line->status !== WhatsAppConnection::INACTIVE;
    }

    public static function cards(Business $business): array
    {
        // ‏‏وإنستقرام لمن فُتح له وحده — بطاقةٌ لبابٍ يردّ 404 تكذب على من يضغطها
        $keys = array_values(array_filter(self::ALL, fn (string $k) => match ($k) {
            // ‏‏ومن أُغلق بابُه وحسابُه ما زال مربوطًا يراها ليفصله (`InstagramLink::visible`)
            self::INSTAGRAM => InstagramLink::visible($business),
            // ‏‏وواتساب بزنس لمن يُفتح له أو لمن له رقمٌ مربوط — بطاقةٌ لبابٍ مغلقٍ تكذب
            self::WHATSAPP_BUSINESS => WhatsAppBusinessApp::visible($business),
            /*
             * ‏‏و«واتساب API» لمن رقمُه مربوطٌ به فعلًا وحده (قرارُ المالك 2026-12-12): التاجرُ الجديد يرى «واتساب بزنس»
             * وحده — «ربط واتساب مع التطبيق». ومن له رقم API مربوط (كـRIBBON) تبقى بطاقتُه ليدير ربطه أو يفصله.
             */
            // ‏‏ومن اشترى إضافةَ «واتساب API» يراها قبل أن يربط — وإلّا فلا طريقَ له إلى ما دفع ثمنَه
            self::WHATSAPP => self::hasOwnApiNumber($business)
                || (Agreement::strictIntegrations($business) && WhatsAppFeature::apiPurchased($business)),
            default => true,
        }));

        return array_map(function (string $key) use ($business) {
            $tool = self::CATALOG[$key];
            $feature = $tool['feature'];

            return [
                'key' => $key,
                'name' => __($tool['name']),
                'site' => $tool['site'],
                'line' => __($tool['line']),
                'category' => __($tool['category']),
                'tint' => $tool['tint'],
                'route' => $tool['route'],
                'built' => self::built($key),
                'licensed' => $feature === null || ($feature === 'whatsapp' ? WhatsAppFeature::opens($business) : PlanFeatures::allows($business, $feature)),
                'status' => self::status($key, $business),
            ];
        }, $keys);
    }
}
