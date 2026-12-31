/** صفحة الروابط — البابُ العامّ ‎/l/{handle}‎: بلا دخولٍ ولا جلسة. ما لا يُخدم 404 واحدة، ولا تقول لماذا */
import type { HttpContext } from '@adonisjs/core/http'
import { laravelErrorPage } from '../t12/error_page.js'
import { laravelBase } from '../t4/env.js'
import { blockReason } from '../t4/tenancy.js'
import { row, type Row } from '../website/base.js'
import { limitOf, tooMany } from '../website/throttle.js'
import { salvage, type Document } from './document.js'
import { onSale, pings, pressed, withPings } from './go.js'
import { bioOpen, bioOpenToAny } from './launch.js'
import { overLimit } from './limit.js'
import { isOwner } from './owner.js'
import { render } from './render.js'
import { view } from './view.js'
import { customer, press, ready, visit, type Who } from './visits.js'

export const urlOf = (handle: string) => `${laravelBase}/l/${handle}`
/** الرسمُ نفسُه لنسخةٍ منشورةٍ وللمسودة في معاينة المحرّر (الدفعة الثالثة): ‎draw(bid, handle, draft, { preview: true })‎ */
export async function draw(bid: number, handle: string, doc: Document, o: { preview: boolean; at?: Date; lang?: string; holes?: boolean; counted?: boolean }) {
  const v = await view(bid, doc, o.at, o.lang, o.holes)
  // مسارٌ بلا نطاق: سياسةُ المحتوى تقبل ‎ping‎ إلى الموقع الذي فُتحت منه الصفحةُ وحدَه
  if (o.counted) pings(v, new URL(urlOf(handle)).pathname)
  const drawn = render(v, { url: urlOf(handle), preview: o.preview })
  return { ...drawn, html: withPings(drawn.html), empty: v.empty }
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
async function page(name: string, lang: string): Promise<Page | null> {
  const found = await lookup(name)
  if (found === null) return null
  if (found.moved) return { handle: found.handle, moved: true }
  const counted = await ready()
  const { html, policy } = await draw(found.bid, found.handle, found.doc(), { preview: false, counted, lang })
  return { handle: found.handle, bid: found.bid, counted, html, policy }
}
/** ما ضُغط، من الصفحة المنشورة وحدها ولا رسمَ لها */
async function element(name: string, to: string, block: string, n: string): Promise<{ bid: number; key: string | null } | null> {
  const found = await lookup(name)
  if (!found) return null
  const doc = found.doc(), key = pressed(doc, to, block, n)
  return { bid: found.bid, key: key !== null && (await onSale(found.bid, doc, key)) ? key : null }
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
/** رسمٌ واحدٌ لمن طلبوا الشيءَ نفسَه معًا. ‎key‎ اسمُ الصفحة ولغتُها (من طلب الإنجليزيّةَ لا يأخذ العربيّة)، أو اسمُها وما ضُغط فيها (فيه ‎/‎ فلا يلتبس باسم) */
function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  const now = drawing.get(key)
  if (now) return now as Promise<T>
  const made = turn(work).finally(() => drawing.delete(key)); drawing.set(key, made); return made
}
/** ما يُخدم للزائر قبل أن يُنظر في ما طلب: المفتاحُ وحدُّ العنوان. ‎null‎ يُكمَل. ‎bucket‎ عدٌّ مستقلّ: ضغطاتُ عنوانٍ لا تأكل فتحاتِه */
function refused(ctx: HttpContext, max: number, minutes: number, bucket = ''): unknown {
  if (!bioOpenToAny()) return missing(ctx)
  // ‎ip()‎ من X-Forwarded-For حين يكون المتّصلُ nginx على الجهاز نفسِه وحدَه، وnginx يكتبها هو بعنوان من اتّصل به ويمحو ما أرسله الزائر
  const wait = overLimit(ctx.request.ip(), max, minutes, Date.now(), bucket)
  return wait === null ? null : tooMany(ctx, { limit: max, retryAfter: wait }, 'ar')
}
const missing = (ctx: HttpContext) => ctx.response.status(404).header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').send(laravelErrorPage(404))
const who = (ctx: HttpContext): Who => ({ ip: ctx.request.ip(), headers: ctx.request.headers() })
/** زبونٌ يُعدّ: لا روبوتٌ ولا معاينة، ولا صاحبُ المتجر نفسِه */
const counts = (ctx: HttpContext, bid: number) => customer(ctx.request.method(), who(ctx)) && !isOwner(ctx.request.header('cookie'), bid)
const PRESSES = 300

export default class PublicBio {
  async show(ctx: HttpContext) {
    const { request, response } = ctx
    const no = refused(ctx, ...limitOf('bio.show')!)
    if (no !== null) return no
    const asked = String(ctx.params.handle), name = asked.toLowerCase()
    // العنوانُ يُنسخ ويُكتب بحروفٍ كبيرة، والاسمُ القديمُ مطبوعٌ في مكانٍ ما: كلاهما يصل. مؤقّتًا، فقد يرجع التاجرُ إلى اسمه القديم
    const { lang } = request.qs(), tongue = lang === 'ar' || lang === 'en' ? lang : ''
    const found = await once(`${name} ${tongue}`, () => page(name, tongue))
    if (found === null) return missing(ctx)
    if ('moved' in found || found.handle !== asked) {
      const at = request.url(true).indexOf('?')
      return response.status(302).header('location', urlOf(found.handle) + (at < 0 ? '' : request.url(true).slice(at))).header('cache-control', 'no-cache, private').send('')
    }
    const { html, policy, bid, counted } = found
    if (counted && counts(ctx, bid)) visit(bid, who(ctx), request.qs(), new URL(laravelBase).hostname)
    return response.header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').header('content-security-policy', policy).send(html)
  }
  /**
   * ‎ping‎ المتصفّح حين يُضغط رابط: لا يغيّر إلّا عدّادًا، فلا رمزَ CSRF. ولا يُقرأ جسمُه ولا ‎Ping-To‎
   */
  async press(ctx: HttpContext) {
    const { request, response } = ctx
    const no = refused(ctx, PRESSES, 1, 'press:')
    if (no !== null) return no
    if (!/^text\/ping\b/i.test(request.header('content-type') ?? '')) return response.status(415).send('')
    const name = String(ctx.params.handle).toLowerCase(), to = String(ctx.params.to), block = String(ctx.params.block), n = String(ctx.params.n)
    const found = await once(`${name}/${to}/${block}/${n}`, () => element(name, to, block, n))
    if (found === null) return missing(ctx)
    if (found.key !== null && counts(ctx, found.bid)) press(found.bid, found.key, who(ctx))
    return response.status(204).header('cache-control', 'no-store').send('')
  }
}
