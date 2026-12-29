<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Branch;
use App\Models\BranchGooglePlace;
use App\Models\Business;
use App\Models\GoogleBusinessAccount;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\PlanPolicyPrice;
use App\Models\PurgeRun;
use App\Models\Sector;
use App\Models\Setting;
use App\Models\SignupRequest;
use App\Models\Subscription;
use App\Models\SubscriptionAddon;
use App\Models\User;
use App\Models\WhatsAppConnection;
use App\Support\Activity;
use App\Support\Addons\AddonViews;
use App\Support\Addons\AdminGrants;
use App\Support\Addons\IntegrationApps;
use App\Support\Addons\PricingPolicy;
use App\Support\Agreements\AgreementEditor;
use App\Support\Billing;
use App\Support\BusinessPurge;
use App\Support\BusinessTypes;
use App\Support\ChannelAutomationsSwitch;
use App\Support\CrmAssistant;
use App\Support\CrmWhatsApp;
use App\Support\Demo;
use App\Support\GoogleBusiness;
use App\Support\GoogleReviews;
use App\Support\InstagramAutomationsSwitch;
use App\Support\InstagramPlatform;
use App\Support\InvoiceCorrectionsSwitch;
use App\Support\Lists\InMemory;
use App\Support\Lists\PlatformInvoicesList;
use App\Support\MerchantAccount;
use App\Support\NewMerchantSubscription;
use App\Support\Pagination;
use App\Support\PasswordPolicy;
use App\Support\PayrollExpenseSwitch;
use App\Support\Permissions;
use App\Support\PlanFeatures;
use App\Support\PlanLimits;
use App\Support\PlatformBilling;
use App\Support\PlatformConfig;
use App\Support\PlatformMetrics;
use App\Support\Platform\PlatformInsights;
use App\Support\Purge\Offsite;
use App\Support\Purge\Stages;
use App\Support\Purge\Vault;
use App\Support\Roles;
use App\Support\Search;
use App\Support\Sectors;
use App\Support\Signup\SignupFile;
use App\Support\Signup\SignupRequests;
use App\Support\SupportWhatsApp;
use App\Support\TillCatalogSwitch;
use App\Support\WhatsAppCampaignsSwitch;
use App\Support\WhatsAppConnections;
use App\Support\WhatsAppLinkHealth;
use App\Support\WhatsAppMerchantLink;
use App\Support\WhatsAppMode;
use App\Support\WhatsAppPrices;
use App\Support\WhatsAppTemplates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * صفحات العرض في لوحة المنصة.
 *
 * كانت كلها Route::view تجلب بياناتها من داخل قوالب Blade، على غرار ما كان
 * في لوحة صاحب المتجر. Inertia يمرّر البيانات من الخادم، فنُقل الجلب إلى هنا.
 */
class PageController extends Controller
{
    /**
     * مدن القائمة. أنواع الأنشطة لم تعد هنا: النوع صار يقرّر تصنيفات البداية
     * التي يُجهَّز بها المتجر، فمصدره الوحيد BusinessTypes::TYPES كي لا تفترق
     * قائمة الاختيار عن القائمة التي لها بذور.
     */
    private const CITIES = ['مسقط', 'صلالة', 'صحار', 'نزوى', 'صور'];

    /**
     * حالاتُ الشركة — تقرؤها الشاشةُ للاختيار، ويقرؤها الحارس للقبول.
     *
     * ومصدرٌ واحد: كان التحقّق `string|max:50` يقبل أيّ نصّ بينما الشاشة
     * تعرض ثلاثًا. وحالةٌ لا تعرفها القائمة ليست خطأً يُرى — هي شبحٌ صامت:
     * `Tenancy::BLOCKED_BUSINESS` لا تعرفها فلا يُحجب المتجر، وعدّادُ
     * «الشركات النشطة» يقارن بـ«نشط» فلا يعدّها. متجرٌ يعمل ولا يُحصى ولا
     * يُوقَف، ولا شاشةَ تستطيع أن تُعيده إلى حالةٍ معروفة.
     */
    public const STATUSES = ['نشط', 'منتهي', 'معطل', Business::AWAITING_PAYMENT];

    /**
     * عرض صفحة منصة.
     *
     * تُلحق عملة العرض بكل صفحة: مدير المنصة بلا business_id فـcontext
     * المشترك يأتي null، ولا تجد الواجهة عملة تُنسّق بها المبالغ. المصدر هنا
     * هو Demo::displayCurrency نفسه الذي كانت Demo::money تستخدمه في القوالب،
     * فيخرج نفس النص حرفًا بحرف.
     */
    /** سعرُ دورةٍ من باقة المتجر — أو `null` حين لا سعرَ معتمدًا في سياسته */
    /** سعرُ باقةٍ يُرقّى إليها المتجر بدوراتها — بسياسته؛ وما لم يُعتمد فيها فارغ */
    private static function upgradePrices(Business $business, Plan $plan): ?array
    {
        try {
            return [
                'monthly' => PricingPolicy::planPriceFor($business, $plan, 'monthly'),
                'semiannual' => PricingPolicy::planPriceFor($business, $plan, 'semiannual'),
                'yearly' => PricingPolicy::planPriceFor($business, $plan, 'yearly'),
            ];
        } catch (\DomainException) {
            return null;
        }
    }

    private static function planPrice(Business $business, string $cycle): ?float
    {
        try {
            return Billing::price($business, $cycle);
        } catch (\DomainException) {
            return null;
        }
    }

    private function page(string $component, array $props): Response
    {
        return Inertia::render($component, [...$props, 'currency' => Demo::displayCurrency()]);
    }

    /* ------------------------------ الرئيسية ------------------------------ */

    public function dashboard(): Response
    {
        // البطاقاتُ والرسمان من اللقطة التي تُحدِّثها النبضة — انظر `PlatformMetrics`
        $request = request();
        $period = PlatformInsights::period($request->query('period'), $request->query('from'), $request->query('to'));

        return $this->page('Platform/Dashboard', PlatformMetrics::dashboard() + [
            // أرقامُ المنصّة بفترتها — من جداول المنصّة وحدَها لا من مبيعات التجّار (`PlatformInsights`)
            'insights' => PlatformInsights::build($period),
            'latestBusinesses' => array_slice(Demo::businesses(), 0, 6),
            'activities' => Demo::activities(),
            'expiringSubscriptions' => array_slice(Demo::subscriptions(), 0, 5),
        ]);
    }

    /* ------------------------------ الشركات ------------------------------ */

    /**
     * Google لهذا المتجر كما تراه المنصّة — حالٌ لا إعداد.
     *
     * يربطه التاجر بنفسه: مفتاحُ الخرائط من مشروعه، وحسابُ ملفّ الأعمال
     * بإذنه. والمنصّةُ ترى أمربوطٌ هو أم لا، وأين انقطع — ولا ترى مفتاحًا
     * ولا آخرَ أحرفه ولا رمزًا، ولا زرَّ فيها يربط عن التاجر.
     *
     * @return array<string, mixed>
     */
    private static function googleView(Business $business): array
    {
        $branches = Branch::where('business_id', $business->id)->pluck('id');

        return [
            'maps' => [
                'hasKey' => GoogleReviews::keyHint($business->id) !== null,
                'enabled' => GoogleReviews::enabled($business->id),
                'linkedBranches' => BranchGooglePlace::query()->linked()->whereIn('branch_id', $branches)->count(),
                'branches' => $branches->count(),
            ],
            'business' => ['configured' => GoogleBusiness::configured()] + GoogleBusiness::status($business->id),
        ];
    }

