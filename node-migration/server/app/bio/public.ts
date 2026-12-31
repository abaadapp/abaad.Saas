/** صفحة الروابط — البابُ العامّ ‎/l/{handle}‎: بلا دخولٍ ولا جلسة. ما لا يُخدم 404 واحدة، ولا تقول لماذا */
import type { HttpContext } from '@adonisjs/core/http'
import { laravelErrorPage } from '../t12/error_page.js'
import { laravelBase } from '../t4/env.js'
import { blockReason } from '../t4/tenancy.js'
import { row, type Row } from '../website/base.js'
import { limitOf, tooMany } from '../website/throttle.js'
import { salvage, type Document } from './document.js'
import { targets, wrap, HEAD } from './go.js'
import { bioOpen, bioOpenToAny } from './launch.js'
import { overLimit } from './limit.js'
import { render } from './render.js'
import { view } from './view.js'
import { customer, press, ready, visit, type Who } from './visits.js'

export const urlOf = (handle: string) => `${laravelBase}/l/${handle}`
/** الرسمُ نفسُه لنسخةٍ منشورةٍ وللمسودة في معاينة المحرّر (الدفعة الثالثة): ‎draw(bid, handle, draft, { preview: true })‎ */
export async function draw(bid: number, handle: string, doc: Document, o: { preview: boolean; at?: Date; counted?: boolean }) {
  const v = await view(bid, doc, o.at)
  if (o.counted) wrap(v, urlOf(handle))
  return { ...render(v, { url: urlOf(handle), preview: o.preview }), empty: v.empty }
}
/** أيُخدَم هذا المتجر؟ مُطلَقٌ له، ونشطٌ، واشتراكُه غيرُ مقفل. ولا يُسأل عن باقته: الصفحةُ لكلّ الباقات */
async function serving(bid: number): Promise<boolean> {
  if (!bioOpen(bid)) return false
  const b = await row('select * from businesses where id = $1', [bid])
  return b !== null && b.status === 'نشط' && (await blockReason({ role: 'admin', status: 'نشط', deleted_at: null, business: b } as any)) === null
}
const published = (where: string, name: string): Promise<Row | null> =>
  row(`select p.business_id, p.handle, v.payload from bio_pages p join bio_versions v on v.id = p.published_version_id and v.bio_page_id = p.id and v.business_id = p.business_id where ${where} and not p.paused`, [name])

type Page = { handle: string; moved: true } | { handle: string; bid: number; counted: boolean; html: string; policy: string }
/** المنشورةُ باسمها أو باسمٍ قديمٍ لها، إن كان متجرُها يُخدم */
async function lookup(name: string) {
  const here = await published('p.handle = $1', name), found = here ?? (await published('p.business_id = (select business_id from bio_handles where handle = $1)', name))
  if (found === null || !(await serving(Number(found.business_id)))) return null
  return { moved: here === null, bid: Number(found.business_id), handle: String(found.handle), doc: () => salvage(typeof found.payload === 'string' ? JSON.parse(found.payload) : found.payload) }
}
async function page(name: string): Promise<Page | null> {
  const found = await lookup(name)
  if (found === null) return null
  if (found.moved) return { handle: found.handle, moved: true }
  const counted = await ready()
  const { html, policy } = await draw(found.bid, found.handle, found.doc(), { preview: false, counted })
  return { handle: found.handle, bid: found.bid, counted, html, policy }
}
/**
 * وجهةُ ما ضُغط، من الصفحة المنشورة وحدها: يُرسم منها العنصرُ المضغوطُ (وأزرارُ الواتساب لأنّ رقمَ الطلب منها) بالرسم نفسِه. وما لم يعد فيها —
 * نُشرت من جديد، أو انتهى عرضُه، أو نفد منتجُه — يعود بالزبون إلى الصفحة
 */
