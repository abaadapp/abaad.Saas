<?php

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\Admin\AccountingPolicyController;
use App\Http\Controllers\Admin\AddonController;
use App\Http\Controllers\Admin\BankStatementController;
use App\Http\Controllers\Admin\BoutiqueController;
use App\Http\Controllers\Admin\BoutiqueInvoiceReviewController;
use App\Http\Controllers\Admin\BoutiquePartsController;
use App\Http\Controllers\Admin\BranchController;
use App\Http\Controllers\Admin\BusinessArchiveController;
use App\Http\Controllers\Admin\CatalogQuickAddController;
use App\Http\Controllers\Admin\ChequeController;
use App\Http\Controllers\Admin\CollectOnDeliveryController;
use App\Http\Controllers\Admin\CouponController;
use App\Http\Controllers\Admin\CurrencyController;
use App\Http\Controllers\Admin\CustomAlertController;
use App\Http\Controllers\Admin\CustomerController;
use App\Http\Controllers\Admin\CustomerImportExportController;
use App\Http\Controllers\Admin\CustomerInvoiceController;
use App\Http\Controllers\Admin\CustomOrderTemplateController;
use App\Http\Controllers\Admin\DeliveryNoteController;
use App\Http\Controllers\Admin\DocumentPrintController;
use App\Http\Controllers\Admin\EmployeeController;
use App\Http\Controllers\Admin\ExpenseController;
use App\Http\Controllers\Admin\ExpenseTypeController;
use App\Http\Controllers\Admin\Finance\BankAccountController;
use App\Http\Controllers\Admin\Finance\ChartController;
use App\Http\Controllers\Admin\Finance\FixedAssetController;
use App\Http\Controllers\Admin\Finance\JournalController;
use App\Http\Controllers\Admin\Finance\OverviewController;
use App\Http\Controllers\Admin\Finance\PaymentLinkController;
use App\Http\Controllers\Admin\FinanceController;
use App\Http\Controllers\Admin\FinancialAttachmentController;
use App\Http\Controllers\Admin\FinancialCorrectionController;
use App\Http\Controllers\Admin\GoalController;
use App\Http\Controllers\Admin\GoogleBusinessController;
use App\Http\Controllers\Admin\HelpController;
use App\Http\Controllers\Admin\InstagramAutomationsController;
use App\Http\Controllers\Admin\InstagramController;
use App\Http\Controllers\Admin\IntegrationsController;
use App\Http\Controllers\Admin\Inventory\BranchTransferController;
use App\Http\Controllers\Admin\Inventory\GoodsReceiptNoteController;
use App\Http\Controllers\Admin\Inventory\StockAdjustmentController;
use App\Http\Controllers\Admin\Inventory\SupplyRequestController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\JobTitleController;
use App\Http\Controllers\Admin\LanguageController;
use App\Http\Controllers\Admin\LiveStampController;
use App\Http\Controllers\Admin\Marketing\MarketingController;
use App\Http\Controllers\Admin\Marketing\ReviewController;
use App\Http\Controllers\Admin\OrderAttachmentController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\OrderDetailController;
use App\Http\Controllers\Admin\PageController;
use App\Http\Controllers\Admin\PaymentRequestController;
use App\Http\Controllers\Admin\Payroll\EmployeeAdvanceController;
use App\Http\Controllers\Admin\Payroll\EndOfServiceController;
use App\Http\Controllers\Admin\Payroll\PayrollPaymentController;
use App\Http\Controllers\Admin\Payroll\PayrollRunController;
use App\Http\Controllers\Admin\Payroll\SocialProtectionRateController;
use App\Http\Controllers\Admin\PreparationController;
use App\Http\Controllers\Admin\ProductCompositionController;
use App\Http\Controllers\Admin\ProductController;
use App\Http\Controllers\Admin\ProductImageController;
use App\Http\Controllers\Admin\ProductImportExportController;
use App\Http\Controllers\Admin\ProjectController;
use App\Http\Controllers\Admin\PurchaseOrderController;
use App\Http\Controllers\Admin\Purchasing\PurchaseRegisterController;
use App\Http\Controllers\Admin\Purchasing\SupplierInvoiceController;
use App\Http\Controllers\Admin\QuotationController;
use App\Http\Controllers\Admin\ReceivablesController;
use App\Http\Controllers\Admin\RecoveryEmailController;
use App\Http\Controllers\Admin\ReportDownloadController;
use App\Http\Controllers\Admin\ReportExportController;
use App\Http\Controllers\Admin\ReportFeedController;
use App\Http\Controllers\Admin\ReportPageController;
use App\Http\Controllers\Admin\RibbonPortalController as RibbonPortalAdminController;
use App\Http\Controllers\Admin\SalesRegisterController;
use App\Http\Controllers\Admin\SeasonController;
use App\Http\Controllers\Admin\SetupController;
use App\Http\Controllers\Admin\SubscriptionAddonController;
use App\Http\Controllers\Admin\SupplierController;
use App\Http\Controllers\Admin\SupplierExportController;
use App\Http\Controllers\Admin\TemplateController;
use App\Http\Controllers\Admin\TrashController;
use App\Http\Controllers\Admin\UncollectedController;
use App\Http\Controllers\Admin\WasteAnalyticsController;
use App\Http\Controllers\Admin\Website\BuilderController;
use App\Http\Controllers\Admin\Website\DesignController;
use App\Http\Controllers\Admin\Website\DomainController;
use App\Http\Controllers\Admin\Website\EditorController;
use App\Http\Controllers\Admin\Website\LegalPagesController;
use App\Http\Controllers\Admin\Website\MediaController;
use App\Http\Controllers\Admin\Website\SettingsController;
use App\Http\Controllers\Admin\Website\StorePublishController;
use App\Http\Controllers\Admin\WhatsAppAutomationsController;
use App\Http\Controllers\Admin\WhatsAppBusinessController;
use App\Http\Controllers\Admin\WhatsAppInboxController;
use App\Http\Controllers\Admin\WhatsAppOnboardingController;
use App\Http\Controllers\Auth\AccountRecoveryController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\ContractSigningController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PdfController;
use App\Http\Controllers\Pos\CashierController;
use App\Http\Controllers\Pos\DeviceController;
use App\Http\Controllers\Pos\MeController;
use App\Http\Controllers\Pos\MovementController;
use App\Http\Controllers\Pos\OrderEditController;
use App\Http\Controllers\Pos\PeripheralController;
use App\Http\Controllers\Pos\PosController;
use App\Http\Controllers\Pos\PrintJobController;
use App\Http\Controllers\Pos\TillCatalogController;
use App\Http\Controllers\Pos\TillCustomerController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicDocumentController;
use App\Http\Controllers\PublicPlatformInvoiceController;
use App\Http\Controllers\PublicSignupQuoteController;
use App\Http\Controllers\PublishedSiteController;
use App\Http\Controllers\ReviewInviteController;
use App\Http\Controllers\RouteGroupController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\Store\PaymobController;
use App\Http\Controllers\Store\RibbonPortalController;
use App\Http\Controllers\Store\SitemapController;
use App\Http\Controllers\Store\StorefrontController;
use App\Http\Controllers\Store\StoreOldCartBridgeController;
use App\Http\Controllers\SubscriptionExpiredController;
use App\Http\Controllers\SuperAdmin\AddonController as SubscriptionAddonCatalogController;
use App\Http\Controllers\SuperAdmin\BillingController;
use App\Http\Controllers\SuperAdmin\BusinessAgreementController;
use App\Http\Controllers\SuperAdmin\BusinessController;
use App\Http\Controllers\SuperAdmin\ChannelAutomationsController;
use App\Http\Controllers\SuperAdmin\ConversationController;
use App\Http\Controllers\SuperAdmin\CrmAttachmentController;
use App\Http\Controllers\SuperAdmin\CrmController;
use App\Http\Controllers\SuperAdmin\CrmConversationController;
use App\Http\Controllers\SuperAdmin\CrmSignupDocumentController;
use App\Http\Controllers\SuperAdmin\DemoController;
use App\Http\Controllers\SuperAdmin\DocumentController;
use App\Http\Controllers\SuperAdmin\DocumentTemplateController;
use App\Http\Controllers\SuperAdmin\ImpersonationController;
use App\Http\Controllers\SuperAdmin\InstagramPlatformController;
use App\Http\Controllers\SuperAdmin\IntegrationAppController;
use App\Http\Controllers\SuperAdmin\InvoiceCorrectionsSwitchController;
use App\Http\Controllers\SuperAdmin\PageController as SuperAdminPageController;
use App\Http\Controllers\SuperAdmin\PayrollExpenseSwitchController;
use App\Http\Controllers\SuperAdmin\PlanController;
use App\Http\Controllers\SuperAdmin\PlatformAttachmentController;
use App\Http\Controllers\SuperAdmin\PlatformPaperController;
use App\Http\Controllers\SuperAdmin\RecoveryController;
use App\Http\Controllers\SuperAdmin\SectorController;
use App\Http\Controllers\SuperAdmin\SelfSignupController;
use App\Http\Controllers\SuperAdmin\SettingController;
use App\Http\Controllers\SuperAdmin\SignupRequestController;
use App\Http\Controllers\SuperAdmin\SubscriptionController;
use App\Http\Controllers\SuperAdmin\SubscriptionFileController;
use App\Http\Controllers\SuperAdmin\TillCatalogSwitchController;
use App\Http\Controllers\SuperAdmin\TrialController;
use App\Http\Controllers\SuperAdmin\UnifiedAgreementController;
use App\Http\Controllers\SuperAdmin\UserController;
use App\Http\Controllers\SuperAdmin\WhatsAppBillingController;
use App\Http\Controllers\SuperAdmin\WhatsAppCampaignsController;
use App\Http\Controllers\SuperAdmin\WhatsAppClientLinkController;
use App\Http\Controllers\SuperAdmin\WhatsAppController;
use App\Http\Controllers\SuperAdmin\WhatsAppMerchantLinkController;
use App\Http\Controllers\SupportAttachmentController;
use App\Http\Controllers\WebsiteContactController;
use App\Http\Controllers\WhatsApp\ClientLinkController;
use App\Http\Controllers\WhatsApp\WebhookController;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RibbonPortalGate;
use App\Http\Middleware\StoreLivesOnItsSubdomain;
use App\Support\Permissions;
use App\Support\RibbonPortal\Portal;
use App\Support\Storefront;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

/*
|--------------------------------------------------------------------------
| مسارات Abad POS
|--------------------------------------------------------------------------
| صفحات العرض تُقدّم عبر Route::view وتقرأ بياناتها الحقيقية من قاعدة البيانات
| عبر App\Support\Demo (حسب المستأجر). أفعال الحفظ/التعديل/الحذف عبر Controllers.
*/

/*
 * كل {id} في هذا الملف مفتاحٌ أساسيٌّ صحيح. بلا هذا القيد يصل نصٌّ مثل
 * "HOLD-JAR-1" إلى findOrFail، فيبتلعه SQLite صامتًا (يحوّله إلى 0 فيرجع 404)
 * بينما PostgreSQL يرمي 22P02 فيصير 500 — أي أن عنوانًا معطوبًا واحدًا يُظهر
 * صفحة خطأ للتاجر في الإنتاج بدل «غير موجود». القيد يجعل السلوك واحدًا على
 * المحرّكين: المسار لا يُطابَق أصلًا، فيرجع 404 كما ينبغي.
 * ونتيجةً جانبية: /products/export ونظائرها لم تعد تُبتلع كمعرّفات.
 */
Route::pattern('id', '[0-9]+');
Route::pattern('addressId', '[0-9]+');

/* ----------------------------- المصادقة ----------------------------- */
Route::get('/', [LoginController::class, 'showLogin'])->name('login');
Route::get('/login', [LoginController::class, 'showLogin'])->name('login.form');
Route::post('/login', [LoginController::class, 'attempt'])->name('login.attempt');

/*
 * فتحُ متجرٍ جديد — تسجيلٌ ذاتيّ.
 *
 * و`guest` عليهما: من دخل بحسابه لا يفتح معالجَ تسجيلٍ ثانٍ فيخرج بمتجرٍ
 * ثانٍ لا يقصده. والخنقُ في المتحكّم لا هنا: مفتاحُه العنوانُ وحده، وهو
 * ما لا يبلغه `throttle` بصيغته الافتراضيّة على الجلسة.
 *
 * والبابُ يُقفل من إعدادات المنصّة (`self_signup = 0`) فيردّ 404 —
 * انظر Support\Signup::open.
 */
Route::middleware('guest')->group(function () {
    Route::get('/register', [RegisterController::class, 'show'])->name('register');
    Route::post('/register', [RegisterController::class, 'store'])->name('register.store');
});

/*
 * نسيان الجهاز — المخرج من شاشةٍ صارت مقفلة على متجرٍ واحد.
 *
 * بلا حارس عمدًا: لا يمسّ إلا كوكي الطالب نفسه، والإلغاء الحقيقي في
 * الإعدادات خلف صلاحيته. انظر LoginController::forgetDevice.
 */
Route::post('/forget-device', [LoginController::class, 'forgetDevice'])->name('device.forget');

/*
 * نقطة صحّة لمراقبٍ خارجي — بلا مصادقة.
 *
 * من يراقب لا يملك حسابًا، والعطب الذي نريد اكتشافه يمنع الدخول أصلًا. وهي
 * تفحص القاعدة والتخزين والذاكرة وتردّ 503 إن سقط واحد: صفحةٌ تعيد 200 لأن
 * nginx حيّ لا تقول شيئًا عن قاعدةٍ ساقطة، والمتجر بلا قاعدة متجرٌ ساقط.
 */
Route::get('/health', HealthController::class)->name('health');
// ‏مساراتُ واجهةٍ يضمّها المتصفّحُ حين ينتقل إليها بلا تحميل — انظر `config/ziggy.php`
Route::get('/route-groups/{group}', RouteGroupController::class)
    ->where('group', '[a-z]+')->middleware('throttle:60,1,route-groups')->name('routeGroups.show');

/*
 * الموقع المنشور لعارضٍ خارجيّ — بلا مصادقة.
 *
 * أبعاد تبني الموقع ولا تعرضه (انظر PublishedSiteController): العرض في
 * مستودعٍ مستقلّ يقرأ هذا المستند. ومن يقرؤه لا حساب له ولا يمكن أن يكون له
 * — هو خادمٌ يخدم زوّار متجر التاجر.
 *
 * وما يردّه علنيٌّ بطبعه: هو نفسُه ما سيُعرض لكلّ زائر. والحدُّ على الطلبات
 * يمنع أن يصير البابُ المفتوح استنزافًا.
 */
Route::get('/site/{host}', PublishedSiteController::class)
    ->where('host', '[A-Za-z0-9.\-]{3,255}')
    ->middleware('throttle:120,1')
    ->name('site.published');

/*
 * استعادة كلمة المرور — الباب الذي لا يمرّ بالدعم.
 *
 * الرمز في المسار لا في الاستعلام: الرابط يُنسخ من الرسالة كاملًا، وحصرُه
 * بستّين محرفًا يمنع أن يبتلع مسارًا آخر.
 */
Route::get('/forgot-password', [PasswordResetController::class, 'request'])->name('password.request');
Route::post('/forgot-password', [PasswordResetController::class, 'send'])->name('password.email');
Route::get('/reset-password/{token}', [PasswordResetController::class, 'reset'])
    ->where('token', '[A-Za-z0-9]{32,128}')->name('password.reset');
Route::post('/reset-password', [PasswordResetController::class, 'store'])->name('password.update');

/*
 * استعادة الحساب برمزٍ إلى بريدٍ موثّق — الطريق الأحدث.
 *
 * وتبقى مسارات الرابط أعلاه: من في صندوقه رسالةٌ قديمة يجد رابطها يعمل.
 * والباب الجديد لا يقبل عنوانًا يكتبه الطالب — انظر AccountRecoveryController.
 */
Route::post('/recovery/start', [AccountRecoveryController::class, 'start'])->name('recovery.start');
Route::get('/recovery/verify/{challenge}', [AccountRecoveryController::class, 'verify'])
    ->where('challenge', '[A-Za-z0-9]{32,64}')->name('recovery.verify');
Route::post('/recovery/verify', [AccountRecoveryController::class, 'check'])->name('recovery.check');
Route::post('/recovery/resend', [AccountRecoveryController::class, 'resend'])->name('recovery.resend');
Route::get('/recovery/password/{challenge}', [AccountRecoveryController::class, 'password'])
    ->where('challenge', '[A-Za-z0-9]{32,64}')->name('recovery.password');
Route::post('/recovery/password', [AccountRecoveryController::class, 'store'])->name('recovery.password.store');
/*
 * الدخول التجريبي: يمنح جلسة كاملة بلا كلمة مرور، فلا يُسجَّل إلا حيث يُسمح به صراحةً.
 * تركُه مفتوحًا يعني أن أي زائر مجهول يصير مدير منصة بطلب GET واحد.
 * يُفعَّل محليًا افتراضيًا، ولا يُسجَّل في الإنتاج مهما كانت قيمة المتغيّر.
 */
if (config('app.demo_login')) {
    Route::get('/demo-login/{role}', [LoginController::class, 'demo'])->name('demo.login');
}

// تبديل لغة شاشة الدخول — متاح للزائر، ويكتب في الجلسة فقط
Route::post('/language', [LanguageController::class, 'guest'])->name('language.guest');

Route::match(['get', 'post'], '/logout', [LoginController::class, 'logout'])->name('logout');

/*
 * الخروج من انتحال التاجر — خارج حارس role:super_admin عمدًا.
 *
 * المنتحِل يحمل أثناء الانتحال دور التاجر لا دور المنصة، فوضعُ هذا المسار
 * داخل مجموعة المنصة كان يعني بابًا لا يُفتح من الداخل: يدخل ولا يخرج إلا
 * بتسجيل خروجٍ كامل. والحارس هنا مفتاح الجلسة نفسه.
 */
Route::post('/stop-impersonating', [ImpersonationController::class, 'stop'])
    ->middleware('auth')->name('impersonate.stop');

/*
 * صفحة انتهاء الاشتراك — خارج حارس المستأجر عمدًا.
 *
 * هي وجهةُ الحارس نفسه، فلو وقعت تحته لدارت الإحالة على نفسها إلى الأبد.
 * وحارسها الخاصّ في المتحكّم: من لم ينتهِ اشتراكه يُعاد إلى لوحته.
 */
Route::get('/subscription-expired', SubscriptionExpiredController::class)
    ->middleware('auth')->name('subscription.expired');

/* ------------------------- الملف الشخصي (كل الأدوار) ------------------------- */
/*
 * و`tenant:hard`: الموقوفُ والمحذوفُ ومن عُطّل متجرُه لا يبدّل بريدَ دخوله وكلمةَ مروره من جلسةٍ بقيت حيّة.
 * ومنتهي الاشتراك يبقى له ملفُّه — محجوزٌ عن العمل لا عن حسابه.
 */
Route::middleware(['auth', 'tenant:hard'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
});

/* --------------------------- Super Admin --------------------------- */
/*
 * CRM — دفترُ مبيعات أبعادٍ نفسِها.
 *
 * داخل `role:super_admin` لا خارجه: ما يُقرأ هنا عملاءُ المنصّة المحتملون
 * وملاحظاتُ فريقها الداخليّة، وبابٌ يحرسه إخفاءُ بندٍ في القائمة ليس بابًا.
 *
 * وليس دفترَ زبائنِ التجّار: لا مسارَ في هذه المجموعة يبلغ `customers`
 * ولا `orders` ولا `whatsapp_messages` — انظر `CrmStaysOutOfTenantDataTest`.
 *
 * و`tenant` على المجموعة كلّها لا على الردّ وحده — بقرار المالك: الموقوفُ
 * والمحذوفُ لا يقرأ ولا يفتح مرفقًا ولا يستقبل جرسًا ولا يردّ من الطلب التالي،
 * ولو بقيت جلستُه؛ يُخرَج منها وتُبطَل. و`role` يمسك تغييرَ الدور ولا يرى الحال.
 * ومديرُ المنصّة لا يمسّه `tenant` (`Tenancy::blockReason`).
 */
Route::prefix('super-admin/crm')->name('super-admin.crm.')->middleware(['auth', 'role:platform_sales', 'tenant'])->group(function () {
    Route::get('/', [CrmController::class, 'dashboard'])->name('dashboard');
    Route::get('/pipeline', [CrmController::class, 'pipeline'])->name('pipeline');
    Route::get('/tasks', [CrmController::class, 'tasks'])->name('tasks');
    Route::get('/reports', [CrmController::class, 'reports'])->name('reports');

    Route::get('/leads', [CrmController::class, 'index'])->name('leads.index');
    Route::post('/leads', [CrmController::class, 'store'])->name('leads.store');
    Route::get('/leads/{id}', [CrmController::class, 'show'])->name('leads.show');
    Route::put('/leads/{id}', [CrmController::class, 'update'])->name('leads.update');

    // وثيقةُ طلب التسجيل في ملفّ العميل المحتمل — عرضٌ وإرسالٌ من رقم المبيعات
    Route::get('/leads/{id}/signup-documents/{doc}/pdf', [CrmSignupDocumentController::class, 'pdf'])->whereNumber(['id', 'doc'])->name('leads.signup-documents.pdf');
    Route::post('/leads/{id}/signup-documents/{doc}/send', [CrmSignupDocumentController::class, 'send'])->whereNumber(['id', 'doc'])->middleware('throttle:10,1')->name('leads.signup-documents.send');

    Route::post('/leads/{id}/stage', [CrmController::class, 'stage'])->name('leads.stage');
    Route::post('/leads/{id}/lose', [CrmController::class, 'lose'])->name('leads.lose');
    Route::post('/leads/{id}/reopen', [CrmController::class, 'reopen'])->name('leads.reopen');
    Route::post('/leads/{id}/assign', [CrmController::class, 'assign'])->name('leads.assign');
    Route::post('/leads/{id}/notes', [CrmController::class, 'note'])->name('leads.note');
    Route::post('/leads/{id}/tasks', [CrmController::class, 'storeTask'])->name('leads.tasks.store');
    Route::post('/tasks/{task}', [CrmController::class, 'updateTask'])->name('tasks.update');

    /*
     * المحادثات — واتسابُ مبيعات أبعاد.
     *
     * وليست مركزَ المحادثات: ذاك دفترُ الدعم مع تاجرٍ قائم، وهذا دفترُ
     * البيع مع من يريد أن يشتري. ولا مسارَ هنا يبلغ `support_conversations`.
     */
    Route::get('/conversations', [CrmConversationController::class, 'index'])->name('conversations');
    /*
     * والردُّ اليدويُّ لفريق المبيعات — بقرار المالك: نصٌّ يكتبه الموظّف، لمحادثةٍ
     * واحدة، من رقم مبيعات أبعاد وحدَه، وداخل نافذة الأربع والعشرين ساعة.
     *
     * والموقوفُ والمحذوفُ يُردّان بـ`tenant` المجموعة — انظر أعلاها.
     * والنصُّ وحدَه لموظّف المبيعات (لا مرفق ولا مساعد) — يُفرض في المتحكّم.
     *
     * والبدءُ والمساعدُ وحكمُه لمدير المنصّة وحدَه — في مجموعته تحت (`role:super_admin`).
     */
    Route::post('/conversations/{id}/reply', [CrmConversationController::class, 'reply'])->name('conversations.reply');
    /*
     * وبابُ المرفق قبل `/{id}` المفتوحة — وإلّا التقطتها هي.
     *
     * ولا يُقرأ إلّا من فريق أبعاد: المسارُ تحت `role:platform_sales`،
     * والمتحكّمُ يسأل ثانيةً — انظر `CrmAttachmentController`.
     */
    Route::get('/conversations/{id}/files/{attachment}', CrmAttachmentController::class)
        ->name('conversations.attachment');
    /*
     * جرسُ موظّف مبيعات المنصّة ولغتُه — نسخةٌ من أبواب الجرس داخل CRM.
     *
     * أبوابُ جرس مدير المنصّة (`super-admin.notifications.*`) في مجموعته بحرسها،
     * وموظّفُ المبيعات لا يبلغها. فنسخةٌ هنا بالمتحكّم نفسِه (`NotificationController`)
     * وقاعدتُها تُسلَّم من الخادم (`Demo::bellDoor`). وجرسُه لا يحمل إلّا طلبات
     * الموقع (`Demo::buildNotifications`)، ولا متجرَ له فلا يُكتب له صفُّ حالة.
     */
    Route::get('/notifications/feed', [NotificationController::class, 'feed'])->name('notifications.feed');
    Route::post('/notifications/dismiss', [NotificationController::class, 'dismiss'])->name('notifications.dismiss');
    Route::post('/notifications/clear', [NotificationController::class, 'clear'])->name('notifications.clear');
    Route::post('/notifications/open', [NotificationController::class, 'open'])->name('notifications.open');
    Route::post('/notifications/done', [NotificationController::class, 'done'])->name('notifications.done');
    Route::post('/notifications/snooze', [NotificationController::class, 'snooze'])->name('notifications.snooze');
    Route::post('/notifications/reopen', [NotificationController::class, 'reopen'])->name('notifications.reopen');
    Route::get('/notifications/history', [NotificationController::class, 'history'])->name('notifications.history');
    Route::post('/language', [LanguageController::class, 'update'])->name('language.update');
});