    public function businessesCreate(Request $request): Response
    {
        $options = $this->businessOptions();

        return $this->page('Platform/Businesses/Create', [
            'options' => $options,
            /*
             * القطاعُ المحدَّد سلفًا — من صفحة القطاع (`?sector=`)، أو الوحيدُ النشط.
             *
             * وقطاعٌ في الرابط لا يُقرأ إلّا إن كان بين النشطة: رابطٌ قديمٌ لقطاعٍ
             * أُطفئ لا يفتح إضافةً إليه.
             */
            'sectorId' => collect($options['sectors'])->firstWhere('id', (int) $request->query('sector'))['id']
                ?? (count($options['sectors']) === 1 ? $options['sectors'][0]['id'] : null),
        ]);
    }

    public function businessesShow(string $id): Response
    {
        $business = Demo::business($id);
        abort_if(empty($business), 404);

        $counts = Demo::businessCounts($business['id']);
        $overview = Demo::businessOverview($business['id']);
        $model = Business::with('plan')->findOrFail($business['id']);

        return $this->page('Platform/Businesses/Show', [
            'business' => [
                ...$business,
                'logo' => self::logoUrl($business['logo']),
                'tier' => $model->tier,
                // بريد الدخول — أوّل ما يُسأل عنه حين يتصل التاجر
                'owner_email' => MerchantAccount::owner($model)?->email,
            ],
            /*
             * اشتراك هذا المتجر بمعرّفه لا باسمه.
             *
             * مطابقةُ الاسم تخلط متجرين تسمّيا بالاسم نفسه — وهو وارد: «مخبز
             * الرحمة» في صلالة وآخر في نزوى — فيُعرض في ملفّ أحدهما اشتراكُ
             * الآخر وتاريخُ انتهائه. والأحدث أولى حين تكون له دورات كثيرة.
             */
            // والتجديدُ المعلّق ليس «الاشتراك الحالي»: لم يمنح يومًا بعد — يُعرض في `renewal.pending`
            'subscription' => collect(Demo::subscriptions())->first(fn ($s) => $s['business_id'] == $business['id']
                && ! in_array($s['status'], [Billing::SUB_PENDING, Billing::SUB_CANCELLED], true)),
            /*
             * وبابُ الحذف النهائيّ — يُرسم إن كان مفتوحًا على هذا الخادم.
             *
             * والشاشةُ تقرأ ولا تقرّر: المسارُ نفسُه يردّ ٤٠٤ حين يكون المفتاح
             * مُقفلًا (`BusinessController::purge`)، فإخفاءُ الزرّ راحةٌ للعين
             * لا حراسة.
             */
            'purge' => BusinessPurge::enabled(),
            /*
             * وحالُ آخرِ محاولةٍ — فمن فتح الصفحة بعد أن أغلقها يجد أين وصلت.
             *
             * ولا بصمةَ ولا مسارَ هنا: الشاشةُ تقول «أين وصل» لا «أين الملفّ».
             */
            'purgeRun' => BusinessPurge::enabled()
                ? PurgeRun::where('business_id', (int) $business['id'])->first(['status', 'stage', 'error'])
                : null,
            'stats' => [
                ['label' => __('الفروع'), 'value' => (string) $business['branches'], 'icon' => 'git-branch', 'color' => 'primary'],
                ['label' => __('الموظفون'), 'value' => (string) $counts['employees'], 'icon' => 'users', 'color' => 'info'],
                ['label' => __('المنتجات'), 'value' => (string) $counts['products'], 'icon' => 'package', 'color' => 'secondary'],
                ['label' => __('الطلبات'), 'value' => (string) $counts['orders'], 'icon' => 'shopping-bag', 'color' => 'success'],
            ],
            'overview' => [
                'sales' => Demo::money($overview['sales']),
                'orders' => $overview['orders'],
                'average' => Demo::money($overview['average']),
            ],
            // مقيّدة بمعرّف هذه الشركة لا بالنشاط الحالي — انظر Demo::businessOrders
            'branches' => Demo::businessBranches($business['id']),
            'orders' => Demo::businessOrders($business['id']),
            /*
             * الاستهلاك مقابل سقف الباقة.
             *
             * حدٌّ يُفرض عند الإنشاء يجب أن يُرى قبل أن يُصطدَم به: من بلغ
             * سقفه هو المرشَّح للترقية، ولا سبيل لمعرفته إن لم يُعرض.
             */
            'usage' => PlanLimits::usage($model),
            // سياسةُ تسعير المتجر وإضافاتُه — استحقاقاتٍ وطلبات (`Addons\AddonViews`)
            'addons' => AddonViews::forBusiness($model),
            'renewal' => [
                // وسعرُ الباقة في سياسة المتجر — وبلا سعرٍ معتمدٍ فيها فراغٌ لا صفحةُ خطأ
                'monthly' => self::planPrice($model, 'monthly'),
                'semiannual' => self::planPrice($model, 'semiannual'),
                'yearly' => self::planPrice($model, 'yearly'),
                'endsAt' => optional($model->ends_at)->format('Y-m-d'),
                'status' => $model->status,
                /*
                 * الترقيةُ في الحساب نفسِه — تجربةٌ إلى مدفوع، أو باقةٌ إلى أخرى — بسعر
                 * كلّ باقةٍ في سياسة المتجر. تُفوتَر الآن وتسري بالسداد (`Billing::upgrade`).
                 */
                // ومن قطاع المتجر وحده — والخادمُ يردّ غيرَها (`Sectors::assertPlanFits`)
                'upgrades' => Plan::offered()->where('id', '!=', (int) $model->plan_id)->where('sector_id', $model->sector_id)->orderBy('monthly_price')->get()
                    ->map(fn (Plan $p) => ['id' => $p->id, 'name' => $p->name, 'prices' => self::upgradePrices($model, $p)])
                    ->values()->all(),
                /*
                 * فاتورةُ التجديد التي تنتظر سدادها — والأزرارُ تُطفأ ما دامت.
                 *
                 * تجديدٌ معلّقٌ واحد للمتجر (`Billing::renew`)، فيُقال لمدير
                 * المنصّة أيّ فاتورةٍ تنتظر وبكم، لا أن يضغط فيُرفض.
                 */
                'pending' => ($p = Billing::pendingRenewal($model)) ? [
                    'invoice_id' => $p->invoice_id,
                    'number' => $p->invoice?->number,
                    'cycle' => $p->cycle,
                    // وفاتورةُ ترقيةٍ تقول إلى أين — والمتجرُ على باقته حتى تُسدَّد
                    'upgrade_to' => $p->from_plan_id ? $p->plan?->name : null,
                    'amount' => (float) $p->amount,
                    'issued' => optional($p->invoice?->issued_at)->format('Y-m-d'),
                ] : null,
                // فواتيرُ المتجر غيرُ المدفوعة كلُّها — تجديداتٍ ورسائل
                'unpaid' => Invoice::where('business_id', $model->id)->where('status', Billing::UNPAID)
                    ->orderByDesc('id')->get()
                    ->map(fn (Invoice $i) => [
                        'id' => $i->id,
                        'number' => $i->number,
                        'amount' => (float) $i->amount,
                        'date' => optional($i->issued_at)->format('Y-m-d'),
                        'kind' => $i->kind,
                    ])->all(),
            ],
            // واتساب هذا المتجر: حدُّه واستهلاكه وأذونه — بلا رمزٍ ولا سرّ
            'whatsapp' => WhatsAppController::businessView($model),
            // ووسيلة استعادته: العنوان وحاله — أوّل ما يُسأل عنه حين يتّصل صاحبه
            'recovery' => PasswordPolicy::recoveryOpen() ? RecoveryController::view($model) : null,
            'google' => self::googleView($model),
            /*
             * مستنداتُ الشركة — ما صدر لها من قسم المستندات، موقَّعًا وغيرَ موقَّع.
             *
             * المستندُ يُربط بالشركة ساعةَ يُصدر لها (`client_business_id`)، فيُرى
             * هنا مع ملفّها ولا يضيع بين مستندات العملاء كلّهم. ومنها يُصدر لها
             * مستندٌ جديد والشركةُ مختارةٌ في نافذته.
             */
            'documents' => DocumentController::forCompany($model->id),
            // قطاعاتُها ونشاطُها، وهل هي في تجربةٍ تُرقّى أو تُمدَّد من هنا
            'classification' => [
                'type' => $model->type,
                'sector_ids' => Sectors::of($model),
                'plan_sector_id' => $model->plan?->sector_id,
                'sectors' => Sector::orderBy('sort')->orderBy('id')->get(['id', 'name', 'name_en', 'icon', 'active'])->all(),
            ],
            'trial' => [
                'on' => IntegrationApps::onTrial($model),
                'subscribed' => IntegrationApps::subscribed($model),
                'blocker' => SignupRequests::conversionBlocker($model),
                'open_request' => SignupRequest::where('converts_business_id', $model->id)->whereNotIn('status', [SignupRequests::COMPLETED, SignupRequests::CANCELLED])->value('id'),
                'interests' => SubscriptionAddon::whereIn('id', (array) (SignupRequest::where('business_id', $model->id)->first()?->payload['interests']['addons'] ?? []))->pluck('name')->all(),
            ],
            // التطبيقاتُ المتاحةُ لها بحالتها — والاستحقاقاتُ نفسُها في `addons`
            'apps' => collect(IntegrationApps::rows())->map(fn ($a) => array_diff_key($a, ['companies' => 1, 'subscribers' => 1]) + ['mode' => $a['plans'][(string) $model->plan_id] ?? null])->all(),
            // اتفاقُ الشركة كما يحكم به النظام: لكلّ ميزةٍ مصدرُها، ولكلّ حدٍّ سقفُه، وسجلُّ نسخه (`AgreementEditor`)
            'agreement' => AgreementEditor::state($model),
            // ملفُّها الماليّ: طلبُ تسجيلها ووثائقُه، فواتيرُها ومدفوعاتُها، مرفقاتُها وسجلُّ نشاطها
            'file' => SignupFile::forBusiness($model, SignupRequestController::routes()),
        ]);
    }

