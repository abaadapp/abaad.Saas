/** C9 — المتحكّمُ الذي تُسجَّل به المسارات (start/routes_c9.ts): كلُّ فعلٍ دالّةٌ في وحدته خلف سلسلة التاجر وميزةِ الباقة */
import type { HttpContext } from '@adonisjs/core/http'
import { merchant, routeUrl, type Handler } from '../settings/http.js'
import { expectsJson } from '../core/validation/http.js'
import { Abort as Refused } from '../reports/php.js'
import { phpJson } from '../t5/php.js'
import { planned } from './base.js'
import { e as html } from './html.js'
import * as google from './google_pages.js'
import * as marketing from './marketing.js'
import * as reviews from './reviews.js'
import './merchant_data.js'
import * as site from './site_pages.js'
import * as image from './store_image.js'
import * as store from './store_save.js'
import { throttled } from './throttle.js'
import { generated, Sent } from './front/admin.js'
import { door } from './front/door.js'

/** رابطُ فترةٍ غير صالح (422 من ReportingPeriod): رسالةٌ لعميل JSON، وصفحةٌ لغيره */
function refused(ctx: HttpContext, e: unknown) {
  if (e instanceof Sent) return
  if (!(e instanceof Refused)) throw e
  const json = expectsJson((n) => ctx.request.header(n)), text = `<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex,nofollow"><title>${html(e.message)}</title></head><body><h1>${e.status}</h1><p>${html(e.message)}</p></body></html>`
  return ctx.response.status(e.status).header('content-type', json ? 'application/json' : 'text/html; charset=utf-8').send(json ? phpJson({ message: e.message }) : text)
}
const behind = (handler: Handler) => (ctx: HttpContext) => throttled(ctx, () => merchant(ctx, planned(handler)).catch((e) => refused(ctx, e)))
/** شاشاتُ الموقع: قد يُقطع المعالجُ بتحويل، و‎back(303)‎ على POST */
const website = (handler: Handler) => async (ctx: HttpContext) => {
  const out = await behind(site.screen(handler))(ctx)
  if ((ctx as any)[site.SEE_OTHER] && ctx.response.getStatus() === 302) ctx.response.status(303)
  return out
}
const to = (name: string) => behind(async () => ({ to: routeUrl(name) }))
const campaign = (method: string, ...params: string[]) => behind(generated('App\\Http\\Controllers\\Admin\\WhatsAppCampaignsController', method, params))

export default class WebsiteController {
  marketingIndex = to('admin.marketing.loyalty')
  marketingWebsite = behind(async () => ({ to: `${routeUrl('admin.settings.index')}?section=website` }))
  websiteSave = behind(marketing.saveWebsite)
  domainPath = behind(marketing.saveDomainPath)
  publishProducts = behind(marketing.publishProducts)
  seo = behind(marketing.seoPage)
  seoSave = behind(marketing.saveSeo)
  seoRefresh = behind(marketing.refreshSeo)
  loyalty = behind(marketing.loyalty)
  loyaltySave = behind(marketing.saveLoyalty)
  coupons = behind(marketing.coupons)
  whatsappSave = behind(marketing.saveWhatsapp)

  storeSave = behind(store.saveStore)
  storePublish = behind(store.publish)
  storeDiscard = behind(store.discard)
  storeRestore = behind(store.restore)

  mediaUpload = website(image.media)
  storeImage = behind(image.storeImage)
  siteIndex = website(site.index)
  siteCreate = website(site.create)
  sitePublish = website(site.publish)
  siteRestore = website(site.restore)
  siteMaintenance = website(site.maintenance)
  siteEditor = website(site.editor)
  siteProducts = website(site.products)
  sectionAdd = website(site.addSection)
  sectionUpdate = website(site.updateSection)
  sectionToggle = website(site.toggleSection)
  sectionDuplicate = website(site.duplicateSection)
  sectionDestroy = website(site.destroySection)
  sectionsReorder = website(site.reorderSections)
  pagesIndex = website(site.pages)
  pageStore = website(site.storePage)
  pageUpdate = website(site.updatePage)
  pageDestroy = website(site.destroyPage)
  pagesReorder = website(site.reorderPages)
  design = website(site.design)
  designUpdate = website(site.updateDesign)
  designPalette = website(site.palette)
  designLayout = website(site.structure)
  domain = website(site.domain)
  domainSave = website(site.saveDomain)
  domainCheck = website(site.checkDomain)
  general = website(site.general)
  generalSave = website(site.saveSite)
  shop = website(site.shop)
  shopSave = website(site.saveShop)
  siteSeo = website(site.seoPage)
  siteSeoSave = website(site.saveSeoPage)
  storeSeo = website(site.storeSeoPage)
  storeSeoSave = website(site.saveStoreSeo)
  legal = website(site.legalPage)
  legalFacts = website(site.saveFacts)
  legalDraft = website(site.legalDraft)
  legalPublish = website(site.legalPublish)
  legalRestore = website(site.legalRestore)

  reviews = behind(reviews.index)
  reviewStore = behind(reviews.store)
  reviewStatus = behind(reviews.status)
  reviewReply = behind(reviews.reply)
  reviewDestroy = behind(reviews.destroy)

  maps = behind(google.maps)
  mapsSave = behind(google.saveMaps)
  mapsEnabled = behind(google.setEnabled)
  mapsKey = behind(google.saveKey)
  mapsKeyTest = behind(google.testKey)
  mapsKeyForget = behind(google.forgetKey)
  mapsRefresh = behind(google.refresh)
  mapsSearch = behind(google.searchPlaces)
  mapsLink = behind(google.linkBranch)
  mapsUnlink = behind(google.unlinkBranch)
  mapsRefreshBranch = behind(google.refreshBranch)

  gbp = behind(google.business)
  gbpConnect = behind(google.connect)
  gbpCallback = behind(google.callback)
  gbpDisconnect = behind(google.disconnect)
  gbpLocations = behind(google.locations)
  gbpLink = behind(google.linkLocation)
  gbpSync = behind(google.syncBranch)
  gbpReply = behind(google.reply)
  gbpAlerts = behind(google.alerts)

  /** متحكّماتٌ مولَّدة خلف سلسلة التاجر */
  whatsapp = behind(generated('App\\Http\\Controllers\\Admin\\Marketing\\MarketingController', 'whatsapp'))
  whatsappLog = behind(generated('App\\Http\\Controllers\\Admin\\WhatsAppController', 'log'))
  campaigns = campaign('index')
  campaignPreview = campaign('preview')
  campaignStore = campaign('store')
  campaignPause = campaign('pause', 'campaign')
  campaignResume = campaign('resume', 'campaign')
  campaignCancel = campaign('cancel', 'campaign')
  campaignTemplate = campaign('storeTemplate')
  campaignSync = campaign('syncTemplates')
  campaignTemplateDrop = campaign('destroyTemplate', 'template')
  campaignOptOut = campaign('optOut')
  storePreview = behind(generated('App\\Http\\Controllers\\Store\\StorefrontController', 'preview'))
  storePreviewDraft = (ctx: HttpContext) => {
    ctx.route = { ...ctx.route!, name: 'admin.store.preview' }
    return this.storePreview(ctx)
  }
  legalPreview = behind(generated('App\\Http\\Controllers\\Admin\\Website\\LegalPagesController', 'preview', ['kind']))

  /** أبوابُ الزبون: متحكّماتُ الواجهة العامّة المولَّدة */
  front = door
}
