<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Business;
use App\Models\ChannelAutomation;
use App\Models\Customer;
use App\Models\WhatsAppCampaignTemplate;
use App\Models\WhatsAppConnection;
use App\Support\Activity;
use App\Support\ChannelAutomations;
use App\Support\Demo;
use App\Support\Pagination;
use App\Support\Permissions;
use App\Support\Search;
use App\Support\WhatsAppAutoReply;
use App\Support\WhatsAppBillingLock;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppCampaigns;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppEmbeddedSignup;
use App\Support\WhatsAppEvent;
use App\Support\WhatsAppFeature;
use App\Support\WhatsAppHealth;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppLink;
use App\Support\WhatsAppLinkCheck;
use App\Support\WhatsAppLinkHealth;
use App\Support\WhatsAppLog;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppNumberChoice;
use App\Support\WhatsAppOnboarding;
use App\Support\WhatsAppOrders;
use App\Support\WhatsAppOwnApp;
use App\Support\WhatsAppPacks;
use App\Support\WhatsAppQuota;
use App\Support\WhatsAppSender;
use App\Support\WhatsAppStatus;
use App\Support\WhatsAppTemplates;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * ما يملكه صاحب المحلّ — ولا شيء غيره.
 *
 * يرى استهلاكه، ويُطفئ ما لا يريد من الأحداث، ويربط رقمه إن مُنح ذلك. ولا
 * يرى رمز أبعاد، ولا يرفع حدَّه، ولا يقرأ استهلاك متجرٍ آخر — ومعرّف متجره
 * يُقرأ من جلسته لا ممّا يصل في الطلب.
 */
class WhatsAppController extends Controller
{
    private function bid(): int
    {
        return auth()->user()->business_id ?? Demo::bid();
    }

    private function business(): Business
    {
        return Business::findOrFail($this->bid());
    }

