/** T12 — ما تشترك فيه شاشات لوحة المنصّة: ثوابت Laravel المولَّدة، وخاصّيّة planFeatures لمن بلا متجر، وعملة العرض (Demo::displayCurrency حين bid()=0). */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'
import { allowedBy } from '../t5/plan.js'
import { currencyOf } from '../t5/product_view.js'
import { normalizeQueryString } from '../t5/php.js'

export const C12 = JSON.parse(readFileSync(resolve(pocRoot, 't12/data/constants.json'), 'utf8')) as {
  sectorIcons: string[]
  sectorSystems: Record<string, { name: string; name_en: string }>
  crmStages: Record<string, string>
  crmActive: string
}
const PLAN = JSON.parse(readFileSync(resolve(pocRoot, 't5/data/constants.json'), 'utf8')).PLAN as { KEYS: string[]; POS: string }

/** PlanFeatures::map($user->business = null): بلا باقة تُفتح كلّ قدرة عدا ميزات المؤسّسات، وpos مفتوحة */
export function featureMapNoBusiness(): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const k of PLAN.KEYS) out[k] = allowedBy(null, k)
  out[PLAN.POS] = true
  return out
}

/** Demo::displayCurrency لمستخدمٍ بلا متجر: Demo::bid() = 0 فلا صفّ عملة ولا إعدادات — العملة الأساسيّة الافتراضيّة (جلسة display_currency تُتجاهل لأنّه لا عملة بمعرّف 0) */
export const platformCurrency = async () => ({ ...(await currencyOf(0, {})), is_base: true })

/** Inertia\Response::getUrl: fullUrl() بالاستعلام المطبَّع (مفاتيح مرتّبة) لا كما كُتب. مفاتيح [] (مصفوفات parse_str) غير منقولة ⇒ null فيُردّ 501 */
export function pinNormalizedUrl(ctx: any): boolean {
  const raw = ctx.request.url(true)
  const qs = raw.includes('?') ? normalizeQueryString(raw.slice(raw.indexOf('?'))) : ''
  if (qs === null) return false
  const pathOnly = ctx.request.url(false)
  ctx.request.url = (withQs?: boolean) => (withQs && qs ? pathOnly + '?' + qs : pathOnly)
  return true
}