Route::prefix('super-admin')->name('super-admin.')->middleware(['auth', 'role:super_admin', 'tenant'])->group(function () {
    Route::get('/dashboard', [SuperAdminPageController::class, 'dashboard'])->name('dashboard');
    Route::get('/dashboard/stats', [DashboardController::class, 'superStats'])->name('dashboard.stats');

    /*
     * الديمو — بناء المتاجر التجريبيّة ومحوُها.
     *
     * الحذف هنا يمحو متجرًا بكلّ صفوفه بضغطة، ولذلك لا يُقبل إلا معرّفُ
     * متجرٍ موسوم: الحارس في المتحكّم لا في الشاشة (انظر DemoGuard).
     */
    Route::get('/demo', [DemoController::class, 'index'])->name('demo.index');
    Route::post('/demo', [DemoController::class, 'store'])->name('demo.store');
    Route::post('/demo/{id}/reseed', [DemoController::class, 'reseed'])->name('demo.reseed');
    Route::delete('/demo/{id}', [DemoController::class, 'destroy'])->name('demo.destroy');

    /*
     * المستندات — عقودُ أبعاد مع عملائها، تُرسَل برابطٍ وتُوقَّع من الهاتف.
     *
     * القوالبُ قبل `{id}`: عنوانٌ ثابت لا يُقرأ معرّفًا. انظر `PlatformDocuments`.
     */
    Route::get('/documents', [DocumentController::class, 'index'])->name('documents.index');
    Route::post('/documents', [DocumentController::class, 'store'])->name('documents.store');
    Route::get('/documents/templates', [DocumentTemplateController::class, 'index'])->name('documents.templates');
    Route::post('/documents/templates', [DocumentTemplateController::class, 'store'])->name('documents.templates.store');
    Route::put('/documents/templates/{id}', [DocumentTemplateController::class, 'update'])->whereNumber('id')->name('documents.templates.update');
    // شروطُ الخدمات للاتفاقية الموحّدة — تحريرٌ واعتمادٌ قانونيٌّ لإصدارٍ بعينه
    Route::get('/service-terms/book', [DocumentTemplateController::class, 'termsBook'])->name('service-terms.book');
    Route::put('/service-terms/{id}', [DocumentTemplateController::class, 'termsUpdate'])->whereNumber('id')->name('service-terms.update');
    Route::post('/service-terms/{id}/approve', [DocumentTemplateController::class, 'termsApprove'])->whereNumber('id')->name('service-terms.approve');
    Route::get('/service-terms/{id}/preview', [DocumentTemplateController::class, 'termsPreview'])->whereNumber('id')->name('service-terms.preview');
    Route::get('/documents/templates/{id}/preview', [DocumentTemplateController::class, 'preview'])->whereNumber('id')->name('documents.templates.preview');
    Route::get('/documents/templates/{id}/preview.pdf', [DocumentTemplateController::class, 'previewPdf'])->whereNumber('id')->name('documents.templates.preview-pdf');
    Route::get('/documents/{id}', [DocumentController::class, 'show'])->whereNumber('id')->name('documents.show');
    Route::post('/documents/{id}/cancel', [DocumentController::class, 'cancel'])->whereNumber('id')->name('documents.cancel');
    Route::post('/documents/{id}/shared', [DocumentController::class, 'shared'])->whereNumber('id')->name('documents.shared');
    Route::get('/documents/{id}/pdf', [DocumentController::class, 'pdf'])->whereNumber('id')->name('documents.pdf');

    /*
     * جرسُ مدير المنصّة — أبوابُه هنا لأنّ لوحتَه هنا.
     *
     * ═══ وكان الخادمُ يبني له ولا بابَ يُسلّم ═══
     *
     * `Demo::buildNotifications` فيها فرعٌ كاملٌ لمن لا متجرَ له: محادثاتُ
     * الدعم التي تنتظره، والاشتراكاتُ التي تنتهي — ثمّ تردّ قبل أن تقرأ صفَّ
     * تاجرٍ واحد. وقِيس ذلك: صفّان يُبنيان له فعلًا.
     *
     * وأبوابُ اللوحة (`admin.notifications.*`) خلف `RequiresBusiness`، وهو
     * يسوقه إلى لوحته: «لوحة النشاط تخصّ متجرًا بعينه». فكانت الثمانيةُ
     * كلُّها تردّه بتحويلةٍ — لا JSON ولا جرس، وصفوفُه تُبنى في كلّ طلبٍ
     * لتُطرَح.
     *
     * ═══ ولمَ نسخةٌ هنا لا نزعُ الحارس هناك ═══
     *
     * نزعُ `RequiresBusiness` عن أبواب اللوحة يُضعف حارسًا يحرس اثنتين
     * وستّين شاشة لأجل ثمانية أبواب. وهذه المجموعةُ محروسةٌ بـ`role:super_admin`
     * — أشدُّ ممّا يمرّ به التاجر لا أضعف — فمن ليس مديرَ منصّةٍ لا يبلغها،
     * وأبوابُ التاجر تبقى بحرسها كما هي.
     *
     * والمتحكّمُ واحدٌ: `NotificationController` يقرأ قارئَه من الجلسة
     * (`mine()`)، ومديرُ المنصّة لا يُكتب له صفُّ حالةٍ — أخبارٌ تُقرأ وتُخفى،
     * لا مهامُّ تُنجَز. فلا منطقَ يُكرَّر ولا سلوكَ تاجرٍ يتبدّل.
     */
    Route::get('/notifications/feed', [NotificationController::class, 'feed'])->name('notifications.feed');
    Route::post('/notifications/dismiss', [NotificationController::class, 'dismiss'])->name('notifications.dismiss');
    Route::post('/notifications/clear', [NotificationController::class, 'clear'])->name('notifications.clear');
    Route::post('/notifications/open', [NotificationController::class, 'open'])->name('notifications.open');
    Route::post('/notifications/done', [NotificationController::class, 'done'])->name('notifications.done');
    Route::post('/notifications/snooze', [NotificationController::class, 'snooze'])->name('notifications.snooze');
    Route::post('/notifications/reopen', [NotificationController::class, 'reopen'])->name('notifications.reopen');
    Route::get('/notifications/history', [NotificationController::class, 'history'])->name('notifications.history');

    // الشركات
    Route::get('/businesses', [BusinessController::class, 'index'])->name('businesses.index');
    // تصدير الشركات (قبل businesses/{id} حتى لا يبتلعها نمط المعرّف)
    Route::get('/businesses/xlsx', [ReportExportController::class, 'businessesXlsx'])->name('businesses.xlsx');
    Route::get('/businesses/export-pdf', [PdfController::class, 'businessesReport'])->name('businesses.exportPdf');
    /*
     * أرشيفاتُ الحذف النهائيّ — قبل `businesses/{id}` كي لا يبتلعها نمطُ المعرّف.
     *
     * وبابُ التنزيل يمرّ بالمتحكّم لا برابطٍ موقَّعٍ من التخزين: فيُقيَّد من
     * نزّل ومتى، ولا يخرج الملفُّ من حراسة النظام. انظر `Purge\Vault`.
     */
    Route::get('/businesses/purges', [SuperAdminPageController::class, 'businessesPurges'])->name('businesses.purges');
    Route::get('/businesses/purges/{runId}/download', [BusinessController::class, 'purgeDownload'])->name('businesses.purgeDownload');
    Route::get('/businesses/create', [SuperAdminPageController::class, 'businessesCreate'])->name('businesses.create');
    // التسجيلاتُ الذاتيّة — بلا بابٍ في الشريط، تُبلغ من قسمها في صفحة الشركات (و`{id}` رقميٌّ فلا يلتقطها)
    Route::get('/businesses/self-signups', [SelfSignupController::class, 'index'])->name('businesses.self-signups.index');
    Route::post('/businesses', [BusinessController::class, 'store'])->name('businesses.store');

    /*
     * طلباتُ التسجيل — الاتفاقُ قبل الشركة. المسوّدةُ والوثيقةُ المبدئيّة والموافقةُ والسدادُ
     * والإرسالُ هنا؛ والشركةُ لا تُنشأ إلّا بـ`createAccount`. قبل `businesses/{id}` كي لا يبتلعها نمطه.
     */
    Route::get('/signup-requests', [SignupRequestController::class, 'index'])->name('signup-requests.index');
    Route::get('/signup-requests/new', [SignupRequestController::class, 'wizard'])->name('signup-requests.new');
    Route::get('/signup-requests/{id}/edit', [SignupRequestController::class, 'wizard'])->whereNumber('id')->name('signup-requests.edit');
    Route::post('/signup-requests/quote', [SignupRequestController::class, 'quote'])->middleware('throttle:120,1,signup-requests.quote')->name('signup-requests.quote');
    // ورقةُ أبعاد بمحرّك الورق نفسِه — معاينةٌ حيّةٌ قبل الإصدار وتصميمُها (PlatformPaperController)
    Route::post('/signup-requests/preview-paper', [PlatformPaperController::class, 'previewPaper'])->middleware('throttle:120,1,signup-requests.preview-paper')->name('signup-requests.preview-paper');
    Route::get('/platform-invoice-design', [PlatformPaperController::class, 'design'])->name('platform-invoice-design.show');
    Route::post('/platform-invoice-design', [PlatformPaperController::class, 'saveDesign'])->middleware('throttle:30,1,platform-invoice-design.save')->name('platform-invoice-design.save');
    Route::post('/platform-invoice-design/preview', [PlatformPaperController::class, 'designPreview'])->middleware('throttle:120,1,platform-invoice-design.preview')->name('platform-invoice-design.preview');
    Route::post('/signup-requests', [SignupRequestController::class, 'save'])->middleware('throttle:60,1,signup-requests.store')->name('signup-requests.store');
    Route::put('/signup-requests/{id}', [SignupRequestController::class, 'save'])->whereNumber('id')->middleware('throttle:60,1,signup-requests.update')->name('signup-requests.update');
    Route::post('/signup-requests/{id}/issue', [SignupRequestController::class, 'issue'])->whereNumber('id')->middleware('throttle:30,1,signup-requests.issue')->name('signup-requests.issue');
    Route::post('/signup-requests/{id}/approve', [SignupRequestController::class, 'approve'])->whereNumber('id')->name('signup-requests.approve');
    Route::post('/signup-requests/{id}/payment', [SignupRequestController::class, 'payment'])->whereNumber('id')->name('signup-requests.payment');
    Route::post('/signup-requests/{id}/cancel', [SignupRequestController::class, 'cancel'])->whereNumber('id')->name('signup-requests.cancel');
    Route::post('/signup-requests/{id}/send', [SignupRequestController::class, 'send'])->whereNumber('id')->middleware('throttle:10,1,signup-requests.send')->name('signup-requests.send');
    Route::post('/signup-requests/{id}/link', [SignupRequestController::class, 'link'])->whereNumber('id')->name('signup-requests.link');
    // اتفاقيةُ الاشتراك والخدمات الموحّدة — توقيعٌ واحدٌ على الباقة وكلّ خدماتها (`UnifiedAgreement`)
    Route::get('/signup-requests/{id}/agreement', [UnifiedAgreementController::class, 'show'])->whereNumber('id')->name('signup-requests.agreement');
    Route::post('/signup-requests/{id}/agreement', [UnifiedAgreementController::class, 'issue'])->whereNumber('id')->middleware('throttle:20,1,signup-requests.agreement.issue')->name('signup-requests.agreement.issue');
    Route::post('/signup-requests/{id}/agreement/link', [UnifiedAgreementController::class, 'link'])->whereNumber('id')->middleware('throttle:20,1,signup-requests.agreement.link')->name('signup-requests.agreement.link');
    Route::post('/agreements/{id}/link', [UnifiedAgreementController::class, 'relink'])->whereNumber('id')->middleware('throttle:20,1,agreements.link')->name('agreements.link');
    Route::post('/businesses/{business}/addendum', [UnifiedAgreementController::class, 'addendum'])->whereNumber('business')->middleware('throttle:20,1,businesses.addendum')->name('businesses.addendum');
    // ملفُّ اشتراك الشركة: الفاتورةُ النهائيّة المحفوظة، والملفُّ الكامل (فاتورة + اتفاقية موقّعة + ملحقات)، وإرسالُها باختيار المدير
    Route::get('/businesses/{business}/final-invoice', [SubscriptionFileController::class, 'invoice'])->whereNumber('business')->name('businesses.final-invoice');
    Route::get('/businesses/{business}/subscription-file', [SubscriptionFileController::class, 'full'])->whereNumber('business')->name('businesses.subscription-file');
    Route::get('/businesses/{business}/send-documents', [SubscriptionFileController::class, 'sendState'])->whereNumber('business')->name('businesses.send-documents.state');
    Route::post('/businesses/{business}/send-documents', [SubscriptionFileController::class, 'send'])->whereNumber('business')->middleware('throttle:10,1,businesses.send-documents')->name('businesses.send-documents');
    Route::post('/businesses/{business}/invoices/{invoice}/archive', [SubscriptionFileController::class, 'archive'])->whereNumber(['business', 'invoice'])->middleware('throttle:20,1')->name('businesses.archive-invoice');
    Route::post('/businesses/{business}/invoices/{invoice}/link/revoke', [SubscriptionFileController::class, 'revokeLink'])->whereNumber(['business', 'invoice'])->middleware('throttle:20,1')->name('businesses.invoice-link.revoke');
    Route::post('/businesses/{business}/invoices/{invoice}/link/reissue', [SubscriptionFileController::class, 'reissueLink'])->whereNumber(['business', 'invoice'])->middleware('throttle:20,1')->name('businesses.invoice-link.reissue');
    Route::post('/businesses/{business}/invoices/{invoice}/addendum', [SubscriptionFileController::class, 'addendum'])->whereNumber(['business', 'invoice'])->middleware('throttle:20,1')->name('businesses.invoice-addendum');
    /*
     * والحدُّ بمفتاحه (`throttle:n,1,اسم`): بلا مفتاحٍ يعدّ Laravel طلباتِ المستخدم كلَّها في عدّادٍ واحد،
     * فالتسعيرُ المباشر (طلبٌ مع كلّ تغيير) يستهلك حدَّ «إنشاء الحساب» ويُردّ المديرُ بـ429 في آخر خطوة.
     */
    // شعارُ المسوّدة، وترقيةُ شركةٍ قائمةٍ في حسابها — لا اسمَ مستخدمٍ ولا كلمةَ مرور
    Route::post('/signup-requests/{id}/logo', [SignupRequestController::class, 'logo'])->whereNumber('id')->middleware('throttle:30,1,signup-requests.logo')->name('signup-requests.logo');
    Route::post('/signup-requests/{id}/convert', [SignupRequestController::class, 'convert'])->whereNumber('id')->middleware('throttle:10,1,signup-requests.convert')->name('signup-requests.convert');
    Route::post('/signup-requests/{id}/account', [SignupRequestController::class, 'createAccount'])->whereNumber('id')->middleware('throttle:10,1,signup-requests.account')->name('signup-requests.account');
    Route::get('/signup-requests/{id}/documents/{docId}/pdf', [SignupRequestController::class, 'pdf'])->whereNumber(['id', 'docId'])->name('signup-requests.pdf');
    Route::post('/signup-requests/{id}/documents/{docId}/archive', [SignupRequestController::class, 'archive'])->whereNumber(['id', 'docId'])->middleware('throttle:20,1,signup-requests.archive')->name('signup-requests.archive');
    Route::post('/signup-requests/{id}/settle', [SignupRequestController::class, 'settle'])->whereNumber('id')->name('signup-requests.settle');
    Route::post('/signup-requests/{id}/attachments', [SignupRequestController::class, 'attach'])->whereNumber('id')->middleware('throttle:30,1,signup-requests.attach')->name('signup-requests.attach');
    // اتفاقُ الشركة من ملفّها: معاينةٌ ثمّ اعتمادٌ بسبب
    Route::post('/businesses/{id}/agreement/preview', [BusinessAgreementController::class, 'preview'])->whereNumber('id')->name('businesses.agreement.preview');
    Route::put('/businesses/{id}/agreement', [BusinessAgreementController::class, 'update'])->whereNumber('id')->name('businesses.agreement.update');
    // مرفقاتُ ملفّ الشركة — على القرص الخاصّ
    Route::post('/businesses/{id}/attachments', [PlatformAttachmentController::class, 'storeForBusiness'])->whereNumber('id')->middleware('throttle:30,1')->name('businesses.attachments.store');
    Route::get('/platform-attachments/{attachment}', [PlatformAttachmentController::class, 'show'])->whereNumber('attachment')->name('platform-attachments.show');
    Route::delete('/platform-attachments/{attachment}', [PlatformAttachmentController::class, 'destroy'])->whereNumber('attachment')->name('platform-attachments.destroy');
    Route::get('/businesses/{id}', [SuperAdminPageController::class, 'businessesShow'])->name('businesses.show');
    Route::get('/businesses/{id}/edit', [SuperAdminPageController::class, 'businessesEdit'])->name('businesses.edit');
    // قطاعُها ونوعُ نشاطها من ملفّها — تصنيفٌ لا يمسّ باقةً ولا ميزة
    Route::put('/businesses/{id}/classification', [BusinessController::class, 'classify'])->name('businesses.classify');
    Route::put('/businesses/{id}', [BusinessController::class, 'update'])->name('businesses.update');
    Route::delete('/businesses/{id}', [BusinessController::class, 'destroy'])->name('businesses.destroy');
    /*
     * والحذفُ النهائيُّ بابٌ آخر — لا حقلٌ في بابِ التعطيل.
     *
     * `destroy` أعلاه يكتب «معطل» ويُردّ بـ`activate`. وهذا يمحو المتجرَ
     * ومَن فيه وملفّاتِه ولا يُردّ. فمسارٌ بعنوانٍ مستقلٍّ لا يبلغه طلبٌ
     * يقصد التعطيلَ فيُساء تكوينُه.
     *
     * ومفتاحُه مغلقٌ افتراضيًّا (`config/purge.php`): المسارُ مرسومٌ والكودُ
     * منشور، ويردّ ٤٠٤ حتّى يُفتح على الخادم بقرار.
     */
    Route::delete('/businesses/{id}/purge', [BusinessController::class, 'purge'])->name('businesses.purge');
    /* وحالُ الحذف تُقرأ من الشاشة كلَّ ثوانٍ — ولا تحمل مسارًا ولا بصمة */
    Route::get('/businesses/{id}/purge-status', [BusinessController::class, 'purgeStatus'])->name('businesses.purgeStatus');
    // الطرف الآخر من التعطيل — بلا هذا المسار كان الباب يُغلق ولا يُفتح
    Route::post('/businesses/{id}/activate', [BusinessController::class, 'activate'])->name('businesses.activate');

    // دخول كتاجر — الخروج منه خارج هذه المجموعة (انظر أسفل الملف)
    Route::post('/businesses/{id}/impersonate', [ImpersonationController::class, 'start'])->name('businesses.impersonate');
    // حساب دخول التاجر وحده — لا يمرّ بنموذج الشركة كاملًا
    Route::post('/businesses/{id}/account', [BusinessController::class, 'account'])->name('businesses.account');

    /*
     * محلات الورود = شركات نوعها «محل ورود».
     *
     * الشاشات حُذفت — كانت تكرّر شاشات الشركات على الجدول نفسه. والمسارات
     * تبقى تحويلات لا حذفًا: روابط محفوظة ومرجعيّات قديمة تصل إلى وجهتها
     * الجديدة بدل 404. أربعة أسطر ثمنُها صفر، وحذفُها يكسر إشارةً محفوظة عند
     * أحدهم لا نعرف بها.
     */
    Route::get('/flower-shops', fn () => redirect()->route('super-admin.businesses.index', ['type' => 'محل ورود']))->name('flower-shops.index');
    Route::get('/flower-shops/create', fn () => redirect()->route('super-admin.businesses.create'))->name('flower-shops.create');
    Route::get('/flower-shops/{id}', fn ($id) => redirect()->route('super-admin.businesses.show', $id))->name('flower-shops.show');
    Route::get('/flower-shops/{id}/edit', fn ($id) => redirect()->route('super-admin.businesses.edit', $id))->name('flower-shops.edit');

    // الاشتراكات والباقات
    Route::get('/subscriptions', [SuperAdminPageController::class, 'subscriptionsIndex'])->name('subscriptions.index');
    Route::get('/subscriptions/plans', [SuperAdminPageController::class, 'plans'])->name('subscriptions.plans');
    Route::get('/subscriptions/invoices', [SuperAdminPageController::class, 'invoices'])->name('subscriptions.invoices');
    Route::get('/invoices/{number}/pdf', [PdfController::class, 'platformInvoice'])->name('invoices.pdf');
    Route::get('/invoices/{number}/paper', [PlatformPaperController::class, 'invoicePaper'])->middleware('throttle:120,1')->name('invoices.paper');
    Route::get('/subscriptions/invoices/xlsx', [ReportExportController::class, 'invoicesXlsx'])->name('invoices.xlsx');
    Route::get('/subscriptions/invoices/pdf', [PdfController::class, 'invoicesReport'])->name('invoices.exportPdf');
    // التجديد وتسجيل السداد — الجدولان كانا يُقرآن ولا يُكتب فيهما
    Route::post('/businesses/{id}/renew', [BillingController::class, 'renew'])->name('businesses.renew');
    Route::post('/businesses/{id}/upgrade', [BillingController::class, 'upgrade'])->name('businesses.upgrade');
    Route::post('/invoices/{id}/pay', [BillingController::class, 'pay'])->name('invoices.pay');
    Route::post('/invoices/{id}/cancel', [BillingController::class, 'cancel'])->name('invoices.cancel');
    Route::put('/subscriptions/{id}', [SubscriptionController::class, 'update'])->name('subscriptions.update');
    Route::delete('/subscriptions/{id}', [SubscriptionController::class, 'destroy'])->name('subscriptions.destroy');

    // تصدير CSV
    Route::get('/export/businesses', [ExportController::class, 'businesses'])->name('export.businesses');
    Route::get('/export/invoices', [ExportController::class, 'invoices'])->name('export.invoices');

    // البحث الموحّد
    Route::get('/search', [SearchController::class, 'super'])->name('search');

    // المستخدمون
    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    Route::post('/users', [UserController::class, 'store'])->name('users.store');
    Route::put('/users/{id}', [UserController::class, 'update'])->name('users.update');
    Route::post('/users/{id}/toggle', [UserController::class, 'toggleStatus'])->name('users.toggle');
    Route::delete('/users/{id}', [UserController::class, 'destroy'])->name('users.destroy');
    Route::post('/users/{id}/restore', [UserController::class, 'restore'])->name('users.restore');
    // «دخول كمستخدم» — الحسابُ المختار بصلاحياته كما هي (انظر `ImpersonationController::startUser`)
    Route::post('/users/{id}/impersonate', [ImpersonationController::class, 'startUser'])->name('users.impersonate');
    Route::get('/users/{id}', [SuperAdminPageController::class, 'usersShow'])->name('users.show');

    // الباقات
    Route::post('/plans', [PlanController::class, 'store'])->name('plans.store');
    Route::put('/plans/{id}', [PlanController::class, 'update'])->name('plans.update');

    /*
     * القطاعات — تصنيفٌ إداريٌّ فوق الباقات والشركات (`Sectors`).
     *
     * مدخلٌ يجمع ما هو قائم ولا يكرّره: باقاتُ القطاع تُحفظ ببابَي الباقات أعلاه،
     * وشركاتُه تُفتح بصفحاتها، وإضافةُ شركةٍ منه نموذجُ الإنشاء نفسُه بقطاعه.
     */
    Route::get('/sectors', [SectorController::class, 'index'])->name('sectors.index');
    Route::post('/sectors', [SectorController::class, 'store'])->name('sectors.store');
    Route::get('/sectors/{id}', [SectorController::class, 'show'])->whereNumber('id')->name('sectors.show');
    Route::put('/sectors/{id}', [SectorController::class, 'update'])->whereNumber('id')->name('sectors.update');

    /*
     * إضافاتُ الاشتراكات — للمتاجر التي تُسجَّل بعد إطلاقها (`Addons\PricingPolicy`).
     *
     * الكتالوجُ وأماكنُ بيعه، والطلباتُ وفواتيرُها، ومنحُ متجرٍ وتجديدُه وإنهاؤه،
     * وإطلاقُ السياسة الجديدة وسعرُ الباقة فيها. والسدادُ نفسُه في `invoices.pay`.
     */
    Route::get('/subscriptions/addons', [SubscriptionAddonCatalogController::class, 'index'])->name('subscriptions.addons');

    /*
     * التطبيقاتُ التكامليّة — استحقاقُها التجاريّ وحدَه. والربطُ التقنيّ (Meta وPaymob) في «الإعدادات» وفي
     * لوحة التاجر كما هو: لا بابَ هنا يحفظ رمزًا ولا ينادي مزوّدًا.
     */
    Route::get('/integrations', [IntegrationAppController::class, 'index'])->name('integrations.index');
    Route::post('/integrations', [IntegrationAppController::class, 'store'])->name('integrations.store');
    Route::put('/integrations/{id}', [IntegrationAppController::class, 'update'])->whereNumber('id')->name('integrations.update');

    // التجاربُ المجّانيّة: قائمتُها، وتمديدُها بسبب، وترقيتُها في الحساب نفسِه
    Route::get('/trials', [TrialController::class, 'index'])->name('trials.index');
    Route::post('/businesses/{id}/trial/extend', [TrialController::class, 'extend'])->name('trials.extend');
    Route::post('/businesses/{id}/trial/convert', [TrialController::class, 'convert'])->name('trials.convert');
    Route::post('/subscriptions/addons', [SubscriptionAddonCatalogController::class, 'store'])->name('addons.store');
    Route::post('/subscriptions/addons/launch', [SubscriptionAddonCatalogController::class, 'launch'])->name('addons.launch');
    Route::put('/subscriptions/addons/{id}', [SubscriptionAddonCatalogController::class, 'update'])->whereNumber('id')->name('addons.update');
    Route::put('/subscriptions/addons/{id}/plans', [SubscriptionAddonCatalogController::class, 'plans'])->whereNumber('id')->name('addons.plans');
    Route::put('/plans/{id}/policy-price', [SubscriptionAddonCatalogController::class, 'planPrice'])->whereNumber('id')->name('plans.policyPrice');
    Route::post('/addon-orders/{id}/approve', [SubscriptionAddonCatalogController::class, 'approve'])->whereNumber('id')->name('addonOrders.approve');
    Route::post('/addon-orders/{id}/cancel', [SubscriptionAddonCatalogController::class, 'cancelOrder'])->whereNumber('id')->name('addonOrders.cancel');
    Route::post('/businesses/{id}/addons', [SubscriptionAddonCatalogController::class, 'grant'])->whereNumber('id')->name('businesses.addons.grant');
    Route::post('/businesses/{id}/addon-orders', [SubscriptionAddonCatalogController::class, 'order'])->whereNumber('id')->name('businesses.addons.order');
    Route::post('/businesses/{id}/addon-orders/many', [SubscriptionAddonCatalogController::class, 'orderMany'])->whereNumber('id')->name('businesses.addons.order-many');
    Route::post('/business-addons/{id}/renew', [SubscriptionAddonCatalogController::class, 'renew'])->whereNumber('id')->name('businessAddons.renew');
    Route::put('/business-addons/{id}/renews', [SubscriptionAddonCatalogController::class, 'renews'])->whereNumber('id')->name('businessAddons.renews');
    Route::post('/business-addons/{id}/end', [SubscriptionAddonCatalogController::class, 'end'])->whereNumber('id')->name('businessAddons.end');

    // اللغة — مسار المنصة، فمسار لوحة التاجر يحرسه middleware أدوار لا يشمل مدير المنصة
    Route::post('/language', [LanguageController::class, 'update'])->name('language.update');

    // التقارير والإعدادات وسجل النشاط
    Route::get('/reports', [SuperAdminPageController::class, 'reports'])->name('reports.index');
    // نبضةُ التقارير وهي مفتوحة — الحمولةُ نفسُها، لمدير المنصّة وحده كأختها
    Route::get('/reports/feed', [SuperAdminPageController::class, 'reportsFeed'])->name('reports.feed');
    Route::get('/reports/pdf', [PdfController::class, 'platformReport'])->name('reports.pdf');
    /*
     * مركزُ المحادثات — دعمُ أبعاد لأصحاب المتاجر.
     *
     * داخل `role:super_admin` لا خارجه: ما يُقرأ هنا محادثاتُ المتاجر كلِّها،
     * وبابٌ يحرسه إخفاءُ زرٍّ ليس بابًا محروسًا.
     *
     * وليست محادثاتِ التاجر مع زبائنه — تلك لا يبلغها هذا الباب بحال.
     */
    Route::get('/conversations', [ConversationController::class, 'index'])->name('conversations.index');
    Route::post('/conversations/{id}/reply', [ConversationController::class, 'reply'])->name('conversations.reply');
    Route::post('/conversations/{id}/assign', [ConversationController::class, 'assign'])->name('conversations.assign');
    Route::post('/conversations/{id}/status', [ConversationController::class, 'status'])->name('conversations.status');
    Route::post('/conversations/{id}/priority', [ConversationController::class, 'priority'])->name('conversations.priority');
    /*
     * ونقلُ خيطٍ إلى دفتر المبيعات — تصحيحُ إنسانٍ لا قاعدةٌ في الموزِّع.
     *
     * الموزِّعُ يقرأ من كتب لا ما كتب، وهو الفاصلُ الذي يمنع أن تصير زبونةُ
     * محلٍّ صفًّا في دفترنا. وهو لا يقرأ النيّة — فتُصحَّح الحالةُ النادرة بيد.
     */
    Route::post('/conversations/{id}/to-crm', [ConversationController::class, 'toCrm'])->name('conversations.toCrm');
    Route::get('/conversations/{id}/files/{attachment}', SupportAttachmentController::class)
        ->name('conversations.attachment');

    /*
     * CRM — مجموعتُه خارج هذه، تحت `role:platform_sales` (انظر أعلى مجموعة المنصّة).
     *
     * إلّا ربطَ عميلٍ محتمَلٍ بمتجر: يقرأ قائمةَ متاجر المنصّة ويكتب على ملفّ
     * تاجر — فهو لمدير المنصّة وحدَه، والاسمُ والعنوانُ كما كانا.
     */
    Route::post('/crm/leads/{id}/convert', [CrmController::class, 'convert'])->name('crm.leads.convert');

    /*
     * ومحادثاتُ واتساب المبيعات: القراءةُ والردُّ اليدويُّ في CRM لموظّف المبيعات،
     * أمّا البدءُ برقمٍ جديد وما ينادي المساعد فلمدير المنصّة وحدَه — لم يُعتمد لغيره.
     *
     * المساعدُ يقترح — ولا يُرسل. بابان لا باب: `suggest` يُولّد نصًّا يعود
     * إلى الشاشة، و`reply` يُخرجه. ودمجُهما يجعل ضغطةً واحدةً ترسل ما لم يقرأه أحد.
     */
    Route::post('/crm/conversations/start', [CrmConversationController::class, 'start'])->name('crm.conversations.start');
    Route::post('/crm/conversations/{id}/suggest', [CrmConversationController::class, 'suggest'])->name('crm.conversations.suggest');
    Route::post('/crm/conversations/{id}/feedback', [CrmConversationController::class, 'feedback'])->name('crm.conversations.feedback');

    Route::get('/activity', [ActivityController::class, 'superIndex'])->name('activity.index');
    Route::get('/settings', [SuperAdminPageController::class, 'settings'])->name('settings.index');
    Route::post('/settings', [SettingController::class, 'update'])->name('settings.update');
    Route::post('/settings/test-email', [SettingController::class, 'testEmail'])->name('settings.testEmail');
    Route::post('/settings/billing-logo', [SettingController::class, 'billingLogo'])->name('settings.billingLogo');
    /*
     * ‏‏ومفتاحُ كتالوج الصندوق على الجهاز — بابٌ وحده لا حقلٌ في النموذج العامّ: يُقيَّد
     * من بدّله وكان ماذا وصار ماذا، ويسري من الطلب التالي بلا نشرٍ ولا `.env`
     * (`TillCatalogSwitch`).
     */
    Route::post('/pos-catalog', [TillCatalogSwitchController::class, 'update'])->name('pos-catalog.update');
    // ‏‏ومفتاحُ إيقاف الرواتب في المصاريف الشهرية — يُقيَّد من بدّله (`PayrollExpenseSwitch`)
    Route::post('/payroll-expenses', [PayrollExpenseSwitchController::class, 'update'])->name('payroll-expenses.update');
    /*
     * ‏‏ومفتاحُ إيقاف تعديل فواتير العملاء وتصحيحها — خطّةُ الرجوع بعد أوّل مستند تصحيح
     * (`InvoiceCorrectionsSwitch`): يُوقف الإصدار ويُبقي القراءة، بلا نشرٍ ولا `.env`.
     */
    Route::post('/invoice-corrections', [InvoiceCorrectionsSwitchController::class, 'update'])->name('invoice-corrections.update');
    /*
     * ولا مفتاحَ لخرائط Google هنا: يربطها كلُّ تاجرٍ بمفتاحه من مشروعه في
     * Google Cloud (`admin.integrations.google.key`). لا مفتاحَ لأبعاد يقع على أحد.
     */

    /*
     * واتساب — الرقم المشترك وأذونات المتاجر.
     *
     * داخل حارس `role:super_admin` لا خارجه: من يرفع حدّ متجرٍ أو يمنحه رقمًا
     * خاصًّا هو مدير المنصّة وحده، والحارس على المجموعة لا في شاشةٍ تُخفي زرًّا.
     */
    /*
     * وسيلة الاستعادة للمتاجر القديمة — المرّة الواحدة التي يمرّ فيها المتجر
     * بإنسان. ومدير المنصّة يكتب العنوان ولا يختمه: الختم لا يضعه إلا رمزٌ
     * عاد من الصندوق.
     */
    Route::post('/businesses/{id}/recovery-email', [RecoveryController::class, 'setEmail'])->name('businesses.recovery.set');
    Route::post('/businesses/{id}/recovery-email/resend', [RecoveryController::class, 'resend'])->name('businesses.recovery.resend');
    Route::delete('/businesses/{id}/recovery-email', [RecoveryController::class, 'clear'])->name('businesses.recovery.clear');

    Route::post('/whatsapp/shared', [WhatsAppController::class, 'connectShared'])->name('whatsapp.shared.connect');
    Route::delete('/whatsapp/shared', [WhatsAppController::class, 'disconnectShared'])->name('whatsapp.shared.disconnect');
    Route::post('/whatsapp/support-inbox', [WhatsAppController::class, 'supportInbox'])->name('whatsapp.support-inbox');
    /* رقمُ مبيعات أبعاد — وصلةٌ ثانيةٌ للمنصّة بغرضٍ آخر، وبابُها مستقلّ */
    Route::post('/whatsapp/sales', [WhatsAppController::class, 'connectSales'])->name('whatsapp.sales.connect');
    Route::delete('/whatsapp/sales', [WhatsAppController::class, 'disconnectSales'])->name('whatsapp.sales.disconnect');
    /*
     * ‏‏وكيف يربط التجّارُ الجدد واتسابهم (تطبيقُهم أو تطبيقُ أبعاد بضغطة)، ورقمُ إعداد الربط
     * المدمج — صفّان في القاعدة يُقيَّد تبديلُهما، ويسريان من الطلب التالي (`WhatsAppMerchantLink`).
     */
    Route::post('/whatsapp/merchant-link', [WhatsAppMerchantLinkController::class, 'mode'])->name('whatsapp.merchant-link.mode');
    Route::post('/whatsapp/merchant-link/config', [WhatsAppMerchantLinkController::class, 'configId'])->name('whatsapp.merchant-link.config');
    // ‏‏وخيارُ «أبقِ رقمك في تطبيق واتساب للأعمال» — يُفتح بعد نقل التجّار إلى تطبيق أبعاد (`WhatsAppMerchantLink::setCoexistence`)
    Route::post('/whatsapp/merchant-link/coexistence', [WhatsAppMerchantLinkController::class, 'coexistence'])->name('whatsapp.merchant-link.coexistence');
    // ‏‏ومتاجرُ تجربةٍ تربط عبر تطبيق أبعاد قبل أن يُنقل إليه غيرُها (`WhatsAppMerchantLink::setPilot`)
    Route::post('/whatsapp/merchant-link/pilot', [WhatsAppMerchantLinkController::class, 'pilot'])->name('whatsapp.merchant-link.pilot');
    // ‏‏ومفتاحُ اعتماد رقم التاجر رقمًا للإرسال آليًّا (`WhatsAppSender::enabled`)
    Route::post('/whatsapp/merchant-link/auto-sender', [WhatsAppMerchantLinkController::class, 'autoSender'])->name('whatsapp.merchant-link.auto-sender');
    // ‏‏وتطبيقُ إنستقرام ولمن يُفتح ربطُه (`InstagramPlatform`)
    Route::post('/instagram/credentials', [InstagramPlatformController::class, 'credentials'])->name('instagram.credentials');
    Route::post('/instagram/mode', [InstagramPlatformController::class, 'mode'])->name('instagram.mode');
    // ‏‏ولمن تُفتح أتمتتُه — مفتاحٌ غيرُ مفتاح واتساب (`InstagramAutomationsSwitch`)
    Route::post('/instagram/automations', [ChannelAutomationsController::class, 'instagram'])->name('instagram.automations');
    // ‏‏ولمن تُفتح أتمتةُ الردود بالكلمات: مقفلة، أو لمتاجر تجربة، أو للجميع (`ChannelAutomationsSwitch`)
    Route::post('/automations/switch', [ChannelAutomationsController::class, 'switch'])->name('automations.switch');
    // ‏‏ولمن تُفتح حملاتُ واتساب: مقفلة، أو لمتاجر تجربة، أو للجميع (`WhatsAppCampaignsSwitch`)
    Route::post('/whatsapp-campaigns/switch', [WhatsAppCampaignsController::class, 'switch'])->name('whatsappCampaigns.switch');
    Route::put('/businesses/{id}/whatsapp', [WhatsAppController::class, 'updateBusiness'])->name('businesses.whatsapp.update');
    // ‏‏«أرسل رابطًا لعميلك» — يربط صاحبُ المتجر رقمَه من الرابط بلا دخول (`WhatsAppClientLinks`)
    Route::post('/businesses/{id}/whatsapp/client-link', [WhatsAppClientLinkController::class, 'store'])
        ->middleware('throttle:20,1,whatsapp-client-link')->name('businesses.whatsapp.clientLink.store');
    Route::delete('/businesses/{id}/whatsapp/client-link', [WhatsAppClientLinkController::class, 'destroy'])->name('businesses.whatsapp.clientLink.destroy');
    // فحصُ ربط المتجر عند ميتا — قراءةٌ لا غير، ونداءاتٌ إلى ميتا فلا تُترك بلا حدّ
    Route::post('/businesses/{id}/whatsapp/check', [WhatsAppController::class, 'checkBusinessLink'])
        ->middleware('throttle:20,1,whatsapp-link-check')->name('businesses.whatsapp.check');
    // ومراجعةُ دليلٍ من ميتا على أنّ فوترتها على التاجر — ولا يُرسل ربطُ تطبيقه قبلها (`WhatsAppOwnApp::confirmBilling`)
    Route::post('/businesses/{id}/whatsapp/billing', [WhatsAppController::class, 'confirmBilling'])->name('businesses.whatsapp.billing');
    /*
     * ‏‏وقفلُ الفوترة: مراجعةُ متجرٍ بعينه، وتجربةُ متجرٍ واحد، وإعادةُ القفل (`WhatsAppBillingLock`).
     * وما يُنادي Meta بحدٍّ باسمه.
     */
    Route::post('/businesses/{id}/whatsapp/billing/read', [WhatsAppBillingController::class, 'read'])
        ->middleware('throttle:20,1,whatsapp-billing-read')->name('businesses.whatsapp.billing.read');
    Route::post('/businesses/{id}/whatsapp/billing/reopen', [WhatsAppBillingController::class, 'reopen'])->name('businesses.whatsapp.billing.reopen');
    Route::post('/businesses/{id}/whatsapp/billing/retry', [WhatsAppBillingController::class, 'retry'])
        ->middleware('throttle:10,10,whatsapp-billing-retry')->name('businesses.whatsapp.billing.retry');
    Route::post('/businesses/{id}/whatsapp/billing/estimate', [WhatsAppBillingController::class, 'estimate'])
        ->middleware('throttle:10,1,whatsapp-billing-estimate')->name('businesses.whatsapp.billing.estimate');
    Route::post('/whatsapp/billing-trial', [WhatsAppBillingController::class, 'open'])
        ->middleware('throttle:10,10,whatsapp-billing-trial')->name('whatsapp.billing-trial.open');
    Route::delete('/whatsapp/billing-trial/{trial}', [WhatsAppBillingController::class, 'close'])->whereNumber('trial')->name('whatsapp.billing-trial.close');
    Route::post('/whatsapp/billing-trial/{trial}/pass', [WhatsAppBillingController::class, 'pass'])
        ->whereNumber('trial')->middleware('throttle:10,10,whatsapp-billing-trial')->name('whatsapp.billing-trial.pass');
    Route::post('/whatsapp/billing-lock/launch', [WhatsAppBillingController::class, 'launch'])
        ->middleware('throttle:5,10,whatsapp-billing-launch')->name('whatsapp.billing-lock.launch');
    Route::post('/whatsapp/billing-lock/relock', [WhatsAppBillingController::class, 'relock'])->name('whatsapp.billing-lock.relock');
    Route::post('/whatsapp/shared-cost', [WhatsAppBillingController::class, 'sharedCost'])
        ->middleware('throttle:10,1,whatsapp-shared-cost')->name('whatsapp.shared-cost');
    // وإعدادُ الإشعارات في تطبيق أبعاد نفسه — واحدٌ لكلّ المتاجر، وقراءةٌ لا غير
    Route::post('/whatsapp/app-webhook/check', [WhatsAppController::class, 'checkAppWebhook'])
        ->middleware('throttle:10,1,whatsapp-app-webhook-check')->name('whatsapp.app-webhook.check');

    /*
     * حزمُ الرسائل — اعتمادٌ يُصدر فاتورة، وإلغاءٌ يُنهي طلبًا.
     *
     * والرصيدُ لا يُضاف من هنا: يُضاف حين يُسجَّل سدادُ الفاتورة في
     * `BillingController::pay`. فمن اعتمد لم يُعطِ شيئًا بعد.
     */
    Route::post('/whatsapp/packs/{id}/approve', [WhatsAppController::class, 'approvePack'])->name('whatsapp.packs.approve');
    Route::delete('/whatsapp/packs/{id}', [WhatsAppController::class, 'cancelPack'])->name('whatsapp.packs.cancel');
});