    /**
     * ما يُعرض للتاجر في شاشة إشعارات واتساب.
     *
     * ولا يخرج منه رمزٌ ولا معرّف وصلة أبعاد: الوضع المشترك يقول «يُرسل عبر
     * أبعاد» ولا يقول بأيّ حساب ولا بأيّ مفتاح — لا حاجة له بها، وكلّ ما
     * يصل الشاشة يقرؤه من يفتح أدوات المتصفّح.
     */
    public static function view(Business $business): array
    {
        $mode = WhatsAppFeature::effectiveMode($business);
        // صفحةُ «واتساب API» تسأل عن استحقاق API بعينه: من اشترى «واتساب بزنس» وحدَه لا يُعرض عليه ربطُ API ثمّ يُردّ
        // (ولمن قبل الفصل هو `canUseOwnNumber` نفسُه — `WhatsAppFeature::apiPurchased`)
        $ownAllowed = WhatsAppFeature::apiPurchased($business);
        // ‏‏وصفحةُ «واتساب API» تقرأ وصلةَ API وحدها: رقمُ تطبيق الأعمال له صفحتُه (`WhatsAppBusinessApp`)
        $own = $ownAllowed ? WhatsAppConnections::forBusinessKind($business->id, WhatsAppConnection::KIND_API) : null;

        return [
            /*
             * خطواتُ الربط والتفعيل أوّلًا — وهي شرطُ كلّ ما بعدها.
             *
             * وتُشتقّ من الدوالّ التي يسألها المُرسِل نفسه، فلا تقول الشاشة
             * «جاهز» ويمتنع المُرسِل.
             */
            'readiness' => WhatsAppFeature::readiness($business),
            // ‏‏وأيُّ تطبيقَي واتساب يُفتح للربط من «إشعارات واتساب»
            'home' => WhatsAppBusinessApp::home($business),
            /*
             * وما جرى للتسليم في آخر يوم — مَن لم تصله رسالتُه ولماذا، بأرقامٍ
             * محجوبة. مستقلٌّ عن المراحل: عميلٌ لا يستقبل رقمُه ليس عطبًا في الربط.
             */
            'delivery' => WhatsAppHealth::view($business->id, auth()->user()),
            'global_enabled' => WhatsAppFeature::globallyEnabled(),
            'enabled' => (bool) $business->whatsapp_enabled,
            'mode' => $business->whatsapp_mode,
            'effective_mode' => $mode,
            'sending_via' => WhatsAppMode::label($mode),
            'own_allowed' => $ownAllowed,
            // معرّفات وصلة المحلّ تُعرض له: هي حسابه. والرمز لا يُعرض لأحد
            'own_connection' => WhatsAppConnections::publicView($own, withIds: true),
            /* ومن أُغلق عنه رقمُ أبعاد لا يُعرض له متاحًا — ولا يُعرض زرُّه */
            'shared_allowed' => WhatsAppFeature::canUseShared($business),
            'shared_active' => WhatsAppFeature::canUseShared($business) && WhatsAppConnections::platform() !== null,

            /*
             * ═══ التسجيل المدمج: ما تحتاجه الشاشة لتفتح نافذة ميتا ═══
             *
             * معرّفُ التطبيق ومعرّفُ الإعداد ليسا سرًّا — ميتا نفسُها تطلب
             * وضعَهما في صفحة التاجر، وكلاهما يُقرأ من أيّ متصفّح. وسرُّ
             * التطبيق ليس هنا ولا يمرّ بالشاشة قطّ: تبديلُ الكود برمزٍ يقع
             * في الخادم وحدَه (`WhatsAppEmbeddedSignup::exchange`).
             *
             * و`configured` تُطفئ الزرّ حين ينقص إعدادٌ على الخادم: زرٌّ
             * يفتح نافذةً تفشل عند ميتا أسوأ من زرٍّ لا يظهر.
             */
            'embedded' => WhatsAppEmbeddedSignup::publicConfig(),

            /* حالُ الربط بحالاتها الستّ — تُحسب في الخادم ولا تُستنتج في الشاشة */
            'link' => WhatsAppLink::view($own),
            // ‏‏ورقما المحلّ — كلٌّ بنوعه وحاله، واختيارُه لرقم الإشعارات والحملات (`WhatsAppNumberChoice`)
            'numbers' => [
                'lines' => $ownAllowed ? WhatsAppConnections::allForBusiness($business->id)
                    ->map(fn (WhatsAppConnection $c) => WhatsAppConnections::publicView($c) + [
                        'sends' => WhatsAppConnections::resolveConnection($business, $c) !== null,
                    ])->values()->all() : [],
                'notifications' => WhatsAppNumberChoice::kind($business->id, WhatsAppNumberChoice::NOTIFICATIONS),
                'campaigns' => WhatsAppNumberChoice::kind($business->id, WhatsAppNumberChoice::CAMPAIGNS),
            ],

            /* وأيستقبل؟ — متّصلٌ ومشتركٌ ومُثبَت ثلاثةُ أشياء (`WhatsAppLinkHealth`) */
            'health' => $own ? WhatsAppLinkHealth::view($own) : null,

            /*
             * والربطُ بتطبيق التاجر: عنوانُ إشعارات وصلته ورمزُ تحقّقها وحالُ فوترتها
             * (`WhatsAppOwnApp::view`) — ورمزُ التحقّق لصاحب الحساب وحده.
             */
            'own_app' => WhatsAppOwnApp::view($own, Permissions::isOwner(auth()->user()), (int) $business->id),

            /* ‏‏ورقمُ الإرسال: يُعتمد آليًّا أم ينتظر ولماذا، أم تعطّل (`WhatsAppSender`) */
            'sender' => $ownAllowed ? WhatsAppSender::view($business) : null,

            /* والردُّ التلقائيّ: ما حُفظ، وفروعُ المتجر التي يُختار منها */
            'auto_reply' => $ownAllowed ? WhatsAppAutoReply::settings($business->id) : null,
            // وحالُه كما يقع: يعمل، أو بانتظار ربطٍ أو فوترة، أو متوقف — لا المقبضُ وحده
            'auto_reply_state' => $ownAllowed ? WhatsAppAutoReply::state($business, $own) : null,
            // ‏‏وأتمتةُ الردود بالكلمات — لمتجرٍ فتحتها له المنصّة وحده، وكم منها يعمل
            'keyword_automations' => ChannelAutomations::available($business) ? [
                'published' => ChannelAutomation::where('business_id', $business->id)->where('channel', ChannelAutomations::WHATSAPP)->where('status', ChannelAutomation::PUBLISHED)->count(),
                'total' => ChannelAutomation::where('business_id', $business->id)->where('channel', ChannelAutomations::WHATSAPP)->count(),
            ] : null,
            // ‏‏وحملاتُ واتساب — لمتجرٍ فتحتها له المنصّة وحده
            'campaigns' => WhatsAppCampaigns::available($business),
            // ‏‏«قبل حملتك الأولى» — لمتجرٍ فُتحت له الحملات، وكلُّ سؤالٍ بمتجره
            'first_campaign' => WhatsAppCampaigns::available($business) ? [
                'connected' => $own !== null && WhatsAppLink::state($own) === WhatsAppLink::CONNECTED,
                'awaiting_billing' => $own !== null && WhatsAppLink::state($own) === WhatsAppLink::BILLING_UNPROVEN,
                'template' => WhatsAppCampaignTemplate::where('business_id', $business->id)->where('status', WhatsAppCampaignTemplate::APPROVED)->exists(),
                'customers' => Customer::where('business_id', $business->id)->whereNotNull('phone')->where('phone', '!=', '')->exists(),
            ] : null,
            // والنصُّ العامّ باسم هذا المتجر — يُردّ به ما لم يُكتب نصّ
            'auto_reply_defaults' => $ownAllowed ? [
                'ar' => WhatsAppAutoReply::defaultText($business->id, 'ar'),
                'en' => WhatsAppAutoReply::defaultText($business->id, 'en'),
            ] : null,
            'branches' => $ownAllowed
                ? Branch::where('business_id', $business->id)->orderBy('name')->get(['id', 'name'])->all()
                : [],

            /* والطلباتُ الآليّة: لمن أذنت له المنصّة وحده — مفتاحُها وشروطُها كلٌّ بحاله */
            'guided_orders' => WhatsAppOrders::view($business),

            /* ومن يملك الربط: صاحبُ الحساب أو مديره — والشاشةُ تقوله ولا تُخفي الزرّ بلا سبب */
            'may_manage' => (bool) auth()->user()?->isAdmin(),
            // الحصّة تُعرض للمشترك وحده — رقمه الخاص لا حدَّ عليه منّا
            'usage' => $mode === WhatsAppMode::ABAAD_SHARED ? WhatsAppQuota::snapshot($business) : null,
            /*
             * وعرضُ الحزمة مع الحصّة: من نفدت حصّتُه يقرأ ثمنَ ما بعدها في
             * الموضع نفسِه. ولو كان في شاشةٍ أخرى لَما وصلها إلّا من بحث.
             */
            'pack' => $mode === WhatsAppMode::ABAAD_SHARED ? WhatsAppPacks::view($business) : null,
            'events' => array_map(
                fn ($e) => ['key' => $e, 'setting' => WhatsAppEvent::SETTING_KEYS[$e], 'label' => WhatsAppEvent::label($e)],
                WhatsAppEvent::eventsForBusiness((int) $business->id),
            ),
        ];
    }