    /**
     * أرشيفاتُ الشركات المحذوفة — لمدير المنصّة وحدَه.
     *
     * ═══ وما يُعرض وما لا يُعرض ═══
     *
     * يُعرض: اسمُ الشركة ومعرّفُها، ومن حذفها ومتى، وأين وصلت العمليّة،
     * وأعدادُ ما مُحي، وبصمةُ الأرشيف — بها يُتحقّق من الملفّ بعد تنزيله.
     *
     * ولا يُعرض: مسارٌ على القرص، ولا مسارٌ في التخزين البعيد، ولا اسمُ
     * دلوٍ ولا مفتاح. فمن أراد الملفَّ يمرّ ببابِ التنزيل، وهو يُقيَّد.
     *
     * وفتحُ الصفحة نفسُه يُقيَّد: «مَن نظر في أرشيفات الحذف ومتى» سؤالٌ
     * يُسأل يومَ يُسأل عن بيانات تاجرٍ مُحيت.
     */
    public function businessesPurges(): Response
    {
        abort_unless(BusinessPurge::enabled(), 404);

        $runs = PurgeRun::orderByDesc('id')->get();

        Activity::log('viewed', __('فتح أرشيفات الحذف النهائي (:n)', ['n' => $runs->count()]), [
            'business_id' => null,
            'icon' => 'archive',
            'color' => 'secondary',
        ]);

        return $this->page('Platform/Businesses/Purges', [
            /*
             * أنسخةُ الأرشيف على الخادم نفسِه؟ — تُقال في الشاشة لا في `.env`.
             *
             * من ضبط ذلك يعرف ما فعل يومَها. ومن يفتح هذه الشاشة بعد سنتين
             * ليطلب أرشيفَ شركةٍ زالت لا يقرأ إعداداتِ الخادم — فيحسب أنّ
             * للأرشيف نسخةً بعيدةً. والفرقُ يظهر يومَ يعطب القرص، وحينها لا
             * شيءَ يُقال.
             */
            'same_server' => Offsite::onSameServer(),
            'runs' => $runs->map(fn (PurgeRun $r) => [
                'id' => $r->id,
                'business_id' => $r->business_id,
                'business_name' => $r->business_name,
                'by' => $r->requested_by_name,
                'status' => $r->status,
                'label' => Stages::label($r),
                'touched' => Stages::touched($r),
                'rows' => $r->rows_total,
                'users' => $r->users_deleted,
                'files' => $r->files_deleted,
                'failures' => count($r->failures ?? []),
                'verified' => $r->verified_at !== null,
                /* بصمةٌ مقتطعة — تكفي للمطابقة بالعين ولا تُطيل السطر */
                'sha' => $r->archive_sha256 === null ? null : substr($r->archive_sha256, 0, 16),
                'bytes' => $r->archive_bytes,
                'available' => Vault::available($r),
                'error' => $r->error,
                'at' => $r->created_at?->format('Y-m-d H:i'),
            ])->all(),
        ]);
    }

    public function businessesEdit(string $id): Response
    {
        $business = Demo::business($id);
        abort_if(empty($business), 404);

        $model = Business::find($business['id']);

        return $this->page('Platform/Businesses/Edit', [
            'business' => [
                ...$business,
                // العنوان وتاريخا الاشتراك كانت قيمًا ثابتة في القالب
                'address' => $model?->address,
                'plan_id' => $model?->plan_id,
                'sector_id' => $model?->sector_id,
                'starts_at' => optional($model?->starts_at)->format('Y-m-d'),
                'ends_at' => optional($model?->ends_at)->format('Y-m-d'),
                'tier' => $model?->tier,
                'storefront_theme' => $model?->storefront_theme,
                // ومفتاحُ البوتيكات — منطقٌ لا نصّ، والغائبُ مغلق
                'boutiques_enabled' => (bool) ($model?->boutiques_enabled ?? false),
                // ومستحقّاتُ مكوّنات البوتيك — مفتاحٌ تحته، مطفأٌ افتراضًا (`BoutiqueDues::active`)
                'boutique_components_enabled' => (bool) ($model?->boutique_components_enabled ?? false),
                // والإهداءُ في المتجر الإلكترونيّ — مثلُه، والغائبُ مغلق (`Store\GiftOrders`)
                'gift_orders_enabled' => (bool) ($model?->gift_orders_enabled ?? false),
                // وملاحظاتُ العميل وتعديلُ أصناف الفاتورة — مثلُه (`NotesAndEdits`)
                'order_notes_and_edits_enabled' => (bool) ($model?->order_notes_and_edits_enabled ?? false),
                // وسندُ التسليم الحراريّ لطلبات الموقع — مثلُه (`DeliveryPaper::thermalOn`)
                'thermal_delivery_note_enabled' => (bool) ($model?->thermal_delivery_note_enabled ?? false),
                // وتجهيزُ فواتير العملاء بعد الدفع — مثلُه (`CustomerInvoicePreparations::on`)
                'customer_invoice_preparation_enabled' => (bool) ($model?->customer_invoice_preparation_enabled ?? false),
                'logo_url' => self::logoUrl($model?->logo),
                // حساب الدخول يُعرض ولا يُعاد إنشاؤه من هنا
                'owner_email' => $model ? MerchantAccount::owner($model)?->email : null,
                // ويُعرض زرُّ المنحة الإداريّة لمن يُسأل عنها وحده — والسابقةُ لا
                'grantable' => $model ? AdminGrants::asked($model) : false,
            ],
            'options' => $this->businessOptions(),
            // ومستنداتُ الشركة أسفلَ النموذج — كما في صفحة عرضها
            'documents' => DocumentController::forCompany((int) $business['id']),
        ]);
    }