/*
 * أبعاد تطبيقًا — `app.abaadapp.om/app`، ما يفتحه التطبيقُ المثبَّت على كلّ جهاز (`start_url`).
 *
 * بابٌ يعرف صاحبَه وجهازَه:
 *   - من يملك «لوحة التحكم» على هاتف: شاشةٌ واحدةٌ بسيطة — أرقامُ اليوم وأزرارٌ قليلة؛
 *   - وعلى آيباد أو حاسوب: اللوحةُ نفسُها (الواجهةُ تقيس الشاشة، `AppHome.tsx`)؛
 *   - ومن لا يملكها — الكاشيرُ مثلًا: صفحتُه هو (`Permissions::homeFor`)، نقطةُ البيع.
 *
 * ولذلك لا `panel` ولا `ability` هنا: كانا يردّان الكاشيرَ بـ403 في تطبيقٍ
 * لا شريطَ رجوعٍ فيه. والمتحكّمُ يسأل سؤالَهما نفسَه — من يدخل اللوحة
 * بأقسامه ويملك «لوحة التحكم» — فيعرض، وإلّا حوّل ولم يعرض شيئًا.
 */
Route::get('/app', [DashboardController::class, 'app'])
    ->middleware(['auth', 'export.tenant', 'tenant', 'business', 'plan'])
    ->name('admin.dashboard.app');