    /**
     * سجلُّ رسائل المحلّ — الجدولُ الذي لم تكن تفتحه شاشة.
     *
     * ═══ ولمَ هو شاشةٌ لا سطرٌ في شاشةِ الربط ═══
     *
     * شاشةُ الربط تُفتح مرّةً ثمّ لا تُفتح، وهذا يُفتح يومَ يسأل زبونٌ «لم
     * تصلني رسالة». وجمعُهما يعني أن يمرّ من يبحث عن رسالةٍ واحدة على رمز
     * تفعيلٍ من ميتا لا شأن له به.
     *
     * ومعرّفُ المتجر من الجلسة لا من الطلب: لو قُرئ ممّا يصل لَقرأ تاجرٌ
     * دفترَ متجرٍ آخر بتبديل رقمٍ في العنوان — وفيه أرقامُ زبائنه.
     */
    public function log(Request $request): Response
    {
        $business = $this->business();

        /*
         * والمرشِّحُ يُقاس بقائمة الحِزَم لا يُصدَّق كما وصل.
         *
         * `?filter=<script>` لا يصل إلى استعلام، و`?filter=nonsense` لا
         * يُرجع صفحةً فارغةً تُقرأ «لا رسائل لك» — يُعاد إلى «الكلّ».
         */
        $filter = (string) $request->query('filter', 'all');

        if (! array_key_exists($filter, WhatsAppStatus::BUCKETS)) {
            $filter = 'all';
        }

        // ومرشِّحُ الرقم كذلك — من قائمته وحدها
        $source = (string) $request->query('source', 'all');

        if (! array_key_exists($source, WhatsAppLog::SOURCES)) {
            $source = 'all';
        }

        // ومرشِّحُ النوع: الإشعاراتُ أو ردودُ الموظّفين أو كلاهما
        $kind = (string) $request->query('kind', 'all');

        if (! in_array($kind, WhatsAppLog::KINDS, true)) {
            $kind = 'all';
        }

        /* و`%` تُنزع من نصّ البحث: من كتبها وحدها رأى كلَّ شيءٍ — انظر `Search::term` */
        $q = Search::term($request);

        // ومن يرى صندوقَ المحادثات يفتح من الصفّ محادثةَ زبونه — والصندوقُ يحرس نفسَه ثانيةً
        $opens = WhatsAppInbox::canView($request->user());

        $page = WhatsAppLog::page($business->id, $filter === 'all' ? null : $filter, $q, $source === 'all' ? null : $source, $opens, $kind === 'all' ? null : $kind);

        return Inertia::render('Admin/Marketing/WhatsappLog', [
            /* حالُ الربط أوّلًا: دفترٌ فارغٌ لمن لم يربط ليس عطبًا، وقولُه يمنع البحث عن عطب */
            'readiness' => WhatsAppFeature::readiness($business),
            'home' => WhatsAppBusinessApp::home($business),
            /* وربطٌ انقطع لا يُخفي ما خرج قبله — البابُ لمن لا دفترَ له أصلًا */
            'hasHistory' => WhatsAppLog::hasHistory($business->id),
            'rows' => $page->items(),
            'pagination' => Pagination::meta($page),
            'summary' => WhatsAppLog::summary($business->id),
            'summaryDays' => WhatsAppLog::SUMMARY_DAYS,
            'buckets' => WhatsAppLog::filters(),
            'sources' => WhatsAppLog::sources(),
            'kinds' => WhatsAppLog::kinds(),
            'params' => ['filter' => $filter, 'source' => $source, 'kind' => $kind, 'q' => $q],
        ]);
    }