    /* --------------------------- الاشتراكات --------------------------- */

    public function subscriptionsIndex(): Response
    {
        $s = Demo::subscriptionStats();

        return $this->page('Platform/Subscriptions/Index', [
            'stats' => [
                // المشتركون والمجرّبون رقمان لا رقم: خلطهما يقول خمسةً وفيهم
                // اثنان لم يدفعا ريالًا
                ['label' => __('المشتركون'), 'value' => (string) $s['active'], 'icon' => 'badge-check', 'color' => 'success'],
                ['label' => __('في التجربة'), 'value' => (string) $s['trialing'], 'icon' => 'hourglass', 'color' => $s['trialing'] > 0 ? 'warning' : 'secondary'],
                ['label' => __('منتهية'), 'value' => (string) $s['expired'], 'icon' => 'badge-x', 'color' => 'danger'],
                ['label' => __('الإيراد الشهري'), 'value' => Demo::money($s['monthly_revenue']), 'icon' => 'wallet', 'color' => 'primary'],
            ],
            'subscriptions' => Demo::subscriptions(),
            'planNames' => Plan::orderBy('id')->pluck('name')->all(),
            'planOptions' => SubscriptionController::planOptions(),
        ]);
    }

    public function plans(): Response
    {
        $sectors = Sector::orderBy('sort')->orderBy('id')->get(['id', 'name', 'active']);

        return $this->page('Platform/Subscriptions/Plans', [
            'plans' => self::planCards(Plan::orderBy('id')->get()),
            'capabilityOptions' => PlanFeatures::options(),
            // وقطاعُ الباقة الجديدة يُختار هنا حين يتعدّد — ومن صفحة القطاع يصل معها
            'sectors' => $sectors->map(fn ($s) => ['id' => $s->id, 'name' => $s->name, 'active' => (bool) $s->active])->all(),
        ]);
    }

    /**
     * بطاقاتُ الباقات — شكلٌ واحدٌ تقرؤه صفحةُ الباقات وتبويبُ باقات القطاع.
     *
     * @param  Collection<int, Plan>  $plans
     */
    public static function planCards(Collection $plans): array
    {
        // سعرُ الاشتراك الجديد حين يُفتح نظامُ الإضافات — وسعرُ الصفّ يبقى لمتاجر السياسة السابقة
        $new = PlanPolicyPrice::whereIn('plan_id', $plans->pluck('id'))->where('policy', PricingPolicy::ADDONS)->get()->keyBy('plan_id');
        $addons = PricingPolicy::forNewMerchant() === PricingPolicy::ADDONS;
        $shops = Business::real()->whereIn('plan_id', $plans->pluck('id'))->selectRaw('plan_id, COUNT(*) as n')->groupBy('plan_id')->pluck('n', 'plan_id');

        return $plans->map(fn (Plan $p) => [
            'id' => $p->id,
            'name' => $p->name,
            'name_en' => $p->name_en,
            'code' => $p->code,
            'monthly' => (float) $p->monthly_price,
            'semiannual' => $p->semiannual_price === null ? null : (float) $p->semiannual_price,
            'yearly' => (float) $p->yearly_price,
            'addons_policy' => $addons,
            'new_price' => ($r = $new->get($p->id)) ? [
                'monthly' => (float) $r->monthly_price, 'semiannual' => $r->semiannual_price === null ? null : (float) $r->semiannual_price, 'yearly' => (float) $r->yearly_price,
            ] : null,
            'businesses' => (int) ($shops[$p->id] ?? 0),
            'offered' => (bool) $p->for_new_subscriptions,
            'combined' => (bool) $p->for_combined,
            'color' => $p->color,
            'popular' => (bool) $p->is_popular,
            'features' => $p->features ?? [],
            // السقوف تُحرَّر من الشاشة الآن، فتُقرأ فيها
            'max_branches' => $p->max_branches,
            'max_employees' => $p->max_employees,
            'max_products' => $p->max_products,
            /*
             * ما تفتحه الباقة — و`null` تعني «كلّ شيء» لا «لا شيء».
             *
             * تُرسل كما هي لا مُسوّاةً إلى قائمةٍ فارغة: الفرق بينهما هو
             * الفرق بين باقةٍ لم تُضبط بعد وباقةٍ أُغلقت عمدًا، والشاشة
             * تحتاج أن تقول أيّهما.
             */
            'capabilities' => $p->capabilities,
            'sector_id' => $p->sector_id,
        ])->values()->all();
    }

    public function invoices(): Response
    {
        $s = Demo::invoiceStats();

        return $this->page('Platform/Subscriptions/Invoices', [
            'stats' => [
                ['label' => __('إجمالي المدفوع'), 'value' => Demo::money($s['paid']), 'icon' => 'circle-check', 'color' => 'success'],
                ['label' => __('إجمالي غير المدفوع'), 'value' => Demo::money($s['unpaid']), 'icon' => 'circle-alert', 'color' => 'danger'],
                ['label' => __('عدد الفواتير'), 'value' => (string) $s['count'], 'icon' => 'file-text', 'color' => 'primary'],
            ],
            // البحثُ والحالةُ والترتيبُ على الخادم — والتصديرُ يقرأ ما رُشّح كلَّه
            ...(function () {
                $request = request();
                $page = InMemory::page(PlatformInvoicesList::rows($request), $request, 25);

                return [
                    'invoices' => $page->items(),
                    'pagination' => Pagination::meta($page),
                    'filters' => [
                        'q' => Search::term($request),
                        'status' => PlatformInvoicesList::status($request),
                        'sort' => in_array($request->query('sort'), PlatformInvoicesList::SORTS, true) ? $request->query('sort') : null,
                        'dir' => $request->query('dir') === 'asc' ? 'asc' : 'desc',
                    ],
                    'sorts' => PlatformInvoicesList::SORTS,
                ];
            })(),
        ]);
    }

    /* ---------------------------- المستخدمون ---------------------------- */

    public function usersShow(string $id): Response
    {
        /*
         * صفٌّ واحد باستعلامٍ واحد.
         *
         * كان يُنادى `Demo::platformUser` فيُحمّل كلَّ مستخدمي المنصّة بشركاتهم
         * إلى الذاكرة ثمّ يلتقط منهم واحدًا. عشرة اليوم، وعشرة آلاف حين يكبر —
         * وفتحُ ملفٍّ واحد يقرأ الجدول كلَّه. (وقد رُفعت تلك الدالّة بعدها:
         * بقيت بلا مُنادٍ تخترع وجهًا عشوائيًّا وتقرأ كلّ المستأجرين.)
         */
        $model = User::with('business.plan')->find($id);
        abort_if($model === null, 404);

        return $this->page('Platform/Users/Show', [
            'user' => [
                'id' => $model->id,
                'name' => $model->name,
                'email' => $model->email,
                'phone' => $model->phone,
                'business_id' => $model->business_id,
                'business' => $model->business?->name ?? __('المنصة'),
                'role' => $model->roleLabel(),
                'status' => $model->status,
                'last_login' => optional($model->last_login_at)->format('Y-m-d H:i') ?? '—',
                'created' => optional($model->created_at)->format('Y-m-d') ?? '—',
                // القيم القابلة للتعديل تُقرأ من السجل نفسه لا من التسمية المعروضة
                'role_key' => $model->role,
                // كانت «الباقة الاحترافية» نصًّا ثابتًا تحت اسم الشركة
                'business_plan' => $model->business?->plan?->name,
                // «دخول كمستخدم» يُرسم لمن يُدخل فعلًا — والقاعدةُ قاعدةُ الخادم نفسُها
                'can_enter' => ImpersonationController::refusal($model) === null,
            ],
            'activities' => Demo::userActivities($model->id),
            'roles' => $this->roleOptions(),
            // ربطُ الحساب بمتجره صار قابلًا للإصلاح — كان يُثبَّت عند الإنشاء وحده
            'businesses' => Business::orderBy('name')->get()
                ->map(fn ($b) => ['label' => $b->name, 'value' => $b->id])->all(),
            'permissions' => $this->permissionsFor($model),
            // «تتبع الدور» جملةٌ تكذب على من خُصّصت صلاحياته يدويًّا
            'permissions_manual' => $model->hasManualPermissions(),
        ]);
    }