/* ------------------------------- Admin ----------------------------- */
Route::prefix('admin')->name('admin.')->middleware(['auth', 'export.tenant', 'tenant', 'business', 'panel', 'ability', 'plan'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'admin'])->name('dashboard');

    /*
     * تهيئةُ المتجر أوّلَ مرّة — اسمٌ يُطبع على الورق قبل أن يُطبع.
     *
     * ومن لم يُقرَّ هويّتُه تُحوَّل لوحتُه إليها، ويصله إليها الشريطُ في أعلى
     * كلّ شاشة. وبعد الإقرار تُعدَّل البيانات من «الإعدادات ‹ بيانات النشاط» —
     * فهذه شاشةُ أوّل مرّة لا شاشةٌ ثانيةٌ تكتب ما تكتبه الإعدادات.
     */
    Route::get('/setup', [SetupController::class, 'index'])->name('setup.index');
    Route::post('/setup/confirm', [SetupController::class, 'confirm'])->name('setup.confirm');
    Route::get('/dashboard/stats', [DashboardController::class, 'adminStats'])->name('dashboard.stats');
    // ختمُ التغيّر — تسأله صفحاتُ البطاقات المفتوحة قبل أن تعيد الحساب (`LiveStamp`)
    Route::get('/live/stamp', [LiveStampController::class, 'show'])
        ->middleware('throttle:240,1')->name('live.stamp');
    // إغلاقُ تنبيه بيانات العملاء إلى آخر الجلسة — قسمُه `dashboard` من اسمه
    Route::post('/dashboard/phone-review/dismiss', [DashboardController::class, 'dismissPhoneReview'])->name('dashboard.phoneReview.dismiss');

    /*
     * لوحة التجهيز — قسمُها `preparation` يُشتقّ من اسم المسار.
     *
     * شاشةُ من يصنع الباقة لا من يحاسب عليها، فلا تتبع «المبيعات».
     */
    Route::get('/preparation', [PreparationController::class, 'index'])->name('preparation.index');
    Route::post('/preparation/{number}/move', [PreparationController::class, 'move'])->name('preparation.move');
    // وما يُسأل عنه ساعةَ الإلغاء من اللوحة — حالُ قطع البوتيك (`BoutiqueReturns::cancelQuestion`)
    Route::get('/preparation/{number}/cancel-question', [PreparationController::class, 'cancelQuestion'])->name('preparation.cancelQuestion');
    /*
     * وسندُ التسليم يُطبع من اللوحة — ورقةٌ بلا أسعار يضعها المجهِّزُ في
     * الصندوق. واسمُه `preparation.*` فيتبع قسمَها لا «المبيعات»؛ ونسختُه
     * في صفحة الطلب (`orders.deliveryNote`) تبقى كما هي، والورقةُ تُبنى
     * لهما في موضعٍ واحد — انظر `App\Support\DeliveryPaper`.
     */
    Route::get('/preparation/{number}/delivery-note', [PreparationController::class, 'deliveryNote'])
        ->name('preparation.deliveryNote');
    // ونسختُه على شريط طابعة الصندوق — الحصرُ نفسُه والقالبُ نفسُه (`DeliveryPaper::stripPdf`)
    Route::get('/preparation/{number}/delivery-note/thermal', [PreparationController::class, 'deliveryNoteThermal'])
        ->name('preparation.deliveryNoteThermal');
    /*
     * وإيصالُ الصندوق الحراريّ — تفتحه طباعةُ تأكيد طلب الموقع من اللوحة.
     * باسم اللوحة فيتبع قسمَها: من يؤكّد هنا يطبع هنا، بلا «الطلبات» ولا
     * «نقطة البيع». والورقةُ `orderThermal` نفسُها — انظر `PreparationController::receipt`.
     */
    Route::get('/preparation/{number}/receipt', [PreparationController::class, 'receipt'])
        ->name('preparation.receipt');
    /*
     * وعلامةُ التجهيز وخطُّ الحال — بابان صغيران تحت القسم نفسِه.
     *
     * `preparation.*` فيتبعان صلاحيّة من يجهّز لا «المبيعات»: كلاهما يقرأ
     * الطلبَ من `base()` — متجرُه وفرعُه وما لم يُغلق — ولا يحمل ثمنًا.
     *
     * والخطُّ `GET` يردّ JSON لا صفحةً: يُفتح في نافذة التفاصيل لطلبٍ واحد،
     * فجلبُه لمئتي بطاقةٍ مع اللوحة حِملٌ لا يُقرأ منه سطر.
     */
    /*
     * ومرفقُ كرت الهدية — نسخةُ بابٍ باسم اللوحة، للعلّة نفسِها.
     *
     * الملفُّ الذي يرفعه الزبون — صورةٌ بخطّ يده أو نصٌّ مكتوب — هو ما يُنسخ
     * على الكرت. ورابطُه على البطاقة كان `orders.giftcard`، والقسمُ يُشتقّ
     * من الاسم: فمن يجهّز يفتح لوحتَه ٢٠٠ ويضغط المرفقَ فيُردّ ٤٠٣.
     *
     * وفي `OrderAttachmentController::giftCard` حارسٌ يقبل الشاشتين كلتيهما
     * — ولم يكن يُبلَغ أصلًا: الوسيطُ يردّ قبله. فالنيّةُ كانت مكتوبةً
     * والبابُ مغلقًا.
     *
     * والمتحكّمُ واحدٌ للبابين: حقيقتان لقراءةِ ملفٍّ واحد تفترقان يوم يُشدَّد
     * أحدُهما. ونسخةُ صفحة الطلب (`orders.giftcard`) تبقى كما هي.
     */
    Route::get('/preparation/{id}/gift-card', [OrderAttachmentController::class, 'giftCard'])
        ->whereNumber('id')->name('preparation.giftcard');
    Route::post('/preparation/{number}/check', [PreparationController::class, 'check'])
        ->name('preparation.check');
    Route::get('/preparation/{number}/timeline', [PreparationController::class, 'timeline'])
        ->name('preparation.timeline');
    /*
     * و«ورقة تجهيز داخلية» — تفاصيلُ البطاقة على شريط طابعة الصندوق، بلا مال.
     *
     * لكلّ متجرٍ فيه لوحةُ تجهيز، بلا مفتاحٍ من لوحة المنصّة: `preparation.*`
     * فتتبع صلاحيّةَ من يجهّز، والطلبُ من `base()` — متجرُه وفرعُه وما لم يُغلق.
     * تُطبع بضغطةٍ وحدها: لا طابورَ ولا نقلَ حالٍ ولا علامة (`PrepSheet`).
     */
    Route::get('/preparation/{number}/sheet', [PreparationController::class, 'sheet'])
        ->name('preparation.sheet');

    /*
     * ═══ ومهامُّ فواتير العملاء على اللوحة نفسِها ═══
     *
     * فاتورةُ عميلٍ سُدّدت وطُلب تجهيزُها (`CustomerInvoicePreparations`) —
     * بمعرّف التجهيز لا برقم طلب: لا تتصادم مهمّةٌ بطلبٍ يحمل رقمَها. وكلُّها
     * `preparation.*` فتتبع صلاحيّةَ من يجهّز، لا الماليّة ولا الفواتير.
     */
    Route::post('/preparation/customer-invoices/{id}/move', [PreparationController::class, 'invoiceMove'])
        ->whereNumber('id')->name('preparation.invoiceMove');
    Route::get('/preparation/customer-invoices/{id}/delivery-note/thermal', [PreparationController::class, 'invoiceDeliveryNote'])
        ->whereNumber('id')->name('preparation.invoiceDeliveryNote');
    Route::get('/preparation/customer-invoices/{id}/internal/pdf', [PreparationController::class, 'invoiceInternal'])
        ->whereNumber('id')->name('preparation.invoiceInternalPdf');
    Route::get('/preparation/customer-invoices/{id}/timeline', [PreparationController::class, 'invoiceTimeline'])
        ->whereNumber('id')->name('preparation.invoiceTimeline');
    Route::get('/preparation/customer-invoices/{id}/sheet', [PreparationController::class, 'invoiceSheet'])
        ->whereNumber('id')->name('preparation.invoiceSheet');
    Route::post('/preparation/customer-invoices/{id}/requeue', [PreparationController::class, 'invoiceRequeue'])
        ->whereNumber('id')->name('preparation.invoiceRequeue');
    Route::post('/preparation/customer-invoices/{id}/print-confirm', [PreparationController::class, 'invoicePrintConfirm'])
        ->whereNumber('id')->name('preparation.invoicePrintConfirm');
    // وتعديلُ بيانات التسليم بفعلٍ باسمه — لا يُورَث مع قسم اللوحة (`CUSTOMER_INVOICE_PREPARATION_EDIT`)
    Route::post('/preparation/customer-invoices/{id}/details', [PreparationController::class, 'invoiceDetails'])
        ->whereNumber('id')->middleware('may:'.Permissions::CUSTOMER_INVOICE_PREPARATION_EDIT)->name('preparation.invoiceDetails');

    // الفروع
    Route::get('/branches', [PageController::class, 'branchesIndex'])->name('branches.index');
    Route::get('/branch/{branch}/switch', [BranchController::class, 'switch'])->name('branch.switch');
    Route::post('/branches', [BranchController::class, 'store'])->name('branches.store');
    // والتعديلُ يجاور الإنشاء: الفرعُ يُصحَّح اسمُه ولا يُحذف ليُفتح من جديد
    Route::put('/branches/{id}', [BranchController::class, 'update'])->name('branches.update');

    // أجهزة نقطة البيع — تسقط على صلاحية الإعدادات (انظر Permissions::ALIASES)
    Route::get('/devices', [DeviceController::class, 'index'])->name('devices.index');
    Route::put('/devices/{id}', [DeviceController::class, 'update'])->name('devices.update');
    Route::delete('/devices/{id}', [DeviceController::class, 'revoke'])->name('devices.revoke');
    /*
     * وحذفُ الصفّ غيرُ إبطال التفعيل — فمسارٌ آخر.
     *
     * الإبطالُ يُميت الرمزَ ويُبقي السجلّ: الجهازُ باع، ونسبةُ ما باعه إليه
     * تبقى. والحذفُ يمحو الصفَّ نفسَه، ولا يُقبل إلّا على صندوقٍ لم يبع.
     */
    Route::delete('/devices/{id}/record', [DeviceController::class, 'destroy'])->name('devices.destroy');

    // الأجهزة الملحقة بكل صندوق: طابعة، ماسح، درج… — تحت صلاحية الإعدادات
    // نفسها: من يبدّل طابعة صندوق يوجّه إيصالات فرعٍ إلى ورق فرعٍ آخر
    Route::post('/devices/{device}/peripherals', [PeripheralController::class, 'store'])->name('devices.peripherals.store');
    Route::put('/devices/{device}/peripherals/{id}', [PeripheralController::class, 'update'])->name('devices.peripherals.update');
    Route::delete('/devices/{device}/peripherals/{id}', [PeripheralController::class, 'destroy'])->name('devices.peripherals.destroy');
    Route::delete('/branches/{id}', [BranchController::class, 'destroy'])->name('branches.destroy');
    /*
     * التراجع تحت صلاحية القسم الذي حُذف منه، لا تحت «الإعدادات».
     *
     * وضعُه تحت الإعدادات كان يجعل زرّ «تراجع» في الإشعار عديم النفع لمن
     * ضغط الحذف: من يملك حذف الفروع ولا يملك الإعدادات يرى الزرّ ويُردّ ٤٠٣.
     * ومن يُؤذن له بالحذف يُؤذن له بردّه — الردّ أقلّ خطرًا من الحذف نفسه.
     */
    Route::post('/branches/{id}/restore', [TrashController::class, 'restore'])
        ->defaults('type', 'branch')->name('branches.restore');

    // البحث الموحّد
    Route::get('/search', [SearchController::class, 'admin'])->name('search');

    // المنتجات
    Route::get('/products', [ProductController::class, 'index'])->name('products.index');
    Route::get('/products/create', [PageController::class, 'productsCreate'])->name('products.create');
    // يجب أن يسبق products/{id} وإلا التقطه كمعرّف
    Route::get('/products/xlsx', [ReportExportController::class, 'productsXlsx'])->name('products.xlsx');
    Route::get('/products/export-pdf', [PdfController::class, 'productsReport'])->name('products.exportPdf');
    // تغذية كميات للوحة — بإجمالي الشركة كما تعرضه جداولها، لا برصيد فرع
    Route::get('/products/stock-feed', [ProductController::class, 'stockFeed'])->name('products.stockFeed');
    // تصدير/استيراد المنتجات — بيانات قابلة للدوران، لنقل التاجر من نظامه السابق
    Route::get('/products/export/xlsx', [ProductImportExportController::class, 'exportXlsx'])->name('products.export.xlsx');
    Route::get('/products/export/pdf', [ProductImportExportController::class, 'exportPdf'])->name('products.export.pdf');
    Route::post('/products/import', [ProductImportExportController::class, 'upload'])->name('products.import.upload');
    Route::get('/products/import/preview', [ProductImportExportController::class, 'preview'])->name('products.import.preview');
    Route::post('/products/import/remap', [ProductImportExportController::class, 'remap'])->name('products.import.remap');
    Route::post('/products/import/undo', [ProductImportExportController::class, 'undo'])->name('products.import.undo');
    Route::post('/products/import/confirm', [ProductImportExportController::class, 'confirm'])->name('products.import.confirm');
    Route::post('/products/import/cancel', [ProductImportExportController::class, 'cancel'])->name('products.import.cancel');
    Route::post('/products', [ProductController::class, 'store'])->name('products.store');
    // الإجراء الجماعي قبل نمط المعرّف حتى لا يبتلعه
    Route::post('/products/bulk', [ProductController::class, 'bulk'])->name('products.bulk');
    /*
     * المواسم — تبويبٌ في قسم المنتجات، وأبوابُها كلُّها تحت صلاحيّته
     * (انظر `Permissions::ALIASES`). وقبل `products/{id}` كي لا يبتلع
     * المعرّفُ كلمةَ `seasons`.
     */
    Route::get('/products/seasons', [SeasonController::class, 'index'])->name('seasons.index');
    Route::post('/products/seasons', [SeasonController::class, 'store'])->name('seasons.store');
    Route::get('/products/seasons/{id}', [SeasonController::class, 'show'])->name('seasons.show');
    Route::put('/products/seasons/{id}', [SeasonController::class, 'update'])->name('seasons.update');
    Route::delete('/products/seasons/{id}', [SeasonController::class, 'destroy'])->name('seasons.destroy');
    /* تصحيحُ دورةٍ بعينها — الحسابُ يقترح والإعلانُ الرسميُّ يحكم */
    Route::put('/products/seasons/{id}/cycle', [SeasonController::class, 'updateCycle'])->name('seasons.cycle');
    Route::get('/products/seasons/{id}/products', [SeasonController::class, 'products'])->name('seasons.products');
    Route::post('/products/seasons/{id}/products', [SeasonController::class, 'attach'])->name('seasons.attach');
    Route::delete('/products/seasons/{id}/products/{productId}', [SeasonController::class, 'detach'])->name('seasons.detach');
    Route::post('/products/seasons/{id}/reminders', [SeasonController::class, 'storeReminder'])->name('seasons.reminders.store');
    Route::patch('/products/seasons/{id}/reminders/{reminderId}', [SeasonController::class, 'updateReminder'])->name('seasons.reminders.update');
    Route::post('/products/seasons/{id}/reminders/{reminderId}/read', [SeasonController::class, 'acknowledgeReminder'])->name('seasons.reminders.read');
    Route::delete('/products/seasons/{id}/reminders/{reminderId}', [SeasonController::class, 'destroyReminder'])->name('seasons.reminders.destroy');
    /*
     * البوتيكات — تبويبٌ ثانٍ في قسم المنتجات، وأبوابُها تحت صلاحيّته.
     *
     * وقبل `products/{id}` للسبب نفسِه الذي سبقته المواسمُ لأجله: المعرّفُ
     * نمطٌ يبتلع كلَّ كلمةٍ بعد `products/` إن تأخّرت عنه.
     *
     * ومن لا يُؤوي بوتيكاتٍ يُردّ ٤٠٤ من المتحكّم لا من هنا: الحارسُ على
     * الشركة لا على المسار، فيُقرأ في موضعٍ واحد ولا يُنسى في بابٍ منها.
     */
    Route::get('/products/boutiques', [BoutiqueController::class, 'index'])->name('boutiques.index');
    Route::post('/products/boutiques', [BoutiqueController::class, 'store'])->name('boutiques.store');
    // مبيعاتُ البوتيك وفواتيرُه — قراءةٌ وحدها، بصلاحيّة الشاشة نفسِها (`BoutiqueSales`)
    Route::get('/products/boutiques/sales', [BoutiqueController::class, 'sales'])->name('boutiques.sales');
    Route::get('/products/boutiques/sales/summary', [BoutiqueController::class, 'salesSummary'])->name('boutiques.sales.summary');
    Route::get('/products/boutiques/sales/orders/{order}', [BoutiqueController::class, 'salesOrder'])->whereNumber('order')->name('boutiques.sales.order');
    Route::get('/products/boutiques/sales/invoices/{invoice}', [BoutiqueController::class, 'salesInvoice'])->whereNumber('invoice')->middleware('may:'.Permissions::BOUTIQUE_INVOICE_MONEY)->name('boutiques.sales.invoice');
    // فواتيرُ عملاءٍ فيها صنفُ بوتيكٍ لم يدخل حسابَه — قراءةٌ للمراجعة (`BoutiqueInvoiceReview`)
    Route::get('/products/boutiques/invoice-review', [BoutiqueInvoiceReviewController::class, 'index'])->middleware('may:'.Permissions::BOUTIQUE_INVOICE_MONEY)->name('boutiques.invoiceReview');
    Route::get('/products/boutiques/{id}/movements', [BoutiqueController::class, 'movements'])->whereNumber('id')->middleware('may:'.Permissions::BOUTIQUE_MOVEMENTS_VIEW)->name('boutiques.movements');
    Route::post('/products/boutiques/{id}/agreements', [BoutiqueController::class, 'agree'])->whereNumber('id')->middleware('may:'.Permissions::BOUTIQUE_AGREEMENTS)->name('boutiques.agreements.store');
    Route::post('/products/boutiques/{id}/agreements/{agreement}/end', [BoutiqueController::class, 'endAgreement'])->whereNumber(['id', 'agreement'])->middleware('may:'.Permissions::BOUTIQUE_AGREEMENTS)->name('boutiques.agreements.end');
    Route::get('/products/boutiques/{id}', [BoutiqueController::class, 'show'])->name('boutiques.show');
    Route::put('/products/boutiques/{id}', [BoutiqueController::class, 'update'])->name('boutiques.update');
    Route::delete('/products/boutiques/{id}', [BoutiqueController::class, 'destroy'])->name('boutiques.destroy');
    Route::post('/products/boutiques/{id}/products', [BoutiqueController::class, 'attach'])->name('boutiques.attach');
    Route::post('/products/boutiques/{id}/settle', [BoutiqueController::class, 'settle'])->name('boutiques.settle');
    Route::post('/products/boutiques/{id}/settlements/{settlement}/pay', [BoutiqueController::class, 'payComponents'])
        ->whereNumber('id')->whereNumber('settlement')->name('boutiques.components.pay');
    Route::post('/products/boutiques/{id}/refund', [BoutiqueController::class, 'refund'])->whereNumber('id')->name('boutiques.refund');
    // مرتجعٌ بعد الورقة: قرارُ المحاسب، واستلامٌ من البوتيك بمستند، وخصمٌ من ورقةٍ لاحقة — انظر `BoutiqueReturns`
    Route::post('/products/boutiques/{id}/returns/review', [BoutiqueController::class, 'reviewReturn'])->whereNumber('id')->name('boutiques.returns.review');
    Route::post('/products/boutiques/{id}/returns/receipt', [BoutiqueController::class, 'returnReceipt'])->whereNumber('id')->name('boutiques.returns.receipt');
    Route::post('/products/boutiques/{id}/holds/{hold}/release', [BoutiqueController::class, 'releaseHold'])->whereNumber('id')->whereNumber('hold')->middleware('may:'.Permissions::BOUTIQUE_HOLDS)->name('boutiques.holds.release');
    Route::post('/products/boutiques/{id}/holds/{hold}/review', [BoutiqueController::class, 'reviewHold'])->whereNumber('id')->whereNumber('hold')->middleware('may:'.Permissions::BOUTIQUE_HOLDS)->name('boutiques.holds.review');
    Route::post('/products/boutiques/{id}/holds/{hold}/pay', [BoutiqueController::class, 'payHold'])->whereNumber('id')->whereNumber('hold')->middleware('may:'.Permissions::BOUTIQUE_HOLDS)->name('boutiques.holds.pay');
    Route::post('/products/boutiques/{id}/returns/offset', [BoutiqueController::class, 'returnOffset'])->whereNumber('id')->name('boutiques.returns.offset');
    Route::get('/products/{id}', [PageController::class, 'productsShow'])->name('products.show');
    Route::post('/products/{id}/duplicate', [ProductController::class, 'duplicate'])->name('products.duplicate');
    // تعطيلُ صنفٍ وتفعيلُه — البديلُ الذي يقصده أكثرُ من يضغط «حذف»
    Route::post('/products/{id}/toggle', [ProductController::class, 'toggle'])->name('products.toggle');
    Route::patch('/products/{id}/quick', [ProductController::class, 'quickUpdate'])->name('products.quick');
    // وحالُه في الموقع — متوفّر أو نفدت الكمية أو مخفيّ — بطلبٍ لا يمسّ المخزون (`WebsiteSoldOut`)
    Route::patch('/products/{id}/website-status', [ProductController::class, 'websiteStatus'])->name('products.websiteStatus');
    Route::get('/products/{id}/edit', [PageController::class, 'productsEdit'])->name('products.edit');
    Route::put('/products/{id}', [ProductController::class, 'update'])->name('products.update');
    Route::delete('/products/{id}', [ProductController::class, 'destroy'])->name('products.destroy');

    /*
     * صور المنتج — مسارٌ بذاته لا حقلٌ في نموذج المنتج.
     *
     * نموذج المنتج يكتب الكمية مطلقةً ويُزيح رصيد الفرع بفارقها، فمن بدّل
     * صورةً بحفظ النموذج كلِّه كتب فوق كلّ ما تغيّر بينه وبين فتحه الشاشة.
     * فالصور تُدار بطلباتٍ صغيرة لا تمسّ عمودًا آخر.
     */
    Route::post('/products/{id}/images', [ProductImageController::class, 'store'])->name('products.images.store');
    Route::put('/products/{id}/images/order', [ProductImageController::class, 'order'])->name('products.images.order');
    Route::post('/products/{id}/images/{imageId}/main', [ProductImageController::class, 'promote'])->name('products.images.promote');
    Route::delete('/products/{id}/images/{imageId}', [ProductImageController::class, 'destroy'])->name('products.images.destroy');
    Route::delete('/products/{id}/image', [ProductImageController::class, 'destroyMain'])->name('products.images.destroyMain');

    /*
     * تركيب المنتج: مقاساتُه ووصفتُه وإضافاتُه.
     *
     * تحت `/products/{id}` عمدًا: الحارس يشتقّ القسم من اسم المسار، فتقع
     * كلّها تحت صلاحية «المنتجات» بلا صلاحيةٍ جديدة تُخترع.
     */
    /*
     * قسمٌ أو إضافةٌ تُنشأ من جانب الحقل الذي يحتاجها.
     *
     * قبل هذا لم يكن للأقسام ولا للإضافات بابُ إنشاءٍ إطلاقًا: تأتي من
     * تهيئة نوع النشاط أو من استيراد ملفّ. وتُوضع تحت `/products/` كي
     * يقيسها الحارس بصلاحية «المنتجات» بلا صلاحيةٍ جديدة.
     */
    Route::post('/products/categories', [CatalogQuickAddController::class, 'storeCategory'])->name('products.categories.store');
    // وتسميةُ قسمٍ قائم — في صفّه لا بقسمٍ جديد، فلا تنفصل عنه أصنافُه
    Route::patch('/products/categories/{category}', [CatalogQuickAddController::class, 'updateCategory'])
        ->whereNumber('category')->name('products.categories.update');
    // وحذفُ قسمٍ فارغ — والقسمُ الذي يشير إليه صنفٌ يُردّ (`destroyCategory`)
    Route::delete('/products/categories/{category}', [CatalogQuickAddController::class, 'destroyCategory'])
        ->whereNumber('category')->name('products.categories.destroy');
    /*
     * وبطاقتُه في «تسوّق حسب الفئة» — تُخفى، وتلبس صورة، وتُنزع عنها.
     * تحت `/products/` كأخواتها: صلاحيةُ «المنتجات» نفسُها بلا صلاحيةٍ تُخترع.
     */
    Route::patch('/products/categories/{category}/card', [CatalogQuickAddController::class, 'categoryCard'])
        ->whereNumber('category')->name('products.categories.card');
    Route::post('/products/categories/{category}/card-image', [CatalogQuickAddController::class, 'categoryCardImage'])
        ->whereNumber('category')->name('products.categories.cardImage');
    Route::delete('/products/categories/{category}/card-image', [CatalogQuickAddController::class, 'clearCategoryCardImage'])
        ->whereNumber('category')->name('products.categories.cardImage.clear');
    // وترتيبُها في الموقع — بطاقاتُ الرئيسيّة وروابطُ التذييل، بيد صاحبها لا بالأبجديّة
    Route::put('/products/categories/order', [CatalogQuickAddController::class, 'orderCategories'])
        ->name('products.categories.order');
    Route::post('/products/addons', [CatalogQuickAddController::class, 'storeAddon'])->name('products.addons.store');
    // طريقةُ عرض الإضافات في نقطة البيع — لصاحب النشاط، ويُحرس في المتحكّم.
    // ويسبق «products/addons/{addon}» فلا تُقرأ «display» معرّفَ إضافة
    Route::put('/products/addons/display', [CatalogQuickAddController::class, 'addonsDisplay'])->name('products.addons.display');
    // تعديل إضافةٍ قائمة — سعرها ومداها وما تأكله من الرفّ. ويسبق مسار
    // «products/{id}/addons» فلا يبتلعه: هذا معرّف إضافةٍ لا معرّف منتج
    Route::put('/products/addons/{addon}', [CatalogQuickAddController::class, 'updateAddon'])->name('products.addons.update');
    // صفحةُ الإضافات — قائمتُها وإيقافُها من مكانٍ واحد، وحفظُها بالبابين فوق. انظر AddonController
    Route::get('/addons', [AddonController::class, 'index'])->name('addons.index');
    Route::put('/addons/{addon}/active', [AddonController::class, 'active'])->whereNumber('addon')->name('addons.active');
    // منتجٌ يدخل مدى إضافةٍ مخصّصة أو يخرج منه — من شاشة المنتج
    Route::put('/products/{id}/addons/{addon}/link', [AddonController::class, 'link'])
        ->whereNumber('id')->whereNumber('addon')->name('products.addons.link');
    Route::delete('/products/{id}/addons/{addon}/link', [AddonController::class, 'unlink'])
        ->whereNumber('id')->whereNumber('addon')->name('products.addons.unlink');

    Route::post('/products/{id}/variants', [ProductCompositionController::class, 'storeVariant'])->name('products.variants.store');
    Route::put('/products/{id}/variants/{variant}', [ProductCompositionController::class, 'updateVariant'])->name('products.variants.update');
    Route::delete('/products/{id}/variants/{variant}', [ProductCompositionController::class, 'destroyVariant'])->name('products.variants.destroy');
    Route::post('/products/{id}/recipe', [ProductCompositionController::class, 'storeRecipeItem'])->name('products.recipe.store');
    Route::put('/products/{id}/recipe/{item}', [ProductCompositionController::class, 'updateRecipeItem'])->name('products.recipe.update');
    Route::delete('/products/{id}/recipe/{item}', [ProductCompositionController::class, 'destroyRecipeItem'])->name('products.recipe.destroy');
    Route::put('/products/{id}/addons', [ProductCompositionController::class, 'syncAddons'])->name('products.addons.sync');
    Route::delete('/products/{id}/addons/{addon}', [ProductCompositionController::class, 'destroyAddon'])->name('products.addons.destroy');
    // منتجاتُ البوتيك في الباقة — لمن فُتح له سجلُّ مستحقّات المكوّنات. انظر BoutiquePartsController
    Route::post('/products/{id}/boutique-parts', [BoutiquePartsController::class, 'store'])->whereNumber('id')->name('products.boutique-parts.store');
    Route::delete('/products/{id}/boutique-parts/{kind}/{part}', [BoutiquePartsController::class, 'destroy'])
        ->whereNumber('id')->whereIn('kind', ['included', 'optional'])->whereNumber('part')->name('products.boutique-parts.destroy');
    Route::post('/products/{id}/restore', [TrashController::class, 'restore'])
        ->defaults('type', 'product')->name('products.restore');
    // المحو النهائي يتبع صلاحية الحذف نفسها: من أخفاه يمحوه، ولا أحد سواه
    Route::delete('/products/{id}/purge', [TrashController::class, 'purge'])
        ->defaults('type', 'product')->name('products.purge');

    // التصنيفات

    // الإضافات

    // الطلبات
    Route::get('/orders', [OrderController::class, 'index'])->name('orders.index');
    // تصدير قائمة الطلبات (قبل /orders/{id} حتى لا يبتلعها نمط المعرّف)
    Route::get('/orders/export-xlsx', [ReportExportController::class, 'ordersXlsx'])->name('orders.xlsx');
    Route::get('/orders/export-pdf', [PdfController::class, 'ordersReport'])->name('orders.exportPdf');
    // «عرض» تحصيلٍ عبر رابط دفع — فاتورتُه الأصليّة، أو تحصيلُه حين لا فاتورة (`OrderController::collection`)
    Route::get('/orders/collections/{id}', [OrderController::class, 'collection'])->whereNumber('id')->name('orders.collection');
    Route::get('/orders/{number}', [PageController::class, 'ordersShow'])->name('orders.show');
    // «حذف» البيعة لصاحب النشاط وحده — إلغاءٌ ماليّ لا محو. انظر `OrderController::destroy`
    Route::delete('/orders/{number}', [OrderController::class, 'destroy'])->name('orders.destroy');

    /*
     * ومرفقُ كرت الهدية — على قرصٍ خاصّ وببابٍ يسأل عن صاحب الطلب.
     *
     * يرفعه زبونٌ في الموقع، وهو رسالةٌ خاصّةٌ إلى شخصٍ بعينه. فلا يُخدَم
     * من `public/` — انظر `OrderAttachmentController`.
     */
    Route::get('/orders/{id}/gift-card', [OrderAttachmentController::class, 'giftCard'])
        ->whereNumber('id')->name('orders.giftcard');
    /*
     * تعديل بيانات التنفيذ ونقل الحالة — قسمُهما «المبيعات» يُشتقّ من الاسم.
     *
     * وبابُهما غيرُ باب تصحيح الفاتورة تحته: ذاك يُحرّك المخزون والمال
     * ويشترط سببًا وصلاحيةً باسمها، وهذا يُصحّح رقم هاتفٍ أو موعدًا.
     */
    Route::put('/orders/{number}/details', [OrderDetailController::class, 'update'])->name('orders.details.update');
    Route::post('/orders/{number}/status', [OrderDetailController::class, 'status'])->name('orders.status');
    Route::post('/orders/{number}/boutique-pieces', [OrderDetailController::class, 'boutiquePieces'])->name('orders.boutique-pieces');
    Route::post('/orders/{number}/boutique-returns', [OrderDetailController::class, 'boutiqueReturns'])->name('orders.boutique-returns');
    // وقطعٌ منفردةٌ أُلغي طلبُها بعد خروجها ولم يُتحقَّق منها — تُستلم مرّةً (`BoutiqueReturns::receiveChecked`)
    Route::post('/orders/{number}/boutique-checks', [OrderDetailController::class, 'boutiqueChecks'])->name('orders.boutique-checks');
    // وما يُسأل عنه ساعةَ «حذف البيعة» من القائمة — حالُ قطع البوتيك (`BoutiqueReturns::cancelQuestion`)
    Route::get('/orders/{number}/cancel-question', [OrderDetailController::class, 'cancelQuestion'])->name('orders.cancelQuestion');
    /*
     * تصحيح الفاتورة من شاشة المبيعات — الكتابةُ نفسُها التي يُصحّح بها الكاشير.
     *
     * وبابٌ ثانٍ لا فعلٌ ثانٍ: `OrderEditController` هو هو، و`OrderCorrection`
     * تحته. وإنّما افترق المسار لأنّ الإذن يُقرأ من اسمه: `pos.*` يتبع صلاحية
     * نقطة البيع، وهذا يتبع «المبيعات» — فالمحاسبُ يُصحّح فاتورةً من شاشته
     * ولا يُطالَب بصلاحية صندوقٍ لا يقف عليه. وصلاحيةُ `order.edit` فوقهما
     * كليهما: الفتحُ من الشاشة، والحكمُ في الخادم.
     */
    Route::put('/orders/{number}/items/{item}', [OrderEditController::class, 'update'])->name('orders.items.update');
    Route::put('/orders/{number}/items/{item}/addons/{addon}', [OrderEditController::class, 'addon'])
        ->name('orders.items.addons.update');
    Route::put('/orders/{number}/payment', [OrderEditController::class, 'payment'])->name('orders.payment.update');
    // وإضافةُ صنفٍ واستبدالُه وملاحظتُه وتحصيلُ المتبقّي — لنشاطٍ فُتحت له الميزة (`NotesAndEdits`)
    Route::post('/orders/{number}/items', [OrderEditController::class, 'store'])->name('orders.items.store');
    Route::post('/orders/{number}/items/{item}/replace', [OrderEditController::class, 'replace'])->name('orders.items.replace');
    Route::put('/orders/{number}/items/{item}/note', [OrderEditController::class, 'note'])->name('orders.items.note');
    Route::post('/orders/{number}/balance', [OrderEditController::class, 'collect'])->name('orders.balance.collect');
    /*
     * و«قبض عند التسليم» — مالُ طلبٍ آجلٍ قُبض عند بابه، بخدمة التحصيل نفسِها
     * (`CollectOnDelivery`). والتسليمُ وحده لا يكتب قبضًا: هذا البابُ وحده يكتبه.
     */
    Route::post('/orders/{number}/collect-on-delivery', [CollectOnDeliveryController::class, 'store'])->name('orders.collectOnDelivery');
    // إرسالُ الفاتورة إلى الزبون — نصٌّ يُكتب في الخادم ويُفتح على واتساب التاجر
    Route::post('/orders/{number}/send', [OrderDetailController::class, 'send'])->name('orders.send');
    // رسالةٌ لمستلِم الهديّة ليُعرف موقعُه — تُجهَّز ولا تُرسَل (GiftOrders)
    Route::post('/orders/{number}/contact-recipient', [OrderDetailController::class, 'contactRecipient'])->name('orders.contactRecipient');
    /* إبلاغُ الزبون بحالة طلبه يدويًّا — لا يمرّ بميتا، فيعمل والحظرُ قائم */
    Route::post('/orders/{number}/status-notice', [OrderDetailController::class, 'statusNotice'])
        ->name('orders.statusNotice');
    /* طلبُ تقييمٍ على Google — بملفّ فرع الطلب، وبعد التسليم وحده */
    Route::post('/orders/{number}/review-request', [OrderDetailController::class, 'reviewRequest'])
        ->name('orders.reviewRequest');

    /* ورأيُ الزبون لموقع المتجر — بابٌ آخر غير Google، انظر `reviewInvite` */
    Route::post('/orders/{number}/review-invite', [OrderDetailController::class, 'reviewInvite'])
        ->name('orders.reviewInvite');
    /*
     * ورقتا البيع — فاتورةٌ مقصوصة وإيصالُ صندوق.
     *
     * و`pdf` هي الفاتورة: المستندُ الأساسيّ للبيعة، على A4 بلا شرط. وكانت
     * تُخرج ما يقوله مقاسُ القالب، فمن ضبط صندوقَه على ٨٠مم لم تكن له
     * فاتورةٌ أصلًا — انظر `PdfController::orderReceipt`.
     */
    Route::get('/orders/{number}/pdf', [PdfController::class, 'orderReceipt'])->name('orders.pdf');
    Route::get('/orders/{number}/receipt', [PdfController::class, 'orderThermal'])->name('orders.receipt');
    Route::get('/orders/{number}/delivery-note', [DocumentPrintController::class, 'delivery'])->name('orders.deliveryNote');
    Route::get('/orders/{number}/delivery-note/thermal', [DocumentPrintController::class, 'deliveryThermal'])->name('orders.deliveryNoteThermal');

    // العملات وأسعار الصرف
    Route::get('/currency/{code}/switch', [CurrencyController::class, 'switch'])->name('currency.switch');

    // العملاء
    Route::get('/customers', [CustomerController::class, 'index'])->name('customers.index');
    // تصدير/استيراد العملاء (Excel/PDF + معاينة قبل التأكيد)
    // تقريرُ العملاء كما في الشاشة — وملفُّ الاستيراد بابُه التالي
    Route::get('/customers/xlsx', [ReportExportController::class, 'customersXlsx'])->name('customers.xlsx');
    Route::get('/customers/export/xlsx', [CustomerImportExportController::class, 'exportXlsx'])->name('customers.export.xlsx');
    Route::get('/customers/export/pdf', [CustomerImportExportController::class, 'exportPdf'])->name('customers.export.pdf');
    Route::post('/customers/import', [CustomerImportExportController::class, 'upload'])->name('customers.import.upload');
    Route::get('/customers/import/preview', [CustomerImportExportController::class, 'preview'])->name('customers.import.preview');
    Route::post('/customers/import/confirm', [CustomerImportExportController::class, 'confirm'])->name('customers.import.confirm');
    Route::post('/customers/import/cancel', [CustomerImportExportController::class, 'cancel'])->name('customers.import.cancel');
    Route::post('/customers', [CustomerController::class, 'store'])->name('customers.store');
    /*
     * بوابةُ عملاء RIBBON — لمتجر سعود وحده، وسواه 404 (`RibbonPortal\Portal`). قسمُها `customers`
     * من اسمها، ويُسأل معه من يعمل على البوابة. والحدُّ على ما يوقف دخولًا أو يسمح به.
     */
    Route::get('/customers/portal/poster', [RibbonPortalAdminController::class, 'poster'])->name('customers.portal.poster');
    Route::delete('/customers/{id}/portal', [RibbonPortalAdminController::class, 'stop'])->whereNumber('id')->middleware('throttle:30,1,ribbon-portal-stop')->name('customers.portal.stop');
    Route::post('/customers/{id}/portal', [RibbonPortalAdminController::class, 'allow'])->whereNumber('id')->middleware('throttle:30,1,ribbon-portal-stop')->name('customers.portal.allow');

    Route::post('/customers/{id}/note', [CustomerController::class, 'saveNote'])->name('customers.note');
    // جولةُ اللغة: زرٌّ في صفّ القائمة لمن سُجّل قبل أن يُسأل
    Route::post('/customers/{id}/language', [CustomerController::class, 'language'])->name('customers.language');
    // المعلوماتُ الداخليّة: الميلادُ والتنبيه — من ملفّ العميل لا من نافذة الصندوق السريعة
    Route::post('/customers/{id}/internal', [CustomerController::class, 'internal'])->name('customers.internal');
    Route::put('/customers/{id}', [CustomerController::class, 'update'])->name('customers.update');
    Route::delete('/customers/{id}', [CustomerController::class, 'destroy'])->name('customers.destroy');
    Route::post('/customers/{id}/restore', [TrashController::class, 'restore'])
        ->defaults('type', 'customer')->name('customers.restore');
    Route::delete('/customers/{id}/purge', [TrashController::class, 'purge'])
        ->defaults('type', 'customer')->name('customers.purge');
    /*
     * تصحيحُ رصيد النقاط — فعلٌ إداريٌّ بسببٍ مكتوب، لا استبدالٌ بخصم.
     * والاستبدالُ مقابل خصمٍ بابُه الصندوقُ وفاتورةُ العميل وحدهما.
     */
    Route::post('/customers/{id}/points-adjust', [CustomerController::class, 'adjustPoints'])->name('customers.points.adjust');
    // وطلبُ دفعةٍ من العميل برابط — من صفحته، بفعل الطلب وحده (`PaymentRequestController`)
    Route::post('/customers/{id}/payment-link', [PaymentRequestController::class, 'forCustomer'])
        ->whereNumber('id')->name('customers.paymentLink');
    Route::post('/customers/{id}/addresses', [CustomerController::class, 'saveAddress'])->name('customers.addresses.save');
    Route::post('/customers/{id}/addresses/{addressId}/default', [CustomerController::class, 'defaultAddress'])->name('customers.addresses.default');
    Route::delete('/customers/{id}/addresses/{addressId}', [CustomerController::class, 'deleteAddress'])->name('customers.addresses.delete');
    Route::get('/customers/{id}/statement', [PdfController::class, 'customerStatement'])->name('customers.statement');
    Route::get('/customers/{id}', [PageController::class, 'customersShow'])->name('customers.show');

    // الموظفون
    Route::get('/employees', [PageController::class, 'employeesIndex'])->name('employees.index');
    Route::get('/employees/create', [PageController::class, 'employeesCreate'])->name('employees.create');

    /*
     * الرواتب — مسيرةٌ تُعتمد ثمّ تُصرف.
     *
     * الاعتماد يقيّد المستحقّ والصرف يُخرج المال، وهما قيدان لا واحد: راتبُ
     * شهرٍ اعتُمد ولم يُصرف التزامٌ قائم، ودمجُهما يُخفيه حتى يخرج المال
     * فيُقرأ الشهر ربحًا وهو مدين برواتبه.
     */
    Route::get('/payroll', [PayrollRunController::class, 'index'])->name('payroll.index');
    Route::post('/payroll', [PayrollRunController::class, 'store'])->name('payroll.store');
    Route::post('/payroll/{id}/approve', [PayrollRunController::class, 'approve'])->name('payroll.approve');
    Route::delete('/payroll/{id}', [PayrollRunController::class, 'destroy'])->name('payroll.destroy');
    Route::post('/payroll/{id}/lines', [PayrollRunController::class, 'addLine'])->name('payroll.lines.add');
    Route::put('/payroll/lines/{id}', [PayrollRunController::class, 'updateLine'])->name('payroll.lines.update');
    Route::delete('/payroll/lines/{id}', [PayrollRunController::class, 'destroyLine'])->name('payroll.lines.destroy');
    Route::get('/payroll/advances', [EmployeeAdvanceController::class, 'index'])->name('payroll.advances');
    Route::post('/payroll/advances', [EmployeeAdvanceController::class, 'store'])->name('payroll.advances.store');
    Route::get('/payroll/payments', [PayrollPaymentController::class, 'index'])->name('payroll.payments');
    Route::post('/payroll/{id}/pay', [PayrollPaymentController::class, 'pay'])->name('payroll.pay');
    Route::get('/payroll/end-of-service', [EndOfServiceController::class, 'index'])->name('payroll.eosb');
    Route::post('/payroll/end-of-service', [EndOfServiceController::class, 'settle'])->name('payroll.eosb.settle');
    Route::get('/payroll/social-protection', [SocialProtectionRateController::class, 'index'])->name('payroll.social');
    Route::post('/payroll/social-protection', [SocialProtectionRateController::class, 'store'])->name('payroll.social.store');
    Route::put('/payroll/social-protection/{id}', [SocialProtectionRateController::class, 'update'])->name('payroll.social.update');
    Route::delete('/payroll/social-protection/{id}', [SocialProtectionRateController::class, 'destroy'])->name('payroll.social.destroy');

    // الوظائف
    Route::post('/job-titles', [JobTitleController::class, 'store'])->name('jobTitles.store');
    Route::put('/job-titles/{id}', [JobTitleController::class, 'update'])->name('jobTitles.update');
    Route::delete('/job-titles/{id}', [JobTitleController::class, 'destroy'])->name('jobTitles.destroy');
    Route::post('/employees', [EmployeeController::class, 'store'])->name('employees.store');
    // محادثاتُ واتساب لعدّة موظّفين بحفظةٍ واحدة — لصاحب النشاط ومديره المخوَّل (`EmployeeController::inboxAccess`)
    Route::post('/employees/whatsapp-inbox', [EmployeeController::class, 'inboxAccess'])->name('employees.inboxAccess');
    Route::get('/employees/{id}/edit', [EmployeeController::class, 'edit'])->name('employees.edit');
    Route::put('/employees/{id}', [EmployeeController::class, 'update'])->name('employees.update');
    Route::post('/employees/{id}/toggle', [EmployeeController::class, 'toggleStatus'])->name('employees.toggle');
    Route::post('/employees/{id}/reset-password', [EmployeeController::class, 'resetPassword'])->name('employees.resetPassword');
    Route::get('/employees/{id}', [PageController::class, 'employeesShow'])->name('employees.show');

    // المخزون
    // نظرة عامة على المخزون — لا تسبق inventory.index في المطابقة لأن مسارها أخصّ
    Route::get('/inventory', [PageController::class, 'inventoryIndex'])->name('inventory.index');
    Route::get('/inventory/xlsx', [ReportExportController::class, 'inventoryXlsx'])->name('inventory.xlsx');
    Route::get('/inventory/export-pdf', [PdfController::class, 'inventoryReport'])->name('inventory.exportPdf');
    Route::get('/inventory/stocktake', [InventoryController::class, 'stocktake'])->name('inventory.stocktake');
    Route::post('/inventory/stocktake', [InventoryController::class, 'applyStocktake'])->middleware('may:'.Permissions::STOCK_COUNT)->name('inventory.stocktake.apply');
    // جردٌ معتمدٌ يسبق تشغيل خصم المخزون (#392): العدّ لـstock.count، والاعتماد لصاحب النشاط/تشغيل السياسات (يتحقّق منه الخادم)
    Route::get('/inventory/stock-count', [InventoryController::class, 'stockCount'])->name('inventory.stockCount');
    Route::post('/inventory/stock-count', [InventoryController::class, 'startStockCount'])->middleware('may:'.Permissions::STOCK_COUNT)->name('inventory.stockCount.start');
    Route::post('/inventory/stock-count/{id}/lines', [InventoryController::class, 'saveStockCount'])->middleware('may:'.Permissions::STOCK_COUNT)->name('inventory.stockCount.lines');
    Route::post('/inventory/stock-count/empty', [InventoryController::class, 'approveEmptyStockCount'])->middleware('may:'.Permissions::STOCK_COUNT)->name('inventory.stockCount.empty');
    Route::post('/inventory/stock-count/{id}/approve', [InventoryController::class, 'approveStockCount'])->name('inventory.stockCount.approve');
    Route::post('/inventory/stock-count/{id}/void', [InventoryController::class, 'voidStockCount'])->middleware('may:'.Permissions::STOCK_COUNT)->name('inventory.stockCount.void');
    // التحويل بين الفروع — حركة واحدة بدل «صرف» ثم «إضافة»

    /*
     * تعديلات المخزون وإشعارات التسليم.
     *
     * التعديل يُنقص المخزون ويُقيّد الخسارة معًا: الاكتفاء بتنقيص العدد يُبقي
     * قيمة المخزون في الميزانية كما كانت، فيظهر المتجر أغنى ممّا هو بقيمة كلّ
     * ما تلف عنده. والإشعار مستند حركةٍ لا مال — ولا يمسّ المخزون إن كان
     * مربوطًا بطلبٍ أنقصه يوم البيع.
     */
    Route::get('/inventory/adjustments', [StockAdjustmentController::class, 'index'])->name('inventory.adjustments');
    Route::post('/inventory/adjustments', [StockAdjustmentController::class, 'store'])->middleware('may:'.Permissions::STOCK_ADJUST)->name('inventory.adjustments.store');
    /*
     * إشعارات الاستلام — قراءةٌ فقط.
     *
     * لا تُكتب بيدٍ ولا تُحذف: تُنشئها لحظةُ استلام أمر الشراء شاهدةً على
     * واقعةٍ جرت. ونموذجٌ يُنشئ إشعارًا بلا استلامٍ يجعل الورقة تقول ما لم
     * يقله المخزون.
     */
    /*
     * سندات النقل بين الفروع — البابُ الذي لم يكن.
     *
     * وتحت `inventory` كأخواتها: من يملك المخزون ينقل بضاعته بين فروعه.
     */
    Route::get('/inventory/receipts', [GoodsReceiptNoteController::class, 'index'])->name('inventory.receipts');
    Route::get('/inventory/receipts/{id}/pdf', [DocumentPrintController::class, 'grn'])->name('inventory.receipts.pdf');
    /*
     * اعتمادُ الاستلام ورفضُه — على الإشعار لا على الأمر، وتحت قسم شاشته.
     *
     * الأمرُ الواحد له أوراقُ استلامٍ عدّة، وكلٌّ تُعتمد وحدَها: دفعةٌ وصلت
     * سليمةً تدخل الرفّ، وأخرى وصلت ناقصةً تُرفض — ولا يُعلَّق الأمرُ كلُّه
     * على أسوئهما.
     *
     * وكانا `purchases.receipts.*`، والقسمُ يُشتقّ من اسم المسار. والورقةُ
     * ورقةُ المخزن: قائمتُها وصفحتُها وورقتُها ومرفقُها كلُّها
     * `inventory.receipts.*`، ومتحكّمُها في `Admin\Inventory`. فأمينُ مخزنٍ
     * مُنح «المخزون» وفعلَ الاعتماد — ولم يُمنح «المشتريات» ليُحجَب عنه ما
     * دفعه صاحبُه للمورّد — يفتح قائمتَه ٢٠٠ ويرى الزرَّ معروضًا، فيضغطه
     * فيُردّ ٤٠٣ عن قسمٍ لا شاشةَ له منه أصلًا.
     *
     * ولا شاشةَ في «المشتريات» تعرض الزرّين — فنُقل الاسمُ ولم يُزدَد بابٌ
     * ثانٍ: بابان لفعلٍ واحد يفترقان يوم يُشدَّد أحدُهما. والفعلُ فوق القسم
     * لا بدلًا منه — `receipt.approve` و`receipt.reject` يُفحصان في المتحكّم.
     *
     * انظر `TheStoreKeeperApprovesOnHisOwnScreenTest`.
     */
    Route::post('/inventory/receipts/{id}/approve', [PurchaseOrderController::class, 'approveReceipt'])
        ->whereNumber('id')->name('inventory.receipts.approve');
    Route::post('/inventory/receipts/{id}/reject', [PurchaseOrderController::class, 'rejectReceipt'])
        ->whereNumber('id')->name('inventory.receipts.reject');
    /*
     * مرفقاتُ المستندات المالية — على القرص الخاصّ، وتُقرأ ببابٍ يسأل.
     *
     * والقديمةُ على `public`: رابطُها يُفتح بلا تسجيل دخول. وورقةُ مورّدٍ
     * فيها أسعارُ شرائك — أثمنُ ما في متجرك عند منافسك.
     */
    Route::get('/inventory/receipts/{id}/attachment', [FinancialAttachmentController::class, 'receipt'])->name('inventory.receipts.attachment');
    /*
     * صفحةُ السند الواحد — بعد `/{id}/pdf` و`/{id}/attachment` لا قبلهما.
     *
     * المُطابِقُ يأخذ أوّلَ ما ينطبق، و`/{id}` يبتلع المقطعَ الواحد وحده
     * فلا ينازع البابين. والقيدُ الرقميّ إعلانُ نيّةٍ كأخيه في المشتريات.
     */
    Route::get('/inventory/receipts/{id}', [GoodsReceiptNoteController::class, 'show'])
        ->whereNumber('id')->name('inventory.receipts.show');
    Route::post('/inventory/movements', [InventoryController::class, 'store'])->middleware('may:'.Permissions::STOCK_ADJUST)->name('inventory.store');

    /*
     * ═══ نقلُ المخزون بين الفروع وطلباتُ التزويد — باقة المؤسسات ═══
     *
     * تحت قسم «المخزون»، وكلُّ مرحلةٍ فعلٌ باسمه يُفحص مع إسناد الفرع في
     * `BranchTransfers` لا هنا. والقدرةُ تُفحص في `CheckPlanFeature` على ما
     * يُنشئ عملًا جديدًا وحده: ما أُرسل قبل تخفيض الباقة يُستلم ويُسوّى بعده.
     */
    Route::get('/inventory/transfers', [BranchTransferController::class, 'index'])->name('inventory.transfers');
    Route::get('/inventory/transfers/products', [BranchTransferController::class, 'products'])->name('inventory.transfers.products');
    Route::post('/inventory/transfers', [BranchTransferController::class, 'store'])->name('inventory.transfers.store');
    Route::get('/inventory/transfers/{id}', [BranchTransferController::class, 'show'])
        ->whereNumber('id')->name('inventory.transfers.show');
    Route::post('/inventory/transfers/{id}/approve', [BranchTransferController::class, 'approve'])
        ->whereNumber('id')->name('inventory.transfers.approve');
    Route::post('/inventory/transfers/{id}/reject', [BranchTransferController::class, 'reject'])
        ->whereNumber('id')->name('inventory.transfers.reject');
    Route::post('/inventory/transfers/{id}/prepare', [BranchTransferController::class, 'prepare'])
        ->whereNumber('id')->name('inventory.transfers.prepare');
    Route::post('/inventory/transfers/{id}/dispatch', [BranchTransferController::class, 'send'])
        ->whereNumber('id')->name('inventory.transfers.dispatch');
    Route::post('/inventory/transfers/{id}/receive', [BranchTransferController::class, 'receive'])
        ->whereNumber('id')->name('inventory.transfers.receive');
    Route::post('/inventory/transfers/{id}/resolve', [BranchTransferController::class, 'resolve'])
        ->whereNumber('id')->name('inventory.transfers.resolve');
    Route::post('/inventory/transfers/{id}/cancel', [BranchTransferController::class, 'cancel'])
        ->whereNumber('id')->name('inventory.transfers.cancel');
    Route::get('/inventory/supply', [SupplyRequestController::class, 'index'])->name('inventory.supply');
    Route::post('/inventory/supply', [SupplyRequestController::class, 'store'])->name('inventory.supply.store');
    Route::get('/inventory/supply/{id}', [SupplyRequestController::class, 'show'])
        ->whereNumber('id')->name('inventory.supply.show');
    Route::post('/inventory/supply/{id}/approve', [SupplyRequestController::class, 'approve'])
        ->whereNumber('id')->name('inventory.supply.approve');
    Route::post('/inventory/supply/{id}/reject', [SupplyRequestController::class, 'reject'])
        ->whereNumber('id')->name('inventory.supply.reject');
    Route::post('/inventory/supply/{id}/cancel', [SupplyRequestController::class, 'cancel'])
        ->whereNumber('id')->name('inventory.supply.cancel');

    // المورّدون
    Route::get('/suppliers', [PageController::class, 'suppliersIndex'])->name('suppliers.index');
    // التصدير قبل {id}: لو جاء بعده لابتلع «export» مسارَ المورّد الواحد
    // تقريرُ المورّدين كما في الشاشة — وملفُّ الاستيراد بابُه التالي
    Route::get('/suppliers/xlsx', [ReportExportController::class, 'suppliersXlsx'])->name('suppliers.xlsx');
    Route::get('/suppliers/export/xlsx', [SupplierExportController::class, 'xlsx'])->name('suppliers.export.xlsx');
    Route::get('/suppliers/export/pdf', [SupplierExportController::class, 'pdf'])->name('suppliers.export.pdf');
    Route::post('/suppliers/import', [SupplierExportController::class, 'upload'])->name('suppliers.import.upload');
    Route::get('/suppliers/import/preview', [SupplierExportController::class, 'preview'])->name('suppliers.import.preview');
    Route::post('/suppliers/import/confirm', [SupplierExportController::class, 'confirm'])->name('suppliers.import.confirm');
    Route::post('/suppliers/import/cancel', [SupplierExportController::class, 'cancel'])->name('suppliers.import.cancel');
    Route::post('/suppliers', [SupplierController::class, 'store'])->name('suppliers.store');
    Route::put('/suppliers/{id}', [SupplierController::class, 'update'])->name('suppliers.update');
    Route::delete('/suppliers/{id}', [SupplierController::class, 'destroy'])->name('suppliers.destroy');

    /*
     * المشتريات — ثلاث شاشات على بابين.
     *
     * القائمة تجمع ما اشتُري من البابين معًا (أمرٌ استُلم، وسندٌ بلا أمر)،
     * والسندات تحمل ما على المتجر لمورّديه، والأوامر تحمل ما طُلب ولم يصل.
     */
    Route::get('/purchases', [PurchaseRegisterController::class, 'index'])->name('purchases.index');
    Route::get('/purchases/invoices', [SupplierInvoiceController::class, 'index'])->name('purchases.invoices');
    Route::post('/purchases/invoices', [SupplierInvoiceController::class, 'store'])->name('purchases.invoices.store');
    // مشترياتٌ مخزونيّة بسند ببنود — لمتجرٍ اختار طريقتَه (`StockPurchases`)
    Route::post('/purchases/invoices/stock', [SupplierInvoiceController::class, 'storeStock'])->name('purchases.invoices.stock.store');
    // طريقةُ سندات الموردين لهذا المتجر (إعداداتُ المشتريات) — بتأكيدٍ صريحٍ وصلاحيةِ تشغيل السياسات
    Route::post('/purchases/settings/bill-mode', [\App\Http\Controllers\Admin\Purchasing\SupplierBillModeController::class, 'update'])->name('purchases.settings.billMode');
    /*
     * التسويةُ الشهريّة لسندات الموردين — لمتجرٍ اختار طريقتَه أو له تسويةٌ قائمة، وغيرُه 404.
     * اعتمادُ التسوية (`invoice.approve`) غيرُ سدادِها (`invoice.pay`) غيرُ عكسِ دفعتها (`invoice.pay`+`journal.reverse`).
     */
    Route::get('/purchases/settlements', [\App\Http\Controllers\Admin\Purchasing\SupplierSettlementController::class, 'index'])->name('purchases.settlements');
    Route::get('/purchases/settlements/{id}', [\App\Http\Controllers\Admin\Purchasing\SupplierSettlementController::class, 'show'])
        ->whereNumber('id')->name('purchases.settlements.show');
    Route::post('/purchases/settlements/{id}/approve', [\App\Http\Controllers\Admin\Purchasing\SupplierSettlementController::class, 'approve'])
        ->whereNumber('id')->name('purchases.settlements.approve');
    Route::post('/purchases/settlements/{id}/pay', [\App\Http\Controllers\Admin\Purchasing\SupplierSettlementController::class, 'pay'])
        ->whereNumber('id')->name('purchases.settlements.pay');
    Route::post('/purchases/settlements/{id}/payments/{payment}/reverse', [\App\Http\Controllers\Admin\Purchasing\SupplierSettlementController::class, 'reverse'])
        ->whereNumber(['id', 'payment'])->name('purchases.settlements.payments.reverse');
    /*
     * اعتمادُ السند ورفضُه — وهما بابُ الذمّة لا بابُ السداد.
     *
     * والسدادُ بعدهما: مالٌ يخرج مقابل دَينٍ نشأ، لا مقابل ورقةٍ وصلت.
     */
    Route::get('/purchases/invoices/{id}/attachment', [FinancialAttachmentController::class, 'supplierInvoice'])->name('purchases.invoices.attachment');
    // وورقةُ السند نفسِه — غيرُ مرفق المورّد: ذاك ما وصل، وهذه ما سجّلناه
    Route::get('/purchases/invoices/{id}/pdf', [DocumentPrintController::class, 'supplierInvoice'])->name('purchases.invoices.pdf');
    Route::post('/purchases/invoices/{id}/approve', [SupplierInvoiceController::class, 'approve'])->name('purchases.invoices.approve');
    Route::post('/purchases/invoices/{id}/reject', [SupplierInvoiceController::class, 'reject'])->name('purchases.invoices.reject');
    // والمعتمَدُ يُلغى بعكس قيده لا يُحذف — مستندٌ ماليٌّ صدر يبقى مقروءًا
    Route::post('/purchases/invoices/{id}/cancel', [SupplierInvoiceController::class, 'cancel'])->name('purchases.invoices.cancel');
    Route::post('/purchases/invoices/{id}/pay', [SupplierInvoiceController::class, 'pay'])->name('purchases.invoices.pay');
    // عكسُ دفعةٍ على سند — لمتجر سعود وحده (`SaudPurchases`)، وغيرُه 404
    Route::post('/purchases/invoices/{id}/payments/{entry}/reverse', [SupplierInvoiceController::class, 'reversePayment'])
        ->whereNumber(['id', 'entry'])->name('purchases.invoices.payments.reverse');
    Route::delete('/purchases/invoices/{id}', [SupplierInvoiceController::class, 'destroy'])->name('purchases.invoices.destroy');
    /*
     * وصفحةُ السند بعد أفعاله جميعًا — فلا يبتلع `{id}` مسارًا ثابتًا.
     *
     * و`whereNumber` تحرسها: بدونها يلتقط هذا المسارُ كلَّ ما يأتي بعد
     * `/purchases/invoices/` من كلماتٍ لا أرقام.
     */
    Route::get('/purchases/invoices/{id}', [SupplierInvoiceController::class, 'show'])
        ->whereNumber('id')->name('purchases.invoices.show');
    Route::get('/purchases/orders', [PurchaseOrderController::class, 'index'])->name('purchases.orders');
    Route::get('/purchases/create', [PageController::class, 'purchasesCreate'])->name('purchases.create');
    Route::post('/purchases', [PurchaseOrderController::class, 'store'])->name('purchases.store');
    /*
     * معاينةُ أمر الشراء قبل حفظه — تُرسم ولا تكتب.
     *
     * و`POST` لا `GET`: النموذجُ كلُّه يرحل معها — بنودٌ وأسعارُ شراءٍ
     * وملاحظات — وشريطُ عنوانٍ يحمل أسعارَ شرائك يُسجَّل في كلّ سجلّ وصولٍ
     * بينه وبين الخادم.
     */
    Route::post('/purchases/preview', [PurchaseOrderController::class, 'preview'])->name('purchases.preview');
    /*
     * والمورّدُ الافتراضيّ: مقبضٌ في شاشة الأمر وأثرُه إعدادُ متجر — فيُقاس
     * بقسم «الإعدادات» داخل المتحكّم لا بقسم المشتريات.
     */
    Route::post('/purchases/default-supplier', [PurchaseOrderController::class, 'defaultSupplier'])->name('purchases.defaultSupplier');
    // ورفعُ وحدةِ شراءٍ من قائمة المتجر — لا من أوامره التي كُتبت بها
    Route::delete('/purchases/units', [PurchaseOrderController::class, 'hideUnit'])->name('purchases.units.destroy');
    Route::post('/purchases/{id}/receipt', [PurchaseOrderController::class, 'uploadReceipt'])->name('purchases.receipt');
    // وإيصالُ الدفع يُقرأ من هنا — وهو غيرُ ورقة الشحنة عمودًا وبابًا
    Route::get('/purchases/{id}/receipt-file', [FinancialAttachmentController::class, 'purchaseReceipt'])
        ->name('purchases.receiptFile');
    // ومرفقُ الأمر نفسِه: عرضُ سعرٍ أو مستندُ طلب، لا إيصالُ دفع
    Route::get('/purchases/{id}/attachment', [FinancialAttachmentController::class, 'purchaseOrder'])
        ->name('purchases.attachment');
    Route::post('/purchases/{id}/receive', [PurchaseOrderController::class, 'receive'])->name('purchases.receive');
    Route::delete('/purchases/{id}', [PurchaseOrderController::class, 'destroy'])->middleware('may:'.Permissions::PURCHASE_DELETE)->name('purchases.destroy');
    Route::get('/purchases/{id}/pdf', [DocumentPrintController::class, 'purchase'])->name('purchases.pdf');
    /*
     * صفحةُ الأمر الواحد.
     *
     * والقيدُ الرقميّ إعلانُ نيّةٍ لا حارس: جرّبتُ نزعَه فبقي `/purchases/abc`
     * بابًا مغلقًا — `findOrFail` يصبّ المفتاح إلى عدد قبل أن يبلغ القاعدة،
     * على SQLite وPostgreSQL معًا. وجرّبتُ نقلَ السطر فوق `/purchases/orders`
     * فبقيت القائمةُ تُفتح: المُطابِقُ يقدّم الثابتَ على المتغيّر. فلا يُقال
     * عن هذا السطر إنّه يحرس شيئًا — يقول ما يقبله الباب لا غير.
     */
    Route::get('/purchases/{id}', [PurchaseOrderController::class, 'show'])
        ->whereNumber('id')->name('purchases.show');

    // تحليلات الربحية

    /*
     * أدوات التسويق — ستّ أدوات تُفتح من قائمةٍ منسدلة لا من صفحةٍ جامعة.
     *
     * لكلٍّ منها عنوانها: من يريد إعدادات الموقع لا يمرّ بالكوبونات، ورابطُ
     * كلٍّ منها يُحفظ ويُشارَك وحده.
     */
    Route::get('/marketing', fn () => redirect()->route('admin.marketing.loyalty'))->name('marketing.index');
    /*
     * الموقع انتقل إلى الإعدادات ‹ المتجر — والمسار يبقى موجِّهًا لا شاشة.
     *
     * ما زال في العالم روابط محفوظة وإشاراتٌ مرجعيّة إليه، و404 على تاجرٍ
     * حفظ رابط نطاقه ليس نقلًا بل فقدان. والحفظ يبقى هنا لأن مخزنه مجموعة
     * `website` في `MarketingSettings` — الاسم يصف البيانات لا الشاشة.
     */
    Route::get('/marketing/website', fn () => redirect()->route('admin.settings.index', ['section' => 'website']))->name('marketing.website');
    // والنطاقُ ونشرُ الموقع وطريقُ عنوانه ضبطٌ لا تشغيل — `Permissions::WEBSITE_CONFIGURE` كأخواتها تحت «الموقع»
    Route::post('/marketing/website', [MarketingController::class, 'saveWebsite'])->middleware('may:'.Permissions::WEBSITE_CONFIGURE)->name('marketing.website.save');
    // إنشاء متجر التاجر على الإنترنت — من صفحة الإعدادات نفسها
    Route::post('/marketing/store', [MarketingController::class, 'saveStore'])->name('marketing.store.save');
    /*
     * وصورةُ المتجر — واجهتُه أو صورةُ قسمه الحرّ.
     *
     * وبابُ البانِي لا يخدمها: `siteOrFail` تردّ من لبس واجهةً خاصّة،
     * وهو صاحبُ هذه الشاشة. انظر `MarketingController::uploadStoreImage`.
     */
    Route::post('/marketing/store/image', [MarketingController::class, 'uploadStoreImage'])
        ->name('marketing.store.image');
    Route::post('/marketing/store/products', [MarketingController::class, 'publishProducts'])->name('marketing.store.products');
    /*
     * معاينةُ المتجر — خلف الحارس، وبلا معرّفٍ في الرابط.
     *
     * تفتح القالب العامّ نفسه بحمولته نفسها لصاحب المتجر وحده، منشورًا كان
     * أو لم يُنشر. ولو قبِل معرّفًا لَعاين كلُّ تاجرٍ متجر جاره غير المنشور.
     */
    /*
     * و`POST` معها: المسوّدةُ تُرسَل في الجسد فتُعرَض كما ستُعرَض.
     *
     * والفعلان بابٌ واحد لأنّ الصفحةَ واحدة — ولو فُصلا لَكان لكلٍّ منهما
     * حارسٌ يُنسى أحدُهما. والفرقُ في القراءة وحدَها: `GET` يُصيّر المحفوظ
     * (وهو ما يفتحه زرُّ المعاينة في لوحة التشغيل والرابطُ المحفوظ في
     * متصفّح)، و`POST` يُصيّر ما لم يُحفظ بعد — انظر
     * `StorefrontController::overlayDraft`.
     */
    Route::match(['get', 'post'], '/store/preview', [StorefrontController::class, 'preview'])
        ->name('store.preview');
    Route::post('/marketing/domain-path', [MarketingController::class, 'saveDomainPath'])->middleware('may:'.Permissions::WEBSITE_CONFIGURE)->name('marketing.domain.path');
    Route::get('/marketing/seo', [MarketingController::class, 'seo'])->name('marketing.seo');
    Route::post('/marketing/seo', [MarketingController::class, 'saveSeo'])->name('marketing.seo.save');
    Route::post('/marketing/seo/refresh', [MarketingController::class, 'refreshSeo'])->name('marketing.seo.refresh');
    /*
     * الموقع الإلكتروني — يُبنى هنا ويُعرض في مستودعٍ آخر.
     *
     * أقسامٌ تُركّب وتُرتَّب ثمّ تُنشر لقطةً واحدة (`website_versions`)،
     * ويقرؤها العارض من `/site/{host}`. والمسوّدة تبقى مسوّدةً حتى يُضغط
     * «انشر»: تبديلُ لونٍ لا يصل زائرًا قبل أن يرضى عنه صاحبُه.
     */
    Route::prefix('website')->name('website.')->group(function () {
        /*
         * ═══ التشغيلُ اليوميّ — وهو ما يفتحه الموظّف ═══
         *
         * لوحةُ تشغيل الموقع: أمنشورٌ هو، وكم صنفًا يراه الزبون، وأيُّها نفد.
         * ولا ضبطَ فيها — وقسمُ `website` وحده يكفي لفتحها.
         */
        Route::get('/', [BuilderController::class, 'index'])->name('index');

        /*
         * ═══ والضبطُ خلف فعله ═══
         *
         * ما تحت هذا الحارس يُضبط مرّةً ثمّ يُترك: التصميمُ والصفحاتُ والنطاقُ
         * والنشر. ومن مُنح «الموقع» ليتفقّد منتجاتِه كلَّ صباح لم يُمنح تحويلَ
         * نطاق متجره — انظر `Permissions::WEBSITE_CONFIGURE`.
         *
         * والحراسةُ على المجموعة لا في أوّل كلّ دالّة: مسارٌ يُضاف غدًا يرثها
         * بلا أن يتذكّر كاتبُه سطرًا.
         */
        Route::middleware('may:'.Permissions::WEBSITE_CONFIGURE)->group(function () {
            Route::post('/', [BuilderController::class, 'store'])->name('create');
            Route::post('/publish', [BuilderController::class, 'publish'])->name('publish');
            Route::post('/versions/{id}/restore', [BuilderController::class, 'restore'])->name('restore');
            Route::post('/maintenance', [BuilderController::class, 'maintenance'])->name('maintenance');

            /*
             * وبابُ الضبط الواحد: «الإعدادات ‹ الموقع الإلكتروني».
             *
             * ستُّ شاشاتٍ كانت عائلةً في الشريط الجانبيّ، وهي إعداداتٌ لا تشغيل.
             * فصار لها مدخلٌ واحد بقائمةٍ جانبية، وبقيت مساراتُها كما هي — روابطُ
             * محفوظةٌ وإشاراتٌ مرجعية إليها، و404 عليها فقدانٌ لا نقل.
             */
            Route::get('/settings', [SettingsController::class, 'general'])->name('site');

            Route::get('/pages', [App\Http\Controllers\Admin\Website\PageController::class, 'index'])->name('pages');
            Route::post('/pages', [App\Http\Controllers\Admin\Website\PageController::class, 'store'])->name('pages.store');
            Route::post('/pages/reorder', [App\Http\Controllers\Admin\Website\PageController::class, 'reorder'])->name('pages.reorder');
            Route::put('/pages/{id}', [App\Http\Controllers\Admin\Website\PageController::class, 'update'])->name('pages.update');
            Route::delete('/pages/{id}', [App\Http\Controllers\Admin\Website\PageController::class, 'destroy'])->name('pages.destroy');

            // المحرّر يفتح على صفحةٍ بعينها — وبلا رقمٍ يفتح على الرئيسية
            Route::get('/editor/{id?}', [EditorController::class, 'show'])->name('editor');
            Route::post('/editor/{id}/sections', [EditorController::class, 'addSection'])->name('sections.add');
            Route::post('/editor/{id}/reorder', [EditorController::class, 'reorderSections'])->name('sections.reorder');
            Route::put('/sections/{id}', [EditorController::class, 'updateSection'])->name('sections.update');
            Route::post('/sections/{id}/toggle', [EditorController::class, 'toggleSection'])->name('sections.toggle');
            Route::post('/sections/{id}/duplicate', [EditorController::class, 'duplicateSection'])->name('sections.duplicate');
            Route::delete('/sections/{id}', [EditorController::class, 'destroySection'])->name('sections.destroy');

            // رفعُ صورةٍ يردّ رابطًا — وحقل الصورة يحمل رابطًا أيًّا كان مصدره
            Route::post('/media', [MediaController::class, 'upload'])->name('media');

            Route::get('/design', [DesignController::class, 'index'])->name('design');
            Route::put('/design', [DesignController::class, 'update'])->name('design.update');
            Route::put('/design/palette', [DesignController::class, 'palette'])->name('design.palette');
            Route::put('/design/layout', [DesignController::class, 'structure'])->name('design.layout');

            Route::get('/shop', [SettingsController::class, 'store'])->name('shop');
            Route::put('/shop', [SettingsController::class, 'saveStore'])->name('shop.save');
            Route::get('/seo', [SettingsController::class, 'seo'])->name('seo');
            Route::put('/seo', [SettingsController::class, 'saveSeo'])->name('seo.save');
            // وصفحةُ المتجر البسيطة المنشورة — ولو كان موقعٌ مبنيٌّ قيد الإنشاء (`SettingsController::simpleLive`)
            Route::get('/seo/store', [SettingsController::class, 'storeSeo'])->name('seo.store');
            Route::put('/seo/store', [SettingsController::class, 'saveStoreSeo'])->name('seo.store.save');
            Route::put('/settings', [SettingsController::class, 'saveSite'])->name('settings.save');

            /*
             * والصفحاتُ القانونيّة — لكلّ متجرٍ بلا أن يُنشئها له أحد.
             *
             * سياسةُ الخصوصيّة وتعليماتُ حذف البيانات والشروط: قالبٌ من بياناته
             * يراجعه ويحفظه مسوّدةً ثمّ ينشره، ويعود إلى ما قبله. وكلُّها بمتجر
             * الجلسة لا برقمٍ في الرابط — انظر `Store\StoreLegal`.
             */
            Route::get('/legal', [LegalPagesController::class, 'index'])->name('legal');
            Route::put('/legal/facts', [LegalPagesController::class, 'saveFacts'])->name('legal.facts');
            // و`{kind}` يُفحص في المتحكّم لا في النمط: فيجيب حارسُ الباقة والصلاحيّة أوّلًا
            Route::put('/legal/{kind}', [LegalPagesController::class, 'saveDraft'])->name('legal.draft');
            Route::post('/legal/{kind}/publish', [LegalPagesController::class, 'publish'])->name('legal.publish');
            Route::post('/legal/{kind}/restore', [LegalPagesController::class, 'restore'])->name('legal.restore');
            Route::post('/legal/{kind}/preview', [LegalPagesController::class, 'preview'])->name('legal.preview');

            /*
             * الدومين — بابٌ قائمٌ بذاته لا حقلٌ في شاشة السيو.
             *
             * وهو الشاشةُ الوحيدة التي قد يُطلب فيها من التاجر عملٌ خارج أبعاد
             * (سجلٌّ في لوحة مسجّله)، فيستحقّ عنوانًا يُحفظ ويُرسَل: «افتح هذا
             * الرابط وأضف السجلّ» أقصرُ من شرحٍ في رسالة.
             */
            /*
             * ═══ نشرُ الواجهة الخاصّة واسترجاعُها ═══
             *
             * وهي أبوابُ `BuilderController::publish` و`restore` نفسُها في
             * معناها، ولها متحكّمُها لأنّ محرّكَ عرضها آخر — والدورةُ
             * مشتركة (`Store\ThemePublisher`) لا الشاشة.
             *
             * وتحت حارس `WEBSITE_CONFIGURE` مع أخواتها: من مُنح «الموقع»
             * ليتفقّد منتجاتِه كلَّ صباح لم يُمنح نشرَ تصميم متجره.
             */
            Route::post('/store/publish', [StorePublishController::class, 'publish'])->name('store.publish');
            Route::post('/store/restore/{version}', [StorePublishController::class, 'restore'])->name('store.restore');
            // والتراجعُ عن المسوّدة بابُ النشر نفسُه وحارسُه — انظر `StorePublishController::discard`
            Route::post('/store/discard', [StorePublishController::class, 'discard'])->name('store.discard');

            Route::get('/domain', [DomainController::class, 'index'])->name('domain');
            Route::put('/domain', [DomainController::class, 'save'])->name('domain.save');
            Route::post('/domain/check', [DomainController::class, 'check'])->name('domain.check');

            // مُنتقي المنتجات يبحث ولا يُحمَّل كاملًا — انظر EditorController::products
            Route::get('/products', [EditorController::class, 'products'])->name('products');
        });
    });

    /*
     * التطبيقات التكاملية — الربطُ وحده، وما يُفعَل بالأداة في قسمه.
     *
     * وأسماءُ المسارات تحمل القسم: `admin.integrations.*` — منها يشتقّ
     * `CheckAbility` الصلاحيةَ المطلوبة. فلو بقيت تحت `marketing` لَحرسها
     * قسمُ التسويق، ولَكان منحُ الكوبونات منحًا لمفتاح Places معه.
     */
    Route::prefix('integrations')->name('integrations.')->group(function () {
        Route::get('/', [IntegrationsController::class, 'index'])->name('index');

        /*
         * «ربط مع أبعاد» — بابُ كلّ أداةٍ تُربط.
         *
         * وهو POST لا رابط: يكتب علامةَ البدء في القاعدة، ورابطٌ يكتب يُنفَّذ
         * بجلبٍ مسبقٍ من المتصفّح أو بزيارةٍ من زاحف.
         */
        Route::post('/connect/{tool}', [IntegrationsController::class, 'connect'])
            ->whereIn('tool', ['whatsapp', 'google'])->name('connect');

        /*
         * ربطُ Paymob — بيتُ مفاتيح الدفع الإلكترونيّ الوحيد.
         *
         * لكلّ متجرٍ حسابُه، ويُفتح لكلّ متجر: لا قائمةَ بمعرّفات. وشاشاتُ
         * الموقع تعرض الحالَ وتُحيل إلى هنا ولا تحرّر شيئًا.
         */
        Route::get('/paymob', [IntegrationsController::class, 'paymob'])->name('paymob');
        Route::post('/paymob', [IntegrationsController::class, 'savePaymob'])->name('paymob.save');

        /*
         * ربط خرائط Google — صفحةٌ في النظام لا رابطٌ يخرج منه.
         *
         * كان زرًّا يفتح `business.google.com` في تبويبٍ خارجيّ: اسمُه «ربط» ولا
         * يربط شيئًا — يُخرج التاجر من لوحته ولا يعود بمعرّفٍ ولا يُحفظ شيء.
         */
        Route::get('/google', [IntegrationsController::class, 'google'])->name('google');
        Route::post('/google', [IntegrationsController::class, 'saveGoogle'])->name('google.save');
        Route::post('/google/key', [IntegrationsController::class, 'saveGoogleKey'])->name('google.key');
        Route::delete('/google/key', [IntegrationsController::class, 'forgetGoogleKey'])->name('google.key.forget');
        /*
         * اختبارُ المفتاح — نداءٌ على Google، فبحدٍّ كالبحث.
         *
         * وبعدّادٍ له وحده (البادئةُ الثالثة): عدّادُ `throttle` بلا بادئة
         * واحدٌ للمستخدم في المسارات كلّها، فكان كلُّ اختبارٍ يُنقص من حدِّ
         * طلب باقة واتساب (خمسٌ في الساعة).
         */
        Route::post('/google/key/test', [IntegrationsController::class, 'testGoogleKey'])
            ->middleware('throttle:20,1,google-key-test')->name('google.key.test');
        // تفعيلُ خرائط Google أو إطفاؤها — بمفتاح التاجر وحده (`GoogleReviews::apiKey`)
        Route::post('/google/enabled', [IntegrationsController::class, 'setGoogleEnabled'])->name('google.enabled');
        Route::post('/google/refresh', [IntegrationsController::class, 'refreshGoogle'])->name('google.refresh');

        /*
         * البحثُ عن المحلّ — محدودُ المعدّل لأنّه نداءٌ مدفوع.
         *
         * والتمهّلُ في الشاشة لا يكفي: من يكتب العنوان بيده يتجاوزه، ومئةُ
         * نداءٍ في الدقيقة فاتورةٌ يدفعها من يملك المفتاح — أبعادُ غالبًا.
         * عشرون في الدقيقة تكفي بحثًا بشريًّا وتقف دون الآليّ.
         */
        Route::post('/google/search', [IntegrationsController::class, 'searchPlaces'])
            ->middleware('throttle:20,1')->name('google.search');

        /* ولكلّ فرعٍ مكانُه — لا للمتجر كلِّه مكانٌ واحد */
        Route::post('/google/branches/{branch}', [IntegrationsController::class, 'linkBranch'])->name('google.branch.link');
        Route::delete('/google/branches/{branch}', [IntegrationsController::class, 'unlinkBranch'])->name('google.branch.unlink');
        Route::post('/google/branches/{branch}/refresh', [IntegrationsController::class, 'refreshBranch'])->name('google.branch.refresh');

        /*
         * ملفُّ الأعمال — بابٌ آخرُ غيرُ الخرائط.
         *
         * الخرائطُ تقرأ الملفَّ العامّ بمفتاح؛ وهذا يفتح ملفَّ التاجر بإذنه
         * فيقرأ تقييماته كلَّها ويردّ عليها باسمه.
         */
        Route::get('/google-business', [GoogleBusinessController::class, 'index'])->name('googleBusiness');
        Route::get('/google-business/connect', [GoogleBusinessController::class, 'connect'])->name('googleBusiness.connect');
        /* عنوانُ العودة من Google — يُطابق `GOOGLE_BUSINESS_REDIRECT` حرفًا بحرف */
        Route::get('/google-business/callback', [GoogleBusinessController::class, 'callback'])->name('googleBusiness.callback');
        Route::delete('/google-business', [GoogleBusinessController::class, 'disconnect'])->name('googleBusiness.disconnect');
        Route::post('/google-business/locations', [GoogleBusinessController::class, 'locations'])
            ->middleware('throttle:20,1')->name('googleBusiness.locations');
        Route::post('/google-business/branches/{branch}', [GoogleBusinessController::class, 'linkLocation'])->name('googleBusiness.branch.link');
        Route::post('/google-business/branches/{branch}/sync', [GoogleBusinessController::class, 'sync'])
            ->middleware('throttle:20,1')->name('googleBusiness.branch.sync');
        Route::post('/google-business/reviews/{review}/reply', [GoogleBusinessController::class, 'reply'])->name('googleBusiness.reply');
        Route::post('/google-business/alerts', [GoogleBusinessController::class, 'alerts'])->name('googleBusiness.alerts');

        /*
         * واتساب — ما يملكه التاجر: وضع الإرسال وربط رقمه.
         *
         * ومعرّف متجره يُقرأ من جلسته في المتحكّم لا ممّا يصل في الطلب — انظر
         * `Admin\WhatsAppController::bid`.
         */
        Route::get('/whatsapp', [IntegrationsController::class, 'whatsapp'])->name('whatsapp');
        // ‏‏واتساب بزنس — رقمُ تطبيق الأعمال، تطبيقٌ مستقلّ عن «واتساب API» (`WhatsAppBusinessApp`)
        Route::get('/whatsapp-business', [WhatsAppBusinessController::class, 'show'])->name('whatsapp.business');
        Route::post('/whatsapp/mode', [App\Http\Controllers\Admin\WhatsAppController::class, 'mode'])->name('whatsapp.mode');
        Route::post('/whatsapp/connect', [App\Http\Controllers\Admin\WhatsAppController::class, 'connect'])->name('whatsapp.connect');
        Route::delete('/whatsapp/connect', [App\Http\Controllers\Admin\WhatsAppController::class, 'disconnect'])->name('whatsapp.disconnect');
        Route::post('/whatsapp/numbers', [App\Http\Controllers\Admin\WhatsAppController::class, 'numbers'])->name('whatsapp.numbers');

        /*
         * ═══ التسجيل المدمج — الكود يصل، والرمز يُصنع في الخادم ═══
         *
         * وداخل هذه المجموعة لا خارجها: جلسةُ لارافيل ورمزُ CSRF و`tenant`
         * و`CheckAbility` كلُّها شرطٌ قبل أن يُقرأ الكود. ومسارٌ تحت `api/`
         * كان سيخرج منها جميعًا.
         *
         * والحدُّ عشرٌ في الدقيقة: الربطُ فعلٌ يقع مرّةً في عمر المتجر، وكلُّ
         * نداءٍ منه يستهلك نداءين إلى ميتا بسرّ التطبيق. وعشرٌ تكفي من
         * يُخطئ ويُعيد، وتقف دون من يُجرّب أكوادًا.
         */
        Route::post('/whatsapp/embedded-signup/callback', [WhatsAppOnboardingController::class, 'callback'])
            ->middleware('throttle:10,1')->name('whatsapp.embedded.callback');

        /* وتفعيلُ رقمٍ جديد برمز التحقّق بخطوتين — خمسُ محاولاتٍ في عشر دقائق لا تكفي من يُخمّن */
        Route::post('/whatsapp/register', [WhatsAppOnboardingController::class, 'register'])
            ->middleware('throttle:5,10,whatsapp-register')->name('whatsapp.register');

        /* واختبارُ الاتصال نداءٌ إلى ميتا — فلا يُترك بلا حدّ */
        Route::post('/whatsapp/test', [WhatsAppOnboardingController::class, 'test'])
            ->middleware('throttle:20,1')->name('whatsapp.test');

        // ‏‏وجهةُ رسومه: يطلب التحقّق بعد أن يضيف وسيلة دفعه، ويعيد المحاولة بعد أن يصلحها (`WhatsAppBillingLock`)
        Route::post('/whatsapp/billing/request', [WhatsAppOnboardingController::class, 'billingRequest'])
            ->middleware('throttle:5,10,whatsapp-billing-request')->name('whatsapp.billing.request');
        Route::post('/whatsapp/billing/retry', [WhatsAppOnboardingController::class, 'billingRetry'])
            ->middleware('throttle:5,10,whatsapp-billing-retry')->name('whatsapp.billing.retry');

        Route::post('/whatsapp/auto-reply', [WhatsAppOnboardingController::class, 'autoReply'])->name('whatsapp.autoReply');
        Route::post('/whatsapp/guided-orders', [WhatsAppOnboardingController::class, 'guidedOrders'])->name('whatsapp.guidedOrders');

        /*
         * ‏‏وإنستقرام — لمتجرٍ فتحته له المنصّة وحده (`InstagramPlatform`). والرجوعُ من صفحة إنستقرام GET:
         * Meta تعيد التاجرَ بمتصفّحه وجلستِه إلى هذا العنوان، والختمُ لمرّةٍ واحدة يحرسه (`InstagramLink::connect`).
         */
        Route::get('/instagram', [InstagramController::class, 'show'])->name('instagram');
        Route::post('/instagram/connect', [InstagramController::class, 'connect'])
            ->middleware('throttle:10,1,instagram-link')->name('instagram.connect');
        Route::get('/instagram/callback', [InstagramController::class, 'callback'])
            ->middleware('throttle:10,1,instagram-link')->name('instagram.callback');
        Route::post('/instagram/disconnect', [InstagramController::class, 'disconnect'])->name('instagram.disconnect');
        // ‏‏وأتمتتُه — لمتجرٍ فُتح له إنستقرامُ والأتمتةُ معًا (`InstagramAutomations::available`)
        Route::get('/instagram/automations', [InstagramAutomationsController::class, 'index'])->name('instagram.automations');
        Route::get('/instagram/automations/posts', [InstagramAutomationsController::class, 'posts'])
            ->middleware('throttle:30,1,instagram-automations')->name('instagram.automations.posts');
        Route::post('/instagram/automations', [InstagramAutomationsController::class, 'store'])
            ->middleware('throttle:30,1,instagram-automations')->name('instagram.automations.store');
        Route::put('/instagram/automations/{automation}', [InstagramAutomationsController::class, 'update'])
            ->whereNumber('automation')->middleware('throttle:60,1,instagram-automations')->name('instagram.automations.update');
        Route::post('/instagram/automations/{automation}/status', [InstagramAutomationsController::class, 'status'])
            ->whereNumber('automation')->middleware('throttle:60,1,instagram-automations')->name('instagram.automations.status');
        Route::delete('/instagram/automations/{automation}', [InstagramAutomationsController::class, 'destroy'])
            ->whereNumber('automation')->name('instagram.automations.destroy');

        /*
         * ‏‏وأتمتةُ الردود بالكلمات — لمتجرٍ فتحتها له المنصّة وحده (`ChannelAutomationsSwitch`).
         * وحدُّها باسمها: حدٌّ بلا اسم يشارك عدّادَ كلّ حدٍّ بلا اسمٍ للمستخدم نفسه (حدُّ الحزم خمسٌ في الساعة).
         */
        Route::get('/whatsapp/automations', [WhatsAppAutomationsController::class, 'index'])->name('whatsapp.automations');
        Route::post('/whatsapp/automations', [WhatsAppAutomationsController::class, 'store'])
            ->middleware('throttle:30,1,whatsapp-automations')->name('whatsapp.automations.store');
        Route::put('/whatsapp/automations/{automation}', [WhatsAppAutomationsController::class, 'update'])
            ->whereNumber('automation')->middleware('throttle:60,1,whatsapp-automations')->name('whatsapp.automations.update');
        Route::post('/whatsapp/automations/{automation}/status', [WhatsAppAutomationsController::class, 'status'])
            ->whereNumber('automation')->middleware('throttle:60,1,whatsapp-automations')->name('whatsapp.automations.status');
        Route::delete('/whatsapp/automations/{automation}', [WhatsAppAutomationsController::class, 'destroy'])
            ->whereNumber('automation')->name('whatsapp.automations.destroy');

        /*
         * طلبُ حزمةِ رسائلَ إضافيّة — والحدُّ خمسٌ في الساعة.
         *
         * الطلبُ لا يُنشئ ثانيًا وله واحدٌ مفتوح (انظر `WhatsAppPacks::request`)،
         * لكنّ من يضغط عشرين مرّةً يكتب عشرين سطرًا في سجلّ النشاط.
         */
        Route::post('/whatsapp/packs', [App\Http\Controllers\Admin\WhatsAppController::class, 'requestPack'])
            ->middleware('throttle:5,60')->name('whatsapp.packs.request');
    });

    Route::get('/marketing/loyalty', [MarketingController::class, 'loyalty'])->name('marketing.loyalty');
    Route::post('/marketing/loyalty', [MarketingController::class, 'saveLoyalty'])->name('marketing.loyalty.save');
    /*
     * بريد الاستعادة — يضبطه صاحب الحساب وهو داخل، قبل أن يحتاج إليه.
     * ويُشترط معه كلمةُ المرور الحالية: جلسةٌ مفتوحة وحدها لا تكفي.
     */
    Route::post('/settings/recovery-email', [RecoveryEmailController::class, 'start'])->name('settings.recovery.start');
    Route::post('/settings/recovery-email/confirm', [RecoveryEmailController::class, 'confirm'])->name('settings.recovery.confirm');
    Route::get('/marketing/reviews', [ReviewController::class, 'index'])->name('marketing.reviews');
    Route::post('/marketing/reviews', [ReviewController::class, 'store'])->name('marketing.reviews.store');
    Route::post('/marketing/reviews/{id}/status', [ReviewController::class, 'status'])->name('marketing.reviews.status');
    Route::post('/marketing/reviews/{id}/reply', [ReviewController::class, 'reply'])->name('marketing.reviews.reply');
    Route::delete('/marketing/reviews/{id}', [ReviewController::class, 'destroy'])->name('marketing.reviews.destroy');
    Route::get('/marketing/coupons', [MarketingController::class, 'coupons'])->name('marketing.coupons');
    Route::get('/marketing/whatsapp', [MarketingController::class, 'whatsapp'])->name('marketing.whatsapp');
    Route::post('/marketing/whatsapp', [MarketingController::class, 'saveWhatsapp'])->name('marketing.whatsapp.save');
    /*
     * سجلُّ ما خرج فعلًا — الجدولُ الذي لم تكن تفتحه شاشة.
     *
     * وهو قراءةٌ محضة: لا إعادةَ إرسالٍ ولا حذف. وصفوفُه صفوفُ المتجر وحدَه،
     * ومعرّفُه يُقرأ من الجلسة في المتحكّم لا من العنوان.
     */
    Route::get('/marketing/whatsapp/log', [App\Http\Controllers\Admin\WhatsAppController::class, 'log'])->name('marketing.whatsapp.log');

    /*
     * ‏‏وحملاتُ واتساب — لمتجرٍ فتحتها له المنصّة وحده (`WhatsAppCampaignsSwitch`)، والكتابةُ لصاحب الحساب:
     * كلُّ رسالةٍ تُحتسب على حسابه عند Meta.
     */
    Route::get('/marketing/whatsapp/campaigns', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'index'])->name('marketing.whatsapp.campaigns');
    Route::post('/marketing/whatsapp/campaigns/preview', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'preview'])
        ->middleware('throttle:60,1,whatsapp-campaigns-preview')->name('marketing.whatsapp.campaigns.preview');
    Route::post('/marketing/whatsapp/campaigns', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'store'])
        ->middleware('throttle:10,1,whatsapp-campaigns')->name('marketing.whatsapp.campaigns.store');
    Route::post('/marketing/whatsapp/campaigns/templates', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'storeTemplate'])
        ->middleware('throttle:10,1,whatsapp-campaigns')->name('marketing.whatsapp.campaigns.templates.store');
    Route::post('/marketing/whatsapp/campaigns/templates/sync', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'syncTemplates'])
        ->middleware('throttle:10,1,whatsapp-campaigns')->name('marketing.whatsapp.campaigns.templates.sync');
    Route::delete('/marketing/whatsapp/campaigns/templates/{template}', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'destroyTemplate'])
        ->whereNumber('template')->name('marketing.whatsapp.campaigns.templates.destroy');
    Route::post('/marketing/whatsapp/campaigns/optouts', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'optOut'])
        ->middleware('throttle:30,1,whatsapp-campaigns')->name('marketing.whatsapp.campaigns.optouts.store');
    Route::post('/marketing/whatsapp/campaigns/{campaign}/pause', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'pause'])
        ->whereNumber('campaign')->name('marketing.whatsapp.campaigns.pause');
    Route::post('/marketing/whatsapp/campaigns/{campaign}/resume', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'resume'])
        ->whereNumber('campaign')->name('marketing.whatsapp.campaigns.resume');
    Route::post('/marketing/whatsapp/campaigns/{campaign}/cancel', [App\Http\Controllers\Admin\WhatsAppCampaignsController::class, 'cancel'])
        ->whereNumber('campaign')->name('marketing.whatsapp.campaigns.cancel');

    /*
     * «محادثات واتساب» — صندوقُ المتجر مع زبائنه، بفعلٍ لا بقسم.
     *
     * والحارسُ مرّتان: `CheckAbility` يسأل الفعلَ بدل القسم (`Permissions::ACTION_ROUTES`)،
     * و`may:` هنا — والإرسالُ تحت فعل الردّ وحده. ولا `business_id` في عنوان.
     */
    Route::prefix('whatsapp-inbox')->name('whatsappInbox.')
        ->middleware('may:'.Permissions::INBOX_VIEW)->group(function () {
            Route::get('/', [WhatsAppInboxController::class, 'index'])->name('index');
            Route::get('/poll', [WhatsAppInboxController::class, 'poll'])
                ->middleware('throttle:60,1,whatsapp-inbox-poll')->name('poll');
            Route::get('/{chat}/older', [WhatsAppInboxController::class, 'older'])
                ->whereNumber('chat')->name('older');
            Route::post('/{chat}/reply', [WhatsAppInboxController::class, 'reply'])
                ->whereNumber('chat')->middleware(['may:'.Permissions::INBOX_REPLY, 'throttle:30,1,whatsapp-inbox-reply'])->name('reply');
            // وخارج نافذة ميتا: قالبُ المتابعة المعتمَد وحده — بفعل الردّ نفسِه
            Route::post('/{chat}/follow-up', [WhatsAppInboxController::class, 'followUp'])
                ->whereNumber('chat')->middleware(['may:'.Permissions::INBOX_REPLY, 'throttle:10,1,whatsapp-inbox-follow-up'])->name('followUp');
            // والطلبُ الآليّ في المحادثة: يتسلّمها موظّف، أو يُنهى — بفعل الردّ نفسِه
            Route::post('/{chat}/order/take-over', [WhatsAppInboxController::class, 'takeOverOrder'])
                ->whereNumber('chat')->middleware('may:'.Permissions::INBOX_REPLY)->name('order.takeOver');
            Route::post('/{chat}/order/close', [WhatsAppInboxController::class, 'closeOrder'])
                ->whereNumber('chat')->middleware('may:'.Permissions::INBOX_REPLY)->name('order.close');
            // وما لم يصل الزبونَ من رسالتَيه يُعاد: رابطُ الدفع نفسُه، أو تأكيدُ الدفع — بلا فاتورةٍ ولا رابطٍ ثانٍ
            Route::post('/{chat}/order/resend-link', [WhatsAppInboxController::class, 'resendOrderLink'])
                ->whereNumber('chat')->middleware(['may:'.Permissions::INBOX_REPLY, 'throttle:10,1,whatsapp-order-resend'])->name('order.resendLink');
            Route::post('/{chat}/order/resend-paid', [WhatsAppInboxController::class, 'resendOrderPaid'])
                ->whereNumber('chat')->middleware(['may:'.Permissions::INBOX_REPLY, 'throttle:10,1,whatsapp-order-resend'])->name('order.resendPaid');
            // محادثةُ زبونٍ لم يكتب بعد — تُفتح من رسالةٍ خرجت إليه
            Route::get('/from/{message}', [WhatsAppInboxController::class, 'open'])
                ->whereNumber('message')->name('open');
            Route::get('/attachments/{attachment}', [WhatsAppInboxController::class, 'attachment'])
                ->whereNumber('attachment')->name('attachment');
        });

    Route::post('/coupons', [CouponController::class, 'store'])->name('coupons.store');
    // حدّاه وحدَهما يُعدَّلان — لا كودُه ولا قيمتُه (انظر `CouponController::limits`)
    Route::patch('/coupons/{id}/limits', [CouponController::class, 'limits'])->name('coupons.limits');
    Route::post('/coupons/{id}/toggle', [CouponController::class, 'toggle'])->name('coupons.toggle');
    Route::delete('/coupons/{id}', [CouponController::class, 'destroy'])->name('coupons.destroy');

    // ضريبة القيمة المضافة
    Route::get('/orders/{number}/tax-invoice', [PdfController::class, 'taxInvoice'])->name('orders.taxInvoice');

    /*
     * المالية — خمس شاشات على دفترٍ واحد.
     *
     * الحسابات البنكية والقيود اليومية وشجرة الحسابات والمصاريف الشهرية
     * والأصول الثابتة. وكلّها تكتب من باب `Ledger::post` وحده، فلا يدخل
     * الدفترَ قيدٌ لم يُفحص توازنه.
     */
    Route::get('/finance', [BankAccountController::class, 'index'])->name('finance.index');
    Route::post('/finance/banks', [BankAccountController::class, 'store'])->name('finance.banks.store');
    Route::put('/finance/banks/{id}', [BankAccountController::class, 'update'])->name('finance.banks.update');
    Route::post('/finance/banks/{id}/primary', [BankAccountController::class, 'primary'])->name('finance.banks.primary');
    Route::delete('/finance/banks/{id}', [BankAccountController::class, 'destroy'])->name('finance.banks.destroy');
    // كشف الحساب البنكي والمطابقة — بلا معرّف: الحساب الرئيسيّ
    Route::get('/finance/statement/{id?}', [BankAccountController::class, 'statement'])->name('finance.statement');

    /*
     * فواتيرُ العملاء والذمم.
     *
     * والفواتيرُ في «المبيعات» لأنّها مستندُ بيع، والذممُ في «المالية» لأنّها
     * رصيد. وبابٌ واحدٌ لكلٍّ منهما: تكرارُ الميزة في موضعين يجعل التاجر
     * يعدّل في أحدهما ويقرأ من الآخر.
     */
    Route::get('/customer-invoices', [CustomerInvoiceController::class, 'index'])->name('customerInvoices.index');
    /*
     * و«جميع عمليات البيع» تبويبٌ بجانبها — الطلباتُ والفواتيرُ المستقلّة من
     * سجلٍّ واحد للقراءة (`SalesRegister`). وتحت اسم القسم نفسه، فيحرسها
     * حارسُه (`customerInvoices` ← `orders`).
     */
    Route::get('/customer-invoices/sales', [SalesRegisterController::class, 'index'])->name('customerInvoices.sales');
    Route::get('/customer-invoices/pos-sales', [SalesRegisterController::class, 'pos'])->name('customerInvoices.posSales');
    Route::get('/customer-invoices/website-orders', [SalesRegisterController::class, 'website'])->name('customerInvoices.websiteOrders');
    Route::get('/customer-invoices/sales/export-xlsx', [SalesRegisterController::class, 'xlsx'])->name('customerInvoices.sales.xlsx');
    Route::get('/customer-invoices/sales/export-csv', [SalesRegisterController::class, 'csv'])->name('customerInvoices.sales.csv');
    Route::get('/customer-invoices/sales/export-pdf', [SalesRegisterController::class, 'pdf'])->name('customerInvoices.sales.pdf');
    /*
     * و«create» تسبق «{id}» — والذي يحميها فعلًا `Route::pattern('id', '[0-9]+')`
     * في أعلى الملفّ: بلا ذلك القيد يبتلع المعرّفُ كلَّ كلمةٍ تليه، فتُقرأ
     * «create» رقمَ فاتورةٍ ويُردّ ٤٠٤ على بابٍ معروضٍ في الشاشة. والترتيبُ
     * هنا احتياطٌ ثانٍ لا الحارسَ الأوّل.
     */
    Route::get('/customer-invoices/create', [CustomerInvoiceController::class, 'create'])->name('customerInvoices.create');
    /*
     * معاينةُ الورقة قبل حفظها — تُرسم ولا تُكتب.
     *
     * و`POST` لا `GET`: النموذجُ كلُّه يرحل معها — بنودٌ وملاحظاتٌ وتواريخ —
     * وشريطُ عنوانٍ يحمل فاتورةَ جهةٍ كاملة يُسجَّل في كلّ سجلّ وصولٍ بينه
     * وبين الخادم. ولا تُحمى بـ`customerInvoices.create` وحدها: هي في نطاق
     * القسم نفسِه فتقرأ حارسَه.
     */
    Route::post('/customer-invoices/preview', [CustomerInvoiceController::class, 'preview'])->name('customerInvoices.preview');
    Route::post('/customer-invoices/customers', [CustomerInvoiceController::class, 'storeCustomer'])->name('customerInvoices.storeCustomer');
    /*
     * هويّةُ الورقة والعميلُ الافتراضيّ — مقبضان في شاشة الفاتورة وأثرُهما
     * إعدادُ متجر. فيُقاسان بقسم «الإعدادات» داخل المتحكّم لا بقسم المبيعات:
     * من مُنح كتابةَ الفواتير لم يُمنح تبديلَ ما يُطبع على كلّ ورقةٍ قادمة.
     */
    Route::post('/customer-invoices/branding', [CustomerInvoiceController::class, 'branding'])->name('customerInvoices.branding');
    Route::post('/customer-invoices/default-customer', [CustomerInvoiceController::class, 'defaultCustomer'])->name('customerInvoices.defaultCustomer');
    /*
     * إشعاراتُ الدائن — وصفحةٌ لكلٍّ منها.
     *
     * وتسبق `/{id}`: بلا ذلك يُقرأ «credit-notes» رقمَ فاتورة. والذي يحرسها
     * فعلًا `Route::pattern('id', '[0-9]+')` في أعلى الملفّ، والترتيبُ
     * احتياطٌ ثانٍ — كما في «create».
     */
    /*
     * طلباتُ التصحيح الماليّ بانتظار شخصٍ ثانٍ — حين يُشعل صاحبُ النشاط
     * الاعتمادَ الثنائيّ (`FinancialCorrections`). قبل `{id}` فلا تُقرأ «corrections» رقمَ فاتورة.
     */
    Route::get('/customer-invoices/corrections', [FinancialCorrectionController::class, 'index'])
        ->name('customerInvoices.corrections.index');
    Route::post('/customer-invoices/corrections/{correction}/approve', [FinancialCorrectionController::class, 'approve'])
        ->whereNumber('correction')->middleware('throttle:30,1,financial-correction')->name('customerInvoices.corrections.approve');
    Route::post('/customer-invoices/corrections/{correction}/reject', [FinancialCorrectionController::class, 'reject'])
        ->whereNumber('correction')->middleware('throttle:30,1,financial-correction')->name('customerInvoices.corrections.reject');
    Route::post('/customer-invoices/corrections/{correction}/withdraw', [FinancialCorrectionController::class, 'withdraw'])
        ->whereNumber('correction')->middleware('throttle:30,1,financial-correction')->name('customerInvoices.corrections.withdraw');
    Route::get('/customer-invoices/credit-notes/{note}', [CustomerInvoiceController::class, 'creditNoteShow'])
        ->whereNumber('note')->name('customerInvoices.creditNotes.show');
    Route::get('/customer-invoices/credit-notes/{note}/pdf', [DocumentPrintController::class, 'creditNote'])
        ->whereNumber('note')->name('customerInvoices.creditNotes.pdf');
    // والإشعارُ المدين كأخيه — صفحتُه وورقتُه، قبل `/{id}` كذلك
    Route::get('/customer-invoices/debit-notes/{note}', [CustomerInvoiceController::class, 'debitNoteShow'])
        ->whereNumber('note')->name('customerInvoices.debitNotes.show');
    Route::get('/customer-invoices/debit-notes/{note}/pdf', [DocumentPrintController::class, 'debitNote'])
        ->whereNumber('note')->name('customerInvoices.debitNotes.pdf');
    Route::get('/customer-invoices/{id}', [CustomerInvoiceController::class, 'show'])->name('customerInvoices.show');
    Route::post('/customer-invoices', [CustomerInvoiceController::class, 'store'])->name('customerInvoices.store');
    Route::post('/customer-invoices/{id}/issue', [CustomerInvoiceController::class, 'issue'])->name('customerInvoices.issue');
    Route::post('/customer-invoices/{id}/cancel', [CustomerInvoiceController::class, 'cancel'])->name('customerInvoices.cancel');
    Route::post('/customer-invoices/{id}/credit-note', [CustomerInvoiceController::class, 'creditNote'])->name('customerInvoices.creditNote');
    Route::post('/customer-invoices/{id}/boutique-pieces', [CustomerInvoiceController::class, 'boutiquePieces'])->middleware('may:'.Permissions::BOUTIQUE_INVOICE_MONEY)->name('customerInvoices.boutiquePieces');
    /*
     * تعديلُ الفاتورة وتصحيحُها — والفعلُ يُسأل بحال الورقة في المتحكّم
     * (`CustomerInvoiceEdits::actionFor`)، والمعاينةُ لا تكتب شيئًا.
     */
    Route::get('/customer-invoices/{id}/edit', [CustomerInvoiceController::class, 'edit'])
        ->whereNumber('id')->name('customerInvoices.edit');
    Route::post('/customer-invoices/{id}/edit/preview', [CustomerInvoiceController::class, 'editPreview'])
        ->whereNumber('id')->name('customerInvoices.editPreview');
    Route::put('/customer-invoices/{id}', [CustomerInvoiceController::class, 'update'])
        ->whereNumber('id')->middleware('throttle:30,1,customer-invoice-edit')->name('customerInvoices.update');
    // وعميلٌ آخر لفاتورةٍ صدرت: تُلغى وتُكتب بديلتُها مسودّة (`CustomerInvoiceEdits::replace`)
    Route::post('/customer-invoices/{id}/replace', [CustomerInvoiceController::class, 'replace'])
        ->whereNumber('id')->middleware('throttle:30,1,customer-invoice-edit')->name('customerInvoices.replace');
    // ويُسمّى طلبُ إشعارٍ صدر بلا طلب — بعد التحقّق، ولماذا (`CreditNoteOrders::link`)
    Route::post('/customer-invoices/credit-notes/{note}/order', [CustomerInvoiceController::class, 'creditNoteOrder'])
        ->whereNumber('note')->name('customerInvoices.creditNotes.order');
    Route::get('/customer-invoices/{id}/pdf', [PdfController::class, 'customerInvoice'])->name('customerInvoices.pdf');

    /*
     * عروضُ الأسعار والمشاريع ومذكّراتُ التسليم — البيعُ للجهات قبل الفاتورة وبعدها.
     *
     * وأقسامُها قسمُ الفواتير نفسُه (`Permissions::SECTION_ALIASES` ← `orders`): من يكتب
     * فاتورةً لجهة يكتب لها عرضَ سعرٍ قبلها ومذكّرةَ تسليمٍ بعدها. و«create» قبل «{id}».
     */
    Route::get('/quotations', [QuotationController::class, 'index'])->name('quotations.index');
    Route::get('/quotations/create', [QuotationController::class, 'create'])->name('quotations.create');
    Route::post('/quotations', [QuotationController::class, 'store'])->name('quotations.store');
    Route::get('/quotations/{id}', [QuotationController::class, 'show'])->whereNumber('id')->name('quotations.show');
    Route::get('/quotations/{id}/edit', [QuotationController::class, 'edit'])->whereNumber('id')->name('quotations.edit');
    Route::put('/quotations/{id}', [QuotationController::class, 'update'])->whereNumber('id')->name('quotations.update');
    Route::post('/quotations/{id}/status', [QuotationController::class, 'status'])->whereNumber('id')->name('quotations.status');
    Route::post('/quotations/{id}/convert', [QuotationController::class, 'convert'])->whereNumber('id')->name('quotations.convert');
    Route::delete('/quotations/{id}', [QuotationController::class, 'destroy'])->whereNumber('id')->name('quotations.destroy');
    Route::get('/quotations/{id}/pdf', [QuotationController::class, 'pdf'])->whereNumber('id')->name('quotations.pdf');

    Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('/projects/{id}', [ProjectController::class, 'show'])->whereNumber('id')->name('projects.show');
    Route::put('/projects/{id}', [ProjectController::class, 'update'])->whereNumber('id')->name('projects.update');
    Route::delete('/projects/{id}', [ProjectController::class, 'destroy'])->whereNumber('id')->name('projects.destroy');
    Route::post('/projects/{id}/invoices', [ProjectController::class, 'attachInvoice'])->whereNumber('id')->name('projects.invoices');

    Route::get('/delivery-notes', [DeliveryNoteController::class, 'index'])->name('deliveryNotes.index');
    Route::post('/customer-invoices/{invoice}/delivery-notes', [DeliveryNoteController::class, 'store'])
        ->whereNumber('invoice')->name('deliveryNotes.store');
    Route::post('/delivery-notes/{id}/cancel', [DeliveryNoteController::class, 'cancel'])->whereNumber('id')->name('deliveryNotes.cancel');
    Route::get('/delivery-notes/{id}/pdf', [DeliveryNoteController::class, 'pdf'])->whereNumber('id')->name('deliveryNotes.pdf');
    /*
     * مرفقاتُ الفاتورة — على القرص الخاصّ، وتُقرأ ببابٍ يسأل.
     *
     * والقراءةُ من `FinancialAttachmentController` كأخواتها: حارسٌ واحد
     * يسأل عن المتجر وعن صلاحية فتح المرفقات، لا حارسٌ سادس يفترق يومًا.
     */
    Route::post('/customer-invoices/{id}/attachments', [CustomerInvoiceController::class, 'attach'])
        ->name('customerInvoices.attach');
    Route::get('/customer-invoices/{id}/attachments/{attachment}', [FinancialAttachmentController::class, 'customerInvoice'])
        ->name('customerInvoices.attachment');
    Route::delete('/customer-invoices/{id}/attachments/{attachment}', [CustomerInvoiceController::class, 'detach'])
        ->name('customerInvoices.detach');
    Route::post('/customer-invoices/{id}/remind', [CustomerInvoiceController::class, 'remind'])->name('customerInvoices.remind');
    /*
     * إرسالُ الفاتورة نفسِها عبر واتساب المتجر — بالمسار القائم (`WhatsAppAutomation`) وسجلّه.
     *
     * وليس بديلَ «ذكّره بواتسابك» أعلاه: ذاك يفتح واتساب التاجر ليضغط هو، وهذا يُدرج
     * رسالةً بقالبٍ معتمَد من رقم المتجر. وبابُه بابُ قسمه (`orders`) كأخيه، ويُرسَل
     * مرّةً لكلّ نافذة (`InvoiceWhatsAppSend`).
     */
    Route::post('/customer-invoices/{id}/whatsapp-send', [CustomerInvoiceController::class, 'sendWhatsApp'])
        ->whereNumber('id')->middleware('throttle:20,1,customer-invoice-whatsapp')->name('customerInvoices.whatsappSend');
    /*
     * ورابطُ دفعٍ لباقي الفاتورة — من صفحتها، بفعل الطلب وحده لا بقسم «المالية»
     * (`PaymentRequestController`). والقائمُ بالمبلغ نفسِه يُعاد لا يُكرَّر.
     */
    Route::post('/customer-invoices/{id}/payment-link', [PaymentRequestController::class, 'forInvoice'])
        ->whereNumber('id')->name('customerInvoices.paymentLink');
    // والتجهيزُ بعد السداد — لمن فُتح له (`CustomerInvoicePreparations::on`)
    Route::post('/customer-invoices/{id}/preparation', [CustomerInvoiceController::class, 'savePreparation'])->name('customerInvoices.preparation.save');
    Route::delete('/customer-invoices/{id}/preparation', [CustomerInvoiceController::class, 'removePreparation'])->name('customerInvoices.preparation.remove');
    Route::post('/customer-invoices/{id}/preparation/activate', [CustomerInvoiceController::class, 'activatePreparation'])->name('customerInvoices.preparation.activate');
    Route::post('/customer-payments', [CustomerInvoiceController::class, 'pay'])->name('customerPayments.store');
    Route::post('/customer-payments/{id}/cancel', [CustomerInvoiceController::class, 'cancelPayment'])->name('customerPayments.cancel');
    /*
     * سندُ القبض — صفحةٌ وورقة.
     *
     * والسندُ كان سطرًا في كلّ فاتورةٍ سُدِّدت منه ولا يُفتح: من دفع بمئةٍ
     * وُزّعت على ثلاثٍ يُقرأ ثلاثَ مرّاتٍ ولا يُقرأ مرّةً كاملًا.
     */
    Route::get('/customer-payments/{id}', [CustomerInvoiceController::class, 'paymentShow'])
        ->whereNumber('id')->name('customerPayments.show');
    Route::get('/customer-payments/{id}/pdf', [DocumentPrintController::class, 'customerReceipt'])
        ->whereNumber('id')->name('customerPayments.pdf');

    /*
     * الشيكات — تحت «المالية» لأنّ من يُقرّ أنّ شيكًا صُرِف يكتب في الدفتر.
     */
    Route::get('/finance/cheques', [ChequeController::class, 'index'])->name('finance.cheques');
    Route::post('/finance/cheques/{id}/clear', [ChequeController::class, 'clear'])->name('finance.cheques.clear');
    Route::post('/finance/cheques/{id}/unclear', [ChequeController::class, 'unclear'])->name('finance.cheques.unclear');
    Route::post('/finance/cheques/{id}/bounce', [ChequeController::class, 'bounce'])->name('finance.cheques.bounce');

    /*
     * روابطُ الدفع وتسوياتُ Paymob — تحصيلٌ من عملاء المتجر بحساب Paymob الخاص
     * به. تحت «المالية» لا في لوحة المنصّة: الحسابُ حسابُ التاجر والمالُ مالُه.
     */
    Route::get('/finance/payment-links', [PaymentLinkController::class, 'index'])->name('finance.paymentLinks');
    Route::post('/finance/payment-links', [PaymentLinkController::class, 'store'])->name('finance.paymentLinks.store');
    Route::get('/finance/payment-links/invoices', [PaymentLinkController::class, 'invoices'])->name('finance.paymentLinks.invoices');
    Route::post('/finance/payment-links/{id}/cancel', [PaymentLinkController::class, 'cancel'])
        ->whereNumber('id')->name('finance.paymentLinks.cancel');
    Route::post('/finance/paymob-settlements', [PaymentLinkController::class, 'settle'])->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.store');
    Route::get('/finance/paymob-settlements/candidates', [PaymentLinkController::class, 'payoutCandidates'])->name('finance.paymobSettlements.candidates');
    // تحويلٌ بآلاف المدفوعات: يُفتح، تُضاف مدفوعاتُه دفعاتٍ، يُرحَّل مرّةً
    Route::post('/finance/paymob-settlements/drafts', [PaymentLinkController::class, 'openSettlementDraft'])->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.drafts.store');
    Route::post('/finance/paymob-settlements/{id}/items', [PaymentLinkController::class, 'addToSettlementDraft'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.items.store');
    Route::post('/finance/paymob-settlements/{id}/waiting', [PaymentLinkController::class, 'addWaitingToSettlementDraft'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.waiting');
    Route::post('/finance/paymob-settlements/{id}/items/remove', [PaymentLinkController::class, 'removeFromSettlementDraft'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.items.remove');
    Route::post('/finance/paymob-settlements/{id}/drop-unsure', [PaymentLinkController::class, 'dropUnsureFromSettlementDraft'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.dropUnsure');
    Route::post('/finance/paymob-settlements/{id}/post', [PaymentLinkController::class, 'postSettlementDraft'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.post');
    Route::post('/finance/paymob-settlements/{id}/retry', [PaymentLinkController::class, 'retrySettlement'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.retry');
    Route::post('/finance/paymob-settlements/{id}/cancel', [PaymentLinkController::class, 'cancelSettlement'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.cancel');
    // تحويلٌ سُجّل قبل التحديث: ما حمله يحدّده صاحبُ المتجر، ويُتراجع عن تحديدٍ خاطئ
    Route::post('/finance/paymob-settlements/{id}/attribute', [PaymentLinkController::class, 'attributeSettlement'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlements.attribute');
    Route::post('/finance/paymob-settlement-items/{id}/remove', [PaymentLinkController::class, 'unattributeSettlementItem'])
        ->whereNumber('id')->middleware('may:'.Permissions::PAYMOB_SETTLE)->name('finance.paymobSettlementItems.remove');

    Route::get('/finance/receivables', [ReceivablesController::class, 'index'])->name('finance.receivables');
    /*
     * «الطلبات والفواتير غير المحصّلة» — تبويبٌ بجوار الذمم، يُقرأ ولا يكتب.
     *
     * يسأل «المالية» من اسمه ثمّ فعلَه: لصاحب النشاط بدوره، ولا يرثه موظّفٌ بقسمٍ
     * ولا بوظيفة — يُمنحه بالاسم (`Permissions::RECEIVABLES_UNCOLLECTED_VIEW`).
     */
    Route::get('/finance/uncollected', [UncollectedController::class, 'index'])
        ->middleware('may:'.Permissions::RECEIVABLES_UNCOLLECTED_VIEW)->name('finance.uncollected');
    /*
     * و`finance.statement` مأخوذٌ لكشف الحساب البنكيّ — فاسمٌ آخر.
     *
     * اسمان لمسارين يجعل `route()` تُخرج عنوانَ أحدهما للآخر، ولا يُكتشف
     * ذلك إلّا حين يضغط أحدٌ زرًّا فيجد نفسه في شاشةٍ لم يقصدها.
     */
    Route::get('/finance/receivables/{customer}/statement', [ReceivablesController::class, 'statement'])->name('finance.customerStatement');
    Route::get('/finance/receivables/{customer}/statement/pdf', [PdfController::class, 'customerAccountStatement'])->name('finance.customerStatement.pdf');
    /*
     * ═══ وهما تحت «المالية» لأنّ شاشتَهما تحتها ═══
     *
     * كان اسماهما `customers.credit` و`customers.bill`، فيشتقّ الحارسُ منهما
     * قسم «العملاء» — والنموذجُ الذي يرسلهما يعيش في شاشة كشف الحساب، وهي
     * تحت «المالية». فالبابُ والغرفةُ بمفتاحين مختلفين:
     *
     * ١) من مُنح «العملاء» ولا يملك «المالية» لا يفتح الشاشة أصلًا — ويكتب
     *    شروطَ الائتمان بطلبٍ مباشر. والبائع من هؤلاء.
     * ٢) ومن مُنح «المالية» ولا يملك «العملاء» يرى النموذج على شاشته ويُردّ
     *    عند الحفظ بـ٤٠٣ — مقبضٌ مرسومٌ لا يُدير شيئًا.
     *
     * فصار اسمُهما وعنوانُهما تحت المالية: ما يُفتح هناك يُحفظ هناك.
     */
    Route::put('/finance/receivables/{customer}/credit', [ReceivablesController::class, 'credit'])->name('finance.customerCredit');
    // فوترةُ الشهر: ورقةٌ واحدة على طلباتٍ آجلةٍ لم تُفوتَر بعد
    Route::post('/finance/receivables/{customer}/bill', [ReceivablesController::class, 'bill'])->name('finance.customerBill');

    // الحركة المالية — ما دخل وما خرج، وبابُ تسجيل ما لا مستند له
    Route::get('/finance/transactions', [FinanceController::class, 'index'])->name('finance.transactions');
    // وورقةُ الحركة تُقرأ إلى جانب الجدول — لا تُخرج التاجر من صفحته
    Route::get('/finance/transactions/{id}/paper', [FinanceController::class, 'paper'])->name('finance.transactionPaper');

    // الملخّص المالي والمبالغ المستحقة — قراءتان لا تكتبان شيئًا
    Route::get('/finance/summary', [OverviewController::class, 'summary'])->name('finance.summary');
    Route::get('/finance/dues', [OverviewController::class, 'dues'])->name('finance.dues');
    Route::get('/finance/balance-sheet', [OverviewController::class, 'balanceSheet'])->name('finance.balanceSheet');

    // شجرة الحسابات
    Route::get('/finance/chart', [ChartController::class, 'index'])->name('finance.chart');
    Route::post('/finance/chart', [ChartController::class, 'store'])->name('finance.chart.store');
    Route::put('/finance/chart/{id}', [ChartController::class, 'update'])->name('finance.chart.update');
    Route::post('/finance/chart/{id}/toggle', [ChartController::class, 'toggle'])->name('finance.chart.toggle');
    Route::delete('/finance/chart/{id}', [ChartController::class, 'destroy'])->name('finance.chart.destroy');

    // القيود اليومية
    Route::get('/finance/journal', [JournalController::class, 'index'])->name('finance.journal');
    Route::post('/finance/journal', [JournalController::class, 'store'])->name('finance.journal.store');
    /*
     * وعكسُ قيدٍ يدويّ — البابُ الذي لم يكن.
     *
     * `Ledger::reverse` كانت تُستدعى من إلغاء المستندات وحدَها، والقيدُ الذي
     * يكتبه التاجر بيده لا سبيلَ إلى تصحيحه من أيّ شاشة.
     */
    Route::post('/finance/journal/{id}/reverse', [JournalController::class, 'reverse'])
        ->middleware('may:'.Permissions::JOURNAL_REVERSE)->name('finance.journal.reverse');

    // الأصول الثابتة وإهلاكها
    Route::get('/finance/assets', [FixedAssetController::class, 'index'])->name('finance.assets');
    Route::post('/finance/assets', [FixedAssetController::class, 'store'])->name('finance.assets.store');
    // ورفعُ تصنيفٍ من قائمة المتجر — لا من أصلٍ سُجّل به
    Route::delete('/finance/assets/categories', [FixedAssetController::class, 'hideCategory'])->name('finance.assets.categories.destroy');
    Route::post('/finance/assets/depreciate', [FixedAssetController::class, 'depreciate'])->name('finance.assets.depreciate');
    Route::post('/finance/assets/{id}/dispose', [FixedAssetController::class, 'dispose'])->name('finance.assets.dispose');
    Route::delete('/finance/assets/{id}', [FixedAssetController::class, 'destroy'])->name('finance.assets.destroy');
    // الورديات المُقفلة وفروقها — يقرؤها من يملك «المالية» (sectionFromRoute)
    // تقرير إقفال الوردية (Z) — على ورق الإيصال، يُوقَّع عند تسليم الدرج
    // إقفال وردية نسيها الكاشير — بلا عدّ، وفرقُها يبقى مجهولًا
    Route::post('/bank/import', [BankStatementController::class, 'import'])->middleware('may:'.Permissions::BANK_RECONCILE)->name('bank.import');
    Route::post('/bank/rematch', [BankStatementController::class, 'rematch'])->middleware('may:'.Permissions::BANK_RECONCILE)->name('bank.rematch');
    Route::delete('/bank/clear', [BankStatementController::class, 'clear'])->middleware('may:'.Permissions::BANK_RECONCILE)->name('bank.clear');
    Route::get('/finance/xlsx', [ReportExportController::class, 'financeXlsx'])->name('finance.xlsx');
    Route::get('/finance/pdf', [PdfController::class, 'financeReport'])->name('finance.pdf');
    Route::post('/finance/transactions', [FinanceController::class, 'store'])->name('finance.store');
    Route::get('/expenses', [ExpenseController::class, 'index'])->name('expenses.index');
    Route::get('/expenses/xlsx', [ReportExportController::class, 'expensesXlsx'])->name('expenses.xlsx');
    Route::get('/expenses/export-pdf', [PdfController::class, 'expensesReport'])->name('expenses.exportPdf');
    Route::post('/expenses', [ExpenseController::class, 'store'])->name('expenses.store');
    Route::post('/expenses/{id}/paid', [ExpenseController::class, 'markPaid'])->name('expenses.paid');
    // نطاقُ المصروف وحده — لفرع، أو موزَّعٌ على فروع، أو للنشاط كلِّه
    Route::put('/expenses/{id}/scope', [ExpenseController::class, 'updateScope'])->whereNumber('id')->name('expenses.scope');
    // وفاتورةُ المصروف تُقرأ ببابٍ يسأل — لا من `public/storage` بلا سؤال
    Route::get('/expenses/{id}/attachment', [FinancialAttachmentController::class, 'expense'])
        ->name('expenses.attachment');
    Route::delete('/expenses/{id}', [ExpenseController::class, 'destroy'])->middleware('may:'.Permissions::EXPENSE_DELETE)->name('expenses.destroy');
    Route::post('/expenses/{id}/restore', [TrashController::class, 'restore'])
        ->defaults('type', 'expense')->middleware('may:'.Permissions::EXPENSE_DELETE)->name('expenses.restore');
    Route::delete('/expenses/{id}/purge', [TrashController::class, 'purge'])
        ->defaults('type', 'expense')->middleware('may:'.Permissions::EXPENSE_DELETE)->name('expenses.purge');
    // أنواع المصروفات
    Route::post('/expense-types', [ExpenseTypeController::class, 'store'])->name('expenseTypes.store');
    Route::put('/expense-types/{id}', [ExpenseTypeController::class, 'update'])->name('expenseTypes.update');
    Route::delete('/expense-types/{id}', [ExpenseTypeController::class, 'destroy'])->name('expenseTypes.destroy');
    // ملخّص المبيعات — كان محتوى /reports نفسه قبل أن يصير الفهرس بابها

    // تغذية التقارير (Polling) — صفحة تُترك مفتوحة لا يجوز أن تتجمّد على أرقام الصباح

    Route::post('/goals', [GoalController::class, 'update'])->name('goals.update');

    // إشعارات المتصفح (Polling)
    Route::get('/notifications/feed', [NotificationController::class, 'feed'])->name('notifications.feed');
    Route::post('/notifications/dismiss', [NotificationController::class, 'dismiss'])->name('notifications.dismiss');
    Route::post('/notifications/clear', [NotificationController::class, 'clear'])->name('notifications.clear');

    /*
     * ═══ والتنبيهُ إجراءٌ يُتابَع ═══
     *
     * لا حارسَ صلاحيّاتٍ على هذه المسارات، وهو مقصود: الحارسُ في البناء
     * نفسِه — كلُّ بابٍ منها يُعيد بناءَ قائمة صاحبِه ولا يجد فيها إلّا ما
     * يملك فتحَه (`Demo::buildNotifications` تُرشّح بالقسم والفعل والنشاط).
     * فمفتاحُ نشاطٍ آخر أو قسمٍ لا يفتحه لا يُوجد أصلًا، فلا يُنجَز ولا
     * يُؤجَّل. وطبقةُ إذنٍ ثانيةٌ فوقه تعني موضعين يفترقان.
     */
    Route::post('/notifications/open', [NotificationController::class, 'open'])->name('notifications.open');
    Route::post('/notifications/done', [NotificationController::class, 'done'])->name('notifications.done');
    Route::post('/notifications/snooze', [NotificationController::class, 'snooze'])->name('notifications.snooze');
    Route::post('/notifications/reopen', [NotificationController::class, 'reopen'])->name('notifications.reopen');
    Route::get('/notifications/history', [NotificationController::class, 'history'])->name('notifications.history');

    /*
     * النسخ الاحتياطي والاستعادة.
     *
     * والتنزيلُ يُخرج المتجرَ كلَّه — فخلف `business.export` لا خلف قسم
     * «الإعدادات»: لصاحب النشاط ولمن منحه إيّاه بالاسم. ويُسأل في المسار
     * قبل أن تُبنى النسخةُ أو يُقرأ ملفُّها. والإنشاءُ على الخادم وتكرارُه
     * على القسم (لا يُخرجان شيئًا)، والاستعادةُ لصاحب النشاط وحده.
     */
    Route::get('/backup/download', [BackupController::class, 'download'])
        ->middleware('may:'.Permissions::BUSINESS_EXPORT)->name('backup.download');
    Route::post('/backup/restore', [BackupController::class, 'restore'])->name('backup.restore');

    /*
     * والنسخُ على الخادم: تكرارُه، وزرُّ «الآن»، وآخرُ نسخةٍ تحميلًا واستعادة.
     *
     * ولا يأخذ أيٌّ منها مسارَ ملفٍّ ولا معرّفَ نسخة: المتجرُ من الحساب
     * وحده — فلا تُطلب نسخةُ متجرٍ آخر بتبديل رقمٍ في الرابط.
     *
     * و«الآن» محدودٌ بستٍّ في الدقيقة: كلُّ ضغطةٍ تقرأ المتجرَ كلَّه وتكتبه
     * على القرص.
     */
    Route::post('/backup/frequency', [BackupController::class, 'frequency'])->name('backup.frequency');
    Route::post('/backup/create', [BackupController::class, 'create'])
        ->middleware('throttle:6,1')->name('backup.create');
    Route::get('/backup/latest/download', [BackupController::class, 'downloadLatest'])
        ->middleware('may:'.Permissions::BUSINESS_EXPORT)->name('backup.latest.download');
    Route::post('/backup/latest/restore', [BackupController::class, 'restoreLatest'])->name('backup.latest.restore');

    /*
     * الأرشيفُ الشهريّ — خلف فعلٍ يُمنح بالاسم لا خلف قسم «الإعدادات».
     *
     * ملفٌّ واحد فيه مبيعاتُ الشهر وأسعارُ الشراء وأسماءُ العملاء والميزان،
     * يخرج إلى جهازٍ لا سلطانَ لنا عليه. ومن مُنح الإعدادات ليضبط ضريبةً لم
     * يُمنح ذلك.
     *
     * والحراسةُ على المسار لا في أوّل كلّ دالّة: دالّةٌ تُضاف غدًا وينسى
     * كاتبُها سطرَ الفحص تفتح البابَ كلَّه ولا شيء يكشفه.
     *
     * و«إنشاء الآن» محدودُ المعدّل فوق ذلك: البناءُ يقرأ الشهرَ كلَّه ويرسم
     * كلَّ فاتورةٍ فيه، ومن يضغط الزرَّ عشرين مرّةً يُغرق الطابور — وإن كان
     * الفهرسُ الفريد يمنع التكرار، فالعملُ المكرَّر يُنفَّذ قبل أن يُردّ.
     */
    Route::middleware('may:'.Permissions::BUSINESS_EXPORT)->group(function () {
        Route::post('/archives', [BusinessArchiveController::class, 'store'])
            ->middleware('throttle:10,1')->name('archives.store');
        Route::get('/archives/{archive}/download', [BusinessArchiveController::class, 'download'])
            ->whereNumber('archive')->name('archives.download');
    });

    // تصدير CSV
    Route::get('/export/reports', [ExportController::class, 'reports'])->name('export.reports');
    Route::get('/export/products', [ExportController::class, 'products'])->name('export.products');
    Route::get('/export/orders', [ExportController::class, 'orders'])->name('export.orders');
    Route::get('/export/customers', [ExportController::class, 'customers'])->name('export.customers');
    Route::get('/export/suppliers', [ExportController::class, 'suppliers'])->name('export.suppliers');
    Route::get('/export/transactions', [ExportController::class, 'transactions'])->name('export.transactions');
    Route::get('/export/expenses', [ExportController::class, 'expenses'])->name('export.expenses');
    Route::get('/export/inventory', [ExportController::class, 'inventory'])->name('export.inventory');

    /*
     * التقارير — أُعيدت بعد حذفها في d34f32e.
     *
     * الفهرس بابٌ لا شاشةُ أرقام: يجمع ما تفرّق في اثنتي عشرة شاشة ويقود
     * إليها. وملخّص المبيعات وحده تقريرٌ قائمٌ بذاته تحته.
     */
    Route::get('/reports', [PageController::class, 'reportsIndex'])->name('reports.index');
    Route::get('/reports/sales', [PageController::class, 'reportsSales'])->name('reports.sales');
    /*
     * ولكلِّ تقريرٍ صفحته.
     *
     * كانت هذه الثلاثة تُعرض في نافذةٍ واحدة بقالبٍ واحد: بلا مبدّل فترة —
     * محسوبةً على الشهر وحده ولا شيء يقول ذلك — وبلا مؤشّرات، وبلا رابطٍ
     * يُفتح أو يُرسَل. وصلاحيةُ كلٍّ قسمُه لا «التقارير» (انظر الحارس في
     * ReportPageController): فيها مبيعاتُ الموظفين وإنفاقُ العملاء.
     */
    Route::get('/reports/payments', [ReportPageController::class, 'payments'])->name('reports.payments');
    Route::get('/reports/staff', [ReportPageController::class, 'staff'])->name('reports.staff');
    Route::get('/reports/customers', [ReportPageController::class, 'customers'])->name('reports.customers');
    /*
     * وبقيّةُ الفهرس تبعتها.
     *
     * كانت بطاقاتُها تقود إلى **شاشات الأقسام**: «تقرير الطلبات» يفتح شاشة
     * إدارة الطلبات وفيها زرُّ تعديلٍ وزرُّ حذف — فمن دخل ليقرأ وجد نفسه في
     * موضع الكتابة. وشاشةُ القسم لا تُجيب سؤال التقرير أصلًا: لا فترةَ
     * تُختار ولا مؤشّراتٍ فوق الجدول.
     *
     * وشاشاتُ الأقسام باقيةٌ في القائمة الجانبية كما هي — تغيّرت وجهةُ
     * البطاقة لا الشاشة.
     */
    // صافي الربح — للنشاط كلِّه أو لفرعٍ بعينه، بمصروفاته المنسوبة إليه
    Route::get('/reports/profit', [ReportPageController::class, 'profit'])->name('reports.profit');
    Route::get('/reports/finance', [ReportPageController::class, 'finance'])->name('reports.finance');
    Route::get('/reports/expenses', [ReportPageController::class, 'expenses'])->name('reports.expenses');
    // التكاليف والخسائر — من دفتر الأستاذ، وسطورُ كلّ صفٍّ للقراءة
    Route::get('/reports/costs', [ReportPageController::class, 'costs'])->name('reports.costs');
    Route::get('/reports/costs/lines', [ReportPageController::class, 'costLines'])->name('reports.costs.lines');
    Route::get('/reports/bank', [ReportPageController::class, 'bank'])->name('reports.bank');
    Route::get('/reports/orders', [ReportPageController::class, 'orders'])->name('reports.orders');
    Route::get('/reports/products', [ReportPageController::class, 'products'])->name('reports.products');
    Route::get('/reports/inventory', [ReportPageController::class, 'inventory'])->name('reports.inventory');
    Route::get('/reports/purchases', [ReportPageController::class, 'purchases'])->name('reports.purchases');
    Route::get('/reports/suppliers', [ReportPageController::class, 'suppliers'])->name('reports.suppliers');
    Route::get('/reports/activity', [ReportPageController::class, 'activity'])->name('reports.activity');
    Route::get('/reports/marketing', [ReportPageController::class, 'marketing'])->name('reports.marketing');
    Route::get('/reports/seasons', [ReportPageController::class, 'seasons'])->name('reports.seasons');
    // ما بيع من الإضافات — من لقطة البيع، جزءًا من المبيعات لا فوقها
    Route::get('/reports/addons', [ReportPageController::class, 'addons'])->name('reports.addons');
    // عمليات جرد المخزون — أين فارق الدفترُ الواقع، وبكم
    Route::get('/reports/stocktake', [ReportPageController::class, 'stocktake'])->name('reports.stocktake');
    // تقاريرُ المؤسسات عن الفروع — قدراتُها في `CheckPlanFeature`
    Route::get('/reports/transfers', [ReportPageController::class, 'transfers'])->name('reports.transfers');
    Route::get('/reports/branches', [ReportPageController::class, 'branches'])->name('reports.branches');
    Route::get('/reports/branches-weekly', [ReportPageController::class, 'branchesWeekly'])->name('reports.branchesWeekly');

    /*
     * تنزيلُ أيّ تقريرٍ بالصيغ الثلاث المعتمدة.
     *
     * وبابٌ واحد لا ثلاثةٌ لكل تقرير: ستّةَ عشرَ تقريرًا في ثلاث صيغ تعني
     * ثمانيةً وأربعين مسارًا تتفرّق أعمدتُها عن أعمدة الشاشة. والحارس على
     * قسم التقرير نفسه لا على «التقارير» — انظر ReportDownloadController.
     */
    Route::get('/reports/{report}/export/xlsx', [ReportDownloadController::class, 'xlsx'])->name('reports.export.xlsx');
    Route::get('/reports/{report}/export/csv', [ReportDownloadController::class, 'csv'])->name('reports.export.csv');
    Route::get('/reports/{report}/export/pdf', [ReportDownloadController::class, 'pdf'])->name('reports.export.pdf');
    // تغذية: صفحةٌ تُترك مفتوحة لا يجوز أن تتجمّد على أرقام الصباح
    Route::get('/reports/feed', [ReportFeedController::class, 'reports'])->name('reports.feed');
    // والتصدير يتبع الفترة المعروضة — ملفٌّ يحمل غير ما على الشاشة يُقرأ خطأً
    Route::get('/reports/xlsx', [ReportExportController::class, 'xlsx'])->name('reports.xlsx');
    Route::get('/reports/pdf', [PdfController::class, 'salesReport'])->name('reports.pdf');
    /*
     * تحليلات الهالك.
     *
     * تحت `reports` لا تحت `inventory` كي يقيسها حارس المسار بصلاحية
     * التقارير — وهي قراءةٌ لا كتابة. ومن يملك المخزون يملك تسجيل الهالك
     * من شاشته، ومن يملك التقارير يقرأ أثره.
     */
    Route::get('/reports/waste', [WasteAnalyticsController::class, 'index'])->name('reports.waste');
    Route::get('/reports/vat', [ReportPageController::class, 'vat'])->name('reports.vat');

    Route::get('/activity', [ActivityController::class, 'adminIndex'])->name('activity.index');
    Route::get('/settings', [PageController::class, 'settingsIndex'])->name('settings.index');
    /*
     * «إضافات متجرك» — يقرؤها من يفتح الإعدادات، ويطلب صاحبُ النشاط وحده
     * (`SubscriptionAddonController::mayBuy`). والطلبُ يُصدر فاتورة: لا يُضغط عشرَ مرّات.
     */
    Route::get('/subscription/addons', [SubscriptionAddonController::class, 'index'])->name('subscription.addons');
    Route::post('/subscription/addons', [SubscriptionAddonController::class, 'request'])->middleware('throttle:10,1')->name('subscription.addons.request');
    Route::put('/subscription/addons/{id}/renews', [SubscriptionAddonController::class, 'renews'])->whereNumber('id')->name('subscription.addons.renews');
    Route::post('/language', [LanguageController::class, 'update'])->name('language.update');
    Route::post('/settings', [App\Http\Controllers\Admin\SettingController::class, 'update'])->name('settings.update');
    // الشعار وحده: ملفٌّ يحتاج multipart، وخلطُه بنموذج الإعدادات يُرسل كل مقبضٍ نصًّا
    Route::post('/settings/logo', [App\Http\Controllers\Admin\SettingController::class, 'logo'])->name('settings.logo');
    // والسياساتُ المحاسبيّة الجديدة: بابٌ واحدٌ لكلّ مفاتيحها، بالفعل والتأكيد (`AccountingPolicies`)
    Route::post('/settings/accounting-policies', [AccountingPolicyController::class, 'update'])->name('settings.accountingPolicies.update');

    // المحذوفات — استعادة ما أذهبته ضغطة (انظر TrashController)
    /*
     * محرّرُ القوالب — صفحةٌ لكلّ ورقة لا بطاقةٌ في قائمة.
     *
     * الورقةُ تُعاين بحجمها، والإعدادات تُقرأ بجانبها. وحشرُهما في تبويبٍ
     * ضمن صفحةٍ فيها عشرون بطاقةً يجعل المعاينة صندوقًا لا يُرى فيه شيء.
     */
    Route::get('/settings/templates/{type}', [TemplateController::class, 'edit'])->name('settings.templates.edit');
    Route::post('/settings/templates/{type}', [TemplateController::class, 'update'])->name('settings.templates.update');
    Route::post('/settings/templates/{type}/preview', [TemplateController::class, 'preview'])->name('settings.templates.preview');
    /*
     * وهويّةُ الأوراق بابان مستقلّان عن القالب.
     *
     * لأنّها تخصّ المتجر كلَّه لا ورقةً بعينها — ولأنّ الغلافَ ملفٌّ يُرفع
     * بـmultipart، وخلطُه بحقولِ JSON يكسر مصادقةَ الأعلام.
     */
    Route::post('/settings/documents/brand', [TemplateController::class, 'brand'])->name('settings.documents.brand');
    Route::post('/settings/documents/cover', [TemplateController::class, 'cover'])->name('settings.documents.cover');

    /*
     * «المساعدة والدعم» — بابُ التاجر إلى أبعاد.
     *
     * بلا حارسِ قسمٍ ولا قدرةِ باقة: من يدخل اللوحة يستطيع أن يسأل. وبابُ
     * دعمٍ يُغلق أمام موظّفٍ يرى العطبَ بعينه يعني أن يمرّ البلاغُ بصاحب
     * المتجر أو لا يمرّ.
     *
     * وكلُّ ما هنا محصورٌ بمتجر صاحب الجلسة — انظر `HelpController::mine`.
     */
    Route::get('/help', [HelpController::class, 'index'])->name('help.index');
    Route::post('/help', [HelpController::class, 'store'])->name('help.store');
    Route::get('/help/{id}', [HelpController::class, 'show'])->name('help.show');
    Route::post('/help/{id}/reply', [HelpController::class, 'reply'])->name('help.reply');
    Route::get('/help/{id}/files/{attachment}', SupportAttachmentController::class)
        ->name('help.attachment');

    Route::get('/settings/trash', [TrashController::class, 'index'])->name('settings.trash');
    // «بوابة العملاء» — لمتجر سعود وحده، ولمن يديرها (`RibbonPortal\Portal::mayManage`)
    Route::get('/settings/customer-portal', [RibbonPortalAdminController::class, 'settings'])->name('settings.portal.index');
    Route::post('/settings/customer-portal/staff', [RibbonPortalAdminController::class, 'staff'])->name('settings.portal.staff');
    Route::delete('/settings/customer-portal/links', [RibbonPortalAdminController::class, 'signOut'])->name('settings.portal.signOut');
    Route::delete('/settings/customer-portal/links/{link}', [RibbonPortalAdminController::class, 'stopLink'])->whereNumber('link')->name('settings.portal.link');
    Route::post('/settings/customer-portal/links/{link}', [RibbonPortalAdminController::class, 'allowLink'])->whereNumber('link')->name('settings.portal.allow');

    // تنبيهات يعرّفها صاحب النشاط — قواعد على مقاييس النظام، وتذكيرات بموعد
    Route::post('/alerts', [CustomAlertController::class, 'store'])->name('alerts.store');
    Route::put('/alerts/{id}', [CustomAlertController::class, 'update'])->name('alerts.update');
    Route::delete('/alerts/{id}', [CustomAlertController::class, 'destroy'])->name('alerts.destroy');

    /*
     * قوالبُ الطلب المخصَّص — شكلُ الطلب كما يكتبه صاحبُ النشاط.
     *
     * وتحت حارس القسم نفسِه الذي يحرس بقيّة الإعدادات: من يكتب قالبًا يكتب
     * ما يُباع به، وهو قرارُ صاحب النشاط لا الكاشير.
     */
    Route::post('/custom-order-templates', [CustomOrderTemplateController::class, 'store'])->name('customOrders.store');
    Route::put('/custom-order-templates/{id}', [CustomOrderTemplateController::class, 'update'])->name('customOrders.update');
    Route::delete('/custom-order-templates/{id}', [CustomOrderTemplateController::class, 'destroy'])->name('customOrders.destroy');
    Route::post('/custom-order-templates/reorder', [CustomOrderTemplateController::class, 'reorder'])->name('customOrders.reorder');
});

/* -------------------------------- POS ------------------------------ */
/*
 * «ability» على المجموعة كلها.
 *
 * كانت على شاشة المدفوعات وحدها، لأن نقطة البيع كانت مفتوحة للجميع. وحين
 * صارت صلاحيةً تُمنح، بقي المربّع بلا حارس: يرفع صاحب النشاط علامة «نقطة
 * البيع» عن موظف فلا يتغيّر شيء — يكتب العنوان فتُفتح له.
 */
/*
 * و`plan` على نقطة البيع: متجرُ سياسة الإضافات لا يبيع منها بلا إضافتها —
 * والحارسُ يقفل ما يُنشئ بيعًا جديدًا وحده (`CheckPlanFeature::ROUTES`)،
 * ويُبقي الإيصالاتِ والتصحيحَ والتحصيلَ. والسياسةُ السابقة لا يُقفل عليها شيء.
 */
Route::prefix('pos')->name('pos.')->middleware(['auth', 'export.tenant', 'tenant', 'business', 'ability', 'plan', 'pos.branch'])->group(function () {
    Route::get('/', [App\Http\Controllers\Pos\PageController::class, 'index'])->name('index');

    /*
     * إعداد الجهاز: يقع مرّةً واحدة يوم التركيب، بيد مديرٍ يملك الإعدادات.
     * بعده لا يرى الكاشير هذه الشاشة أبدًا — يفتح فيجد لوحة الأرقام.
     */
    Route::get('/setup', [DeviceController::class, 'setup'])->name('setup');
    Route::post('/setup', [DeviceController::class, 'activate'])->name('setup.activate');

    /*
     * قفل الشاشة: يُنهي جلسة الموظف ويُبقي تفعيل الجهاز.
     * تبديل الكاشير عشر ثوانٍ، لا دخول مديرٍ من جديد.
     */
    Route::post('/lock', [App\Http\Controllers\Pos\PageController::class, 'lock'])->name('lock');

    // اختيار الموظف الواقف على الصندوق. ليس دخولًا ولا خروجًا — الصلاحيات
    // تبقى للمستخدم المسجَّل، وهذا يحدّد من تُنسب إليه البيعة فقط.
    Route::get('/cashier', [CashierController::class, 'choose'])->name('cashier');
    Route::post('/cashier', [CashierController::class, 'select'])->name('cashier.select');
    Route::post('/cashier/leave', [CashierController::class, 'leave'])->name('cashier.leave');
    Route::get('/currency/{code}/switch', [CurrencyController::class, 'switch'])->name('currency.switch');

    Route::post('/checkout', [PosController::class, 'checkout'])->name('checkout');
    // ‏تذكرةُ الصندوق لمن يقف عليه الآن — تُجدَّد ما دام متّصلًا (`TillTicket`)
    Route::post('/till-ticket', [App\Http\Controllers\Pos\PageController::class, 'tillTicket'])
        ->middleware('throttle:30,1,pos-till-ticket')->name('till-ticket');
    // ‏سجلُّ البيعات بمعرّفاتها — يُسأل قبل أن تُعاد بيعةٌ من الطابور أو يُحكم بردّها (`PosController::outboxStatus`)
    Route::post('/outbox/status', [PosController::class, 'outboxStatus'])
        ->middleware('throttle:60,1,pos-outbox-status')->name('outbox.status');
    /*
     * قيدٌ مبسّط من الدرج — مصروفٌ أو دخلٌ أو إيداعٌ بغير بيع.
     *
     * الوصفةُ وصفةُ شاشة المالية نفسُها (`Books::recordMovement`)، والفعلُ
     * `pos.movement` يُسأل في المتحكّم: القسمُ وحده يفتح البيع لا الدرج.
     */
    Route::post('/movements', [MovementController::class, 'store'])->name('movements.store');
    Route::post('/coupon', [PosController::class, 'applyCoupon'])->name('coupon.apply');
    Route::post('/hold', [PosController::class, 'hold'])->name('hold');
    // ‏‏GET: الكميّاتُ كلُّها (صندوقٌ بنسخةٍ أقدم). POST: ما تغيّر عمّا يعرفه الصندوق — انظر `TillStock`
    Route::match(['get', 'post'], '/stock-feed', [PosController::class, 'stockFeed'])->name('stock-feed');
    // ‏‏كتالوجُ الصندوق للجهاز — ما تغيّر منذ ما حفظ (`TillCatalog`)
    Route::post('/catalog-feed', [TillCatalogController::class, 'feed'])
        ->middleware('throttle:60,1,pos-catalog-feed')->name('catalog-feed');
    Route::get('/orders', [App\Http\Controllers\Pos\PageController::class, 'orders'])->name('orders');
    Route::get('/orders/{id}/resume', [PosController::class, 'resume'])->name('orders.resume');
    Route::delete('/orders/{id}', [PosController::class, 'discard'])->name('orders.discard');
    /*
     * تصحيح بندٍ في فاتورة — لا إلغاء لها.
     *
     * الكاشير يُخطئ أمام الزبون فيُصلح، والأثر يبقى: ما كان وما صار ومن
     * غيّره ولماذا. والكتابة كلّها في `App\Support\OrderCorrection`.
     * ويسبق مسارَ العرض: «orders/{number}» يبتلع ما بعده لو تأخّر.
     */
    Route::put('/orders/{number}/items/{item}', [OrderEditController::class, 'update'])->name('orders.items.update');
    Route::put('/orders/{number}/items/{item}/addons/{addon}', [OrderEditController::class, 'addon'])->name('orders.items.addons.update');
    Route::put('/orders/{number}/payment', [OrderEditController::class, 'payment'])->name('orders.payment.update');
    Route::post('/orders/{number}/items', [OrderEditController::class, 'store'])->name('orders.items.store');
    Route::post('/orders/{number}/items/{item}/replace', [OrderEditController::class, 'replace'])->name('orders.items.replace');
    Route::put('/orders/{number}/items/{item}/note', [OrderEditController::class, 'note'])->name('orders.items.note');
    Route::post('/orders/{number}/balance', [OrderEditController::class, 'collect'])->name('orders.balance.collect');
    Route::get('/orders/{number}', [App\Http\Controllers\Pos\PageController::class, 'orderDetails'])->name('order-details');
    // المدفوعات تسقط على صلاحية finance لا pos (انظر sectionFromRoute):
    // شاشةٌ مالية تعرض حصيلة الصندوق، فيراها صاحب النشاط والمدير والمحاسب
    // ويُمنع منها الكاشير — وإن كان يملك نقطة البيع.
    Route::get('/payments', [App\Http\Controllers\Pos\PageController::class, 'payments'])->name('payments');
    Route::get('/receipts', [App\Http\Controllers\Pos\PageController::class, 'receipts'])->name('receipts');
    Route::get('/receipts/search', [PosController::class, 'searchReceipts'])->name('receipts.search');
    // تفصيل فاتورة واحدة — تُطلب عند النقر، فلا تُرسَل مبالغ الثلاثين دفعةً
    Route::get('/receipts/{number}', [PosController::class, 'showReceipt'])->name('receipts.show');
    /*
     * وصندوقُ البيع يطبع شريطَه — لا فاتورةَ A4 على طابعةٍ حراريّة.
     *
     * والفاتورةُ بابُها شاشةُ الطلب (`admin.orders.pdf`): من أراد ورقةً
     * تُرسَل إلى شركةٍ لا يطلبها من درج النقد.
     */
    Route::get('/receipt/{number}/pdf', [PdfController::class, 'orderThermal'])->name('receipt.pdf');

    /*
     * ═══ طابورُ الطباعة — الصندوقُ يسأل ورقتَه ═══
     *
     * الخادمُ لا يبلغ طابعةَ المحلّ: الصندوقُ المعيَّن يسأل ما ينتظره، ويحجز
     * ورقةً، وينزّلها بجلسته، ويقول ما جرى (`PrintJobs`). والحجزُ والردُّ
     * POST: لا يُكتب شيءٌ بطلب قراءة.
     */
    Route::get('/print-jobs', [PrintJobController::class, 'index'])->name('printJobs.index');
    Route::post('/print-jobs/claim', [PrintJobController::class, 'claim'])->name('printJobs.claim');
    Route::get('/print-jobs/{id}/pdf', [PrintJobController::class, 'pdf'])
        ->whereNumber('id')->name('printJobs.pdf');
    Route::post('/print-jobs/{id}/ack', [PrintJobController::class, 'ack'])
        ->whereNumber('id')->name('printJobs.ack');
    // «خرجت» أو «لم تخرج» — لورقةٍ فتح الصندوقُ حوارَها: فتحُه ليس ورقًا
    Route::post('/print-jobs/{id}/confirm', [PrintJobController::class, 'confirm'])
        ->whereNumber('id')->name('printJobs.confirm');
    /*
     * ونصُّ الورقة لمن يريد أن يراها ولا يغادر صندوقَه — انظر `receiptPaper`.
     *
     * وبابٌ ثانٍ لا تبديلٌ للأوّل: الطباعةُ والتحميلُ يبقيان على `receipt.pdf`
     * كما كانا، وهذا يخدم المعاينةَ وحدها.
     */
    Route::get('/receipt/{number}/paper', [PosController::class, 'receiptPaper'])->name('receipt.paper');
    Route::get('/customers', [App\Http\Controllers\Pos\PageController::class, 'customers'])->name('customers');
    Route::post('/customers', [PosController::class, 'storeCustomer'])->name('customers.store');
    /*
     * زبائنُ الصندوق خارج صفحته: الجهازُ يحفظهم ويسأل عمّا تغيّر بصماتٍ
     * (POST لأنّ البصمات تُرسَل في الجسم — ولا يُكتب شيء)، ويسأل عن المختار
     * منهم حين يُختار. انظر `TillCustomers`.
     */
    Route::post('/till-customers/sync', [TillCustomerController::class, 'sync'])
        ->middleware('throttle:60,1,pos-till-customers-sync')->name('tillCustomers.sync');
    Route::get('/till-customers/{customer}', [TillCustomerController::class, 'show'])
        ->whereNumber('customer')->middleware('throttle:240,1,pos-till-customer')->name('tillCustomers.show');
    // مناسبةٌ جديدة تُضاف من نافذة الدفع نفسها — تُحفظ للمتجر وتظهر في قائمته
    Route::post('/occasions', [PosController::class, 'storeOccasion'])->name('occasions.store');
    /*
     * «حسابي» — بيانات الموظّف وراتبه ومبيعاته هو.
     *
     * تحت `pos` لأنّ صاحبها لا يدخل لوحة النشاط: الكاشير كان زرُّ اللوحة
     * يغيب عنه فلا يجد بابًا إلى شيءٍ يخصّه. والحارس نفسه — صلاحية «نقطة
     * البيع» — لأنّ كلّ ما فيها بياناتُ من يفتحها (انظر MeController).
     */
    Route::get('/me', [MeController::class, 'show'])->name('me');
    Route::get('/settings', [App\Http\Controllers\Pos\PageController::class, 'settings'])->name('settings');
    Route::post('/language', [LanguageController::class, 'update'])->name('language.update');
});

/*
 * بوابةُ عملاء RIBBON — `ribbon.abaadapp.om/my` لمتجر سعود وحده (`RibbonPortal\Portal`).
 *
 * قبل مسار المتاجر الفرعيّ عمدًا: مضيفُها اسمٌ بعينه وهو أخصّ. ومضيفُها من القائمة
 * (`storefront.subdomain_businesses`) بلا قاعدة، والمتجرُ والقفلُ يُسألان في `RibbonPortalGate`
 * لكلّ طلب. ولكلّ بابٍ عدّادُه: الدخولُ أضيقُها، والقراءةُ واسعةٌ — عملاءُ على شبكة المحلّ يخرجون
 * من عنوانٍ واحد ولكلٍّ نبضتُه كلَّ ثلاثين ثانية، ولا يبلغها من لا جلسةَ له.
 */
if (($portalHost = Portal::host()) !== null) {
    Route::domain($portalHost)->prefix(Portal::PATH)->name('my.')->middleware(RibbonPortalGate::class)
        ->controller(RibbonPortalController::class)->group(function () {
            Route::get('/', 'index')->middleware('throttle:120,1,ribbon-portal-page')->name('index');
            Route::post('/session', 'login')->middleware('throttle:10,1,ribbon-portal-login')->name('login');
            Route::post('/logout', 'logout')->middleware('throttle:20,1,ribbon-portal-logout')->name('logout');
            Route::get('/data', 'data')->middleware('throttle:240,1,ribbon-portal-data')->name('data');
            Route::get('/points', 'points')->middleware('throttle:120,1,ribbon-portal-points')->name('points');
            Route::get('/logo', 'logo')->middleware('throttle:120,1,ribbon-portal-logo')->name('logo');

            Route::middleware('throttle:120,1,ribbon-portal-paper')->where(['kind' => 'order|invoice', 'id' => '[1-9][0-9]{0,9}'])->group(function () {
                Route::get('/paper/{kind}/{id}', 'paper')->name('paper');
                Route::get('/paper/{kind}/{id}/sheet', 'sheet')->name('paper.sheet');
                Route::get('/paper/{kind}/{id}/pdf', 'pdf')->name('paper.pdf');
            });
        });
}

/*
 * متجرُ التاجر — صفحةٌ عامّة يفتحها زبون.
 *
 * خارج حرّاس النظام كلّها: من يفتحها لا حساب له ولا متجرَ في جلسته. والمتجر
 * يُعرف من عنوانه، وحارسُه أن يكون منشورًا (انظر `Storefront::find`).
 *
 * وعنوانان لصفحةٍ واحدة، والأوّل هو الأصل:
 *
 *  1. `متجري.abaadapp.om` — النطاق الفرعيّ، وهو ما يُعطى للزبون ويُكتب في
 *     `canonical`. يلزمه على الخادم سجلّ DNS بالحرف البدل وشهادة SSL مثله.
 *  2. `/s/متجري` — بابٌ بديل يعمل قبل ضبطهما، وفي التطوير والاختبارات حيث
 *     لا نطاقات فرعية. ولا يُعطى للزبون: صفحته تُصرّح أنّ الأصل غيرُه، فلا
 *     يقرأ محرّكُ البحث نسختين لصفحةٍ واحدة.
 *
 * ويقع في آخر الملفّ عمدًا: مسارُ النطاق الفرعيّ يلتقط كلّ عنوانٍ تحت أيّ
 * نطاقٍ فرعيّ، فلو سبق مسارات اللوحة لَابتلع `app.abaadapp.om` نفسها.
 */
Route::domain('{slug}.'.config('storefront.domain'))
    /*
     * والمحجوز يُستثنى في النمط لا في المتحكّم.
     *
     * `app.abaadapp.om` يطابق `{slug}.abaadapp.om`، ولاراڤيل تُقدّم المسار
     * المقيَّد بنطاق على المطلق — فابتلع هذا المسارُ الصفحةَ الرئيسية للنظام
     * وردّها «غير موجود». والاستثناء هنا يجعلها لا تطابق أصلًا، فتعود إلى
     * صاحبها. انظر `Storefront::pattern`.
     */
    ->group(function () {
        Route::get('/', [StorefrontController::class, 'show'])
            ->where('slug', Storefront::pattern())
            ->name('store.home');

        // وخريطةُ الموقع على جذره — انظر `Website\Sitemap`
        Route::get('/sitemap.xml', [SitemapController::class, 'show'])
            ->where('slug', Storefront::pattern())
            ->name('store.sitemap');
        Route::get('/sitemap-{part}.xml', [SitemapController::class, 'part'])
            ->where(['slug' => Storefront::pattern(), 'part' => '[1-9][0-9]{0,4}'])
            ->name('store.sitemap.part');

        /*
         * وصفحاتُ الموقع الداخليّة — «المتجر» و«من نحن» و«تواصل معنا».
         *
         * كان المسارُ الأوّلُ وحدَه: يبني النظامُ للتاجر موقعًا بأربع صفحات،
         * ويكتب في ترويسته وتذييله قائمةً تُشير إليها كلِّها (`Nav`)، ثمّ
         * لا يخدم منها إلّا الرئيسية. فكلُّ رابطٍ في قائمة الموقع يردّ ٤٠٤،
         * و«الرئيسية» على المسار البديل تُخرج الزبونَ إلى صفحة دخول أبعاد.
         * وطبقةُ الرسم تقبل الصفحةَ منذ بُنيت (`Site` لها خاصّية `page`) —
         * الناقصُ كان العنوانَ وحده.
         */
        Route::get('/{path}', [StorefrontController::class, 'show'])
            ->where('slug', Storefront::pattern())
            ->where('path', Storefront::PATH)
            ->name('store.page');

        /*
         * والسلّةُ وإتمامُ الطلب — للواجهة الخاصّة (RIBBON) وحدها.
         *
         * بابان بـ`POST` على العنوان نفسِه: تسعيرُ السلّة من الخادم، وإتمامُ
         * الطلب. ولا يُخدمان لمتجرٍ واجهتُه البانِي أو البسيطة — انظر
         * `StorefrontController::themed`.
         */
        /*
         * ═══ وبابا التسعير والإتمام بعدّاد ═══
         *
         * `‎/checkout‎` يكتب **طلبًا حقيقيًّا** في نظام التاجر: صفٌّ في
         * `orders` وأصنافُه، وقيدٌ في الدفتر (`Books::recordSale`)، وإشعارٌ
         * يُرسَل. وكان مفتوحًا بلا حدّ لزائرٍ مجهول — فبرنامجٌ صغير يُغرق
         * تاجرًا بألف طلبٍ في دقيقة: دفترُه يمتلئ بقيودٍ لا بضاعةَ خلفها،
         * وهاتفُه بإشعاراتٍ لا آخرَ لها، ولا حسابَ يُوقَف لأنّ لا حسابَ هناك.
         *
         * وهي حجّةُ `‎/gift-card‎` المكتوبةُ تحته حرفًا بحرف — والبابُ الذي
         * يكتب في الدفتر أولى بها من البابِ الذي يكتب في القرص.
         *
         * والحدّان مختلفان لأنّ السؤالين مختلفان: التسعيرُ يُنادى كلّما
         * بدّل الزبونُ كمّيةً أو طريقةَ استلامٍ أو جرّب رمزَ خصم — فحدُّه
         * فسيح؛ والإتمامُ ضغطةٌ واحدةٌ تُنهي الزيارة.
         *
         * ولا يُحسب العدّادُ بحسابٍ — لا حسابَ للزائر — بل بعنوانه. وعشرُ
         * محاولاتٍ في الدقيقة تكفي مَن أخطأ فأعاد، ولا تكفي مَن يُغرق.
         */
        Route::post('/quote', [StorefrontController::class, 'quote'])
            ->where('slug', Storefront::pattern())
            ->middleware('throttle:60,1')->name('store.quote');
        Route::post('/checkout', [StorefrontController::class, 'place'])
            ->where('slug', Storefront::pattern())
            ->middleware('throttle:10,1')->name('store.checkout');

        /*
         * ورفعُ ملفّ كرت الهدية — بابٌ يفتحه زائرٌ مجهول.
         *
         * فمحدودٌ بعدد المحاولات في الدقيقة إلى جانب حدَّي النوع والحجم:
         * بابُ رفعٍ بلا عدّادٍ يُملأ به القرصُ في دقائق، ولا حسابَ يُوقَف
         * لأنّ لا حسابَ هناك.
         */
        Route::post('/gift-card', [StorefrontController::class, 'giftCard'])
            ->where('slug', Storefront::pattern())
            ->middleware('throttle:20,1')->name('store.giftcard');
    });

/*
 * ومتجرٌ يخدم الخادمُ نطاقَه الفرعيّ يُحوَّل إليه من هذا الباب (302 ثمّ 301،
 * GET وHEAD وحدهما) — انظر `StoreLivesOnItsSubdomain` و`storefront.subdomain_businesses`.
 * ومن سواه يمرّ كما كان.
 */
Route::middleware(StoreLivesOnItsSubdomain::class)->group(function () {
    Route::get('/s/{slug}', [StorefrontController::class, 'show'])->name('store.show');
    Route::get('/s/{slug}/sitemap.xml', [SitemapController::class, 'show'])->name('store.show.sitemap');
    Route::get('/s/{slug}/sitemap-{part}.xml', [SitemapController::class, 'part'])
        ->where('part', '[1-9][0-9]{0,4}')->name('store.show.sitemap.part');
    Route::get('/s/{slug}/{path}', [StorefrontController::class, 'show'])
        ->where('path', Storefront::PATH)->name('store.show.page');
});
// والعدّادان نفسُهما على المسار البديل — انظر حجّتهما في مجموعة النطاق الفرعيّ
/*
 * جسرُ السلّة القديمة — صفحةٌ مخفيّةٌ على عنوان النظام يؤطّرها نطاقُ متجرٍ نُقل إليه،
 * فتقرأ سلّةَ زبونه القديمة وترسلها إليه مرّةً. انظر `Domains::oldCartBridge`.
 */
/*
 * والمعرّفُ رقمٌ بلا صفرٍ في أوّله وعشرُ خاناتٍ على الأكثر — فرقمٌ أطول من سعة
 * العدد يُردّ 404 لا خطأَ خادم. ولعدّاده اسمُه (`cart-bridge`): بلا اسمٍ يتشارك
 * العدّادُ مع كلّ مسارٍ محدودٍ بلا اسم على العنوان نفسه، ومنها إتمامُ الطلب
 * لبقية المتاجر (`/s/{slug}/checkout`، عشرٌ في الدقيقة).
 */
Route::get('/storefront/cart-bridge/{business}', StoreOldCartBridgeController::class)
    ->where('business', '[1-9][0-9]{0,9}')->middleware('throttle:60,1,cart-bridge')->name('store.cart-bridge');

Route::post('/s/{slug}/quote', [StorefrontController::class, 'quote'])
    ->middleware('throttle:60,1')->name('store.show.quote');
Route::post('/s/{slug}/checkout', [StorefrontController::class, 'place'])
    ->middleware('throttle:10,1')->name('store.show.checkout');
Route::post('/s/{slug}/gift-card', [StorefrontController::class, 'giftCard'])
    ->middleware('throttle:20,1')->name('store.show.giftcard');

/*
 * ونطاقُ التاجر نفسه — `myshop.om` يفتح موقعه.
 *
 * ويقع بعد مسار النطاق الفرعيّ عمدًا: ذاك أخصُّ، فيلتقط `متجري.abaadapp.om`
 * قبل أن يصل هذا.
 *
 * وخدمتُه خلف علَمٍ مطفأ افتراضيًّا (`storefront.custom_domains`) — والعلَمُ
 * يُقرأ في المتحكّم لا هنا. والسبب أنّ الفرق بين مضيفٍ مجهولٍ يُردّ «غير
 * موجود» ومضيفٍ مجهولٍ يُردّ صفحةَ دخول أبعاد ليس فرقًا في التسجيل بل في
 * الجواب: من وجّه نطاقه إلينا قبل أن نجهز يجب أن يُقال له «لا شيء هنا» لا
 * أن يُعرض عليه بابُ نظامٍ لا يخصّه.
 */
Route::domain('{host}')
    /*
     * والنمطُ يستثني مضيفاتِ أبعاد كلَّها.
     *
     * هذا المسار يلتقط كلَّ مضيفٍ ليس لنا، ولاراڤيل تُقدّم المسار المقيَّد
     * بنطاق على المطلق. فلولا الاستثناء لَابتلع `app.abaadapp.om` نفسها
     * وردّها «غير موجود» — وهو عطبٌ وقع مرّةً في هذا الملفّ ولا يُترك بابُه.
     *
     * و«لاحقةٌ من حرفين فأكثر» تُخرج `localhost` وعناوينَ الأرقام وفحوصَ
     * الصحّة من المطابقة أصلًا. والنمطُ في `Storefront::foreignHost` — وفيه
     * لمَ يُكتب الحدُّ «شرطةٌ أو نهاية» لا «نهاية» وحدها.
     */
    ->group(function () {
        Route::get('/', [StorefrontController::class, 'byHost'])
            ->where('host', Storefront::foreignHost())
            ->name('store.custom');

        Route::get('/sitemap.xml', [SitemapController::class, 'byHost'])
            ->where('host', Storefront::foreignHost())
            ->name('store.custom.sitemap');
        Route::get('/sitemap-{part}.xml', [SitemapController::class, 'byHostPart'])
            ->where(['host' => Storefront::foreignHost(), 'part' => '[1-9][0-9]{0,4}'])
            ->name('store.custom.sitemap.part');

        // وصفحاتُه الداخليّة معه — القائمةُ واحدةٌ على الطرق الثلاث
        Route::get('/{path}', [StorefrontController::class, 'byHost'])
            ->where(['host' => Storefront::foreignHost(), 'path' => Storefront::PATH])
            ->name('store.custom.page');

        // وعليه أيضًا — الطرقُ ثلاثٌ والبابُ واحد
        Route::post('/quote', [StorefrontController::class, 'quoteByHost'])
            ->where('host', Storefront::foreignHost())
            ->middleware('throttle:60,1')->name('store.custom.quote');
        Route::post('/checkout', [StorefrontController::class, 'placeByHost'])
            ->where('host', Storefront::foreignHost())
            ->middleware('throttle:10,1')->name('store.custom.checkout');
        Route::post('/gift-card', [StorefrontController::class, 'giftCardByHost'])
            ->where('host', Storefront::foreignHost())
            ->middleware('throttle:20,1')->name('store.custom.giftcard');
    });

/*
 * وخريطةُ المنصّة على مضيف أبعاد — فهرسُ خرائط المتاجر المؤهَّلة كلِّها.
 *
 * يدلّ عليها `public/robots.txt`. وتقع بعد مجموعتَي النطاق الفرعيّ ونطاق
 * التاجر عمدًا: لكلٍّ منهما `‎/sitemap.xml‎` مقيَّدٌ بمضيفه، وهذا المطلقُ لا
 * يبقى له إلّا مضيفُ أبعاد. انظر `Website\Sitemap::platform`.
 */
Route::get('/sitemap.xml', [SitemapController::class, 'platform'])->name('sitemap.platform');

/*
 * الورقةُ أونلاين — ما يفتحه من مسح الرمز أسفل إيصاله.
 *
 * والعنوانُ قصيرٌ عمدًا: كلُّ حرفٍ فيه يزيد كثافةَ الرمز المطبوع، ورمزٌ
 * كثيف على ورقٍ حراريّ باهت لا تقرؤه كاميرا هاتف. و`/i/` والرمزُ وحدهما
 * ستّةٌ وعشرون حرفًا بعد اسم النطاق.
 *
 * وبلا حارس: الواقف أمامه زبونٌ لا حساب له — انظر PublicDocumentController.
 */
Route::get('/i/{token}', [PublicDocumentController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{22}')
    ->name('paper.show');

/*
 * الوثيقةُ المبدئيّة لعميلٍ لم تُنشأ شركتُه بعد — برمزٍ طويلٍ عشوائيّ ينتهي ويُلغى (`SignupDocuments`).
 * بلا حارس: الواقفُ أمامها عميلٌ لا حساب له. والتحديدُ بالمعدّل يقيّد التخمين.
 */
Route::get('/q/{token}', [PublicSignupQuoteController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{48}')->middleware('throttle:60,1,signup-quote')->name('signup-quote.show');
Route::get('/q/{token}/pdf', [PublicSignupQuoteController::class, 'pdf'])
    ->where('token', '[A-Za-z0-9]{48}')->middleware('throttle:60,1,signup-quote')->name('signup-quote.pdf');

/*
 * الفاتورةُ النهائيّة للعميل — برابطٍ طويلٍ عشوائيّ يُنشأ حين يطلبه مديرُ المنصّة (`PlatformPaper::shareUrl`).
 * الورقةُ نفسُها التي في المعاينة وملفّ PDF، من لقطتها المجمَّدة. بلا حارس، والتحديدُ بالمعدّل يقيّد التخمين.
 */
Route::get('/pi/{token}', [PublicPlatformInvoiceController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{48}')->middleware('throttle:60,1,platform-invoice')->name('platform-invoice.show');
Route::get('/pi/{token}/pdf', [PublicPlatformInvoiceController::class, 'pdf'])
    ->where('token', '[A-Za-z0-9]{48}')->middleware('throttle:60,1,platform-invoice')->name('platform-invoice.pdf');

/*
 * بابُ الرأي — ما يكتب فيه الزبونُ تقييمَه بيده.
 *
 * وكان لتقييمات العملاء طريقُ دخولٍ واحد: أن يكتبها التاجرُ عن زبائنه. فشاشةٌ
 * تُنشَر منها التقييماتُ وتُرفض ويُردّ عليها، ولا بابَ يصل منه تقييم.
 *
 * وبلا حارسٍ من النظام: الواقف أمامه زبونٌ لا حساب له. وحارسُه رمزُ طلبه —
 * اثنان وعشرون حرفًا لا تُخمَّن، تقول «هذا اشترى» — انظر `ReviewInvite`.
 *
 * والعنوانُ حرفٌ واحد: يُرسَل في رسالةٍ ويُقرأ على شاشةِ هاتف، وكلُّ حرفٍ
 * زائدٍ فيه يُطيل ما يُنسخ ويُلصق.
 *
 * والحدُّ على الكتابة أضيقُ من الحدّ على الفتح: الفتحُ قراءةٌ تتكرّر حين
 * تتعثّر الشبكة، والكتابةُ صفٌّ في القاعدة.
 */
Route::get('/r/{token}', [ReviewInviteController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{22}')
    ->middleware('throttle:60,1')
    ->name('review.write');

Route::post('/r/{token}', [ReviewInviteController::class, 'store'])
    ->where('token', '[A-Za-z0-9]{22}')
    ->middleware('throttle:10,1')
    ->name('review.submit');

/*
 * توقيعُ مستندات أبعاد — يفتحه العميلُ من رابطٍ أرسله مدير المنصّة.
 *
 * اثنان وثلاثون حرفًا لا تُخمَّن، بلا دخول ولا رمز — الرابطُ وحده مفتاحه، بصلاحيّةٍ
 * محدودة. والكتابةُ أضيقُ حدًّا من الفتح. انظر `PlatformDocuments`.
 */
// ولكلّ بابٍ عدّادُه (البادئة الثالثة): بلاها يتشارك العنوانُ عدّادًا واحدًا مع كلّ
// صفحةٍ محدودة، فعميلٌ فتح الصفحةَ عشرَ مرّات يُردّ توقيعُه بـ429
Route::get('/sign/{token}', [ContractSigningController::class, 'show'])
    ->where('token', '[A-Za-z0-9]{32}')
    ->middleware('throttle:60,1,sign-page')
    ->name('documents.sign');

Route::post('/sign/{token}', [ContractSigningController::class, 'sign'])
    ->where('token', '[A-Za-z0-9]{32}')
    ->middleware('throttle:10,1,sign-submit')
    ->name('documents.sign.submit');

Route::get('/sign/{token}/pdf', [ContractSigningController::class, 'pdf'])
    ->where('token', '[A-Za-z0-9]{32}')
    ->middleware('throttle:30,1,sign-paper')
    ->name('documents.sign.pdf');

/*
 * ‏‏رابطُ ربط واتساب — يرسله فريقُ أبعاد لصاحب المتجر، فيربط رقمَه من صفحةٍ بلا دخول.
 *
 * أربعون حرفًا لا تُخمَّن، لمرّةٍ واحدة وثلاثة أيّام. والعنوانُ الذي فيه الرمز يحوّل إلى صفحةٍ بلا رمز:
 * نافذةُ Meta ترسل عنوانَ الصفحة إليها. انظر `WhatsAppClientLinks`.
 */
Route::get('/connect/whatsapp', [ClientLinkController::class, 'show'])
    ->middleware('throttle:60,1,client-link-page')->name('clientLink.show');
Route::post('/connect/whatsapp', [ClientLinkController::class, 'connect'])
    ->middleware('throttle:10,1,client-link-connect')->name('clientLink.connect');
Route::post('/connect/whatsapp/register', [ClientLinkController::class, 'register'])
    ->middleware('throttle:5,10,client-link-register')->name('clientLink.register');
Route::get('/connect/whatsapp/{token}', [ClientLinkController::class, 'open'])
    ->where('token', '[A-Za-z0-9]{40}')->middleware('throttle:30,1,client-link-open')->name('clientLink.open');

/*
 * إشعارات ميتا — بابٌ عامّ بلا جلسة، وحارسه توقيعٌ لا كلمة سرّ.
 *
 * خارج مجموعات الحماية كلّها لأنّ من يُنادينا خادمُ ميتا لا متصفّح مستخدم:
 * لا جلسة له ولا رمز CSRF. والتحقّق في المتحكّم — توقيع HMAC بسرّ التطبيق —
 * ولا يُقبل شيءٌ بدونه.
 */
/*
 * إشعارُ بوّابة الدفع — خارجَ كلّ حارس، ويحرسه توقيعُه وحدَه.
 *
 * لا جلسةَ فيه ولا CSRF: المُرسِل خادمُ Paymob لا متصفّحُ أحد. وصدقُه
 * يُثبَت بـHMAC على حقولٍ بترتيبٍ تفرضه هي (انظر `Store\Paymob::verify`).
 */
Route::post('/webhooks/paymob', [PaymobController::class, 'callback'])
    ->middleware('throttle:120,1')
    ->name('webhooks.paymob');
/*
 * ‏‏وأبوابُ Meta لإنستقرام — الإشعارات وإلغاءُ الإذن وحذفُ البيانات، وصفحةُ حال الحذف لصاحب الحساب.
 * والكتابةُ منها لا تُقبل إلّا بتوقيعٍ بسرّنا (`InstagramWebhooks`).
 */
Route::get('/webhooks/instagram', [App\Http\Controllers\Instagram\WebhookController::class, 'verify'])->name('webhooks.instagram.verify');
Route::post('/webhooks/instagram', [App\Http\Controllers\Instagram\WebhookController::class, 'handle'])->name('webhooks.instagram');
Route::post('/webhooks/instagram/deauthorize', [App\Http\Controllers\Instagram\WebhookController::class, 'deauthorize'])
    ->middleware('throttle:30,1,instagram-meta')->name('webhooks.instagram.deauthorize');
Route::post('/webhooks/instagram/deletion', [App\Http\Controllers\Instagram\WebhookController::class, 'deletion'])
    ->middleware('throttle:30,1,instagram-meta')->name('webhooks.instagram.deletion');
Route::get('/instagram/deletion/{code}', [App\Http\Controllers\Instagram\WebhookController::class, 'status'])
    ->where('code', '[A-Z0-9]{12}')->middleware('throttle:30,1,instagram-meta')->name('instagram.deletion.status');

Route::get('/webhooks/whatsapp', [WebhookController::class, 'verify'])->name('webhooks.whatsapp.verify');
Route::post('/webhooks/whatsapp', [WebhookController::class, 'handle'])->name('webhooks.whatsapp');
// وإشعاراتُ تطبيق التاجر — عنوانٌ لكلّ وصلة، يُتحقَّق منه بسرّ تطبيقها (`WhatsAppOwnApp`)
Route::get('/webhooks/whatsapp/m/{key}', [WebhookController::class, 'verifyOwn'])->where('key', '[A-Za-z0-9]{32,64}')->name('webhooks.whatsapp.own.verify');
Route::post('/webhooks/whatsapp/m/{key}', [WebhookController::class, 'handleOwn'])->where('key', '[A-Za-z0-9]{32,64}')->name('webhooks.whatsapp.own');

/*
 * «تواصل معنا» في الموقع التعريفيّ abaadapp.om — بابٌ عامّ إلى CRM المنصّة.
 *
 * عابرٌ للأصل وبلا جلسة: تُنزع عنه طبقاتُ الجلسة وCSRF وInertia بأسمائها،
 * لا من المجموعة كلِّها. فلا يُنشأ صفُّ جلسةٍ لكلّ طلب، ولا رمزَ يُطلب من صفحةٍ
 * ثابتة لا تملكه. وحرّاسُه في المتحكّم: الأصل، والحجم، والخنق، والفخّ، والتحقّق.
 * وCORS له وحده في `config/cors.php`.
 */
Route::post('/website/contact', [WebsiteContactController::class, 'store'])
    ->withoutMiddleware([StartSession::class, ShareErrorsFromSession::class, PreventRequestForgery::class, HandleInertiaRequests::class])
    ->name('website.contact');