    /**
     * تبديل الرقم الذي يُرسل منه.
     *
     * ولا يُقبل «رقم المتجر» بلا إذنٍ ولا بلا وصلةٍ صالحة: الوضع الذي لا
     * يُرسل منه شيء أسوأ من الوضع المشترك — التاجر يظنّ رسائله تخرج وهي
     * تقف، ولا شيء في الشاشة يقول ذلك.
     */
    public function mode(Request $request)
    {
        $business = $this->business();

        $data = $request->validate([
            'mode' => ['required', Rule::in(WhatsAppMode::ALL)],
        ]);

        /*
         * ومن أُغلق عنه رقمُ أبعاد لا يفتحه بطلبٍ يكتبه بيده.
         *
         * الزرُّ لا يظهر له، والبابُ يُغلق هنا لا في الشاشة: من يعرف العنوان
         * يُرسل `abaad_shared` بلا زرّ.
         */
        if ($data['mode'] === WhatsAppMode::ABAAD_SHARED && ! WhatsAppFeature::canUseShared($business)) {
            return back()->withErrors(['mode' => __('الإرسال عبر رقم أبعاد غير متاحٍ لحسابك — اربط رقم متجرك.')]);
        }

        if ($data['mode'] === WhatsAppMode::BUSINESS_OWN) {
            if (! WhatsAppFeature::canUseOwnNumber($business)) {
                return back()->withErrors(['mode' => __('ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.')]);
            }

            $own = WhatsAppConnections::forBusiness($business->id);

            if (! $own || ! $own->isConnected()) {
                return back()->withErrors(['mode' => __('اربط رقم متجرك أولًا — لا وصلة صالحة بعد.')]);
            }

            // ‏‏ورقمٌ لم تثبت جهةُ رسومه لا يُختار — ويُقال ما بقي
            if (($stop = WhatsAppBillingLock::stop($own)) !== null) {
                return back()->withErrors(['mode' => WhatsAppBillingLock::says($stop)['text']]);
            }

            if (! $own->isUsable()) {
                return back()->withErrors(['mode' => __('اربط رقم متجرك أولًا — لا وصلة صالحة بعد.')]);
            }

            // ولا يُحوَّل قبل أن تثبت جاهزيّتُه آليًّا، أو يُراجَع دليلُ الفوترة ويُعرف حسابُ الرسائل — ويبقى إرسالُه كما هو
            if (! WhatsAppSender::mayOwn($own)) {
                return back()->withErrors(['mode' => WhatsAppSender::checking((int) $business->id)
                    ? __('رقمك قيد التحقّق — يصير رقم إرسال متجرك تلقائيًّا حين تكتمل مراحله، ويبقى إرسالك كما هو حتى ذلك.')
                    : __('لا يُحوَّل الإرسال إلى رقم متجرك قبل أن يُراجَع دليل فوترته ويُعرف حساب رسائله — ويبقى إرسالك كما هو حتى ذلك.')]);
            }
        }

        $from = $business->whatsapp_mode;
        $business->update(['whatsapp_mode' => $data['mode']]);
        // ‏‏وما اختاره بيده لا يُبدَّل عليه آليًّا
        WhatsAppSender::chosen((int) $business->id, $data['mode']);

        Activity::log('settings', 'واتساب — بدّل وضع الإرسال: '
            .WhatsAppMode::label($from).' ← '.WhatsAppMode::label($data['mode']));

        return back()->with('toast', ['msg' => __('حُفظ وضع الإرسال'), 'type' => 'success']);
    }

