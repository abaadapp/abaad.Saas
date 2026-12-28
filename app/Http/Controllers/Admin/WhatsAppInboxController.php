<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\WhatsAppOrderSession;
use App\Support\ConversationChannels;
use App\Support\WhatsAppBusinessApp;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppFeature;
use App\Support\WhatsAppInbox;
use App\Support\WhatsAppMedia;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppOrders;
use App\Support\WhatsAppStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * «محادثات واتساب» — صندوقُ المتجر مع زبائنه (`App\Support\WhatsAppInbox`).
 *
 * ═══ والحارسُ في كلّ طلب ═══
 *
 * المسارُ تحت `may:whatsapp.inbox.view` (والإرسالُ تحت `…reply`)، ويُسأل هنا
 * ثانيةً أنّ الصندوق مفتوحٌ لهذا المتجر. فمن سُحبت صلاحيتُه والصفحةُ مفتوحةٌ
 * أمامه يُردّ في أوّل تحديثٍ أو إرسال — لا يُكمل بما حمّلته الصفحة.
 *
 * والمتجرُ من الجلسة وحدها: لا `business_id` يُقرأ من الطلب، والمحادثةُ
 * والمرفقُ يُطلبان بمعرّفهما داخل متجر الجلسة — وما سواهما 404.
 */
class WhatsAppInboxController extends Controller
{
    private function business(Request $request): Business
    {
        $business = $request->user()->business;

        abort_unless(WhatsAppInbox::available($business), 404);

        return $business;
    }

    public function index(Request $request): Response
    {
        $business = $this->business($request);
        $user = $request->user();
        $q = (string) $request->query('q', '');
        // «الكل» أو «غير المقروءة» — وما سواهما «الكل»
        $filter = $request->query('f') === WhatsAppInbox::UNREAD ? WhatsAppInbox::UNREAD : null;

        $chatId = (string) $request->query('c', '');
        $chat = ctype_digit($chatId) ? WhatsAppInbox::find($business, (int) $chatId) : null;
        // ‏‏وقناةُ المحادثة المفتوحة تتقدّم على ما في الرابط — رابطُها من الإشعارات يحمل معرّفَها وحده
        $channel = ConversationChannels::active($business, $request->query('ch'), $chat);
        $page = WhatsAppInbox::page($business, $user, $q, $filter, $channel);

        $thread = null;

        if ($chat !== null) {
            WhatsAppInbox::markRead($chat, $user);
            $check = WhatsAppInbox::check($chat);

            $thread = WhatsAppInbox::contact($chat, $user) + WhatsAppInbox::thread($chat) + [
                'blocked' => $check['reason'],
                // وخارج النافذة: قالبُ المتابعة المعتمَد إن وُجد — اسمُه وحده، والنصُّ من ميتا عند الإرسال
                'template' => $check['template'] ? (string) $check['template']->template_name : null,
                // وما خرج إليه من إشعاراتٍ كلُّها في السجلّ — لمن يملك قسمه
                'log_url' => $user->allows('marketing') ? route('admin.marketing.whatsapp.log', ['q' => (string) $chat->customer_phone]) : null,
                // وطلبُه الآليّ إن كان: حالُه ومبلغُه وفاتورتُه ورابطُه (`WhatsAppOrders::forChat`)
                'order' => WhatsAppOrders::forChat($chat),
            ];
        }

        return Inertia::render('Admin/WhatsAppInbox/Index', [
            'chats' => $page->items(),
            'pagination' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'prev_page_url' => $page->previousPageUrl(),
                'next_page_url' => $page->nextPageUrl(),
            ],
            'params' => ['q' => $q, 'c' => $thread ? (string) $thread['id'] : null, 'f' => $filter ?? 'all', 'ch' => $channel],
            'thread' => $thread,
            'canReply' => WhatsAppInbox::canReply($user),
            'line' => self::line($business),
            /*
             * وحالُ الربط بخطواته — من الحلّال الذي يسأله المُرسِل نفسُه.
             *
             * ربطٌ ناقصٌ أو منقطع لا يُغلق الصندوق: المحادثاتُ تُقرأ، ويُقال فوقها
             * ما ينقص وأين يُصلَح. وزرُّ الربط لمن يملكه وحده.
             */
            'readiness' => WhatsAppFeature::readiness($business),
            'mayManage' => (bool) $user->isAdmin(),
            'unread' => WhatsAppInbox::unreadTotal($user),
            'unreadChats' => WhatsAppInbox::unreadChats($business, $user, $channel),
            // ‏‏قنواتُ المتجر المربوطة برقمها وحالها — والمبدّلُ يُرسم لاثنتين فأكثر
            'channels' => ConversationChannels::of($business, $user),
            // ‏‏وأين يربط من لا قناةَ له بعد — تطبيقُ واتساب المفتوحُ له
            'connectUrl' => route(WhatsAppBusinessApp::home($business) === 'business' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp'),
            'stamp' => WhatsAppInbox::stamp($business),
            'files' => [
                'max' => WhatsAppMedia::MAX_FILES,
                'max_kb' => WhatsAppMedia::MAX_KB,
                'accept' => '.'.implode(',.', WhatsAppMedia::EXTENSIONS),
            ],
        ]);
    }

