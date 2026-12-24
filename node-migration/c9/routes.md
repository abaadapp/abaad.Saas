# C9 — مسارات القسم (مولَّد: node c9/routes.mjs)

113 مسارًا، المسجَّل في Node: 0. الخدماتُ ما يناديه جسمُ الدالّة مباشرةً (مسحٌ نصّيّ). «مسجَّل» لا تعني «مكتمل»: الحكمُ في PROGRESS-C9.

ليست من القسم: `/i/{token}` (C6) · `ribbon.abaadapp.om/my/*` (C8). و`/app` (DashboardController) مذكورٌ في موجز C9 وفي قسم الهيكل عند C10 — انظر PROGRESS §7.

## المتجر بالنطاق {host} (7)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/` | store.custom | web | Store\StorefrontController@byHost | Storefront، Website\Domains، Website\Published | قراءة | — |
| POST | `/checkout` | store.custom.checkout | web → throttle:10,1 | Store\StorefrontController@placeByHost | — | مال | — |
| POST | `/gift-card` | store.custom.giftcard | web → throttle:20,1 | Store\StorefrontController@giftCardByHost | — | مال | — |
| POST | `/quote` | store.custom.quote | web → throttle:60,1 | Store\StorefrontController@quoteByHost | — | كتابة | — |
| GET | `/sitemap-{part}.xml` | store.custom.sitemap.part | web | Store\SitemapController@byHostPart | — | قراءة | — |
| GET | `/sitemap.xml` | store.custom.sitemap | web | Store\SitemapController@byHost | — | قراءة | — |
| GET | `/{path}` | store.custom.page | web | Store\StorefrontController@byHost | Storefront، Website\Domains، Website\Published | قراءة | — |

## المتجر بالنطاق {slug}.abaadapp.om (7)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/` | store.home | web | Store\StorefrontController@show | Seo، Store\StoreLegal، Storefront، Website\Published | قراءة | — |
| POST | `/checkout` | store.checkout | web → throttle:10,1 | Store\StorefrontController@place | — | مال | — |
| POST | `/gift-card` | store.giftcard | web → throttle:20,1 | Store\StorefrontController@giftCard | — | مال | — |
| POST | `/quote` | store.quote | web → throttle:60,1 | Store\StorefrontController@quote | — | كتابة | — |
| GET | `/sitemap-{part}.xml` | store.sitemap.part | web | Store\SitemapController@part | — | قراءة | — |
| GET | `/sitemap.xml` | store.sitemap | web | Store\SitemapController@show | — | قراءة | — |
| GET | `/{path}` | store.page | web | Store\StorefrontController@show | Seo، Store\StoreLegal، Storefront، Website\Published | قراءة | — |

## ربط Google (11)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/admin/integrations/google` | admin.integrations.google | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@google | BranchGoogle، GoogleBusiness، GooglePlaces، GoogleReviews، MarketingSettings | قراءة | — |
| POST | `/admin/integrations/google` | admin.integrations.google.save | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@saveGoogle | Activity، MarketingSettings | كتابة | — |
| DELETE | `/admin/integrations/google/branches/{branch}` | admin.integrations.google.branch.unlink | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@unlinkBranch | BranchGoogle | كتابة | — |
| POST | `/admin/integrations/google/branches/{branch}` | admin.integrations.google.branch.link | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@linkBranch | BranchGoogle | كتابة | — |
| POST | `/admin/integrations/google/branches/{branch}/refresh` | admin.integrations.google.branch.refresh | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@refreshBranch | BranchGoogle | كتابة | — |
| POST | `/admin/integrations/google/enabled` | admin.integrations.google.enabled | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@setGoogleEnabled | Activity، GoogleReviews | كتابة | — |
| DELETE | `/admin/integrations/google/key` | admin.integrations.google.key.forget | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@forgetGoogleKey | Activity، GoogleReviews | كتابة | — |
| POST | `/admin/integrations/google/key` | admin.integrations.google.key | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@saveGoogleKey | Activity، GoogleReviews | كتابة | — |
| POST | `/admin/integrations/google/key/test` | admin.integrations.google.key.test | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:20,1,google-key-test | Admin\IntegrationsController@testGoogleKey | GoogleReviews | كتابة | — |
| POST | `/admin/integrations/google/refresh` | admin.integrations.google.refresh | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\IntegrationsController@refreshGoogle | GoogleReviews | كتابة | — |
| POST | `/admin/integrations/google/search` | admin.integrations.google.search | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:20,1 | Admin\IntegrationsController@searchPlaces | GooglePlaces، GoogleReviews | كتابة | — |

