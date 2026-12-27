/**
 * C13 — أبوابُ واتساب وإنستقرام في صفحة إضافات الاشتراك، لمن باقتُه بلا صفحة «التطبيقات التكامليّة»: ‎AddonViews::whatsappLinks‎ (#510) و‎SubscriptionAddonController::instagramUrl‎ (#508).
 * الحكمُ من أصناف C16 المولَّدة نفسِها. وتُحمَّل لمن يلزمه ذلك وحده: من له التكاملاتُ لا تُسأل له.
 */
import { featureAllowed } from '../settings/business.js'
import * as P from '../settings/permissions.js'
import { db, laravelBase } from '../t4/env.js'
import { routeUrl } from '../settings/http.js'
import type { Web } from './web.js'

export async function addonDoors(
  w: Web
): Promise<{ whatsapp_links: { label: string; url: string }[]; instagramUrl: string | null }> {
  if (featureAllowed(w.shop, 'integrations') || !P.allows(w.user!, 'integrations'))
    return { whatsapp_links: [], instagramUrl: null }
  await import('../t11/gen/runtime/index.js') // أوّلًا: دائرةُ conf ← config المولَّد ← index
  await import('../t11/gen/generated/models.js')
  const [
    { withCtx },
    { Req },
    { classOf },
    { WhatsAppFeature },
    { WhatsAppBusinessApp },
    { InstagramLink },
  ] = await Promise.all([
    import('../t11/gen/runtime/ctx.js'),
    import('../t11/gen/runtime/request.js'),
    import('../t11/gen/runtime/eloquent.js'),
    import('../t11/gen/generated/classes/WhatsAppFeature.js'),
    import('../t11/gen/generated/classes/WhatsAppBusinessApp.js'),
    import('../t11/gen/generated/classes/InstagramLink.js'),
  ])
  const ctx = {
    db,
    locale: w.locale,
    user: null,
    request: new Req(),
    baseUrl: laravelBase,
    wrote: new Set<string>(),
    after: [],
    session: new Map(),
  }
  return withCtx(ctx, async () => {
    const business = await (classOf('App\\Models\\Business') as any).query().find(w.bid)
    const links = []
    if (await WhatsAppFeature.openedByAddon(business)) {
      if (await WhatsAppBusinessApp.visible(business))
        links.push({
          label: w.t('واتساب بزنس'),
          url: routeUrl('admin.integrations.whatsapp.business'),
        })
      if (await WhatsAppFeature.apiPurchased(business))
        links.push({ label: w.t('واتساب API'), url: routeUrl('admin.integrations.whatsapp') })
    }
    return {
      whatsapp_links: links,
      instagramUrl: (await InstagramLink.visible(business))
        ? routeUrl('admin.integrations.instagram')
        : null,
    }
  })
}
