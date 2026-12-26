<?php

namespace App\Http\Middleware;

use App\Models\PosPeripheral;
use App\Models\User;
use App\Support\BoutiqueHistory;
use App\Support\Boutiques;
use App\Support\CrmWebsiteInquiries;
use App\Support\CrmWhatsApp;
use App\Support\CustomerInvoicePreparations;
use App\Support\Demo;
use App\Support\IssuedPassword;
use App\Support\LiveStamp;
use App\Support\Permissions;
use App\Support\PlanFeatures;
use App\Support\PosCashier;
use App\Support\PosTerminal;
use App\Support\Quotations;
use App\Support\Reports;
use App\Support\ShopIdentity;
use App\Support\Support;
use App\Support\Tenancy;
use App\Support\WebsiteConfirmPrint;
use App\Support\WhatsAppInbox;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * البيانات المشتركة مع كل صفحة — ما تحتاجه القشرة (القائمة الجانبية،
     * الشريط العلوي، مبدّل الفرع والعملة، الإشعارات) دون أن يطلبها كل controller.
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),

            'auth' => fn () => $user ? [
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'roleLabel' => $user->roleLabel(),
                    'avatar' => $user->avatar,
                    'branch' => $user->branch,
                    'businessId' => $user->business_id,
                    // موظّفُ مبيعات المنصّة — قائمتُه وشريطُه CRM وحدَه (`User::isPlatformSales`)
                    'crmOnly' => $user->isPlatformSales(),
                ],
                // هل يدخل هذا المستخدم لوحة النشاط؟ من نفس مصدر حارس المسار،
                // فلا يظهر في نقطة البيع زرُّ عودةٍ يقود إلى 403
                'entersPanel' => Permissions::entersPanel($user),
                /*
                 * وهل هو موظّف؟ — من مصدر حارس `pos.me` نفسه.
                 *
                 * «حسابي وراتبي» كان يُرسم لكلّ من ليس دورُه `admin`، ومديرُ
                 * المنصّة ليس منهم — فيراه في قائمته، ويُقذف إن ضغطه.
                 * وهو ليس موظّفًا ولا متجرَ له.
                 *
                 * والقاعدةُ لا تُعاد كتابتُها في TypeScript: قاعدتان تفترقان
                 * يومًا، فيُرسم بابٌ يُردّ صاحبُه أو يُخفى بابٌ مأذون.
                 */
                'isEmployee' => $user->isEmployee(),
                // وإلى أين يدخل: الوجهة لا الإذن وحده — انظر Permissions::panelEntry
                'panelUrl' => Permissions::panelEntry($user),
                /*
                 * هل هذه جلسة انتحالٍ من لوحة المنصة؟
                 *
                 * تُعلَن في كل صفحة لا في صفحةٍ واحدة: من ينسى أنه في حساب
                 * غيره يعدّل بيانات تاجرٍ ظنًّا أنها بياناته.
                 */
                'impersonating' => $request->session()->has('impersonator_id'),
                // وإن كان الحسابُ ممنوعًا على صاحبه فالدعمُ فيه للعرض وحده — والسببُ من قاعدة الحارس نفسِها
                'impersonationLimit' => $request->session()->has('impersonator_id') ? Tenancy::supportViewOnly($user) : null,
                // الأقسام المسموح بها — الواجهة تخفي ما لا يُسمح به بدل تخمينه
                'abilities' => collect(Permissions::sections())
                    ->filter(fn ($section) => $user->allows($section))
                    // ومن دخل اللوحة بالمحادثات وحدها لا تُرسم له أقسامُ دوره فيها — انظر `Permissions::entersBySections`
                    ->when(! Permissions::entersBySections($user) && WhatsAppInbox::canView($user),
                        fn ($sections) => $sections->filter(fn ($section) => in_array($section, Permissions::OUTSIDE_PANEL, true)))
                    ->values()
                    ->all(),
                /*
                 * والأفعالُ معها — لأنّ بعض الشاشات صار يحرسها فعلٌ لا قسم.
                 *
                 * «مسيرة الرواتب» و«صرف الرواتب» تحت قسم «الرواتب والموظفين»،
                 * و«إشعار استلام بضاعة» تحت «المخزون»، و«سندات الموردين» تحت
                 * «المشتريات» — ومن يملك القسم ولا يملك الفعل كان سيرى تبويبها
                 * ويصطدم بـ403. فتُرسل ليُخفى ما لا يُفتح.
                 */
                // ومعها فعلا محادثات واتساب — يُحفظان في عمودهما لا في القائمة (`Permissions::INBOX_VIEW`)
                'mayActions' => collect([...Permissions::actions(), ...Permissions::INBOX_ACTIONS])
                    ->filter(fn ($action) => $user->may($action))
                    ->values()
                    ->all(),
                /*
                 * وما تفتحه الباقة — سؤالٌ آخر غير `abilities`.
                 *
                 * ذاك يسأل «هل يملك هذا الموظّف هذا القسم؟» وهذا «هل اشترى
                 * صاحبُ المتجر هذه القدرة؟». والاثنان يقعان على البند الواحد:
                 * مالكٌ يملك كلّ الأقسام في متجرٍ على الباقة الأساسية.
                 *
                 * وتُرسل ليُخفى ما لا يُفتح: بابٌ يُعرض ويردّ بـ403 يجعل صاحبه
                 * يظنّ العطب في النظام ويعيد المحاولة — انظر `Permissions::panelEntry`.
                 */
                'planFeatures' => PlanFeatures::map($user->business),
            ] : null,

            // سياق المتجر: الفرع الحالي والعملة المعروضة ومنازل الكسر
            'context' => fn () => $user?->business_id ? [
                'businessName' => Demo::businessName(),
                // الفئة — تُرسم علامةً ذهبيّةً في الشريط لمن هو نظامٌ مستقلّ
                'tier' => $user->business?->tier,
                // والواجهةُ الخاصّة إن لبسها — تُخفي شاشاتِ البانِي وقوالبَه عمّن لا يراها زبونُه
                'storefrontTheme' => $user->business?->storefrontTheme(),
                /*
                 * وما يُؤويه هذا المحلُّ ممّا ليس لكلّ متجر.
                 *
                 * قائمةٌ لا مفتاحٌ واحد: الثاني يُضاف بكلمةٍ لا بحقلٍ جديد
                 * في كلّ طبقةٍ بينه وبين الشاشة.
                 */
                'hosted' => array_values(array_filter([
                    Boutiques::holds($user->business) ? 'boutiques' : null,
                    // وصندوقُ المحادثات — لكلّ متجرٍ يملك واتساب، ويُرى بصلاحية الموظّف (`WhatsAppInbox::available`)
                    WhatsAppInbox::available($user->business) ? 'whatsapp_inbox' : null,
                    // الجردُ المعتمد (#392): لا تبويبَ له ما دامت السياسةُ غيرَ متاحة
                    \App\Support\InvoiceStock::screenOpen() ? 'stock_count' : null,
                    // والبيعُ للجهات — عروضُ الأسعار والمشاريعُ ومذكّراتُ التسليم (`Quotations::hosted`)
                    Quotations::hosted($user->business) ? 'b2b' : null,
                ])),
                // البوتيكاتُ المؤرشَفة — لشارة «مؤرشف» في شاشات التاجر (`BoutiqueHistory::archived`)، ولا شيءَ لمتجرٍ لا يؤويها
                'archivedBoutiques' => Boutiques::holds($user->business) ? BoutiqueHistory::archived((int) $user->business_id) : null,
                // رابط موقع التاجر — يستعمله زرّ «الموقع الإلكتروني» في الهيدر،
                // فصار مشتركًا لا خاصًّا باللوحة. null حين لم يُضبط بعد.
                'website' => Demo::websiteUrl(),
                'branchId' => Demo::currentBranchId(),
                'branchName' => Demo::currentBranchName(),
                // للمبدّل وحده — بلا عدّ الطلبات (`Demo::branchChoices`)
                'branches' => Demo::branchChoices(),
                // اسم الصندوق الذي يقف عليه — يُعرض في ترويسة نقطة البيع
                'deviceName' => PosTerminal::current()?->name,
                /*
                 * ملحقات هذا الصندوق وحده — لا ملحقات المتجر كلّه.
                 *
                 * الطابعة تُقرأ لتحديد عرض الورق والطباعة التلقائية بعد البيع،
                 * والماسح ليُوجَّه التركيز إلى حقل الباركود من أول الشاشة.
                 * وتُرسل النشطة فقط: ملحقٌ عُطِّل من الإعدادات لأنه معطوب يجب
                 * ألّا يُطبع عليه.
                 *
                 * ═══ وطريقُ الطابعة كاملًا ═══
                 *
                 * تطبيقُ أبعاد على الجهاز اللوحيّ يطبع مباشرةً على طابعة الشبكة
                 * — انظر `lib/printing` و`mobile/PROTOCOL.md`. فيحتاج عنوانَها
                 * ومنفذَها وطريقةَ توصيلها لا عرضَ ورقها وحده. والعنوانُ والمنفذ
                 * لطابعة الشبكة وحدها: ما بقي منهما على غيرها لا يُرسل.
                 * و`notes` لا تُرسل — ملاحظاتُ التركيب ليست ممّا يحتاجه الصندوق.
                 */
                'peripherals' => PosTerminal::current()
                    ?->peripherals()->where('active', true)->orderBy('id')->get()
                    ->pipe(fn ($till) => $till->map(fn ($p) => [
                        'id' => $p->id,
                        /*
                         * طابعةُ إيصال البيع — يحسبها الخادمُ وحده، والشاشةُ تقرأ
                         * العلامة (`PosPeripheral::receiptAmong`). وكانت «أوّلَ
                         * طابعة» في قائمةٍ بلا ترتيب.
                         */
                        'receipt' => $p->is(PosPeripheral::receiptAmong($till)),
                        'type' => $p->type,
                        'name' => $p->name,
                        'model' => $p->model,
                        'connection' => $p->connection,
                        'address' => $p->connection === 'network' ? $p->address : null,
                        'port' => $p->connection === 'network' ? $p->port : null,
                        'paperWidth' => $p->paper_width,
                        'autoPrint' => $p->auto_print,
                        /*
                         * وطباعةُ طلب الموقع عند تأكيده — مستقلّةٌ عن «بعد البيع».
                         *
                         * ومشروطةٌ بأن يكون الصندوقُ صندوقَ متجره: متصفّحٌ مربوطٌ
                         * بصندوق متجرٍ آخر لا يفتح نافذةَ طباعةٍ لطلبات هذا.
                         * انظر `WebsiteConfirmPrint`.
                         */
                        'autoPrintWebsite' => (bool) $p->auto_print_website_confirm
                            && (int) $p->business_id === (int) $user->business_id,
                        /*
                         * وفواتيرُ العملاء المسدَّدة — الصندوقُ يسأل طابورَه (`PrintJobs`).
                         * وبالشرط نفسِه: صندوقُ متجرٍ آخر لا يسأل طابورَ هذا. ومتجرٌ
                         * أُغلق له التجهيزُ بعد السداد لا يسأل أصلًا — والخادمُ يردّ
                         * «لا شيء» لو سأل (`PrintJobs::serves`).
                         */
                        'autoPrintCustomerInvoices' => (bool) $p->auto_print_customer_invoices
                            && (int) $p->business_id === (int) $user->business_id
                            && CustomerInvoicePreparations::on((int) $user->business_id),
                    ])->values()->all()) ?? [],
                'currency' => Demo::displayCurrency(),
                'currencies' => collect(Demo::currencies())->where('active', true)->values()->all(),
                /*
                 * الاشتراك: كم بقي من أيامه.
                 *
                 * الانتهاء كان يقع بلا سابق إنذار — يفتح التاجر لوحته صباحًا
                 * فيجدها مقفلة. والتجديد يحدث حين يُذكَّر به قبل الموعد، لا
                 * حين تُقفل الأبواب.
                 */
                'subscription' => ($ends = $user->business?->ends_at)
                    ? [
                        'endsAt' => $ends->format('Y-m-d'),
                        'daysLeft' => Tenancy::daysLeft($user->business),
                        /*
                         * أيّام المهلة الباقية بعد الانتهاء — الرقم الذي يدفع
                         * إلى الدفع. «انتهى اشتراكك» وحدها لا تقول متى يقف
                         * الصندوق، ومن لا يعرف الموعد يؤجّل إلى أن يفاجئه.
                         */
                        'graceLeft' => Tenancy::graceLeft($user->business),
                        /*
                         * والتجربةُ المجّانيّة تُقال باسمها وباسم باقتها من أوّل يوم —
                         * لا «ينتهي اشتراكُك» في أسبوعها الأخير وحده. من لا يعرف أنّه
                         * يجرّب لا يعرف أنّ عليه أن يشترك، ولا لماذا لا يجد نقطةَ البيع.
                         */
                        'trial' => Tenancy::isUnpaidSelfSignup($user->business),
                        'plan' => $user->business->plan?->name,
                        'trialWithoutPos' => Tenancy::isUnpaidSelfSignup($user->business) && ! PlanFeatures::allows($user->business, 'pos'),
                    ]
                    : null,

                /*
                 * تهيئةُ المتجر: ما لم يُكتب بعد من هويّته.
                 *
                 * `null` حين أُقرّت — فلا يبقى شريطٌ يُرى كلَّ يوم بعد إتمامه.
                 * وهو في العقد المشترك لا في اللوحة وحدها: من يهبط على
                 * «المنتجات» أوّلًا يجب أن يراه هناك.
                 */
                /*
                 * ولا يُرسَل إلّا لمن يستطيع إتمامه: الكاشيرُ لا يملك بيانات
                 * النشاط، وشريطٌ يطلب منه ما لا باب له إليه إزعاجٌ لا تنبيه.
                 */
                'setup' => $user->allows('settings') ? ShopIdentity::context($user->business) : null,
            ] : null,

            // الموظف الواقف على الصندوق — تعرضه ترويسة نقطة البيع، وهو غير
            // الحساب المسجَّل دخوله (انظر App\Support\PosCashier)
            'posCashier' => fn () => $user?->business_id
                ? (PosCashier::current()?->only(['id', 'name']))
                : null,

            /*
             * فهرس التقارير — عنوانًا ووجهةً لا أكثر.
             *
             * يقرؤه دليلُ صفحات الشريط العلوي (lib/pages.ts). ومصدرُه
             * `Reports::ALL` نفسه الذي يقرؤه فهرس التقارير، مصفّى بصلاحية
             * المستخدم وبقدرات باقته — فما لا يُفتح لا يُعرض في الدليل.
             *
             * ونسخُ الفهرس إلى الواجهة كان سيصنع فهرسين يفترقان عند أوّل
             * تقريرٍ يُضاف: بطاقةٌ في الشاشة لا مدخل لها في البحث، أو مدخلٌ
             * في البحث يقود إلى تقريرٍ حُذف.
             */
            'reportPages' => fn () => $user?->business_id
                ? collect(Reports::forUser($user))
                    ->map(fn ($r) => ['title' => $r['title'], 'href' => $r['href']])
                    ->all()
                : null,

            /*
             * بناءٌ واحدٌ للصفوف والعدّاد — انظر `Demo::notificationFeed`.
             *
             * ومديرُ المنصّة معهم وإن لم يكن له متجر: `buildNotifications`
             * تبني له محادثاتِ الدعم والاشتراكاتِ المنتهية، وكان الشرطُ
             * بـ`business_id` وحده يُسقط الخاصّيّة فلا يُرسم الجرسُ أصلًا
             * (`Topbar` يرسمه بـ`{feed && …}`) — فيُبنى ما لا يُعرَض.
             *
             * ولا يُوسَّع بذلك ما يُقرأ: فرعُه يردّ قبل أن يُقرأ صفُّ تاجرٍ
             * واحد، ومن لا متجرَ له ولا إدارةَ منصّةٍ تبقى خاصّيّتُه `null`.
             */
            'notifications' => fn () => $user && ($user->business_id || $this->readsCrm($user))
                ? Demo::notificationFeed()
                : null,

            /*
             * شارةُ الدعم — محسوبةٌ في كلّ طلب لا مكتوبةٌ في الشاشة.
             *
             * لمدير المنصّة: محادثاتٌ حيّةٌ فيها كلامٌ من متجرٍ لم يقرأه.
             * وللتاجر: ردودٌ من أبعادٍ لم يقرأها. ورقمٌ ثابتٌ يقول «٨» أبدًا
             * يصير جزءًا من الأثاث فلا تقع عليه عين.
             *
             * وصفرٌ لا يُرسم: شارةٌ بصفرٍ تشغل موضعَ شارةٍ تعني شيئًا.
             */
            // وموظّفُ مبيعات المنصّة لا دعمَ له ولا متجر — لا شارة
            'supportBadge' => fn () => $user && ! $user->isPlatformSales()
                ? ($user->isSuperAdmin()
                    ? Support::platformBadge($user)
                    : Support::businessBadge($user))
                : 0,

            /*
             * وشارةُ المبيعات — أخو شارة الدعم لا هي.
             *
             * تاجرٌ يكتب إلينا كان يُضيء الشريط، وعميلٌ محتمَلٌ يكتب إلى
             * الرقم نفسِه لا يُضيء شيئًا: تُكتب رسالتُه وتنتظر حتّى يفتح
             * أحدُهم الشاشةَ بالصدفة. ومن جاء ليشتري وانتظر يومًا يذهب
             * إلى غيرنا.
             *
             * لفريق أبعاد وحدَه — مديرُ المنصّة وموظّفُ مبيعاتها (`User::usesCrm`): لا تاجرَ يقرأ دفترَ مبيعاتنا.
             */
            'crmBadge' => fn () => $user && $this->readsCrm($user)
                ? CrmWhatsApp::badge($user)
                : 0,

            /*
             * وشارةُ «العملاء المحتملون» — طلباتُ «تواصل معنا» من الموقع.
             *
             * أختُ `crmBadge` لا هي: تلك محادثاتُ واتساب، وهذه عملاءُ لهم طلبُ
             * موقعٍ لم يقرأه هذا الموظّف. ولا تُجمعان في رقمٍ واحد.
             */
            'crmLeadsBadge' => fn () => $user && $this->readsCrm($user)
                ? CrmWebsiteInquiries::badge($user)
                : 0,

            /*
             * وشارةُ «محادثات واتساب» — رسائلُ زبائنَ لم يقرأها هذا الموظّف.
             *
             * لمن يقرأ الصندوقَ وحده: من لا يُرى له لا يُعدّ له.
             */
            'whatsappInboxBadge' => fn () => WhatsAppInbox::canView($user)
                ? WhatsAppInbox::unreadTotal($user)
                : 0,

            // رسائل الجلسة — الواجهة تعرضها كـtoast
            'flash' => fn () => [
                'toast' => $request->session()->get('toast'),
                'status' => $request->session()->get('status'),
                /*
                 * كلمةُ مرورٍ وُلِّدت الآن — تمرّ مرّةً واحدة ولا تُحفظ.
                 *
                 * كانت تُرسل داخل نصّ التوست فتختفي بعد ثوانٍ: يقرؤها المدير
                 * نصفَ قراءة، ولا سبيل إلى استرجاعها لأنّها تُحفظ مُجزَّأةً.
                 * فيُعيد التوليد مرّةً بعد مرّة. وهي في الجلسة معمّاة (`IssuedPassword`).
                 */
                'password' => IssuedPassword::open($request->session()->get(IssuedPassword::FLASH)),
                /*
                 * رابطُ الصورة التي رُفعت الآن.
                 *
                 * تُومَض في الجلسة (`back()->with('uploaded', …)`) ويقرؤها
                 * حقلُ الصورة من `props.flash.uploaded` — وكانت تُومَض ولا
                 * تُشارَك، فيقرأ الحقلُ `undefined` ولا يمتلئ أبدًا: تُرفع
                 * الصورةُ وتُحفظ على القرص، ولا يظهر في الشاشة شيء.
                 */
                'uploaded' => $request->session()->get('uploaded'),
                // وأبعادُها كما قُرئت من الملفّ — يُريها حقلُ الصورة بنسبتها (`StoreImageUpload`)
                'uploaded_meta' => $request->session()->get('uploaded_meta'),
                /*
                 * رقمُ طلب الموقع الذي أُكّد الآن من «جديد» — تطبع عليه طابعةُ
                 * الصندوق إن ضُبطت. ويمرّ في الردّ الذي يلي النقلَ وحده.
                 */
                'websiteConfirmed' => $request->session()->get(WebsiteConfirmPrint::FLASH),
                /*
                 * رابطُ الدفع الذي أُنشئ الآن — يُعرض بنسخه ومشاركته فور إنشائه.
                 * صفٌّ للعرض (`PaymentLinks::row`) لا سرَّ فيه.
                 */
                'paymentLink' => $request->session()->get('paymentLink'),
                // ‏‏رابطُ ربط واتساب الذي أُنشئ الآن — يمرّ مرّةً ولا يُحفظ (`WhatsAppClientLinks`)
                'whatsappClientLink' => $request->session()->get('whatsappClientLink'),
                // وأكان مع إصدار الفاتورة نفسِه — «تم إصدار الفاتورة وإنشاء رابط الدفع»
                'paymentLinkIssued' => (bool) $request->session()->get('paymentLinkIssued'),
            ],

            // الرمز الخام مع كل استجابة: وسم <meta> يُطبع مرّة عند أول تحميل
            // ويتقادم فور تجديد الجلسة عند الدخول، فتُردّ النماذج التي تقرأه بـ419
            'csrf' => fn () => csrf_token(),

            'locale' => fn () => app()->getLocale(),
            // ختمُ التغيّر لمتجر المستخدم ووقتُ الخادم — نقطةُ بداية `useLiveRefresh` (`LiveStamp`)
            'liveStamp' => fn () => $user?->business_id ? LiveStamp::payload((int) $user->business_id) : null,
            'dir' => fn () => app()->getLocale() === 'en' ? 'ltr' : 'rtl',

            // قاموس الترجمة — نفس lang/en.json الذي يقرأه __() في Blade.
            // يُرسل فقط عند الإنجليزية: في العربية المفتاح هو النص نفسه فلا لزوم له.
            'translations' => fn () => app()->getLocale() === 'en' ? self::translations() : null,
        ];
    }

    /** يُقرأ الملف مرة واحدة لكل طلب لا مرة لكل مفتاح */
    private static function translations(): array
    {
        static $cache = null;

        if ($cache === null) {
            $path = lang_path('en.json');
            $cache = is_file($path) ? (json_decode(file_get_contents($path), true) ?: []) : [];
        }

        return $cache;
    }

    /**
     * من يُحمَل إليه من دفتر CRM شيءٌ مع كلّ صفحة — الجرسُ وشارتاه.
     *
     * أبوابُ CRM يحرسها `tenant` (انظر `routes/web.php`)، لكنّ هذه الخصائص
     * تُبنى مع كلّ صفحة Inertia، ومنها أبوابٌ بلا `tenant` كالملف الشخصيّ.
     * فموظّفُ المبيعات الموقوفُ أو المحذوفُ والجلسةُ مفتوحة كان يقرأ فيها
     * أسماءَ العملاء والاستفسارات. والسؤالُ هو سؤالُ `tenant` نفسُه
     * (`Tenancy::blockReason`) — لا قاعدةٌ ثانية تفترق عنه.
     */
    private function readsCrm(User $user): bool
    {
        return $user->usesCrm() && Tenancy::blockReason($user) === null;
    }
}
