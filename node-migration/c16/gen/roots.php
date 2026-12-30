<?php

/** C16 — الجذور: أفعالُ متحكّمات واتساب وإنستقرام كما هي في Laravel، ومهامُّها. وما عداها يُبلَغ منها. */
$C = 'App\\Http\\Controllers\\';
$own = fn (string $c) => array_values(array_map(fn ($m) => "$c::".$m->getName(), array_filter((new ReflectionClass($c))->getMethods(ReflectionMethod::IS_PUBLIC), fn ($m) => $m->getDeclaringClass()->getName() === $c && ! in_array($m->getName(), ['__construct', 'middleware', 'backoff'], true))));

return [
    // مفاتيحُ config تُركَّب أسماؤها وقتَ التشغيل (‎config("mail.mailers.{$x}.host")‎): لا يراها المولّد فكانت تُقرأ فارغةً بصمت
    'config' => [...array_map(fn ($k) => "services.google_business.$k", ['client_id', 'client_secret', 'redirect']), ...array_merge(...array_map(fn ($m) => ["mail.mailers.$m.host", "mail.mailers.$m.port"], array_keys(config('mail.mailers')))), ...array_map(fn ($d) => "filesystems.disks.$d", array_values(array_diff(array_keys(config('filesystems.disks')), ['local', 'public']))), ...array_map(fn ($d) => "cache.stores.$d.driver", array_keys(config('cache.stores')))],
    'methods' => [
        ...array_merge(...array_map(fn ($c) => $own($C.$c), ['WhatsApp\\WebhookController', 'WhatsApp\\ClientLinkController', 'Instagram\\WebhookController', 'Admin\\WhatsAppInboxController', 'Admin\\WhatsAppController', 'Admin\\WhatsAppOnboardingController', 'Admin\\WhatsAppBusinessController', 'Admin\\AutomationsController', 'Admin\\WhatsAppAutomationsController', 'Admin\\InstagramController', 'Admin\\InstagramAutomationsController',
            // لوحةُ المنصّة (32 مسارًا؛ OWNERS.md)
            'SuperAdmin\\WhatsAppController', 'SuperAdmin\\WhatsAppBillingController', 'SuperAdmin\\WhatsAppMerchantLinkController', 'SuperAdmin\\WhatsAppClientLinkController', 'SuperAdmin\\InstagramPlatformController', 'SuperAdmin\\ChannelAutomationsController', 'SuperAdmin\\WhatsAppCampaignsController',
            // محادثاتُ المنصّة عند C14 (server/app/conversations): دعمُ المتاجر ومحادثاتُ المبيعات ومرفقاتُهما
            'SuperAdmin\\ConversationController', 'SuperAdmin\\CrmConversationController', 'SuperAdmin\\CrmAttachmentController', 'SupportAttachmentController'])),
        // أفعالُه موروثةٌ من AutomationsController، وله منها ما يجيب عن القناة
        ...array_map(fn ($m) => $C.'Admin\\WhatsAppAutomationsController::'.$m, ['channel', 'page', 'extra', 'open']), ...array_map(fn ($m) => $C.'Admin\\InstagramAutomationsController::'.$m, ['channel', 'page', 'open']),
        // مديرُ المنصّة: القطاعاتُ والباقاتُ والتطبيقاتُ والتجاربُ وطلباتُ الاشتراك (platform_accounts/support/generated.ts)
        ...array_merge(...array_map(fn ($c) => $own($C.'SuperAdmin\\'.$c), ['IntegrationAppController', 'TrialController', 'SignupRequestController'])),
        $C.'SuperAdmin\\BusinessController::classify', ...array_map(fn ($m) => $C."SuperAdmin\\PlanController::$m", ['store', 'update']), ...array_map(fn ($m) => $C."SuperAdmin\\AddonController::$m", ['index', 'store', 'update', 'plans', 'planPrice']), $C.'SuperAdmin\\SectorController::index', $C.'SuperAdmin\\SectorController::show',
        ...array_map(fn ($m) => $C."SuperAdmin\\PageController::$m", ['dashboard', 'businessesShow', 'businessesCreate', 'businessesEdit', 'subscriptionsIndex', 'plans', 'reports', 'reportsFeed']),
        ...array_map(fn ($m) => $C."SuperAdmin\\BusinessAgreementController::$m", ['preview', 'update']), $C.'SuperAdmin\\PlatformPaperController::previewPaper', 'App\\Support\\Search::words', 'App\\Support\\Search::any', // ‎match‎ في stubs.php
        ...$own($C.'SuperAdmin\\UnifiedAgreementController'),
        $C.'SuperAdmin\\PageController::settings', $C.'ActivityController::superIndex', ...array_map(fn ($m) => $C."SuperAdmin\\DemoController::$m", ['index', 'store', 'reseed', 'destroy']), // إعداداتُ المنصّة وسجلُّها عند C12 (platform_accounts/support/generated.ts)
        $C.'Admin\\IntegrationsController::index', $C.'Admin\\IntegrationsController::connect', $C.'Admin\\IntegrationsController::whatsapp',
        // الإشعاراتُ التي يطلقها غيرُ هذا القسم (طلبٌ، تجهيزٌ، فاتورة، رابطٌ دُفع): خدمةٌ تُنادى من C5 وC6 وC8 والمجدول
        ...array_map(fn ($m) => "App\\Support\\WhatsAppAutomation::$m", ['handle', 'handleInvoice', 'handlePaidLink', 'handlePreparation']), 'App\\Support\\WhatsAppOrders::prepared',
        // جرسُ المنصّة (gen/platform_bell.ts)، وجرسُ التاجر عند C10 (shell/whatsapp_news.ts) يناديها من خارج القسم
        ...array_map(fn ($m) => "App\\Support\\WhatsAppSender::$m", ['bell', 'waitingFor', 'problems', 'say', 'paramsOf']), 'App\\Support\\WhatsAppClientLinks::recent', 'App\\Models\\WhatsAppConnection::kind',
        'App\\Models\\CrmLead::tasks', // اسمُه نصٌّ في withMin('tasks as …') فلا يراه المولّد
        'App\\Http\\Middleware\\HandleInertiaRequests::share', // C13: ما تحمله كلُّ شاشةٍ للتاجر (العملة والفرع والاشتراك والجرس…) — shell/shared_props.ts
        'App\\Listeners\\SendWhatsAppOnOrderStatus::handle', 'App\\Support\\Document\\Pdf\\MpdfDriver::filename', 'App\\Support\\Document\\Pdf\\MpdfDriver::original', 'App\\Support\\Document\\PaperSize::of',
        ...array_map(fn ($j) => "App\\Jobs\\$j::handle", ['SendWhatsAppMessage', 'AnswerInstagramEvent', 'RequestWhatsAppCoexistenceSync', 'IssueWhatsAppOrderPayment', 'SendSignupQuoteWhatsApp', 'SendPlatformInvoiceWhatsApp']), 'App\\Support\\Signup\\SignupQuoteWhatsApp::send', 'App\\Support\\Platform\\InvoiceSends::send', $C.'PdfController::platformInvoice', // إرسالا المنصّة: عرضُ التسجيل وفاتورةُ الاشتراك
        'App\\Jobs\\SendWhatsAppMessage::failed', 'App\\Jobs\\SendWebsiteLeadWhatsAppAlert::__construct', 'App\\Jobs\\SendWebsiteLeadWhatsAppAlert::handle', 'App\\Jobs\\SendWebsiteLeadWhatsAppAlert::failed',
        // أوامرُ القسم في المجدول (routes/console.php) وشروطُ مواعيدها — gen/commands.ts
        ...array_map(fn ($c) => "App\\Console\\Commands\\$c::handle", ['RunWhatsAppCampaigns', 'AdoptWhatsAppNumbers', 'RecheckWhatsAppOwnBilling', 'SyncWhatsAppTemplates', 'RefreshInstagramTokens', 'AnswerPendingInstagramEvents', 'RemindUnpaidInvoices', 'SyncWebsiteLeadAlertTemplate']),
        ...array_map(fn ($m) => "App\\Support\\$m", ['WhatsAppCampaigns::waiting', 'WhatsAppCampaigns::templatesWaiting', 'WhatsAppSender::waiting', 'WhatsAppSender::watching', 'InstagramPlatform::mode']),
        // نصفُ واتساب في ‎subscriptions:notify‎ (الأمرُ عند C3)
        ...array_map(fn ($m) => "App\\Support\\SubscriptionWhatsApp::$m", ['line', 'statuses', 'send', 'phone', 'tail']), 'App\\Support\\WebsiteLeadWhatsAppAlert::queue',
        'App\\Jobs\\BuildBusinessArchive::__construct', 'App\\Jobs\\BuildBusinessArchive::handle', 'App\\Jobs\\BuildBusinessArchive::failed', // C13: أرشيفُ المتجر (Archive\Builder وSheets)
    ],
    'classes' => array_map(fn ($c) => 'App\\Models\\'.$c, ['Business', 'Branch', 'Order', 'OrderItem', 'Product', 'Customer', 'User']),
    'views' => ['instagram.deletion', 'documents.v1.customer-invoice', 'pdf.platform-agreement', 'pdf.platform-document', 'documents.archive.readme', 'emails.new-order', 'emails.website-lead'], // الأخيران: اسمُهما يُختار وقتَ التشغيل (PlatformDocuments::paper). و الثاني: ورقةُ «وصلت دفعتك» في SendWhatsAppMessage,
];