    /**
     * صلاحيات المستخدم كما تُفرض فعلًا — لا كما يقترحها دورُه.
     *
     * كانت تُشتقّ من الدور وحده، بينما `User::allows()` تقول غير ذلك: إن
     * خصّص التاجرُ صلاحيات موظّفه يدويًّا فقائمتُه تُلغي خريطة الدور كلَّها.
     * فكاشيرٌ مُنح «المخزون» وحده كان يظهر هنا: لوحة التحكم ✓ نقطة البيع ✓
     * المخزون ✗ — عكسُ واقعه في الخانات الثلاث. وشاشةُ تدقيقٍ تُخطئ أسوأ من
     * غيابها: من يقرؤها لا يعيد الفحص.
     *
     * والتسميات من `Permissions::sectionLabels()` لا من قائمةٍ محلّيّة كانت
     * تُعدّد أقسامًا لا وجود لها (تقارير، ربحية، فروع…).
     */
    private function permissionsFor(?User $user): array
    {
        $labels = Permissions::sectionLabels();

        return collect(Permissions::sections())
            ->map(fn ($section) => [
                'label' => $labels[$section] ?? $section,
                'granted' => (bool) $user?->allows($section),
            ])->all();
    }

    /* ------------------------------ التقارير ------------------------------ */

    public function reports(): Response
    {
        // وأرقامُ الفترة للصفحة وحدَها: نبضةٌ في الخلفيّة لا تبدّل فترةً اختيرت
        return $this->page('Platform/Reports/Index', $this->reportsPayload() + [
            'insights' => PlatformInsights::build(PlatformInsights::period(request()->query('period'), request()->query('from'), request()->query('to'))),
        ]);
    }

    /**
     * نبضةُ التقارير — الحمولةُ نفسُها التي فُتحت بها الصفحة، لا بعضُها.
     *
     * «الإيرادات الشهرية» وبطاقةُ «إجمالي إيرادات الاشتراكات» فوقها تتبدّلان
     * بفاتورةٍ تُسدَّد والصفحةُ مفتوحة. فلو حُدِّث الرسمُ وحده لقالت الشاشةُ
     * رقمين عن اللحظة نفسِها — فتُحدَّث كلُّها من دالّةٍ واحدة، كنبضة تقارير
     * التاجر (`ReportFeedController`).
     */
    public function reportsFeed(): JsonResponse
    {
        return response()->json($this->reportsPayload() + ['updated_at' => now()->format('H:i:s')]);
    }

    /** @return array<string, mixed> */
    private function reportsPayload(): array
    {
        $subs = Demo::subscriptionStats();
        $dist = Demo::planDistribution();

        return [
            // كانت هذه البطاقات أرقامًا ثابتة (52,640 ر.ع و120 و128 …)
            'cards' => [
                ['title' => __('تقرير الإيرادات'), 'desc' => __('إجمالي إيرادات الاشتراكات'), 'icon' => 'wallet', 'color' => 'primary',
                    'value' => Demo::money(Invoice::where('status', 'مدفوعة')->sum('amount'))],
                ['title' => __('تقرير الاشتراكات'), 'desc' => __('الاشتراكات النشطة والمنتهية'), 'icon' => 'refresh-cw', 'color' => 'success',
                    'value' => (string) ($subs['active'] + $subs['trialing'] + $subs['expired'])],
                ['title' => __('تقرير الشركات'), 'desc' => __('الشركات المسجلة في المنصة'), 'icon' => 'building-2', 'color' => 'info',
                    'value' => (string) Business::real()->count()],
                ['title' => __('تقرير الأنشطة'), 'desc' => __('سجل الأنشطة والعمليات'), 'icon' => 'activity', 'color' => 'warning',
                    'value' => (string) ActivityLog::count()],
            ],
            // والتعريفُ تعريفُ لوحة المنصّة: الدالّةُ نفسُها لا نسخةٌ منها
            'revenueSeries' => Demo::revenueSeries(),
            'planDistribution' => $dist,
            'planSummary' => $this->planSummary(),
            // والعملةُ كما يضيفها `page` — فالنبضةُ تُرسل ما تُرسله الصفحة
            'currency' => Demo::displayCurrency(),
        ];
    }

    /**
     * ملخّص الباقات — كان جدولًا من ثلاثة صفوف مكتوبة يدويًا في القالب،
     * أرقامها ثابتة لا علاقة لها بالاشتراكات الفعلية.
     */
    private function planSummary(): array
    {
        $rows = Subscription::with('plan')->where('status', 'نشط')->get()
            ->groupBy(fn ($s) => $s->plan?->name ?? __('بدون باقة'));
        $totalSubs = $rows->sum(fn ($g) => $g->count());

        return $rows->map(function ($group, $name) use ($totalSubs) {
            $monthly = (float) $group->sum('amount');

            return [
                'plan' => $name,
                'subs' => $group->count(),
                'monthly' => $monthly,
                'yearly' => $monthly * 12,
                'pct' => $totalSubs > 0 ? round(($group->count() / $totalSubs) * 100) : 0,
            ];
        })->values()->all();
    }

    /* ----------------------------- الإعدادات ----------------------------- */

