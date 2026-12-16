<?php

namespace App\Http\Controllers\WhatsApp;

use App\Http\Controllers\Controller;
use App\Models\CrmMessage;
use App\Models\WhatsAppConnection;
use App\Models\WhatsAppMessage;
use App\Support\CrmWhatsApp;
use App\Support\MetaWhatsAppClient;
use App\Support\Platform\InvoiceSends;
use App\Support\Signup\SignupQuoteWhatsApp;
use App\Support\SupportWhatsApp;
use App\Support\WhatsAppAutoReply;
use App\Support\WhatsAppBillingLock;
use App\Support\WhatsAppCampaigns;
use App\Support\WhatsAppCampaignTemplates;
use App\Support\WhatsAppCoexistence;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppOptOuts;
use App\Support\WhatsAppOwnApp;
use App\Support\WhatsAppPrices;
use App\Support\WhatsAppSender;
use App\Support\WhatsAppStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * إشعارات ميتا — بابٌ مفتوح على الإنترنت، فلا يُوثق بحرفٍ ممّا يصله.
 *
 * ولا يُقرأ منه معرّف متجرٍ ولا معرّف طلب: من يعرف عنوان هذا الباب يستطيع
 * أن يُرسل إليه ما شاء. فالمتجر يُستنتج من `phone_number_id` — وهو ما ربطناه
 * نحن وسجّلناه عندنا — والرسالةُ من `provider_message_id` الذي أعادته ميتا
 * لنا عند الإرسال.
 *
 * ---------------------------------------------------------------------
 *
 * وحال الرسالة ليست حال الطلب.
 *
 * `delivered` هنا تعني أنّ الرسالة وصلت إلى جهاز. و«تم التسليم» في الطلب
 * تعني أنّ الورد وصل إلى يد. ولو كتب هذا الباب في `orders` حرفًا لَأقفل
 * إشعارٌ من ميتا طلبًا لم يخرج أحدٌ لتسليمه — وهو ما لا يُكتشف إلا حين يتّصل
 * الزبون سائلًا أين وردُه.
 *
 * فلا سطر في هذا الملفّ يكتب في `orders`.
 */
class WebhookController extends Controller
{
    /** ‏‏حقلُ إشعار Meta بحال قالب */
    private const TEMPLATE_STATUS = 'message_template_status_update';

    /**
     * تسجيل العنوان عند ميتا — تُنادي مرّةً بكلمةٍ اتفقنا عليها فتُردّ إليها.
     *
     * والكلمة من ملفّ الخادم؛ وغيابها يعني الرفض لا القبول: بابٌ يُسجَّل بلا
     * كلمةٍ يستطيع أيّ أحدٍ أن يوجّه إشعاراته إليه.
     */
    public function verify(Request $request)
    {
        $token = (string) config('whatsapp.verify_token');

        if ($token === ''
            || $request->query('hub_mode') !== 'subscribe'
            || ! hash_equals($token, (string) $request->query('hub_verify_token'))) {
            return response('', 403);
        }

        return response((string) $request->query('hub_challenge'), 200)
            ->header('Content-Type', 'text/plain');
    }

    public function handle(Request $request)
    {
        if (! MetaWhatsAppClient::verifySignature(
            $request->header('X-Hub-Signature-256'),
            $request->getContent(),
        )) {
            return response()->json(['ok' => false], 403);
        }

        foreach ((array) $request->input('entry', []) as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                $field = (string) ($change['field'] ?? 'messages');

                /*
                 * ‏‏وانفصالُ رقمٍ في تطبيق واتساب للأعمال عن أبعاد — على حساب واتساب (`entry.id`)
                 * بلا رقم، فلا يمرّ بالباب الذي يعرف الوصلةَ برقمها (`WhatsAppCoexistence::account`).
                 */
                if ($field === WhatsAppCoexistence::ACCOUNT_UPDATE) {
                    WhatsAppCoexistence::account((string) ($entry['id'] ?? ''), (array) ($change['value'] ?? []));
                    // ‏‏ومالكٌ تبدّل أو شريكٌ أُضيف يوقف حتى تُراجَع جهةُ الرسوم
                    WhatsAppBillingLock::accountUpdate((string) ($change['value']['waba_info']['waba_id'] ?? $entry['id'] ?? ''), (array) ($change['value'] ?? []));
                    // ‏‏وحسابٌ تبدّل حالُه عند Meta (حُذف، قُيّد، سُحب تطبيقُنا) لا ينتظر فحصَ الساعة
                    WhatsAppSender::accountChanged((string) ($change['value']['waba_info']['waba_id'] ?? $entry['id'] ?? ''));

                    continue;
                }

                // ‏‏وحالُ قالبِ عرضٍ عند Meta — على حساب الأعمال أيضًا (`WhatsAppCampaignTemplates`)
                if ($field === self::TEMPLATE_STATUS) {
                    WhatsAppCampaignTemplates::statusChanged((string) ($entry['id'] ?? ''), (array) ($change['value'] ?? []));
                    // ‏‏وقالبُ إشعارٍ اعتُمد قد يُكمل ما ينتظره رقمُ متجر
                    WhatsAppSender::accountChanged((string) ($entry['id'] ?? ''));

                    continue;
                }

                $this->applyChange((array) ($change['value'] ?? []), null, $field);
            }
        }