    /**
     * يطلب التاجر حزمةَ رسائلَ إضافيّة — ولا يشحن رصيدَه بنفسه.
     *
     * ═══ ولمَ طلبٌ لا شراء ═══
     *
     * لا بوّابةَ دفعٍ في المستودع. فزرٌّ مكتوبٌ عليه «اشترِ الآن» يأخذ
     * ضغطةً ولا يأخذ مالًا، ثمّ يقف التاجر أمام رصيدٍ لم يزد. والطلبُ يقول
     * ما يقع فعلًا: تصل الفاتورة، ويُحوِّل، فيُضاف الرصيد.
     *
     * والحارسان: صاحبُ الحساب أو مديره وحدَهما — هذا مالٌ يُلتزَم به؛ ومن
     * على رقمه الخاصّ لا يُباع له ما لا يستعمله.
     */
    public function requestPack()
    {
        $business = $this->business();

        if (! auth()->user()?->isAdmin()) {
            return back()->withErrors(['pack' => __('طلب الرسائل الإضافيّة لصاحب الحساب أو مديره.')]);
        }

        if (WhatsAppFeature::effectiveMode($business) !== WhatsAppMode::ABAAD_SHARED) {
            return back()->withErrors(['pack' => __('متجرك يُرسل من رقمه الخاص — رسائلُه على حسابه، ولا حصّة تُشترى.')]);
        }

        $result = WhatsAppPacks::request($business, auth()->user()?->name);

        return back()->with('toast', [
            'msg' => $result['created']
                ? __('وصلنا طلبُك — تصلك فاتورة :n رسالة، ويُضاف الرصيد فور تسجيل السداد.', [
                    'n' => $result['pack']->messages,
                ])
                : __('لك طلبٌ قائمٌ لم يُحسم بعد — لا نُصدر له فاتورةً ثانية.'),
            'type' => $result['created'] ? 'success' : 'warning',
        ]);
    }