## التسويق (21)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/admin/marketing` | admin.marketing.index | web → auth → export.tenant → tenant → business → panel → ability → plan | Closure | Permissions، RibbonPortal\Portal | قراءة | — |
| GET | `/admin/marketing/coupons` | admin.marketing.coupons | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@coupons | Demo، ReportingPeriod | قراءة | — |
| POST | `/admin/marketing/domain-path` | admin.marketing.domain.path | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Marketing\MarketingController@saveDomainPath | Activity، MarketingSettings، Storefront | كتابة | — |
| GET | `/admin/marketing/loyalty` | admin.marketing.loyalty | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@loyalty | MarketingSettings، ReportingPeriod | قراءة | — |
| POST | `/admin/marketing/loyalty` | admin.marketing.loyalty.save | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@saveLoyalty | Activity، Loyalty، MarketingSettings | كتابة | — |
| GET | `/admin/marketing/reviews` | admin.marketing.reviews | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\ReviewController@index | Pagination، ReportingPeriod، Search، Sort | قراءة | — |
| POST | `/admin/marketing/reviews` | admin.marketing.reviews.store | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\ReviewController@store | Activity | كتابة | — |
| DELETE | `/admin/marketing/reviews/{id}` | admin.marketing.reviews.destroy | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\ReviewController@destroy | Activity | كتابة | — |
| POST | `/admin/marketing/reviews/{id}/reply` | admin.marketing.reviews.reply | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\ReviewController@reply | Activity | كتابة | — |
| POST | `/admin/marketing/reviews/{id}/status` | admin.marketing.reviews.status | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\ReviewController@status | Activity | كتابة | — |
| GET | `/admin/marketing/seo` | admin.marketing.seo | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@seo | Seo | قراءة | — |
| POST | `/admin/marketing/seo` | admin.marketing.seo.save | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@saveSeo | Activity، MarketingSettings، Seo | كتابة | — |
| POST | `/admin/marketing/seo/refresh` | admin.marketing.seo.refresh | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@refreshSeo | Seo | كتابة | — |
| POST | `/admin/marketing/store` | admin.marketing.store.save | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@saveStore | Activity، MarketingSettings، Permissions، FlowerOrder، Store\CheckoutFields، Store\DeliverySchedule، Store\NewArrivals، Store\OrderWindow، Store\StoreBranches، Store\StoreTerms، Store\PaidReceipt، Store\ShelfOrder، Store\RibbonPicks، Store\RibbonUpsells، Store\StoreContent، Store\StoreCollections، Store\StoreCustomPages، Store\StoreFooter، Store\StoreMedia، Store\StoreNav، Store\StoreHeader، Store\StoreVisualBar، Store\ThemePublisher، Store\StoreSeo، Storefront، Website\Domains | كتابة | — |
| POST | `/admin/marketing/store/image` | admin.marketing.store.image | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@uploadStoreImage | Store\StoreImageUpload | كتابة | — |
| POST | `/admin/marketing/store/products` | admin.marketing.store.products | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@publishProducts | Activity | كتابة | — |
| GET | `/admin/marketing/website` | admin.marketing.website | web → auth → export.tenant → tenant → business → panel → ability → plan | Closure | Permissions، RibbonPortal\Portal | قراءة | — |
| POST | `/admin/marketing/website` | admin.marketing.website.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Marketing\MarketingController@saveWebsite | Activity، MarketingSettings، Seo، Website\Domains | كتابة | — |
| GET | `/admin/marketing/whatsapp` | admin.marketing.whatsapp | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@whatsapp | MarketingSettings | قراءة | — |
| POST | `/admin/marketing/whatsapp` | admin.marketing.whatsapp.save | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Marketing\MarketingController@saveWhatsapp | Activity، MarketingSettings، WhatsAppEvent | كتابة | — |
| GET | `/admin/marketing/whatsapp/log` | admin.marketing.whatsapp.log | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppController@log | Pagination، Search، WhatsAppFeature، WhatsAppInbox، WhatsAppLog، WhatsAppStatus | قراءة | — |

