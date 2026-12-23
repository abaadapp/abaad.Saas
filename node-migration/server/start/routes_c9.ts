/** C9 — مساراتُ الموقع والتسويق وربطِ Google. الطريقةُ والمسارُ وقيودُه من المانيفست. يلزمه في start/routes.ts سطرُ الاستيراد (PROGRESS-C9 §8). */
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
}
// إغلاقُ GoogleBusinessController::middleware (منعُ جلسة الدعم): ينفّذه owned() في google_pages.ts
MIDDLEWARE_EQUIVALENT.Closure ??= 'guard'
registerFromManifest(ROUTES)

// جسمُ multipart يقرؤه محرّكُ التحقّق كما تقرؤه PHP (القائمةُ أنماطٌ حرفيّة)
const manual = config.get<string[]>('bodyparser.multipart.processManually')
for (const { pattern, method, name } of registeredFromManifest()) if (method !== 'GET' && name in ROUTES) manual.push(pattern)