    /**
     * ربط رقم المحلّ.
     *
     * ولا يُقرأ معرّف المتجر ممّا يصل: يُقرأ من الجلسة. ولو قُبل من الطلب
     * لَاستطاع تاجرٌ أن يربط رقمًا لمتجر غيره — أو يسحب رقم غيره إلى نفسه.
     */
    public function connect(Request $request)
    {
        $business = $this->business();

        if (! WhatsAppFeature::apiPurchased($business)) {
            return back()->withErrors(['access_token' => __('ربط رقم المتجر ميزة غير مفعّلة لحسابك — راجع أبعاد.')]);
        }

        /*
         * ═══ والتاجرُ يربط بتطبيقه هو — الطريقُ الافتراضيّ (`WhatsAppOwnApp`) ═══
         *
         * تطبيقُه وحسابُه ورقمُه ورمزُه ووسيلةُ دفعه عند ميتا. ولا يُقبل هنا رمزٌ من
         * تطبيق أبعاد. وهو تفويضٌ باسم النشاط يُرسل برقمه ويقرأ رسائل زبائنه —
         * فلصاحب الحساب وحده، كالتسجيل المدمج.
         */
        if (WhatsAppOwnApp::onOwnApp((int) $business->id)) {
            if (! Permissions::isOwner($request->user())) {
                return back()->withErrors(['app_id' => __('ربط واتساب لصاحب الحساب وحده.')]);
            }

            $data = $request->validate([
                'app_id' => ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
                'app_secret' => ['nullable', 'string', 'min:16', 'max:200'],
                'waba_id' => ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
                'phone_number_id' => ['required', 'string', 'regex:/^[0-9]{5,25}$/'],
                'access_token' => ['nullable', 'string', 'min:20', 'max:1000'],
                // والتاجرُ يُقرّ أنّ رسوم ميتا ووسيلةَ دفعها عليه — لا على أبعاد
                'billing_ack' => ['accepted'],
            ]);

            $result = WhatsAppOwnApp::link($business, $request->user(), $data);

            if (! $result['ok']) {
                return back()->withErrors([(string) $result['field'] => $result['message']]);
            }

            return back()->with('toast', ['msg' => $result['message'], 'type' => $result['pending'] ? 'info' : 'success']);
        }

        $data = $request->validate([
            'phone_number_id' => ['required', 'string', 'max:100'],
            'waba_id' => ['nullable', 'string', 'max:100'],
            'display_phone_number' => ['nullable', 'string', 'max:32'],
            'access_token' => ['required', 'string', 'min:20', 'max:1000'],
        ]);

        // ‏‏صفُّ API أو صفُّ هذا الرقم نفسِه — لا الافتراضيّ: لصقُ رقم API كان يكتب فوق وصلة «واتساب بزنس» فيمحوها
        $existing = WhatsAppConnections::forLinking((int) $business->id, WhatsAppConnection::KIND_API, (string) $data['phone_number_id']);
        $token = (string) $data['access_token'];

        /*
         * ═══ الرمزُ الملصوق يُفحص كما يُفحص رمزُ التسجيل المدمج ═══
         *
         * هذا البابُ قبل يومًا رمزًا لصقه متجرٌ من تطبيقه هو عند ميتا: رقمٌ
         * يُرسل ولا يصلنا منه شيء، لأنّ ميتا تُشرك في الإشعارات **التطبيقَ
         * الذي أصدر الرمز**. فلا يُقبل رمزٌ إلّا من تطبيق
         * أبعاد بصلاحياته ولحسابٍ مُنحه، والرقمُ من أرقام ذلك الحساب — وكلُّ
         * ذلك قبل أن يُكتب حرفٌ، فالوصلةُ القائمة لا تُمسّ إن رُدّ.
         */
        $check = WhatsAppLinkCheck::token($token, $data['waba_id'] ?? null);

        if (! $check['ok']) {
            WhatsAppLinkCheck::log('manual_link_refused', $business->id, $check['meta'] + ['code' => $check['problem']]);
            $field = $check['problem'] === WhatsAppLinkCheck::WABA_NOT_GRANTED ? 'waba_id' : 'access_token';

            return back()->withErrors([$field => (string) $check['message']]);
        }

        $number = WhatsAppLinkCheck::number((string) $check['waba'], $token, (string) $data['phone_number_id'], $existing?->id);

        if (! $number['ok']) {
            WhatsAppLinkCheck::log('manual_link_refused', $business->id, $number['meta'] + ['code' => $number['problem']]);

            return back()->withErrors(['phone_number_id' => (string) $number['message']]);
        }

        // والتعايشُ لا يُربط من هنا: يُختار صراحةً في التسجيل المدمج وحده — ورقمٌ لم يُعرف نوعُه لا يُربط
        $kind = WhatsAppLinkCheck::numberType((array) $number['number'], $token, false);

        if ($kind['problem']) {
            WhatsAppLinkCheck::log('manual_link_refused', $business->id, ['code' => $kind['problem'], 'message' => null]);

            return back()->withErrors(['phone_number_id' => WhatsAppLinkCheck::say($kind['problem'])]);
        }

        // ‏‏ولا يحلّ حسابٌ لم تثبت جهةُ رسومه محلَّ رقمٍ يُرسل اليوم — كالربط بضغطة
        if ($why = WhatsAppOnboarding::wouldSilence($business, $existing, (string) $check['waba'], (string) $data['phone_number_id'])) {
            WhatsAppLinkCheck::log('manual_link_refused', $business->id, ['code' => WhatsAppBillingLock::UNPROVEN, 'message' => null]);

            return back()->withErrors(['phone_number_id' => $why]);
        }

        $hook = WhatsAppLinkCheck::subscribe((string) $check['waba'], $token);

        // ولا يُحفظ على اشتراكٍ لم يُقرأ، ولا تُستبدل وصلةٌ تُرسل بوصلةٍ لم يثبت اشتراكُها
        if ($refusal = WhatsAppLinkCheck::subscriptionRefusal($hook, $existing)) {
            WhatsAppLinkCheck::log('manual_link_refused', $business->id, $hook['meta'] + ['code' => $refusal]);

            return back()->withErrors(['access_token' => WhatsAppLinkCheck::say($refusal)]);
        }

        $attributes = [
            'owner_type' => WhatsAppMode::OWNER_BUSINESS,
            'business_id' => $business->id,
            'provider' => 'meta_cloud',
            'waba_id' => $check['waba'],
            'phone_number_id' => $data['phone_number_id'],
            'display_phone_number' => $data['display_phone_number'] ?? ($number['number']['display_phone_number'] ?? null),
            'coexistence' => false,
            'access_token' => $token,
            'token_expires_at' => $check['expires_at'],
            'status' => WhatsAppConnection::ACTIVE,
            'connected_at' => now(),
            'connected_by_user_id' => $request->user()->id,
            'disconnected_at' => null,
            'last_error_code' => null,
            'last_error_message' => null,
            'last_error_at' => null,
            // ‏‏ومقفلٌ حتى تثبت جهةُ رسومه (`WhatsAppBillingLock`)
            'billing_exempt' => WhatsAppBillingLock::staysExempt($existing, (string) $check['waba'], (string) $data['phone_number_id']),
        ] + WhatsAppLinkCheck::stamp($check['app_id'], $hook['state'], WhatsAppLinkCheck::routing((string) $data['phone_number_id'], $token)['state'])
          + ($existing && $existing->phone_number_id !== $data['phone_number_id'] ? WhatsAppLinkHealth::UNHEARD : [])
          // ‏‏ومن فصل تطبيقه يُنزع من صفّه ما يخصّ تطبيقه — فلا تصير الوصلةُ نصفين
          + WhatsAppOwnApp::leave($existing);

        $connection = $existing ? tap($existing)->update($attributes) : WhatsAppConnection::create($attributes);

        // قوالب المحلّ تُهيَّأ بأسمائها الافتراضية — تُصحَّح إن اعتُمدت بأسماءٍ أخرى
        WhatsAppTemplates::seedBusinessDefaults($business->id);

        Activity::log('settings', 'واتساب — ربط رقم المتجر ('.($attributes['display_phone_number'] ?? $data['phone_number_id']).')');

        WhatsAppBillingLock::linked($connection->refresh());
        // ‏‏ويُعتمد رقمَ إرسالٍ حين تثبت جاهزيّتُه — كالربط بضغطة
        WhatsAppSender::linked($connection, WhatsAppSender::VIA_MANUAL, $request->user());

        return back()->with('toast', [
            'msg' => WhatsAppOnboarding::withSender($business, WhatsAppOnboarding::linkedMessage($hook['state'])),
            'type' => $hook['state'] === WhatsAppLinkCheck::SUBSCRIBED ? 'success' : 'warning',
        ]);
    }