## حملات واتساب (10)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/admin/marketing/whatsapp/campaigns` | admin.marketing.whatsapp.campaigns | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppCampaignsController@index | ChannelAutomations، WhatsAppBusinessApp، WhatsAppCampaigns | قراءة | — |
| POST | `/admin/marketing/whatsapp/campaigns` | admin.marketing.whatsapp.campaigns.store | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:10,1,whatsapp-campaigns | Admin\WhatsAppCampaignsController@store | WhatsAppCampaigns | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/optouts` | admin.marketing.whatsapp.campaigns.optouts.store | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:30,1,whatsapp-campaigns | Admin\WhatsAppCampaignsController@optOut | WhatsAppOptOuts | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/preview` | admin.marketing.whatsapp.campaigns.preview | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:60,1,whatsapp-campaigns-preview | Admin\WhatsAppCampaignsController@preview | WhatsAppCampaignAudience | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/templates` | admin.marketing.whatsapp.campaigns.templates.store | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:10,1,whatsapp-campaigns | Admin\WhatsAppCampaignsController@storeTemplate | WhatsAppCampaignTemplates | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/templates/sync` | admin.marketing.whatsapp.campaigns.templates.sync | web → auth → export.tenant → tenant → business → panel → ability → plan → throttle:10,1,whatsapp-campaigns | Admin\WhatsAppCampaignsController@syncTemplates | WhatsAppCampaignTemplates | كتابة | — |
| DELETE | `/admin/marketing/whatsapp/campaigns/templates/{template}` | admin.marketing.whatsapp.campaigns.templates.destroy | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppCampaignsController@destroyTemplate | WhatsAppCampaignTemplates | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/cancel` | admin.marketing.whatsapp.campaigns.cancel | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppCampaignsController@cancel | WhatsAppCampaigns | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/pause` | admin.marketing.whatsapp.campaigns.pause | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppCampaignsController@pause | WhatsAppCampaigns | كتابة | — |
| POST | `/admin/marketing/whatsapp/campaigns/{campaign}/resume` | admin.marketing.whatsapp.campaigns.resume | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\WhatsAppCampaignsController@resume | WhatsAppCampaigns | كتابة | — |

