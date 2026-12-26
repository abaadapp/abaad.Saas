/**
 * C6 — فاتورةُ طلب واتساب الآليّ ظهرت على لوحة التجهيز: ‎WhatsAppOrders::prepared‎ من نقل C16 (يختم الطلبَ «مدفوعًا» ويجيب زبونَه).
 * يُنادى بعد أن يُثبَّت المالُ **ويُحرَّر اتّصالُ الطلب**: يأخذ اتّصالَه من المجمّع، وطلبٌ يمسك اتّصالًا وينتظر آخر يعلّق الخادم. ولا يرمي، كما في Laravel.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { db, laravelBase } from '../t4/env.js'

const waiting = new AsyncLocalStorage<Map<number, string>>()
async function prepared(invoiceId: number, locale: string): Promise<void> {
  // ما أُعيدت معاملتُه بعد أن طُلب له الجواب لم يظهر على اللوحة: لا يُختم مدفوعًا
  const { rows } = await db.query('select 1 from customer_invoice_preparations p join whatsapp_order_sessions w on w.customer_invoice_id = p.customer_invoice_id where p.customer_invoice_id = $1 and p.activated_at is not null limit 1', [invoiceId])
  if (!rows.length) return
  // سياقُ jobs.ts ‏(C16) نفسُه، وبلغة الطلب لا بلغة الأوامر: اسمُ المُجيب ورمزُ العملة يُكتبان بها
  await import('../t11/gen/jobs.js')
  const [{ withCtx }, { classOf }, { Req }, { stamp }] = await Promise.all([import('../t11/gen/runtime/ctx.js'), import('../t11/gen/runtime/eloquent.js'), import('../t11/gen/runtime/request.js'), import('../t11/gen/serve.js')])
  const wrote = new Set<string>()
  await withCtx({ db, locale, user: null, request: new Req(), baseUrl: laravelBase.replace(/\/+$/, ''), wrote, after: [], session: new Map() }, () => (classOf('App\\Support\\WhatsAppOrders') as any).prepared(invoiceId))
  await stamp(wrote, 0)
}
/** بابٌ يحجز اتّصالًا: ما طُلب داخله يُنفَّذ بعد أن يحرّره، ولو رمى بعد التثبيت */
export async function released<T>(work: () => Promise<T>): Promise<T> {
  if (waiting.getStore()) return work()
  const asked = new Map<number, string>()
  try {
    return await waiting.run(asked, work)
  } finally {
    for (const [id, locale] of asked) await prepared(id, locale).catch((e) => console.error('report()', e))
  }
}
export const whenReleased = async (invoiceId: number, locale: string): Promise<void> => {
  const asked = waiting.getStore()
  if (asked) asked.set(invoiceId, locale)
  else await prepared(invoiceId, locale)
}