    /**
     * فصل رقم المحلّ — والعودة إلى الرقم المشترك صراحةً لا بصمت.
     *
     * الوصلة تُعطَّل ولا تُحذف: إعادة الربط لاحقًا لا تُفقد التاريخ، والإشعار
     * المتأخّر من ميتا يجد رقمَه معروفًا.
     */
    public function disconnect(Request $request)
    {
        $business = $this->business();
        $kind = $request->input('kind');
        // ‏‏رقمٌ بعينه يُفصل إن طُلب نوعُه؛ وبلا نوعٍ الافتراضيُّ كما كان
        $connection = WhatsAppConnections::forKindOrDefault($business->id, is_string($kind) ? $kind : null);

        if ($connection) {
            $connection->update([
                'status' => WhatsAppConnection::INACTIVE,
                'disconnected_at' => now(),
            ]);
        }

        /*
         * والفصلُ لا يُرجعه إلى رقم أبعاد — يبقى على رقمه غيرَ مربوط.
         *
         * كان يُبدَّل إلى `abaad_shared` هنا، فتخرج رسائلُ زبائنه بعد الفصل من
         * رقمٍ لم يختره، ويردّ الزبونُ على رقمٍ لا يعرفه المحلّ. فصار الرقمُ
         * المشترك اختيارًا يُضغط (`mode`) لا نتيجةً لفصل.
         *
         * والفصلُ محلّيٌّ كما كان: لا `deregister` ولا حذفَ عند ميتا — الرقمُ
         * وحسابُ الأعمال يبقيان ملكَ صاحبهما، ويُربطان من جديد متى شاء.
         *
         * ولمحلٍّ برقمين: فصلُ أحدهما لا «يفكّ» المحلَّ كلَّه — الإغلاقُ لا يقع ما دام الآخر مربوطًا.
         */
        $otherLinked = WhatsAppConnections::allForBusiness($business->id)->contains(fn (WhatsAppConnection $c) => $c->isConnected());

        if (! $otherLinked) {
            WhatsAppSender::unlinked((int) $business->id);
        }

        Activity::log('settings', 'واتساب — فصل رقم المتجر'.($connection ? ' ('.$connection->kind().')' : ''));

        return back()->with('toast', ['msg' => $otherLinked
            ? __('فُصل هذا الرقم — ويعمل رقمك الآخر كما هو.')
            : __('فُصل رقم المتجر — لا تخرج رسائل واتساب حتى تربطه من جديد أو تختار رقم أبعاد.'), 'type' => 'success']);
    }

