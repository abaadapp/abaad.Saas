/**
 * C16 — مهامُّ واتساب وإنستقرام، وبناءُ أرشيف المتجر، معالِجاتٍ لعامل C3 (`console/queue_worker.ts`): جسمُ ‎handle()‎ و‎failed()‎ مولَّدٌ من Laravel.
 * العاملُ عند Laravel طوال التحويل: هذه تُنقل وتُقارَن (c16/writes.mjs › job) ولا يناديها شيءٌ في التشغيل.
 */
import './runtime/index.js'
import './generated/models.js'
import { db, laravelBase, serverRead } from '../../t4/env.js'
import type { Handler } from '../../console/queue_worker.js'
import type { Parsed } from '../../console/laravel_queue.js'
import { unix } from '../../console/clock.js'
import { withCtx } from './runtime/ctx.js'
import { StdClass } from './runtime/core.js'
import { classOf } from './runtime/eloquent.js'
import { Req } from './runtime/request.js'
import { stamp } from './serve.js'

/** لغةُ العامل ‎config('app.locale')‎، ولا مستخدمَ ولا طلب */
async function run(name: string, job: Parsed, act: (j: any) => Promise<any>): Promise<any> {
  const C = classOf(name)
  const j = new C(...(C.own as string[]).map((k) => job.command.get(k)))
  await background(() => act(j))
  return j
}
/** سياقُ أمرٍ أو مهمّة: ما أُجّل إلى ما بعد التثبيت يُنفَّذ، ثمّ يُختم التغيّر */
/* اللغة كما في env() عند Laravel: بيئةُ العمليّة أوّلًا ثمّ ملفُّ ‎.env */
async function background<T>(act: () => Promise<T>): Promise<T> {
  const wrote = new Set<string>()
  const r = await withCtx({ db, locale: process.env.APP_LOCALE || serverRead('APP_LOCALE') || 'en', user: null, request: new Req(), console: true, baseUrl: laravelBase.replace(/\/+$/, ''), wrote, after: [], session: new Map() }, act)
  await stamp(wrote, 0)
  return r
}
/**
 * دالّةُ خدمةٍ مولَّدة (‎WhatsAppAutomation::handle‎ وأخواتُها) من خارج القسم. الوسائط: ‎{model, id[, columns]}‎ صفٌّ يُقرأ، و‎{changed: [طلب، من، إلى]}‎ حدثُ ‎OrderStatusChanged‎؛
 * ودالّةٌ تُنادى في السياق فتُعطي وسيطَها؛ و‎made‎ لدالّة كائنٍ لا صنف (المستمعُ ‎SendWhatsAppOnOrderStatus::handle‎).
 */
export const call = (cls: string, method: string, args: any[], made = false): Promise<any> => {
  const row = (model: string, id: any, columns?: string[]) => {
    const q = (classOf('App\\Models\\' + model) as any).query()
    return (columns ? q.select(...columns) : q).findOrFail(id)
  }
  const arg = async (a: any) => {
    if (typeof a === 'function') return a()
    if (a === null || typeof a !== 'object') return a
    if (a.model) return row(a.model, a.id, a.columns)
    if (a.changed) return StdClass.of({ order: await row('Order', a.changed[0]), from: a.changed[1], to: a.changed[2] })
    return a
  }
  return background(async () => {
    const C = classOf(cls) as any
    return (made ? new C() : C)[method](...(await Promise.all(args.map(arg))))
  })
}
/** ‎InteractsWithQueue::release‎: صفٌّ جديدٌ بالحمولة والمحاولات نفسِها ومهلته، والأوّلُ يحذفه العامل */
const handler = (name: string): Handler => ({
  async handle(x, job) {
    const row = (await db.query("select * from jobs where reserved_at is not null and payload like '%' || $1 || '%' limit 1", [job.uuid])).rows[0]
    const j = await run(name, job, (k) => { k.tried = Number(row?.attempts ?? 1); return k.handle() })
    if (j.released !== null && row) await x.q('insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) values ($1, $2, null, $3, $4, $5)', [row.queue, row.attempts, unix() + j.released, unix(), row.payload])
  },
  async failed(_x, job, e) { await run(name, job, async (k) => (typeof k.failed === 'function' ? k.failed(Object.assign(e, { getMessage: () => e.message })) : null)) },
})
export const HANDLERS: Record<string, Handler> = Object.fromEntries(['SendWhatsAppMessage', 'AnswerInstagramEvent', 'RequestWhatsAppCoexistenceSync', 'IssueWhatsAppOrderPayment', 'SendSignupQuoteWhatsApp', 'SendPlatformInvoiceWhatsApp', 'SendWebsiteLeadWhatsAppAlert', 'BuildBusinessArchive'].map((n) => ['App\\Jobs\\' + n, handler('App\\Jobs\\' + n)]))