## محرّر الموقع (45)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/admin/store/preview` | admin.store.preview | web → auth → export.tenant → tenant → business → panel → ability → plan | Store\StorefrontController@preview | MarketingSettings، Store\StoreContent | قراءة | — |
| POST | `/admin/store/preview` | admin.store.preview | web → auth → export.tenant → tenant → business → panel → ability → plan | Store\StorefrontController@preview | MarketingSettings، Store\StoreContent | كتابة | — |
| GET | `/admin/website` | admin.website.index | web → auth → export.tenant → tenant → business → panel → ability → plan | Admin\Website\BuilderController@index | Permissions | قراءة | — |
| POST | `/admin/website` | admin.website.create | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\BuilderController@store | Activity، Website\Blueprints، Website\Builder، Website\Templates | كتابة | — |
| GET | `/admin/website/design` | admin.website.design | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DesignController@index | — | قراءة | — |
| PUT | `/admin/website/design` | admin.website.design.update | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DesignController@update | Website\Layout، Website\Templates، Website\Theme | كتابة | — |
| PUT | `/admin/website/design/layout` | admin.website.design.layout | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DesignController@structure | Website\Layout، Website\Templates | كتابة | — |
| PUT | `/admin/website/design/palette` | admin.website.design.palette | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DesignController@palette | Website\Theme | كتابة | — |
| GET | `/admin/website/domain` | admin.website.domain | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DomainController@index | Storefront، Website\Domains | قراءة | — |
| PUT | `/admin/website/domain` | admin.website.domain.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DomainController@save | Activity، Website\Domains | كتابة | — |
| POST | `/admin/website/domain/check` | admin.website.domain.check | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\DomainController@check | Website\Domains | كتابة | — |
| GET | `/admin/website/editor/{id?}` | admin.website.editor | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@show | Website\Layout، Website\Preview، Website\Sections، Website\Templates، Website\Theme | قراءة | — |
| POST | `/admin/website/editor/{id}/reorder` | admin.website.sections.reorder | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@reorderSections | — | كتابة | — |
| POST | `/admin/website/editor/{id}/sections` | admin.website.sections.add | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@addSection | Website\Blueprints، Website\MerchantData، Website\Sections | كتابة | — |
| GET | `/admin/website/legal` | admin.website.legal | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@index | Store\StoreLegal | قراءة | — |
| PUT | `/admin/website/legal/facts` | admin.website.legal.facts | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@saveFacts | MarketingSettings، Store\StoreLegal | كتابة | — |
| PUT | `/admin/website/legal/{kind}` | admin.website.legal.draft | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@saveDraft | Store\StoreLegal | كتابة | — |
| POST | `/admin/website/legal/{kind}/preview` | admin.website.legal.preview | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@preview | Store\StoreLegal | كتابة | — |
| POST | `/admin/website/legal/{kind}/publish` | admin.website.legal.publish | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@publish | Activity، Store\StoreLegal | كتابة | — |
| POST | `/admin/website/legal/{kind}/restore` | admin.website.legal.restore | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\LegalPagesController@restore | Activity، Store\StoreLegal | كتابة | — |
| POST | `/admin/website/maintenance` | admin.website.maintenance | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\BuilderController@maintenance | — | كتابة | — |
| POST | `/admin/website/media` | admin.website.media | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\MediaController@upload | Store\StoreImageUpload | كتابة | — |
| GET | `/admin/website/pages` | admin.website.pages | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\PageController@index | Store\StoreNav، Website\Blueprints | قراءة | — |
| POST | `/admin/website/pages` | admin.website.pages.store | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\PageController@store | Website\Blueprints، Website\Builder، Website\MerchantData | كتابة | — |
| POST | `/admin/website/pages/reorder` | admin.website.pages.reorder | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\PageController@reorder | Website\Builder | كتابة | — |
| DELETE | `/admin/website/pages/{id}` | admin.website.pages.destroy | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\PageController@destroy | Website\Builder | كتابة | — |
| PUT | `/admin/website/pages/{id}` | admin.website.pages.update | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\PageController@update | Website\Builder | كتابة | — |
| GET | `/admin/website/products` | admin.website.products | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@products | Website\Blueprints | قراءة | — |
| POST | `/admin/website/publish` | admin.website.publish | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\BuilderController@publish | Activity، Website\Publication، Website\Publisher | كتابة | — |
| DELETE | `/admin/website/sections/{id}` | admin.website.sections.destroy | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@destroySection | — | كتابة | — |
| PUT | `/admin/website/sections/{id}` | admin.website.sections.update | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@updateSection | Website\Content | كتابة | — |
| POST | `/admin/website/sections/{id}/duplicate` | admin.website.sections.duplicate | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@duplicateSection | Website\Sections | كتابة | — |
| POST | `/admin/website/sections/{id}/toggle` | admin.website.sections.toggle | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\EditorController@toggleSection | — | كتابة | — |
| GET | `/admin/website/seo` | admin.website.seo | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@seo | Website\Publication | قراءة | — |
| PUT | `/admin/website/seo` | admin.website.seo.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@saveSeo | MarketingSettings، Activity | كتابة | — |
| GET | `/admin/website/seo/store` | admin.website.seo.store | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@storeSeo | — | قراءة | — |
| PUT | `/admin/website/seo/store` | admin.website.seo.store.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@saveStoreSeo | — | كتابة | — |
| GET | `/admin/website/settings` | admin.website.site | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@general | Website\Readiness، Website\Templates | قراءة | — |
| PUT | `/admin/website/settings` | admin.website.settings.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@saveSite | Website\Blueprints | كتابة | — |
| GET | `/admin/website/shop` | admin.website.shop | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@store | MarketingSettings، Website\Blueprints، Website\Commerce، Website\Readiness | قراءة | — |
| PUT | `/admin/website/shop` | admin.website.shop.save | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\SettingsController@saveStore | MarketingSettings | كتابة | — |
| POST | `/admin/website/store/discard` | admin.website.store.discard | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\StorePublishController@discard | Activity، Store\StoreContent، Store\ThemePublisher | كتابة | — |
| POST | `/admin/website/store/publish` | admin.website.store.publish | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\StorePublishController@publish | Activity، Store\StoreContent، Store\ThemePublisher | كتابة | — |
| POST | `/admin/website/store/restore/{version}` | admin.website.store.restore | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\StorePublishController@restore | Activity، Store\ThemePublisher | كتابة | — |
| POST | `/admin/website/versions/{id}/restore` | admin.website.restore | web → auth → export.tenant → tenant → business → panel → ability → plan → may:website.configure | Admin\Website\BuilderController@restore | Activity، Website\Publisher | كتابة | — |

