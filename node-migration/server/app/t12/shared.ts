/** T12 — ما تشترك فيه شاشات لوحة المنصّة: ثوابت Laravel المولَّدة، وخاصّيّة planFeatures لمن بلا متجر، وعملة العرض (Demo::displayCurrency حين bid()=0). */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pocRoot } from '../t4/env.js'
import { allowedBy } from '../t5/plan.js'
import { currencyOf } from '../t5/product_view.js'
import { buildQuery, clean, normalizeQs, parseQuery, type Ent } from './query.js'

export const C12 = JSON.parse(readFileSync(resolve(pocRoot, 't12/data/constants.json'), 'utf8')) as {
  crm: { stages: string[]; boardStages: string[]; sources: string[]; statuses: string[]; lostReasons: string[]; taskPriorities: string[]; taskStatuses: string[]; stageLabel: Record<string, string>; stageTone: Record<string, string>; sourceLabel: Record<string, string>; statusLabel: Record<string, string>; lostReasonLabel: Record<string, string>; taskPriorityLabel: Record<string, string>; taskStatusLabel: Record<string, string> }
  sectorIcons: string[]
  sectorSystems: Record<string, { name: string; name_en: string }>
  crmStages: Record<string, string>
  crmActive: string
  awaitingPayment: string
  panel: { inquiryShape: string; inquiryAuthor: string; unreadAfterKey: string; crmIn: string; docSigned: string; selfSignup: string; supportLive: string[] }
  planOptions: { key: string; label: string; hint: string }[]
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

/** Inertia\Response::getUrl: fullUrl() بالاستعلام المطبَّع (Request::normalizeQueryString) لا كما كُتب. أقواس غير متوازنة ⇒ false فيُردّ 501 */
export function pinNormalizedUrl(ctx: any): boolean {
  const raw: string = ctx.request.request.url ?? ''
  const qs = raw.includes('?') ? normalizeQs(raw.slice(raw.indexOf('?'))) : ''
  if (qs === null) return false
  const pathOnly = ctx.request.url(false)
  ctx.request.url = (withQs?: boolean) => (withQs && qs ? pathOnly + '?' + qs : pathOnly)
  return true
}

/** حقيبة $request->query() بعد TrimStrings/ConvertEmptyStringsToNull (null = أقواس غير متوازنة) */
export function queryBag(ctx: any): Ent[] | null {
  const raw: string = ctx.request.request.url ?? ''
  const l = parseQuery(raw.includes('?') ? raw.slice(raw.indexOf('?')) : '', true)
  return l === null ? null : clean(l)
}

/** LengthAwarePaginator + withQueryString: الروابط بحقيبة الاستعلام كلّها (بمصفوفاتها) ثمّ page في الآخر */
export function paginateBag(total: number, perPage: number, page: number, count: number, path: string, bag: Ent[]) {
  const lastPage = Math.max(Math.ceil(total / perPage), 1)
  const base = buildQuery(bag, null, ['page'])
  const url = (p: number) => path + '?' + (base ? base + '&' : '') + 'page=' + p
  const first = count > 0 ? (page - 1) * perPage + 1 : null
  return { current_page: page, last_page: lastPage, from: first, to: first === null ? null : first + count - 1, total, prev_page_url: page > 1 ? url(page - 1) : null, next_page_url: page < lastPage ? url(page + 1) : null }
}