    public function settings(): Response
    {
        return $this->page('Platform/Settings/Index', [
            'settings' => $this->platformSettings(),
            // حال البريد كما هو على الخادم — لا كما حُفظ في الشاشة
            'mail' => PlatformConfig::mailStatus(),
            /*
             * ‏‏ومفتاحُ كتالوج الصندوق على الجهاز كما يقرؤه الصندوقُ الآن — لا كما حُفظ وحده:
             * إطفاءُ الخادم (`POS_CATALOG_ON_DEVICE`) يغلبه، وصفٌّ لا يُقرأ يعني «مطفأ».
             * ومعه آخرُ ما تبدّل فيه، من سجلّ النشاط.
             */
            'posCatalog' => TillCatalogSwitch::state(),
            // ‏‏ومفتاحُ إيقاف تعديل فواتير العملاء — خطّةُ الرجوع (`InvoiceCorrectionsSwitch`)
            'invoiceCorrections' => InvoiceCorrectionsSwitch::state(),
            // ‏‏ومفتاحُ إيقاف الرواتب في المصاريف الشهرية (`PayrollExpenseSwitch`) — مشغَّلٌ افتراضًا
            'payrollExpenses' => PayrollExpenseSwitch::state(),
            /*
             * ‏‏وكيف يربط التجّارُ الجدد واتسابهم، وجاهزيّةُ الربط بضغطة عبر تطبيق أبعاد — وآخرُ ما
             * تبدّل فيهما. ولا سرَّ فيه: سرُّ التطبيق يُقال «موجود» أو «ناقص» (`WhatsAppMerchantLink`).
             */
            'whatsappLink' => WhatsAppMerchantLink::state(),
            // ‏‏وكلفةُ رقم أبعاد المشترك: تصنيفُ Meta وتقديرُها — ولا مبلغَ من عندنا
            'whatsappSharedCost' => WhatsAppPrices::sharedView(),
            // ‏‏ولمن تُفتح أتمتةُ الردود بالكلمات — مقفلةٌ افتراضًا (`ChannelAutomationsSwitch`)
            'channelAutomations' => ChannelAutomationsSwitch::state(),
            // ‏‏ولمن تُفتح حملاتُ واتساب — مقفلةٌ افتراضًا (`WhatsAppCampaignsSwitch`)
            'whatsappCampaigns' => WhatsAppCampaignsSwitch::state(),
            // ‏‏وتطبيقُ إنستقرام ولمن يُفتح ربطُه، والعناوينُ التي تُلصق في لوحة Meta (`InstagramPlatform`)
            'instagram' => InstagramPlatform::state(),
            // ‏‏وأتمتةُ إنستقرام بمفتاحها — تتبع واتساب حتى يُضبط (`InstagramAutomationsSwitch`)
            'instagramAutomations' => InstagramAutomationsSwitch::state(),
            // فوترةُ المنصّة: شعارُها فقط — لا قوالب Meta للإرسال (الإرسال حرٌّ داخل النافذة)
            'billing' => [
                'logo' => PlatformBilling::logoUrl(),
            ],
            /*
             * الباقات بأسمائها لتُختار لا لتُكتب.
             *
             * «الباقة الافتراضية» كانت حقلًا نصّيًّا يُطابَق بالحرف: مسافةٌ
             * زائدة أو باقةٌ أُعيدت تسميتُها تعني متجرًا يُضاف بلا باقة —
             * ولا شيء في الشاشة يقول إن الحقل لم يعد يطابق شيئًا.
             */
            'plans' => Plan::orderBy('id')->pluck('name')
                ->map(fn ($n) => ['label' => $n, 'value' => $n])->all(),
            /*
             * حال الوصلة المشتركة — بلا رمز.
             *
             * `publicView` هو الباب: تمرير النموذج نفسه كان يُخرج الرمز إلى
             * المتصفّح مهما كان `$hidden` عليه.
             */
            /*
             * خرائطُ Google في المنصّة — أعدادٌ لا مفاتيح.
             *
             * لا مفتاحَ لأبعاد: كلُّ تاجرٍ يربطها بمفتاحه من مشروعه في Google
             * Cloud ويدفع لـGoogle هو. فلا يصل هذه الشاشةَ مفتاحٌ ولا تلميحُ
             * مفتاح — كم متجرًا ربطها، وكم فرعًا رُبط، وحسب.
             */
            'googleHealth' => [
                'shopsWithKey' => Setting::whereNotNull('business_id')
                    ->where('key', 'google_api_key')->where('value', '!=', '')
                    ->distinct()->count('business_id'),
                'linkedBranches' => BranchGooglePlace::query()->linked()->count(),
                'branches' => Branch::count(),
                /*
                 * وملفُّ الأعمال (التقييمات والردّ): عميلُ OAuth للمنصّة مهيّأ؟
                 * وكم متجرًا ربط حسابه، وكم انقطع إذنُه. أعدادٌ لا رموز.
                 */
                'gbpConfigured' => GoogleBusiness::configured(),
                'gbpConnected' => GoogleBusinessAccount::whereNull('revoked_at')->whereNotNull('refresh_token')->count(),
                'gbpErrors' => GoogleBusinessAccount::whereNull('revoked_at')->whereNotNull('last_error')->count(),
                'gbpBlocked' => GoogleBusinessAccount::whereNull('revoked_at')->whereNotNull('api_blocked_at')->count(),
            ],
            /*
             * ومن يستطيع أن يكلّمنا على واتساب — عددٌ محسوبٌ لا وعد.
             *
             * القناةُ تُشعَل ثمّ لا يصل شيء فيُظنّ العطبُ في الربط، والسببُ
             * أنّ أصحابَ المتاجر لم يكتبوا أرقامهم. فيُقال قبل أن يُسأل.
             */
            'supportReach' => SupportWhatsApp::reach(),
            /*
             * ورقمُ الإشعارات بغرضه صراحةً.
             *
             * كانت تأخذ **أحدثَ** وصلةِ منصّة أيًّا كان غرضُها. فيومَ رُبط رقمُ
             * مبيعاتٍ ثانٍ، كانت هذه الشاشة ستعرضه على أنّه «رقم أبعاد
             * المشترك» — ومقبضُ «استقبال رسائل الدعم» فوقه سيكتب في الصفّ
             * الخطأ. والأسوأ أنّ «فصل الرقم» كان سيُطفئ رقمَ المبيعات
             * والمشغّلُ يظنّه يُطفئ الإشعارات.
             */
            'whatsapp' => WhatsAppConnections::publicView(
                WhatsAppConnection::query()->platform()
                    ->where('purpose', WhatsAppMode::PURPOSE_NOTIFICATIONS)
                    ->orderByDesc('id')->first(),
                withIds: true,
            ),
            /*
             * وحالُ القوالب عند ميتا — آخرُ حلقةٍ قبل أن تخرج الرسالة.
             *
             * ═══ ولمَ تُعرض هنا لمالك المنصّة ═══
             *
             * التاجرُ يرى سطرًا واحدًا: «قوالب أبعاد قيد المراجعة». وهذا
             * كلُّ ما يعنيه — هو لا يملك منها شيئًا. أمّا مالكُ المنصّة فهو
             * من يُنشئها ومن ينتظر ردَّ ميتا، وكان لا سبيل له إلى معرفة
             * أيُّها اعتُمد إلّا أن يفتح لوحة ميتا أو يسأل.
             *
             * وسطرٌ يُقرأ هنا أرخصُ من سؤالٍ يُطرح كلَّ يوم.
             */
            'whatsappTemplates' => WhatsAppTemplates::platformStatus(),
            /*
             * وحالُ مزوّد الذكاء الاصطناعيّ — اسمُه وهل هو صالحٌ للنداء.
             *
             * ولا يخرج المفتاحُ ولا طرفٌ منه: `ready` سؤالٌ عن وجوده لا عن
             * قيمته. ومقبضٌ يُعرض فوق مزوّدٍ غائبٍ لا يُدير شيئًا — فيُقال
             * حالُه قبل المقبض.
             */
            'aiProvider' => [
                'ready' => CrmAssistant::provider()->ready(),
                'name' => CrmAssistant::provider()->name(),
            ],
            /* ورقمُ المبيعات وصلةٌ ثانيةٌ تُعرض وحدَها — نطاقان لا يختلطان */
            'salesWhatsapp' => WhatsAppConnections::publicView(
                WhatsAppConnection::query()->platform()
                    ->where('purpose', WhatsAppMode::PURPOSE_CRM_SALES)
                    ->orderByDesc('id')->first(),
                withIds: true,
            ),
            /*
             * وأيُّ خطٍّ يحمل دفترَ المبيعات فعلًا — لا أيُّهما ضُبط.
             *
             * مقبضٌ مُدارٌ وخطٌّ يعمل شيئان: يُفتح الإذن ولا رقمَ إشعاراتٍ
             * موصولًا فلا يصل شيء. والشاشةُ تقول ما يجري لا ما نويناه.
             */
            'crmLine' => [
                'shared' => CrmWhatsApp::shared(),
                'onNoticeLine' => CrmWhatsApp::sharingNoticeLine(),
                'connected' => CrmWhatsApp::connected(),
            ],
            /*
             * وأرقامُ المتاجر المستقلّة كلُّها: أيصلنا ما يكتبه زبائنُها؟
             *
             * من الأعمدة المخزّنة وحدها — فتحُ الشاشة لا يُنادي ميتا، ولا يخرج
             * رمزٌ ولا معرّفُ رقمٍ ولا تطبيقٍ آخر (`WhatsAppLinkHealth::fleet`).
             */
            'ownNumbers' => WhatsAppLinkHealth::fleet(),
        ]);
    }