## العامّ (12)

| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |
|---|---|---|---|---|---|---|---|
| GET | `/app` | admin.dashboard.app | web → auth → export.tenant → tenant → business → plan | DashboardController@app | Demo، Permissions | قراءة | — |
| GET | `/s/{slug}` | store.show | web → App\Http\Middleware\StoreLivesOnItsSubdomain | Store\StorefrontController@show | Seo، Store\StoreLegal، Storefront، Website\Published | قراءة | — |
| POST | `/s/{slug}/checkout` | store.show.checkout | web → throttle:10,1 | Store\StorefrontController@place | — | مال | — |
| POST | `/s/{slug}/gift-card` | store.show.giftcard | web → throttle:20,1 | Store\StorefrontController@giftCard | — | مال | — |
| POST | `/s/{slug}/quote` | store.show.quote | web → throttle:60,1 | Store\StorefrontController@quote | — | كتابة | — |
| GET | `/s/{slug}/sitemap-{part}.xml` | store.show.sitemap.part | web → App\Http\Middleware\StoreLivesOnItsSubdomain | Store\SitemapController@part | — | قراءة | — |
| GET | `/s/{slug}/sitemap.xml` | store.show.sitemap | web → App\Http\Middleware\StoreLivesOnItsSubdomain | Store\SitemapController@show | — | قراءة | — |
| GET | `/s/{slug}/{path}` | store.show.page | web → App\Http\Middleware\StoreLivesOnItsSubdomain | Store\StorefrontController@show | Seo، Store\StoreLegal، Storefront، Website\Published | قراءة | — |
| GET | `/site/{host}` | site.published | web → throttle:120,1 | PublishedSiteController@__invoke | Website\Published | قراءة | — |
| GET | `/sitemap.xml` | sitemap.platform | web | Store\SitemapController@platform | Website\Sitemap | قراءة | — |
| GET | `/storefront/cart-bridge/{business}` | store.cart-bridge | web → throttle:60,1,cart-bridge | Store\StoreOldCartBridgeController@__invoke | Website\Domains | قراءة | — |
| POST | `/website/contact` | website.contact | web | WebsiteContactController@store | CrmWebsiteInquiries، WebsiteLeadWhatsAppAlert، WhatsAppPhone | كتابة | — |