    /**
     * أوصل جديد؟ — يسأله الصندوقُ المفتوح كلَّ بضع ثوانٍ.
     *
     * ختمٌ وعددٌ لا رسائل: الجديدُ يُقرأ بتحديث الصفحة نفسِها، فيمرّ بالحارس
     * نفسِه. ومن سُحبت صلاحيتُه يلقى ٤٠٣ هنا فتُغلق الشاشةُ ما أمامه.
     */
    public function poll(Request $request): JsonResponse
    {
        $business = $this->business($request);

        return response()->json([
            'stamp' => WhatsAppInbox::stamp($business),
            'unread' => WhatsAppInbox::unreadTotal($request->user()),
            'can_reply' => WhatsAppInbox::canReply($request->user()),
        ]);
    }

    /** رسائلُ أقدم — بمعرّف المحادثة داخل متجر الجلسة */
    public function older(Request $request, int $chat): JsonResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null, 404);

        $before = $request->query('before');

        return response()->json(WhatsAppInbox::thread($found, ctype_digit((string) $before) ? (int) $before : null));
    }

    /**
     * ردٌّ من موظّف — نصٌّ أو ملفّاتٌ أو كلاهما.
     *
     * والمرسِلُ من الجلسة، والرقمُ من حال المحادثة (`WhatsAppInbox::check`)؛
     * وما يُرسل في الطلب غيرَ النصّ والملفّات لا يُقرأ.
     */
    public function reply(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null, 404);

        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:'.WhatsAppInbox::MAX_BODY],
            // مفتاحُ هذا الردّ من المربّع — الضغطةُ الثانية تحمله فلا يخرج ثانيةً
            'client_key' => ['nullable', 'string', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            ...WhatsAppMedia::rules('files'),
        ]);

        $files = array_values($request->file('files', []));

        if (trim((string) ($data['body'] ?? '')) === '' && $files === []) {
            return back()->withErrors(['body' => __('اكتب ردًّا أو أرفق ملفًّا.')]);
        }

        ['parts' => $parts, 'again' => $again] = WhatsAppInbox::reply($found, $request->user(), (string) ($data['body'] ?? ''), $files, $data['client_key'] ?? null);

        /*
         * وما يُقال بحال الصفوف لا بأنّ الطلب وصل: مفتاحٌ أُجيب من قبل يُقال
         * فيه ما جرى أوّلَ مرّة — فشلٌ بسببه، أو «قيد الإرسال»، أو «أُرسل» —
         * ولا يخرج شيءٌ ثانيةً.
         */
        $failed = collect($parts)->where('status', WhatsAppStatus::FAILED)->isNotEmpty();
        $pending = $parts === [] || collect($parts)->contains('status', WhatsAppStatus::QUEUED);

        return back()->with('toast', match (true) {
            $failed => ['msg' => __('لم يخرج جزءٌ من الردّ — سببُه مكتوبٌ تحته.'), 'type' => 'danger'],
            $again && $pending => ['msg' => __('هذا الرد قيد الإرسال — لم يُرسل مرة ثانية.'), 'type' => 'info'],
            $again => ['msg' => __('هذا الرد أُرسل من قبل — لم يُرسل مرة ثانية.'), 'type' => 'info'],
            default => ['msg' => __('أُرسل الردّ'), 'type' => 'success'],
        });
    }

    /**
     * محادثةُ زبونٍ من رسالةٍ خرجت إليه — لم يكتب بعد، فلا صفَّ لها حتّى تُفتح.
     *
     * والرسالةُ من متجر الجلسة وحده، وما سواها 404 (`WhatsAppInbox::open`).
     */
    public function open(Request $request, int $message): RedirectResponse
    {
        $chat = WhatsAppInbox::open($this->business($request), $message);

        abort_unless($chat !== null, 404);

        return redirect()->route('admin.whatsappInbox.index', ['c' => $chat->id]);
    }

    /**
     * قالبُ المتابعة — لزبونٍ أُغلقت نافذتُه، من رقم المتجر وحده.
     *
     * لا شيء يُقرأ من الطلب: القالبُ والرقمُ والمتغيّرُ من حال المحادثة
     * (`WhatsAppInbox::followUp`)، والمرسِلُ من الجلسة.
     */
    public function followUp(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null, 404);

        /*
         * والقالبُ خارج النافذة رسالةٌ تحتسبها ميتا على حساب واتساب المتجر —
         * فلا يخرج إلّا بعد أن يقرأ مُرسِلُه ذلك ويؤكّده. الزرُّ يسأل أوّلًا
         * ثمّ يرسل هذا الحقل؛ وطلبٌ بلاه يُردّ ولا يُرسل شيء. ولا بابَ آخر في
         * النظام يُرسل هذا القالب: لا مجدولَ ولا ردَّ آليًّا.
         */
        $request->validate(['cost_acknowledged' => ['accepted']]);

        $sent = WhatsAppInbox::followUp($found, $request->user());

        return back()->with('toast', $sent->status === 'failed'
            ? ['msg' => __('لم يخرج قالب المتابعة — سببُه مكتوبٌ تحته.'), 'type' => 'danger']
            : ['msg' => __('أُرسل قالب المتابعة — يُفتح الردّ حين يكتب العميل.'), 'type' => 'success']);
    }

    /**
     * يتسلّم الموظّفُ المحادثةَ من الطلب الآليّ — فيصمت الآليُّ فيها.
     *
     * ويصمت حتى يُنهى الطلبُ من هنا (`closeOrder`)، أو يمضي يومٌ بلا رسالة.
     */
    public function takeOverOrder(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null && WhatsAppOrders::allowed((int) $found->business_id), 404);

        WhatsAppOrders::handoff($found, $request->user());

        return back()->with('toast', ['msg' => __('تسلّمت المحادثة — لن يردّ الطلب الآلي فيها'), 'type' => 'success']);
    }

    /**
     * يُنهي الطلبَ الآليَّ في المحادثة — فيعود الآليُّ يستقبل من يكتب «طلب».
     *
     * ولا يمسّ فاتورةً ولا رابطًا صدرا: يُداران من صفحتهما كأيّ فاتورة.
     */
    public function closeOrder(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null && WhatsAppOrders::allowed((int) $found->business_id), 404);

        WhatsAppOrders::close($found, $request->user());

        return back()->with('toast', ['msg' => __('أُنهي الطلب الآلي في هذه المحادثة'), 'type' => 'success']);
    }

    /**
     * يعيد رابطَ الدفع نفسَه لزبونٍ لم يصله — بلا فاتورةٍ ثانيةٍ ولا رابطٍ ثانٍ (`WhatsAppOrders::resendLink`).
     *
     * و`replace_uncertain` قرارٌ صريحٌ بعد محاولةٍ لم تُعرف نتيجتُها عند Paymob — كما
     * في صفحة الفاتورة (`PaymentRequestController`): رابطٌ جديدٌ يصل الزبونَ وحده.
     */
    public function resendOrderLink(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null && WhatsAppOrders::allowed((int) $found->business_id), 404);

        $request->validate(['replace_uncertain' => ['nullable', 'boolean']], [], ['replace_uncertain' => __('طلب رابط جديد')]);

        $status = WhatsAppOrders::resendLink($found, $request->user(), $request->boolean('replace_uncertain'));

        return back()->with('toast', self::resent($status, __('أُرسل رابط الدفع إلى العميل')));
    }

    /**
     * يعيد تأكيدَ الدفع لزبونٍ دفع ولم يصله — رسالةً وحدها (`WhatsAppOrders::resendPaid`).
     */
    public function resendOrderPaid(Request $request, int $chat): RedirectResponse
    {
        $found = WhatsAppInbox::find($this->business($request), $chat);

        abort_unless($found !== null && WhatsAppOrders::allowed((int) $found->business_id), 404);

        return back()->with('toast', self::resent(WhatsAppOrders::resendPaid($found), __('أُرسل تأكيد الدفع إلى العميل')));
    }

    /**
     * ما يُقال بعد إعادة الإرسال — بحال الرسالة لا بأنّ الزرّ ضُغط.
     *
     * @return array{msg: string, type: string}
     */
    private static function resent(?string $status, string $sent): array
    {
        return match (true) {
            $status === WhatsAppOrderSession::CONFIRMING => ['msg' => __('تغيّر مبلغ الطلب — أُرسل الملخّص الجديد ليؤكّده العميل.'), 'type' => 'info'],
            $status === null, in_array($status, WhatsAppStatus::TERMINAL, true) => ['msg' => __('لم يصل العميلَ شيء — السبب ظاهر في المحادثة وشريط الطلب.'), 'type' => 'danger'],
            default => ['msg' => $sent, 'type' => 'success'],
        };
    }

    /** مرفقٌ في محادثة — من متجر الجلسة وحده، وما سواه 404 */
    public function attachment(Request $request, int $attachment): StreamedResponse
    {
        $file = WhatsAppInbox::attachment($this->business($request), $attachment);

        abort_unless($file !== null && Storage::disk($file->disk)->exists($file->path), 404);

        // ‏‏ونوعُ المحتوى صريحٌ لما في القائمة المغلقة، و`nosniff` دائمًا: لا يُنفَّذ ملفٌّ واردٌ من عميلٍ في المتصفّح
        $mime = WhatsAppMedia::baseMime($file->mime);
        $headers = ['X-Content-Type-Options' => 'nosniff'];

        if (isset(WhatsAppMedia::INBOUND_KINDS[$mime])) {
            $headers['Content-Type'] = $mime;
        }

        return Storage::disk($file->disk)->download($file->path, $file->name, $headers);
    }

    /**
     * الرقمُ الذي يعمل عليه الصندوقُ الآن — وحالُه، بلا رمزٍ ولا معرّف.
     *
     * @return array{lines: list<array<string, mixed>>, mode: string, number: ?string, usable: bool, status: ?string, expires_at: ?string}
     */
    private static function line(Business $business): array
    {
        $mode = WhatsAppFeature::effectiveMode($business);
        $connection = $mode === WhatsAppMode::BUSINESS_OWN
            ? WhatsAppConnections::forBusiness($business->id)
            : WhatsAppConnections::platform();
        $view = WhatsAppConnections::publicView($connection);

        // ‏‏وأرقامُ المحلّ كلُّها كلٌّ بنوعه وحاله — لشاشةٍ تُفرّق بينها (تطبيق الأعمال / API)
        $lines = $mode === WhatsAppMode::BUSINESS_OWN
            ? WhatsAppConnections::allForBusiness($business->id)->map(fn ($c) => WhatsAppConnections::publicView($c) + [
                'sends' => WhatsAppConnections::resolveConnection($business, $c) !== null,
            ])->values()->all()
            : [];

        return [
            'lines' => $lines,
            'mode' => $mode,
            'number' => $mode === WhatsAppMode::BUSINESS_OWN ? ($view['display_phone_number'] ?? null) : null,
            'usable' => WhatsAppConnections::resolve($business) !== null,
            'status' => $view['status'] ?? null,
            'expires_at' => $view['expires_at'] ?? null,
        ];
    }
}
