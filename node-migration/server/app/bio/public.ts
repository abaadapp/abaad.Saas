/** صفحة الروابط — البابُ العامّ ‎/l/{handle}‎: بلا دخولٍ ولا جلسة. ما لا يُخدم 404 واحدة، ولا تقول لماذا */
import type { HttpContext } from '@adonisjs/core/http'
import { laravelErrorPage } from '../t12/error_page.js'
import { laravelBase } from '../t4/env.js'
import { blockReason } from '../t4/tenancy.js'
import { row, type Row } from '../website/base.js'
import { limitOf, tooMany } from '../website/throttle.js'
import { salvage, type Document } from './document.js'
import { bioOpen, bioOpenToAny } from './launch.js'
import { overLimit } from './limit.js'
import { render } from './render.js'
import { view } from './view.js'

export const urlOf = (handle: string) => `${laravelBase}/l/${handle}`
/** الرسمُ نفسُه لنسخةٍ منشورةٍ وللمسودة في معاينة المحرّر (الدفعة الثالثة): ‎draw(bid, handle, draft, { preview: true })‎ */
export async function draw(bid: number, handle: string, doc: Document, o: { preview: boolean; at?: Date; lang?: string; holes?: boolean }) {
  const v = await view(bid, doc, o.at, o.lang, o.holes)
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

type Page = { handle: string; moved: true } | { handle: string; html: string; policy: string }
async function page(name: string, lang: string): Promise<Page | null> {
  const here = await published('p.handle = $1', name), found = here ?? (await published('p.business_id = (select business_id from bio_handles where handle = $1)', name))
  if (found === null || !(await serving(Number(found.business_id)))) return null
  if (here === null) return { handle: found.handle, moved: true }
  const { html, policy } = await draw(Number(found.business_id), found.handle, salvage(typeof found.payload === 'string' ? JSON.parse(found.payload) : found.payload), { preview: false, lang })
  return { handle: found.handle, html, policy }
}
/**
 * زبائنُ قصّةٍ واحدةٍ يصلون معًا، والصفحةُ لهم واحدة: من جاء وهي تُرسم ينتظرها ولا يطلب رسمًا آخر. ولا تُحفظ بعد أن تُرسل: سعرٌ يتبدّل يظهر في الفتحة التالية.
 * وصفحاتٌ كثيرةٌ معًا تُرسم اثنتان اثنتان: نقطةُ البيع على هذه العمليّة نفسِها وهي أولى
 */
const drawing = new Map<string, Promise<Page | null>>(), waiting: (() => void)[] = []
let busy = 0
async function turn(name: string, lang: string): Promise<Page | null> {
  if (busy >= 2) await new Promise<void>((go) => waiting.push(go)); else busy++
  try { return await page(name, lang) } finally { const next = waiting.shift(); if (next) next(); else busy-- }
}
/** الرسمُ المشتركُ لاسمٍ ولغة: من طلب الإنجليزيّةَ لا يأخذ العربيّة */
const once = (name: string, lang: string): Promise<Page | null> => {
  const key = `${name} ${lang}`, now = drawing.get(key)
  if (now) return now
  const made = turn(name, lang).finally(() => drawing.delete(key)); drawing.set(key, made); return made
}

export default class PublicBio {
  async show(ctx: HttpContext) {
    const { request, response } = ctx, [max, minutes] = limitOf('bio.show')!
    const missing = () => response.status(404).header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').send(laravelErrorPage(404))
    if (!bioOpenToAny()) return missing()
    // ‎ip()‎ من X-Forwarded-For حين يكون المتّصلُ nginx على الجهاز نفسِه وحدَه، وnginx يكتبها هو بعنوان من اتّصل به ويمحو ما أرسله الزائر
    const wait = overLimit(request.ip(), max, minutes)
    if (wait !== null) return tooMany(ctx, { limit: max, retryAfter: wait }, 'ar')
    const asked = String(ctx.params.handle), name = asked.toLowerCase()
    // العنوانُ يُنسخ ويُكتب بحروفٍ كبيرة، والاسمُ القديمُ مطبوعٌ في مكانٍ ما: كلاهما يصل. مؤقّتًا، فقد يرجع التاجرُ إلى اسمه القديم
    const { lang } = request.qs()
    const page = await once(name, lang === 'ar' || lang === 'en' ? lang : '')
    if (page === null) return missing()
    if ('moved' in page || page.handle !== asked) {
      const at = request.url(true).indexOf('?')
      return response.status(302).header('location', urlOf(page.handle) + (at < 0 ? '' : request.url(true).slice(at))).header('cache-control', 'no-cache, private').send('')
    }
    const { html, policy } = page
    return response.header('content-type', 'text/html; charset=utf-8').header('cache-control', 'no-cache, private').header('content-security-policy', policy).send(html)
  }
}