        /*
         * تُردّ ٢٠٠ دائمًا بعد التوقيع.
         *
         * ميتا تُعيد ما لا يُقبَل، وتُوقف الإشعارات عن عنوانٍ يُكثر الخطأ.
         * وحمولةٌ لا نفهمها ليست عطلًا عندهم — فتُتجاهل بهدوء.
         */
        return response()->json(['ok' => true]);
    }

    /*
     * ═══ وإشعاراتُ تطبيق التاجر — على عنوان وصلته وحدها ═══
     *
     * ميتا توقّع إشعاراتِ كلِّ تطبيقٍ بسرّه. فلكلّ وصلةٍ بتطبيق التاجر عنوانُها
     * (`/webhooks/whatsapp/m/{key}`) ورمزُ تحقّقها وسرُّ تطبيقها، ولا يُقبل على
     * عنوانها إلّا ما وقّعه تطبيقُها ولرقمها هي (`WhatsAppOwnApp`).
     *
     * ومفتاحٌ لا نعرفه 404 — لا يُقال أيُّ المفاتيح موجود.
     */
    public function verifyOwn(Request $request, string $key)
    {
        $connection = $this->ownConnection($key);
        $token = (string) ($connection?->webhook_verify_token ?? '');

        if ($connection === null || $token === ''
            || $request->query('hub_mode') !== 'subscribe'
            || ! hash_equals($token, (string) $request->query('hub_verify_token'))) {
            return response('', $connection === null ? 404 : 403);
        }

        // وطابقت ميتا الرمزَ على عنواننا — أوّلُ دليلٍ أنّ التاجر ضبط تطبيقه
        $connection->forceFill(['webhook_verified_at' => now()])->save();

        return response((string) $request->query('hub_challenge'), 200)
            ->header('Content-Type', 'text/plain');
    }

    public function handleOwn(Request $request, string $key)
    {
        $connection = $this->ownConnection($key);

        if ($connection === null) {
            return response()->json(['ok' => false], 404);
        }

        if (blank($connection->app_secret) || ! MetaWhatsAppClient::verifySignature(
            $request->header('X-Hub-Signature-256'),
            $request->getContent(),
            (string) $connection->app_secret,
        )) {
            return response()->json(['ok' => false], 403);
        }

        foreach ((array) $request->input('entry', []) as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                if (($change['field'] ?? null) === self::TEMPLATE_STATUS) {
                    WhatsAppCampaignTemplates::statusChanged((string) ($entry['id'] ?? ''), (array) ($change['value'] ?? []), $connection);

                    continue;
                }

                $this->applyChange((array) ($change['value'] ?? []), $connection, (string) ($change['field'] ?? 'messages'));
            }
        }

        return response()->json(['ok' => true]);
    }

    private function ownConnection(string $key): ?WhatsAppConnection
    {
        if (strlen($key) < 32 || strlen($key) > 64) {
            return null;
        }

        return WhatsAppConnection::where('webhook_key', $key)->where('link_type', WhatsAppOwnApp::TYPE)->first();
    }

    /**
     * @param  WhatsAppConnection|null  $pinned  وصلةُ عنوانٍ خاصّ — لا يُكتب منها إلّا لرقمها
     */
    private function applyChange(array $value, ?WhatsAppConnection $pinned = null, string $field = 'messages'): void
    {
        // الرقم الذي وصله الإشعار — به وحده تُعرف الوصلة
        $phoneNumberId = $value['metadata']['phone_number_id'] ?? null;

        if (blank($phoneNumberId)) {
            return;
        }

        /*
         * وعلى عنوان وصلةٍ بعينها: رقمٌ غيرُ رقمها لا يُكتب منه شيء — ولو وقّعه
         * تطبيقُها، فالتطبيقُ قد يخدم أرقامًا لا شأن لهذا المتجر بها.
         *
         * وعلى العنوان العامّ: وصلةُ تطبيق التاجر لا تُعالَج هنا — بابُها عنوانُها.
         */
        if ($pinned !== null) {
            if ((string) $pinned->phone_number_id !== (string) $phoneNumberId) {
                Log::warning('whatsapp.own_webhook_foreign_number', ['connection' => $pinned->id]);

                return;
            }

            $connection = $pinned;
        } else {
            $connection = WhatsAppConnection::where('phone_number_id', $phoneNumberId)->first();

            if (WhatsAppOwnApp::is($connection)) {
                return;
            }
        }

        /*
         * رقمٌ لا نعرفه: إشعارٌ ليس لنا، أو وصلةٌ حُذفت — لا يُكتب منه شيء.
         *
         * لكنّه يُقيَّد: موقَّعٌ بسرّ تطبيقنا، فحسابُه مشتركٌ في تطبيقنا ورقمُه
         * ليس على وصلةٍ عندنا — وهذا بعينه ما يُسأل عنه حين يقول متجرٌ «لا
         * يصلني شيء». ومرّةً في الساعة لكلّ رقم، بالأعداد لا بالنصوص.
         */
        if (! $connection) {
            if (Cache::add('whatsapp.webhook_unmatched.'.$phoneNumberId, 1, now()->addHour())) {
                Log::warning('whatsapp.webhook_unmatched', [
                    'phone_number_id' => mb_substr((string) $phoneNumberId, 0, 40),
                    'messages' => count((array) ($value['messages'] ?? [])),
                    'statuses' => count((array) ($value['statuses'] ?? [])),
                ]);
            }

            return;
        }

        /*
         * وآخرُ إشعارٍ يُختم على الوصلة — بعد التوقيع لا قبله.
         *
         * ═══ ولمَ يُكتب هذا أصلًا ═══
         *
         * انقطاعُ الإشعارات لا يُصدر خطأً: لا شيء يفشل، ولا سطرَ في سجلّ —
         * تصمت حالاتُ التسليم وحدها. فيقرأ التاجر «أُرسلت» على كلّ رسالةٍ
         * أبدًا ولا يعلم أنّ الاشتراك سقط. وختمُ الزمن هذا هو الجوابُ
         * الوحيد على سؤال «متى آخرُ ما وصلنا منه؟».
         *
         * و`forceFill`+`save` على أعمدة الختم وحدها: لا مُراقِبَ ولا حدثَ يُطلق،
         * وهذا بابٌ يُنادى آلافَ المرّات في اليوم.
         *
         * ═══ وحالةُ التسليم ليست رسالةَ زبون ═══
         *
         * أكثرُ ما يصل «وصلت» و«قُرئت» لما أرسله المتجر — وتلك لا تقول إنّ
         * ما يكتبه زبونٌ من نفسه يصل. فلكلٍّ ختمُه: `last_status_at` لحالات
         * التسليم، و`last_inbound_at` لرسالةٍ كتبها زبونٌ **وصلت** هذه الوصلة.
         *
         * والوصولُ ليس الحفظ: ما حُفظ في الصندوق يختمه `WhatsAppInbox::receiveOwn`
         * وحده (`last_inbound_saved_at`)، وما رُدّ يكتب سببه — فلا يُقال «استُقبلت»
         * عن رسالةٍ وصلت ورُدّت (`WhatsAppLinkHealth`).
         */
        /*
         * ‏‏وما ليس رسائلَ ولا حالاتِ تسليم لا يمرّ بالباب أدناه.
         *
         * إشعاراتُ رقمٍ بقي في تطبيق واتساب للأعمال (ما أرسله التاجرُ من هاتفه، ومحادثاتُه
         * السابقة، وجهاتُ اتّصاله) لها بابُها (`WhatsAppCoexistence`). ودفعةُ وسائط التاريخ تحمل
         * `messages` — فلو مرّت هنا لَقُرئت رسائلَ زبائنَ جديدة يُردّ عليها آليًّا.
         */
        if ($field !== 'messages') {
            $connection->forceFill(['last_webhook_at' => now()])->save();

            match ($field) {
                WhatsAppCoexistence::ECHOES => WhatsAppCoexistence::echoes($connection, $value),
                WhatsAppCoexistence::HISTORY => WhatsAppCoexistence::history($connection, $value),
                WhatsAppCoexistence::CONTACTS => WhatsAppCoexistence::contacts($connection, $value),
                // ‏‏ومن أوقف العروضَ من إعدادات واتساب عنده أو أعادها
                'user_preferences' => WhatsAppOptOuts::preferences($connection, $value),
                default => null,
            };

            return;
        }

        $customerWrote = collect((array) ($value['messages'] ?? []))->contains(fn ($m) => filled($m['from'] ?? null));

        $connection->forceFill(array_filter([
            'last_webhook_at' => now(),
            'last_status_at' => ! empty($value['statuses']) ? now() : null,
            'last_inbound_at' => $customerWrote ? now() : null,
        ]))->save();

        foreach ((array) ($value['statuses'] ?? []) as $status) {
            $status = (array) $status;
            $this->applyStatus($connection, $status);
            // ‏‏وحالةُ وثيقة طلب التسجيل المرسَلة من رقم المبيعات — تُرفع ولا تُنزَل
            SignupQuoteWhatsApp::applyStatus($status);
            // ‏‏وكذلك ما أرسله المديرُ من فاتورةٍ بعينها
            InvoiceSends::applyStatus($status);
            // ‏‏وما تقوله Meta عن احتساب الرسالة يُحفظ كما قيل، وفشلٌ بسبب الدفع يوقف ما بعده من هذا الرقم
            WhatsAppPrices::record($connection, $status);

            if (($status['status'] ?? null) === 'failed') {
                WhatsAppBillingLock::observe($connection, (string) (((array) ($status['errors'][0] ?? []))['code'] ?? ''));
            }
        }

        /*
         * والرسائل الواردة: لا تُقرأ إلّا على خطّ دعمٍ أُذن له، ولا يُخزَّن
         * منها إلّا ما جاء من رقمٍ يُطابق مستخدمًا واحدًا له متجر.
         *
         * الرقمُ مشترك، فأكثرُ ما يصله ردودُ زبائنَ على إشعاراتِ طلباتهم:
         * «وصل؟»، «غيّر العنوان». وتلك رسائلُ زبونٍ لمحلِّه لا رسائلُ تاجرٍ
         * لأبعاد، وخزنُها هنا يعني أنّ من يفتح لوحةَ المنصّة يقرؤها.
         *
         * والقرارُ كلُّه في `SupportWhatsApp::receive` — بابٌ واحد يُغلق،
         * وشرطٌ مكرَّرٌ في موضعين يُخفَّف في أحدهما يومًا.
         */
        foreach ((array) ($value['messages'] ?? []) as $message) {
            /*
             * والوجهةُ تُقرأ من **غرض الوصلة** لا من محتوى الرسالة.
             *
             * ═══ ولمَ هذا هو الفاصل ═══
             *
             * الرقمان يخدمان نطاقين لا يلتقيان: رقمُ الإشعارات يُرسل نيابةً
             * عن المحلّات فيردّ عليه زبائنُهم — ولا يُخزَّن من وارده إلّا ما
             * طابق مستخدمًا له متجر. ورقمُ المبيعات يستقبل من يريد أن يشتري
             * أبعاد، فهو يقرأ **المجهول** بالضرورة.
             *
             * فلو وُزّع بالحدس — بنصّ الرسالة أو بمعرفة المُرسِل — لَصار
             * سؤالُ زبونةٍ عن هديّتها «عميلًا محتملًا» يوم تُكتب بصيغةٍ
             * تُشبه سؤالَ تاجر. والعمودُ لا يحدس.
             *
             * وكلُّ بابٍ يحرس نفسَه ثانيةً: كلتا الدالّتين تفحص الغرضَ عندها
             * — شرطٌ في موضعٍ واحد يُخفَّف يومًا بلا أن يلحظه أحد.
             */
            if ($connection->purpose === WhatsAppMode::PURPOSE_CRM_SALES) {
                CrmWhatsApp::receive($connection, (array) $message);

                continue;
            }

            /*
             * ═══ وواردُ رقمِ المحلّ بابُه غيرُ بابِ رقم أبعاد ═══
             *
             * البابان أعلاه (الدعم والمبيعات) كلاهما يخدم **رقم المنصّة**:
             * أحدهما يقرأ رسائل التجّار إلينا، والآخر رسائل من يريد أن
             * يشتري أبعاد. ولا شأن لواحدٍ منهما بزبونٍ يكتب إلى محلِّ ورد.
             *
             * وكان واردُ رقم المحلّ يُسقَط كلُّه — ولا بأس ما دام لا أحد
             * يردّ عليه. فلمّا صار للمحلّ ردٌّ تلقائيّ وجب أن يُقيَّد الوارد
             * ليُعرف المعالَجُ من المكرَّر.
             *
             * و`receive` لا تُرسل حرفًا ما لم يُشعل صاحبُ المحلّ الميزةَ
             * بنفسه: القرارُ كلُّه عندها في موضعٍ واحد.
             */
            if ($connection->owner_type === WhatsAppMode::OWNER_BUSINESS) {
                /*
                 * وصندوقُ المحادثات يكتب الواردَ قبل الردّ الآليّ — ولا يمسّه.
                 *
                 * كلٌّ يحرس نفسَه: الصندوقُ لا يكتب إلّا لمتجرٍ فُتح له وعلى
                 * وصلته الحاليّة، والردُّ الآليّ على حاله كما كان.
                 */
                WhatsAppInbox::receiveOwn($connection, (array) $message, $this->profileName($value, (array) $message));
                WhatsAppAutoReply::receive($connection, (array) $message);

                continue;
            }

            SupportWhatsApp::receive($connection, (array) $message);

            /*
             * وردُّ زبونٍ على إشعارٍ خرج من رقم أبعاد يُكتب لمتجره — إن ثبت أنّه له وحده.
             *
             * والأبوابُ الثلاثة لا تتنازع: الدعمُ يكتب لرقم تاجر، والمبيعاتُ
             * لغريبٍ لم نراسله قطّ، والصندوقُ لزبونٍ راسله متجرٌ واحدٌ بعينه —
             * والشرطُ في كلٍّ عنده (`WhatsAppInbox::attribute`).
             */
            WhatsAppInbox::receiveShared($connection, (array) $message, $this->profileName($value, (array) $message));

            /*
             * ورقمُ الإشعارات قد يحمل دفترَ المبيعات معه — إن أُذن.
             *
             * ═══ ولمَ بابان على رسالةٍ واحدة ═══
             *
             * البابان لا يتنازعان: `SupportWhatsApp` لا يكتب إلّا لرقمٍ
             * يُطابق تاجرًا له متجر، و`CrmWhatsApp` على هذا الرقم لا يكتب
             * إلّا لمن لم نُرسل إليه شيئًا قطّ ولا يخصّ تاجرًا. فمن دخل
             * أحدَهما لا يدخل الآخر — والشرطُ في كلٍّ عنده لا هنا.
             *
             * وبلا إذنٍ صريح لا يكتب الثاني حرفًا: `CrmWhatsApp::shared`.
             */
            CrmWhatsApp::receive($connection, (array) $message);
        }
    }

    private function applyStatus(WhatsAppConnection $connection, array $status): void
    {
        $id = $status['id'] ?? null;

        if (blank($id)) {
            return;
        }

        /*
         * وحالُ رسالةِ مبيعاتٍ تُكتب في جدولها.
         *
         * ═══ ولمَ لا تُترك ═══
         *
         * الإرسالُ يكتب `sent` — وهي تعني «قبلتها ميتا» لا «وصلت». وبلا هذا
         * السطر تبقى كلُّ رسالةٍ في دفتر المبيعات «أُرسلت» أبدًا: يقرأ موظّفُ
         * المبيعات أنّ رسالتَه خرجت وهي راقدةٌ عند ميتا، أو فشلت بعد القبول
         * ولا شيء يقول ذلك. وتقريرُ حالٍ كاذب أسوأ من غياب التقرير.
         */
        if ($connection->purpose === WhatsAppMode::PURPOSE_CRM_SALES) {
            $this->applyCrmStatus((string) $id, $status);

            return;
        }

        /*
         * الرسالة تُطابَق بمعرّف المزوّد **وبوصلتها معًا**.
         *
         * المعرّف وحده يكفي عمليًّا، لكنّ إضافة الوصلة تعني أنّ حمولةً مزوَّرة
         * وقّعها من سرق سرّ التطبيق لا تستطيع أن تُعدّل رسالة متجرٍ من وصلة
         * متجرٍ آخر. عزلٌ في العمق لا في الطبقة الأولى وحدها.
         */
        $message = WhatsAppMessage::where('provider_message_id', $id)
            ->where('whatsapp_connection_id', $connection->id)
            ->first();

        if (! $message) {
            // ‏‏ورسالةُ حملةٍ في جدولها — بمعرّفها ووصلتها معًا
            if (WhatsAppCampaigns::applyStatus($connection, (string) $id, $status)) {
                return;
            }

            // وردٌّ خرج من صندوق محادثات متجر — بمعرّفه ووصلته معًا
            if (WhatsAppInbox::applyStatus($connection, (string) $id, $status)) {
                return;
            }

            /*
             * ومعرّفٌ لا نعرفه على رقم الإشعارات قد يكون ردَّ مبيعاتٍ خرج منه.
             *
             * فالرقمُ يخدم الغرضين حين يُؤذن، ورسائلُ المبيعات في جدولها لا
             * في `whatsapp_messages`. وبلا هذا السطر تبقى كلُّ رسالةِ مبيعاتٍ
             * «أُرسلت» أبدًا: لا تُسلَّم ولا تُقرأ ولا تفشل — وتقريرُ حالٍ
             * كاذب أسوأ من غياب التقرير.
             *
             * ═══ والشرطُ يُقيَّد بهذه الوصلة بعينها ═══
             *
             * أوّلُ كتابةٍ لهذا الفرع تركته بلا شرط، فصار إشعارُ حالٍ على رقم
             * الإشعارات يُعدّل رسالةً خرجت من رقمِ مبيعاتٍ **مستقلّ**. وذاك
             * عزلٌ يسقط: حمولةٌ موقَّعةٌ على خطٍّ تُعدّل صفًّا على خطٍّ آخر.
             *
             * فلا يُقرأ هذا الفرعُ إلّا إن كانت هذه الوصلةُ هي خطَّ المبيعات
             * فعلًا — وهو ما لا يكون إلّا بإذنٍ مُدار.
             */
            if (CrmWhatsApp::line()?->id === $connection->id) {
                $this->applyCrmStatus((string) $id, $status);
            }

            return;
        }

        $stamp = isset($status['timestamp']) ? now()->setTimestamp((int) $status['timestamp']) : now();

        $next = match ($status['status'] ?? '') {
            'sent' => [WhatsAppStatus::SENT, 'sent_at'],
            'delivered' => [WhatsAppStatus::DELIVERED, 'delivered_at'],
            'read' => [WhatsAppStatus::READ, 'read_at'],
            'failed' => [WhatsAppStatus::FAILED, 'failed_at'],
            default => null,
        };

        if ($next === null) {
            return;
        }

        [$state, $column] = $next;

        /*
         * الحال لا ترجع إلى الوراء.
         *
         * ميتا لا تضمن ترتيب الإشعارات: «قُرئت» قد تصل قبل «سُلّمت». وبلا
         * هذا الترتيب تُكتب الأحدث ثمّ تُمحى بالأقدم — فتقول الشاشة «أُرسلت»
         * عن رسالةٍ قرأها صاحبها.
         */
        $rank = [
            WhatsAppStatus::QUEUED => 0, WhatsAppStatus::SENT => 1,
            WhatsAppStatus::DELIVERED => 2, WhatsAppStatus::READ => 3,
        ];

        /*
         * ═══ ومتى وقع الأمرُ يُكتب مرّةً ═══
         *
         * كان الختمُ يُكتب فوق الأوّل في كلّ إشعار: `[$column => $stamp]`.
         * وميتا تُعيد إرسال الإشعار حتّى تتلقّى `200` — فإن اختلف ختمُ
         * المعادِ عن الأصل صار «سُلّمت الساعة كذا» لحظةَ الإعادة لا لحظةَ
         * التسليم. وهو ما نفاه اسمُ الحارس نفسُه: «الإشعار المكرّر لا يُحدث
         * شيئًا جديدًا» — ولم يكن ينفيه إلّا حين تقع الإعادةُ في الثانية
         * نفسِها، فيسقط الحارسُ على حدود الثواني وحدها. وهكذا سقط في CI.
         *
         * والأوّلُ يبقى: التسليمُ وقع مرّةً، وإشعارٌ ثانٍ خبرٌ عنه لا وقوعٌ
         * جديد. وهي القاعدةُ نفسُها التي تمنع الحالَ أن ترجع إلى الوراء.
         */
        $attributes = [$column => $message->{$column} ?? $stamp];

        if ($state === WhatsAppStatus::FAILED) {
            $error = $status['errors'][0] ?? [];
            $attributes['status'] = WhatsAppStatus::FAILED;
            $attributes['error_code'] = (string) ($error['code'] ?? 'provider_failed');
            $attributes['error_message'] = mb_substr((string) ($error['title'] ?? ($error['message'] ?? '')), 0, 500);
        } elseif (($rank[$state] ?? 0) > ($rank[$message->status] ?? -1)) {
            $attributes['status'] = $state;
        }

        $message->forceFill($attributes)->save();
    }

    /**
     * اسمُ الزبون على واتساب كما أرسلته ميتا مع رسالته — أو لا شيء.
     *
     * ميتا تضعه في `contacts` بجوار `messages` لا داخلها، مقرونًا بالرقم.
     *
     * @param  array<string, mixed>  $value
     * @param  array<string, mixed>  $message
     */
    private function profileName(array $value, array $message): ?string
    {
        foreach ((array) ($value['contacts'] ?? []) as $contact) {
            if ((string) ($contact['wa_id'] ?? '') === (string) ($message['from'] ?? '')) {
                $name = trim((string) ($contact['profile']['name'] ?? ''));

                return $name !== '' ? $name : null;
            }
        }

        return null;
    }

    /**
     * حالُ رسالةٍ في دفتر المبيعات — ولا ترجع إلى الوراء.
     *
     * ميتا لا تضمن ترتيب الإشعارات: «قُرئت» قد تصل قبل «سُلّمت». وبلا ترتيبٍ
     * تُكتب الأحدث ثمّ تُمحى بالأقدم، فتقول الشاشة «أُرسلت» عن رسالةٍ قرأها
     * صاحبها.
     *
     * و`failed` تُكتب دائمًا: فشلٌ بعد التسليم خبرٌ لا يُبتلع.
     *
     * @param  array<string, mixed>  $status
     */
    private function applyCrmStatus(string $wamid, array $status): void
    {
        $message = CrmMessage::where('external_message_id', $wamid)
            ->where('direction', CrmMessage::OUT)->first();

        if (! $message) {
            return;
        }

        $state = match ($status['status'] ?? '') {
            'sent' => 'sent',
            'delivered' => 'delivered',
            'read' => 'read',
            'failed' => 'failed',
            default => null,
        };

        if ($state === null) {
            return;
        }

        if ($state === 'failed') {
            $error = $status['errors'][0] ?? [];

            $message->forceFill([
                'delivery' => 'failed',
                'delivery_error' => mb_substr(
                    (string) ($error['title'] ?? ($error['message'] ?? __('ردّتها ميتا'))), 0, 200
                ),
            ])->save();

            return;
        }

        $rank = ['blocked' => -1, 'failed' => -1, 'sent' => 1, 'delivered' => 2, 'read' => 3];

        if (($rank[$state] ?? 0) > ($rank[$message->delivery] ?? 0)) {
            $message->forceFill(['delivery' => $state])->save();
        }
    }
}