    /**
     * من أيّ رقمٍ تخرج الإشعارات وتخرج الحملات — حين يكون للمحلّ رقمان.
     *
     * يُقبل نوعٌ له وصلةٌ غيرُ مفصولة وحدها؛ وفارغٌ يعيد الافتراضيّ. ولا يُقبل اختيارٌ لرقمٍ لا وصلةَ له:
     * تاجرٌ يظنّ رسائله تخرج من رقمٍ ولا وصلة.
     */
    public function numbers(Request $request)
    {
        $business = $this->business();

        $data = $request->validate([
            'notifications' => ['nullable', Rule::in(WhatsAppNumberChoice::KINDS)],
            'campaigns' => ['nullable', Rule::in(WhatsAppNumberChoice::KINDS)],
        ]);

        foreach (WhatsAppNumberChoice::PURPOSES as $purpose) {
            if (! array_key_exists($purpose, $data)) {
                continue;
            }

            $kind = $data[$purpose];

            if ($kind !== null) {
                $c = WhatsAppConnections::forBusinessKind($business->id, $kind);

                if ($c === null || $c->status === WhatsAppConnection::INACTIVE) {
                    return back()->withErrors([$purpose => __('اربط هذا الرقم أولًا — لا وصلة له الآن.')]);
                }
            }

            WhatsAppNumberChoice::set($business->id, $purpose, $kind);
        }

        Activity::log('settings', 'واتساب — اختيار رقم الإشعارات والحملات');

        return back()->with('toast', ['msg' => __('حُفظ اختيارك.'), 'type' => 'success']);
    }
}