async function destination(name: string, to: string, block: string, n: string): Promise<{ bid: number; handle: string; url: string | null; key: string } | null> {
  const found = await lookup(name)
  if (found === null) return null
  const doc = found.doc(), only = doc.blocks.filter((b) => b.id === block || b.type === 'whatsapp' || (block === HEAD && b.type === 'map'))
  for (const b of only) if (b.type === 'products') b.data.ids = (b.data.ids as number[]).filter((id) => String(id) === n)
  const t = targets(await view(found.bid, { ...doc, blocks: only })).find((x) => x.to === to && x.block === block && x.n === n)
  return { bid: found.bid, handle: found.handle, url: t?.url ?? null, key: t?.key ?? '' }
}
/**
 * زبائنُ قصّةٍ واحدةٍ يصلون معًا، والصفحةُ لهم واحدة: من جاء وهي تُرسم ينتظرها ولا يطلب رسمًا آخر. ولا تُحفظ بعد أن تُرسل: سعرٌ يتبدّل يظهر في الفتحة التالية.
 * وصفحاتٌ كثيرةٌ معًا تُرسم اثنتان اثنتان: نقطةُ البيع على هذه العمليّة نفسِها وهي أولى
 */
const drawing = new Map<string, Promise<unknown>>(), waiting: (() => void)[] = []
let busy = 0
async function turn<T>(work: () => Promise<T>): Promise<T> {
  if (busy >= 2) await new Promise<void>((go) => waiting.push(go)); else busy++
  try { return await work() } finally { const next = waiting.shift(); if (next) next(); else busy-- }
}
/** ‎key‎ اسمُ الصفحة، أو اسمُها وما ضُغط فيها (فيه ‎/‎ فلا يلتبس باسم) */
function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  const now = drawing.get(key)
  if (now) return now as Promise<T>
  const made = turn(work).finally(() => drawing.delete(key)); drawing.set(key, made); return made
}
/** ما يُخدم للزائر قبل أن يُنظر في ما طلب: المفتاحُ وحدُّ العنوان. ‎null‎ يُكمَل */
function refused(ctx: HttpContext): unknown {
  const [max, minutes] = limitOf('bio.show')!
  if (!bioOpenToAny()) return missing(ctx)
  // ‎ip()‎ من X-Forwarded-For حين يكون المتّصلُ nginx على الجهاز نفسِه وحدَه، وnginx يكتبها هو بعنوان من اتّصل به ويمحو ما أرسله الزائر
  const wait = overLimit(ctx.request.ip(), max, minutes)
  return wait === null ? null : tooMany(ctx, { limit: max, retryAfter: wait }, 'ar')
}
const missing = (ctx: HttpContext) => ctx.response.status(404).header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').send(laravelErrorPage(404))
const who = (ctx: HttpContext): Who => ({ ip: ctx.request.ip(), headers: ctx.request.headers() })

export default class PublicBio {
  async show(ctx: HttpContext) {
    const { request, response } = ctx
    const no = refused(ctx)
    if (no !== null) return no
    const asked = String(ctx.params.handle), name = asked.toLowerCase()
    // العنوانُ يُنسخ ويُكتب بحروفٍ كبيرة، والاسمُ القديمُ مطبوعٌ في مكانٍ ما: كلاهما يصل. مؤقّتًا، فقد يرجع التاجرُ إلى اسمه القديم
    const found = await once(name, () => page(name))
    if (found === null) return missing(ctx)
    if ('moved' in found || found.handle !== asked) {
      const at = request.url(true).indexOf('?')
      return response.status(302).header('location', urlOf(found.handle) + (at < 0 ? '' : request.url(true).slice(at))).header('cache-control', 'no-cache, private').send('')
    }
    const { html, policy, bid, counted } = found
    if (counted && customer(request.method(), who(ctx))) visit(bid, who(ctx), request.qs(), new URL(laravelBase).hostname)
    return response.header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').header('content-security-policy', policy).send(html)
  }
  /** رابطٌ ضُغط في الصفحة: يُعدّ ويُحوَّل. لا عنوانَ من الطلب */
  async go(ctx: HttpContext) {
    const { request, response } = ctx
    const no = refused(ctx)
    if (no !== null) return no
    const name = String(ctx.params.handle).toLowerCase(), to = String(ctx.params.to), block = String(ctx.params.block), n = String(ctx.params.n)
    const found = await once(`${name}/${to}/${block}/${n}`, () => destination(name, to, block, n))
    if (found === null) return missing(ctx)
    if (found.url !== null && customer(request.method(), who(ctx))) press(found.bid, found.key, who(ctx))
    return response.status(302).header('location', found.url === null ? urlOf(found.handle) : new URL(found.url).href).header('cache-control', 'no-cache, private').header('x-robots-tag', 'noindex, nofollow').send('')
  }
}