    /**
     * إعدادات المنصة المحفوظة (business_id = null) مدمَجة فوق الافتراضيات.
     *
     * القالب كان يطبع القيم الافتراضية في value= مباشرة ولا يقرأ المحفوظ إلا
     * لمربّعات الاختيار، فكل حقل نصّي يعود لقيمته الأولى بعد الحفظ.
     */
    private function platformSettings(): array
    {
        /*
         * ═══ ولا يُقرأ الجدول كلُّه — بل ما لهذه الشاشة وحده ═══
         *
         * كانت تنشر كلَّ صفوف `business_id = null` فوق الافتراضيّات. وفي
         * الجدول ما ليس لها: كان فيه يومًا مفتاحُ خرائط المنصّة — معمًّى،
         * لكنّه وصل حمولةَ الصفحة كاملًا (٢٥٦ حرفًا) فقرأه من فتح «مصدر
         * الصفحة». (وقد حُذف ذاك المفتاح وصفُّه: خرائطُ Google بمفتاح التاجر.)
         *
         * وقد عرف الكودُ الخطرَ ولم يُغلقه: استثناه من `KEYS` «لأنّ تلك تُقرأ
         * في `platformSettings` فتصل المتصفّح» — ثمّ تقرأ `platformSettings`
         * الجدولَ كلَّه لا `KEYS`. فالاستثناءُ حرسَ بابًا والتسريبُ من آخر.
         *
         * والقائمةُ تُشتقّ من الافتراضيّات لا تُكتب ثانية: مفتاحٌ يُضاف
         * للشاشة يُضاف في موضعٍ واحد، وسرٌّ يُخزَّن غدًا لا يتسرّب لأنّ
         * أحدًا نسي أن يستثنيه.
         */
        $saved = Setting::whereNull('business_id')
            ->whereIn('key', array_keys(self::SETTING_DEFAULTS))
            ->pluck('value', 'key')->all();

        return [...self::SETTING_DEFAULTS, ...$saved];
    }

    /**
     * الافتراضيات — وكلٌّ منها موصولٌ بشيء.
     *
     * حُذف منها ما كان يُعرض ويُحفظ ولا يقرؤه سطر: تنسيق التاريخ، المنطقة
     * الزمنية، الرقم الضريبي، التجديد التلقائي، العملات الأربعة، إشعارات
     * المنصة الستّة، الشروط والخصوصية، ومضيف SMTP ومنفذه (بقيت الاعتمادات
     * في .env حيث موضعها).
     */
    private const SETTING_DEFAULTS = [
        'app_name' => 'Abad POS',
        'locale' => 'ar',
        'maintenance_mode' => '0',
        'company' => 'شركة أبعاد للتقنية',
        'official_email' => 'info@abad.om',
        'phone' => '+968 24000000',
        'website' => 'https://abad.om',
        // مقدّمُ الخدمة في العقود — فارغةٌ عمدًا: لا يُطبع طرفًا في عقدٍ ما لم يكتبه المالك
        'legal_name' => '',
        'legal_trade_name' => '',
        'legal_cr' => '',
        'legal_address' => '',
        // فوترةُ المنصّة — فارغةٌ عمدًا: لا ضريبةَ ولا حسابَ بنكيًّا يُطبع ما لم يكتبه المالك (`PlatformBilling`)
        'platform_vat_rate' => '',
        'billing_vat_number' => '',
        'invoice_payment_methods' => '',
        'billing_bank_name' => '',
        'billing_bank_account_name' => '',
        'billing_bank_account_number' => '',
        'billing_bank_iban' => '',
        'signup_quote_valid_days' => '',
        'signup_quote_language' => 'ar',
        'signup_quote_footer' => '',
        'trial_days' => '14',
        'grace_days' => '7',
        /*
         * ولا باقةَ افتراضيّةً حتى يختار صاحبُ المنصّة واحدةً من باقاته.
         *
         * ═══ وكان هنا «أساسية» — اسمٌ لا يطابق شيئًا ═══
         *
         * الباقاتُ تُسمّى «الباقة الأساسية» و«الباقة الاحترافية»، ولا شيءَ في
         * النظام يُنشئ باقةً اسمُها «أساسية». فالشاشةُ ترسل هذا الافتراضيَّ في
         * كلّ حفظ، و`update` تردّ الطلبَ **كلَّه** لأنّ الاسم لا يطابق باقة —
         * كلَّ الحقول، في كلّ التبويبات.
         *
         * وأثرُه أنّ هذه الشاشة لم تحفظ حرفًا واحدًا منذ كُتب: يضغط صاحبُ
         * المنصّة «حفظ» فترتدّ الصفحة كأنّ شيئًا لم يكن، ورسالةُ الرفض تُرسم
         * على حقلٍ في تبويبٍ آخر لا يراه. وقِيس ذلك على الإنتاج: صفٌّ واحدٌ
         * في جدول إعدادات المنصّة كلِّه.
         *
         * والفراغُ هو الصادق: «لا باقةَ افتراضيّة» حالٌ يفهمها `update`
         * (`filled` تردّ false فيمرّ)، وتعرضها الشاشةُ «— بلا باقة —»،
         * ويختار منها التاجرُ ما هو قائمٌ فعلًا.
         */
        'default_plan' => '',
        'auto_suspend' => '1',
        'vat_rate' => '5',
        'tax_mode' => 'exclusive',
        'from_address' => 'no-reply@abad.om',
        'from_name' => 'Abad POS',
        // واتساب مُطفأ حتى يُربط الرقم ويُقرَّر — لا يبدأ نظام إرسالٍ من نفسه
        'whatsapp_enabled' => '0',
        'whatsapp_shared_enabled' => '1',
        /*
         * الرقم مكتوبٌ حرفًا لا مُشتقًّا.
         *
         * `(string) WhatsAppQuota::FALLBACK_DEFAULT` تعبيرٌ لا يقبله PHP 8.4
         * داخل `const` — يقبله 8.5 عندي ويرفضه الخادم، فيسقط الملفّ كلّه
         * وتصير كلّ صفحةٍ خمسمئة. والقيمتان تبقيان متطابقتين باختبارٍ يقارنهما.
         */
        'whatsapp_shared_default_monthly_limit' => '100',
        /*
         * ═══ وما بعد الحصّة يُباع ═══
         *
         * حجمُ الحزمة وثمنُها بالريال — يقرؤهما `WhatsAppPacks` حين يطلب
         * تاجرٌ حزمة، ويُنسخان في صفّ الطلب ساعتَها. فتعديلُ السعر هنا يسري
         * على ما يُطلب بعده، ولا يُغيّر ثمنَ طلبٍ قائم.
         *
         * والرقمان حرفًا لا مُشتقَّين من `WhatsAppPacks::FALLBACK_*`: تعبيرٌ
         * كهذا لا يقبله PHP 8.4 داخل `const` — انظر السطر أعلاه. والتطابقُ
         * محروسٌ باختبارٍ يقارنهما.
         */
        'whatsapp_pack_size' => '500',
        'whatsapp_pack_price' => '7.500',
        /*
         * والمساعدُ الذكيّ «اقتراحُ الردّ فقط» افتراضًا لا «متوقّف».
         *
         * ولمَ لا يُطفأ افتراضًا: لأنّه مطفأٌ فعلًا بلا مفتاحٍ في البيئة —
         * `CrmAssistant::available()` تسأل عن المزوّد أيضًا. فمقبضٌ مطفأٌ
         * فوق مزوّدٍ غائبٍ مقبضان لبابٍ واحد: يُضبط أحدُهما ولا يُفتح الباب،
         * فيُظنّ المفتاحُ خاطئًا.
         *
         * والوضعُ هنا يقول ما نسمح به؛ والمفتاحُ يقول ما نستطيعه.
         */
        'crm_ai_mode' => CrmAssistant::SUGGEST,

        /* ورقمٌ واحدٌ للغرضين لا يُفتح إلّا بإدارةٍ — انظر `CrmWhatsApp::shared` */
        'crm_whatsapp_shared' => '0',

        /*
         * ═══ ومقابضُ الأرشفة — وكانت الشاشةُ تعرضها ولا تصلها ═══
         *
         * `platformSettings` تقرأ من القاعدة ما كان مفتاحُه في هذا الثابت
         * وحدَه، ثمّ تفرشه فوقه. فمفتاحٌ ليس هنا لا يبلغ الشاشةَ أبدًا — لا
         * افتراضُه ولا ما حُفظ منه.
         *
         * وأثرُ ذلك قِيس على المستودع، وهو ثلاثةُ أشياء:
         *
         *  ١. حقولُ «مدة الاحتفاظ» و«الأسبوعيّة» و«أقصى حجم» تُرسم **فارغة**
         *     دائمًا، والنظامُ يعمل بـ١٢ و١٢ و٥٠٠. فيقرأ المشغّل فراغًا عن
         *     سياسةٍ قائمة — وتقريرُ حالٍ كاذب أسوأ من غياب التقرير.
         *
         *  ٢. ما يُحفظ لا يعود: يكتب ٢٤ شهرًا فيُخزَّن ويُقرأ، ثمّ يفتح
         *     الشاشةَ فيجد الحقلَ فارغًا كأنّه لم يكتب شيئًا.
         *
         *  ٣. وأسوأُها: النموذجُ واحدٌ لتبويبات الشاشة كلِّها. فحفظةٌ من
         *     تبويب «عامة» ترسل الحقلَ الفارغ معها، فتُمحى الأربعةُ
         *     والعشرون ويعود النظامُ إلى ١٢ **صامتًا**.
         *
         * والأرقامُ مكتوبةٌ حرفًا لا مُشتقّةً من `Archive\Policy`: ‏`const`
         * لا يقبل التحويل إلى نصّ في PHP 8.4 (انظر
         * `whatsapp_shared_default_monthly_limit` فوق). ويحرسها من
         * الافتراق عن ثوابتها اختبارٌ يقارنهما.
         */
        'archive_enabled' => '1',
        'archive_manual_enabled' => '1',
        'archive_retention_months' => '12',
        'archive_weekly_enabled' => '1',
        'archive_weekly_retention_weeks' => '12',
        'archive_max_mb' => '500',
        // ولا قرصَ بعيدًا حتى يُعرَّف واحدٌ في config/filesystems.php
        'archive_remote_disk' => '',
        'backup_remote_enabled' => '0',
    ];

