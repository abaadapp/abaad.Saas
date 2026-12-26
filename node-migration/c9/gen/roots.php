<?php

/** C9 — الجذور: أفعالُ المتحكّمات كما هي في Laravel، والقوالبُ تُبلَغ منها. */
$C = 'App\\Http\\Controllers\\';
$own = fn (string $c) => array_values(array_map(fn ($m) => "$c::".$m->getName(), array_filter((new ReflectionClass($c))->getMethods(ReflectionMethod::IS_PUBLIC), fn ($m) => $m->getDeclaringClass()->getName() === $c && $m->getName() !== '__construct')));
$views = fn (string $dir) => array_map(fn ($f) => str_replace('/', '.', $dir).'.'.basename($f, '.blade.php'), glob(resource_path("views/$dir/*.blade.php")));

return [
    'methods' => [
        ...array_merge(...array_map(fn ($c) => $own($C.$c), ['Store\\StorefrontController', 'Store\\RibbonController', 'Store\\StoreOldCartBridgeController', 'Store\\SitemapController', 'PublishedSiteController', 'WebsiteContactController', 'Admin\\WhatsAppCampaignsController'])),
        $C.'Admin\\Marketing\\MarketingController::whatsapp', $C.'Admin\\WhatsAppController::log', $C.'Admin\\Website\\LegalPagesController::preview',
        // بوّابةُ عملاء RIBBON: صفحتاها بواجهة المتجر (الدخولُ والبياناتُ عند C8، والورقةُ وPDF عند C15)، وحارسُها
        $C.'Store\\RibbonPortalController::index', $C.'Store\\RibbonPortalController::paper', 'App\\Http\\Middleware\\RibbonPortalGate::handle',
        // لـC3 (`store:fulfil-paid-intents`) ولـC6 (إشعارُ Paymob)
        ...$own('App\\Support\\Store\\PaidIntents'), ...$own('App\\Support\\Store\\IntentRefunds'), 'App\\Support\\Store\\WebCheckout::place', 'App\\Observers\\OrderObserver::created', 'App\\Observers\\OrderObserver::updated', 'App\\Listeners\\SendWhatsAppOnOrderStatus::handle',
        'App\\Support\\Document\\Pdf\\MpdfDriver::filename', 'App\\Support\\Document\\Pdf\\MpdfDriver::original', 'App\\Support\\Document\\PaperSize::of',
    ],
    'classes' => array_map(fn ($c) => 'App\\Models\\'.$c, ['Business', 'Branch', 'Order', 'OrderItem', 'Product', 'Customer', 'User']),
    // وإيصالُ الدفع: اسمُ قالبه يُركَّب وقتَ التشغيل (DocumentRenderer)
    'views' => array_merge(['documents.v1.thermal'], $views('store'), $views('store/ribbon'), $views('store/ribbon/sections'), $views('site'), array_diff($views('portal/ribbon'), ['portal.ribbon.poster'])),
];
