/** C9 — مساراتُ الموقع والتسويق وربطِ Google. الطريقةُ والمسارُ وقيودُه من المانيفست. يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C9 §8). */
import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'
import config from '@adonisjs/core/services/config'
import { MIDDLEWARE_EQUIVALENT, registeredFromManifest, registerFromManifest } from '../app/manifest/register.js'

const C = () => import('../app/website/controller.js')
const ROUTES: Parameters<typeof registerFromManifest>[0] = {
  'admin.marketing.index': [C, 'marketingIndex'],
  'admin.marketing.website': [C, 'marketingWebsite'],
  'admin.marketing.website.save': [C, 'websiteSave'],
  'admin.marketing.domain.path': [C, 'domainPath'],
  'admin.marketing.store.products': [C, 'publishProducts'],
  'admin.marketing.store.save': [C, 'storeSave'],
  'admin.website.store.publish': [C, 'storePublish'],
  'admin.website.store.discard': [C, 'storeDiscard'],
  'admin.website.store.restore': [C, 'storeRestore'],
  'admin.marketing.seo': [C, 'seo'],
  'admin.marketing.seo.save': [C, 'seoSave'],
  'admin.marketing.seo.refresh': [C, 'seoRefresh'],
  'admin.marketing.loyalty': [C, 'loyalty'],
  'admin.marketing.loyalty.save': [C, 'loyaltySave'],
  'admin.marketing.coupons': [C, 'coupons'],
  'admin.marketing.whatsapp.save': [C, 'whatsappSave'],

  'admin.website.index': [C, 'siteIndex'],
  'admin.website.create': [C, 'siteCreate'],
  'admin.website.publish': [C, 'sitePublish'],
  'admin.website.restore': [C, 'siteRestore'],
  'admin.website.maintenance': [C, 'siteMaintenance'],
  'admin.website.editor': [C, 'siteEditor'],
  'admin.website.products': [C, 'siteProducts'],
  'admin.website.sections.add': [C, 'sectionAdd'],
  'admin.website.sections.update': [C, 'sectionUpdate'],
  'admin.website.sections.toggle': [C, 'sectionToggle'],
  'admin.website.sections.duplicate': [C, 'sectionDuplicate'],
  'admin.website.sections.destroy': [C, 'sectionDestroy'],
  'admin.website.sections.reorder': [C, 'sectionsReorder'],
  'admin.website.pages': [C, 'pagesIndex'],
  'admin.website.pages.store': [C, 'pageStore'],
  'admin.website.pages.update': [C, 'pageUpdate'],
  'admin.website.pages.destroy': [C, 'pageDestroy'],
  'admin.website.pages.reorder': [C, 'pagesReorder'],
  'admin.website.design': [C, 'design'],
  'admin.website.design.update': [C, 'designUpdate'],
  'admin.website.design.palette': [C, 'designPalette'],
  'admin.website.design.layout': [C, 'designLayout'],
  'admin.website.domain': [C, 'domain'],
  'admin.website.domain.save': [C, 'domainSave'],
  'admin.website.domain.check': [C, 'domainCheck'],
  'admin.website.site': [C, 'general'],
  'admin.website.settings.save': [C, 'generalSave'],
  'admin.website.shop': [C, 'shop'],
  'admin.website.shop.save': [C, 'shopSave'],
  'admin.website.seo': [C, 'siteSeo'],
  'admin.website.seo.save': [C, 'siteSeoSave'],
  'admin.website.seo.store': [C, 'storeSeo'],
  'admin.website.seo.store.save': [C, 'storeSeoSave'],
  'admin.website.legal': [C, 'legal'],
  'admin.website.legal.facts': [C, 'legalFacts'],
  'admin.website.legal.draft': [C, 'legalDraft'],
  'admin.website.legal.publish': [C, 'legalPublish'],
  'admin.website.legal.restore': [C, 'legalRestore'],

  'admin.marketing.reviews': [C, 'reviews'],
  'admin.marketing.reviews.store': [C, 'reviewStore'],
  'admin.marketing.reviews.status': [C, 'reviewStatus'],
  'admin.marketing.reviews.reply': [C, 'reviewReply'],
  'admin.marketing.reviews.destroy': [C, 'reviewDestroy'],

  'admin.integrations.google': [C, 'maps'],
  'admin.integrations.google.save': [C, 'mapsSave'],
  'admin.integrations.google.enabled': [C, 'mapsEnabled'],
  'admin.integrations.google.key': [C, 'mapsKey'],
  'admin.integrations.google.key.test': [C, 'mapsKeyTest'],
  'admin.integrations.google.key.forget': [C, 'mapsKeyForget'],
  'admin.integrations.google.refresh': [C, 'mapsRefresh'],
  'admin.integrations.google.search': [C, 'mapsSearch'],
  'admin.integrations.google.branch.link': [C, 'mapsLink'],
  'admin.integrations.google.branch.unlink': [C, 'mapsUnlink'],
  'admin.integrations.google.branch.refresh': [C, 'mapsRefreshBranch'],

  'admin.integrations.googleBusiness': [C, 'gbp'],
  'admin.integrations.googleBusiness.connect': [C, 'gbpConnect'],
  'admin.integrations.googleBusiness.callback': [C, 'gbpCallback'],
  'admin.integrations.googleBusiness.disconnect': [C, 'gbpDisconnect'],
  'admin.integrations.googleBusiness.locations': [C, 'gbpLocations'],
  'admin.integrations.googleBusiness.branch.link': [C, 'gbpLink'],
  'admin.integrations.googleBusiness.branch.sync': [C, 'gbpSync'],
  'admin.integrations.googleBusiness.reply': [C, 'gbpReply'],
  'admin.integrations.googleBusiness.alerts': [C, 'gbpAlerts'],

  'admin.marketing.whatsapp': [C, 'whatsapp'],
  'admin.marketing.whatsapp.log': [C, 'whatsappLog'],
  'admin.marketing.whatsapp.campaigns': [C, 'campaigns'],
  'admin.marketing.whatsapp.campaigns.preview': [C, 'campaignPreview'],
  'admin.marketing.whatsapp.campaigns.store': [C, 'campaignStore'],
  'admin.marketing.whatsapp.campaigns.pause': [C, 'campaignPause'],
  'admin.marketing.whatsapp.campaigns.resume': [C, 'campaignResume'],
  'admin.marketing.whatsapp.campaigns.cancel': [C, 'campaignCancel'],
  'admin.marketing.whatsapp.campaigns.templates.store': [C, 'campaignTemplate'],
  'admin.marketing.whatsapp.campaigns.templates.sync': [C, 'campaignSync'],
  'admin.marketing.whatsapp.campaigns.templates.destroy': [C, 'campaignTemplateDrop'],
  'admin.marketing.whatsapp.campaigns.optouts.store': [C, 'campaignOptOut'],
  'admin.marketing.store.image': [C, 'storeImage'],
  'admin.website.media': [C, 'mediaUpload'],
  'admin.website.legal.preview': [C, 'legalPreview'],

  'store.show': [C, 'front'],
  'store.show.page': [C, 'front'],
  'store.show.quote': [C, 'front'],
  'store.show.checkout': [C, 'front'],
  'store.show.giftcard': [C, 'front'],
  'store.show.sitemap': [C, 'front'],
  'store.show.sitemap.part': [C, 'front'],
  'store.cart-bridge': [C, 'front'],
  'site.published': [C, 'front'],
  'sitemap.platform': [C, 'front'],
  'website.contact': [C, 'front'],
}
// إغلاقُ GoogleBusinessController::middleware (منعُ جلسة الدعم): ينفّذه owned() في google_pages.ts
MIDDLEWARE_EQUIVALENT.Closure ??= 'guard'
// ينفّذه front/door.ts › moved()
MIDDLEWARE_EQUIVALENT['App\\Http\\Middleware\\StoreLivesOnItsSubdomain'] ??= 'guard'
registerFromManifest(ROUTES)
// اسمٌ واحد لطريقتين في Laravel (Route::match)، وAdonis لا يقبل اسمًا مكرّرًا: الثانيةُ باسمها ولاحقة
registerFromManifest({ 'admin.store.preview': [C, 'storePreview'] }, { onlyMethods: ['GET'] })
router.post('/admin/store/preview', [C, 'storePreviewDraft']).as('admin.store.preview.draft')
// المتجرُ بنطاقه: وسيطُ خادمٍ يسبق جدول المسارات (front/door.ts)
server.use([() => import('../app/website/front/door.js')])

// CORS في Laravel لمسارٍ واحد (config/cors.php) ينفّذه front/door.ts؛ ووسيطُ Adonis العامّ كان يفتح كلَّ أصلٍ في التطوير ولا يأذن لأحدٍ في الإنتاج
config.set('cors.enabled', false)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP (القائمةُ أنماطٌ حرفيّة)
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest()) if (method !== 'GET' && name in ROUTES) manual.push(pattern)