    /* ------------------------------ مشتركات ------------------------------ */

    /**
     * رابط عرض الشعار.
     *
     * المرفوع يُخزَّن مسارًا داخل قرص public فيحتاج تحويلًا، لكن بعض السجلات
     * تحمل رابطًا مطلقًا أصلًا. تمريره على url() ينتج
     * http://localhost/storage/https://… وهو رابط مكسور يفشل تحميله.
     *
     * والرابطُ الذي يبدأ بشرطة مثلُه: `Business::getLogoAttribute` يردّ
     * `/storage/logos/…` جاهزًا للعرض، وكلُّ من ينادي هذه الدالّة ينادي
     * الخاصيّة لا العمود. فكانت تُضيف بادئتها إلى بادئةٍ قائمة فتُخرج
     * `/storage/storage/logos/…` — ٤٠٤ في قائمة الشركات وفي ملفّ الشركة
     * وفي معاينة التعديل. شعارٌ مرفوعٌ موجودٌ على القرص لا يُرى في موضع.
     *
     * فما كان رابطًا يُترك رابطًا، وما كان مسارًا خامًا يُحوَّل.
     */
    public static function logoUrl(?string $logo): ?string
    {
        if (! $logo) {
            return null;
        }

        return str_starts_with($logo, 'http') || str_starts_with($logo, '/')
            ? $logo
            : Storage::disk('public')->url($logo);
    }

    public function businessOptions(): array
    {
        return [
            'types' => BusinessTypes::TYPES,
            'cities' => self::CITIES,
            'statuses' => self::STATUSES,
            // وتفاصيلُ كلّ باقةٍ معها — تُعرض تحت الاختيار، من مصدرٍ واحدٍ مع نموذج الاشتراك
            'plans' => SubscriptionController::planOptions(),
            // والقطاعاتُ النشطة — والباقاتُ تُعرض من قطاع الشركة وحده (`Sectors`)
            'sectors' => Sectors::active()
                ->map(fn ($s) => ['id' => $s->id, 'code' => $s->code, 'name' => $s->name, 'name_en' => $s->name_en, 'icon' => $s->icon])
                ->values()->all(),
            // وطرقُ فتح الاشتراك لمتجرٍ جديد: السياسةُ والأسعارُ بدوراتها والإضافات
            'subscription' => NewMerchantSubscription::options(),
        ];
    }

    /** الأدوار المعروضة في نماذج المستخدمين */
    /**
     * الأدوار: كلّها من `App\Support\Roles` لا ستّةً منتقاة.
     *
     * كانت القائمة تُعدّد ستّة وتُسقط `inventory` و`delivery`، وهما دوران
     * يمنحهما التاجر لموظّفيه فعلًا. فيصل مسؤولُ مخزونٍ إلى هذه الشاشة
     * ودورُه ليس بين الخيارات، فتُعرض خانةُ الدور فارغةً وهي مطلوبة: لا
     * يُحفظ تعديلُ هاتفه حتى يُسنَد إليه دورٌ آخر.
     */
    private function roleOptions(): array
    {
        return Roles::options();
    }

    /** تُستدعى من UserController@index لتوحيد قائمة الأدوار بين الصفحتين */
    public static function roles(): array
    {
        return (new self)->roleOptions();
    }

    /** تُستدعى من BusinessController@index لتوحيد قوائم التصفية */
    public static function filterOptions(Request $request): array
    {
        /*
         * أنواع التصفية من المسجَّل فعلًا لا من القائمة المعروفة وحدها.
         *
         * النوع صار كتابةً حرّة، فقصرُ المرشّح على الستّة المعروفة يعني أن
         * «مغسلة» تُسجَّل ثمّ لا سبيل إلى تصفيتها — مدخلٌ يقبل ما لا يستطيع
         * البحث عنه.
         */
        $types = Business::real()->whereNotNull('type')->distinct()->orderBy('type')->pluck('type')->all();

        return [
            'types' => collect(BusinessTypes::TYPES)->merge($types)->unique()->values()->all(),
            'statuses' => self::STATUSES,
            'plans' => Plan::orderBy('id')->pluck('name')->all(),
        ];
    }
}
