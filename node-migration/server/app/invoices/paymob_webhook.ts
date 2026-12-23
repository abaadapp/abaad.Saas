/**
 * C6 — إشعارُ Paymob: ‎Store\PaymobController::callback‎ لروابط الدفع (‎PaymentLinks::callback/settle‎ و‎PaymobRefunds::record‎).
 * الإشعارُ مرّتين أو اثنان معًا يُسجَّلان تحصيلًا واحدًا: قفلُ صفّ الرابط، ثمّ الفهرسُ الفريدُ على رقم العمليّة.
 * لا اتّصالَ يخرج من هنا. وإشعارُ دفع طلبِ متجرٍ إلكترونيّ (StorePaymentIntent) في store_intents.ts.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { createDecipheriv, createHmac } from 'node:crypto'
import { expectsJson, LaravelRequest } from '../core/validation/index.js'
import { toJs } from '../core/validation/php.js'
import { day, now, parse, stamp } from '../console/clock.js'
import { award } from '../console/support/loyalty.js'
import { strLimit } from '../console/support/str.js'
import { logActivity } from '../settings/activity.js'
import { amount3 } from '../t3/money.js'
import { phpJson } from '../t5/php.js'
import { NotPorted } from '../t3/sale.js'
import { appKey, db, laravelBase } from '../t4/env.js'
import { assertNoBoutique } from './boutique.js'
import { outstanding, SUMS } from './figures.js'
import { Books, num, Refused, round3, roundTo, type Api, type Row } from './kit.js'
import { ClosedPeriod, post } from './ledger.js'
import { incomeRow, MODEL, receiptNumber, SOURCE } from './payments.js'
import { flag, get, text, verified, type Obj } from './paymob_notice.js'
import { afterLinkPaid, assertPortable } from './preparation.js'
import { paidLink } from './render/announce.js'
import { storeNotice } from './store_intents.js'

const THREE = ['OMR', 'KWD', 'BHD', 'JOD', 'TND', 'LYD', 'IQD'], ZERO = ['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'XAF', 'XOF']
const decimals = (c: string) => (THREE.includes(c.trim().toUpperCase()) ? 3 : ZERO.includes(c.trim().toUpperCase()) ? 0 : 2)
export const toMinor = (v: number, c: string): number => Math.round(roundTo(v, decimals(c)) * 10 ** decimals(c))
const fromMinor = (v: number, c: string): number => roundTo(v / 10 ** decimals(c), decimals(c))

/** عمودٌ ‎encrypted‎: ‎Crypt::decryptString‎ */
export function decrypt(raw: string | null): string {
  if (!raw) return ''
  const p = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
  if (createHmac('sha256', appKey).update(p.iv + p.value).digest('hex') !== p.mac) throw new Error('The MAC is invalid.')
  const d = createDecipheriv('aes-256-cbc', appKey, Buffer.from(p.iv, 'base64'))
  return Buffer.concat([d.update(Buffer.from(p.value, 'base64')), d.final()]).toString('utf8')
}
const metaOf = (l: Row): Row => (l.meta === null ? {} : typeof l.meta === 'string' ? JSON.parse(l.meta) : l.meta)
const CASTS = { meta: 'json', paid_at: 'datetime' } as const
const LINK = 'customer_payment_link'
const note = ({ x }: Api, l: Row, why: string) => x.update('customer_payment_links', l, { error: strLimit(why, 500) }, CASTS)

/** ‎settle‎ — الرابطُ يصير تحصيلًا وقيدًا، مرّةً واحدة */
async function settle(a: Api, linkId: number, transaction: string): Promise<void> {
  const { x, bid } = a
  try {
    await x.tx(async () => {
      const l = (await x.one('select * from customer_payment_links where id = $1 for update', [linkId]))!
      const log = (what: string, said: string) => a.log(what, said, l.id, LINK)
      if (l.provider_transaction_id === transaction) return
      if (l.provider_transaction_id !== null) {
        const meta = metaOf(l)
        await x.update('customer_payment_links', l, { meta: phpJson({ ...meta, extra_transactions: [...new Set([...(meta.extra_transactions ?? []), transaction])] }) }, CASTS)
        return log('warning', `دفعةٌ ثانيةٌ عبر Paymob على رابطٍ مدفوع (${transaction}) — تحتاج مراجعة`)
      }
      const amount = round3(num(l.amount)), paid = { status: 'paid', paid_at: stamp(), provider_transaction_id: transaction, error: null }
      if (!l.is_live) {
        await x.update('customer_payment_links', l, paid, CASTS)
        return log('created', `دُفع رابط دفعٍ تجريبيّ عبر Paymob بمبلغ ${amount3(amount)} ${l.currency} — دفعة تجربة: لا تحصيل ولا قيد`)
      }
      if (l.customer_invoice_id !== null) {
        await assertNoBoutique(x, [l.customer_invoice_id])
        await assertPortable(x, bid, [l.customer_invoice_id])
      }
      const { payment, excess } = await collect(a, l, amount, transaction)
      const meta: Row | null = l.customer_invoice_id === null ? (l.meta === null ? null : metaOf(l)) : { loyalty: 'pending', ...metaOf(l) }
      await x.update('customer_payment_links', l, { ...paid, customer_payment_id: payment.id, meta: excess > 0.0005 ? phpJson({ ...meta, excess }) : meta && phpJson(meta) }, CASTS)
      if (excess > 0.0005) await log('warning', `دفعة Paymob على الرابط ${l.reference} زادت على باقي الفاتورة بـ${amount3(excess)} — بقيت رصيدًا للعميل في التحصيل ${payment.number} وتحتاج مراجعة`)
      await log('created', `دُفع رابط الدفع عبر Paymob بمبلغ ${amount3(amount)} ${l.currency} — التحصيل ${payment.number}`)
      // «سُدّدت فاتورتك»: صفُّها ومهمّتُها في المعاملة نفسِها
      if (l.customer_invoice_id !== null) await paidLink(a, l.id)
    })
  } catch (e: any) {
    // رقمُ العمليّة سُجّل على رابطٍ من قبل
    if (e?.code !== '23505' || !(await x.one('select 1 from customer_payment_links where provider_transaction_id = $1', [transaction]))) throw e
  }
}
/** ‎CustomerPayments::record‎ بوسيلة Paymob: يُخصَّص للفاتورة ما بقي عليها، والزائدُ رصيدٌ للعميل */
async function collect(a: Api, l: Row, amount: number, transaction: string): Promise<{ payment: Row; excess: number }> {
  const { x, bid } = a
  const customer = (await x.one('select * from customers where business_id = $1 and id = $2', [bid, l.customer_id]))!
  const payment = await x.insert('customer_payments', {
    business_id: bid, customer_id: customer.id, number: await receiptNumber(a), amount, method: 'Paymob', bank_account_id: null, occurred_at: day(now()), external_reference: strLimit(transaction, 80, ''),
    notes: strLimit(`${x.__('رابط دفع')} ${l.reference}`, 500, ''), created_by: null,
  })
  let left = amount
  if (l.customer_invoice_id !== null) {
    await x.q('select id from customer_invoices where business_id = $1 and id = $2 for update', [bid, l.customer_invoice_id])
    const i = await x.one(`select i.*, ${SUMS} from customer_invoices i where i.business_id = $1 and i.id = $2`, [bid, l.customer_invoice_id])
    if (i) {
      if (i.customer_id !== customer.id) throw new Refused(x.__('الفاتورة :n ليست على هذا العميل.', { n: i.number }))
      const share = round3(Math.min(amount, outstanding(i)))
      if (share > 0) await x.insert('customer_payment_allocations', { customer_payment_id: payment.id, customer_invoice_id: i.id, amount: share })
      left = round3(amount - share)
    }
  }
  const entry = await post(x, {
    bid, description: x.__('تحصيل ') + payment.number, lines: [{ account: 'paymob_clearing', debit: amount }, { account: 'receivable', credit: amount }], date: parse(payment.occurred_at), source: SOURCE, userId: null,
    from: { type: MODEL, id: payment.id, business_id: bid },
  })
  await incomeRow(a, payment, entry.id)
  await a.log('created', `سجّل تحصيلًا ${payment.number} من ${customer.name} بمبلغ ${amount}`, payment.id, 'customer_payment')
  return { payment, excess: l.customer_invoice_id === null ? 0 : left }
}
/** ‎PaymobRefunds::record‎ — ردٌّ من دفعة رابطٍ مدفوع: يُكتب على الرابط مرّةً لكلّ عمليّة، والتحصيلُ باقٍ حتّى يُسوّى بيده */
async function refunded(a: Api, linkId: number, o: Obj): Promise<void> {
  const { x } = a
  const id = text(o, 'id'), cents = Math.trunc(num(get(o, 'amount_cents')))
  if (!flag(o, 'success') || flag(o, 'pending') || id === '' || cents <= 0) return
  await x.tx(async () => {
    const l = (await x.one('select * from customer_payment_links where id = $1 for update', [linkId]))!
    const currency = text(o, 'currency').toUpperCase(), meta = metaOf(l), before = meta.provider_refunds ?? {}
    if ((currency !== '' && currency !== l.currency.toUpperCase()) || Object.hasOwn(before, id)) return
    await x.update('customer_payment_links', l, { meta: phpJson({ ...meta, provider_refunds: { ...before, [id]: cents } }) }, CASTS)
    await a.log('warning', `أبلغت Paymob بردّ ${amount3(fromMinor(cents, l.currency))} ${l.currency} من دفعة رابطٍ مدفوع — التحصيل باقٍ حتّى يُسوّى بيده`, l.id, LINK)
  })
}

async function linkCallback(a: Api, l: Row, o: Obj, hmac: unknown): Promise<void> {
  const { x, bid } = a
  const gateway = await x.one("select hmac_secret from payment_gateways where business_id = $1 and provider = 'paymob' limit 1", [bid])
  if (!gateway || !verified(o, hmac, decrypt(gateway.hmac_secret))) {
    if (l.status === 'pending') await note(a, l, 'وصل إشعارُ دفعٍ بتوقيعٍ لا يطابق HMAC المحفوظ — راجع HMAC في إعدادات Paymob.')
    return
  }
  const paid = l.status === 'paid', id = text(o, 'id')
  if (paid && flag(o, 'has_parent_transaction') && !flag(o, 'is_capture') && id !== l.provider_transaction_id) return refunded(a, l.id, o)
  const voided = flag(o, 'is_voided'), back = flag(o, 'is_refunded')
  if (!flag(o, 'success') || flag(o, 'pending') || voided || back) {
    if (flag(o, 'pending') && flag(o, 'success')) return
    if (paid && (back || voided)) {
      await x.update('customer_payment_links', l, { meta: phpJson({ ...metaOf(l), provider_refund: back ? 'refunded' : 'voided' }) }, CASTS)
      return a.log('warning', 'أبلغت Paymob باسترجاع دفعة رابط مدفوع — التحصيل باقٍ حتّى يُعكس بيده', l.id, LINK)
    }
    await note(a, l, voided ? 'أُلغيت الدفعةُ قبل تسويتها' : back ? 'استُرجعت الدفعة' : String(get(o, 'data.message') ?? 'رُدّت الدفعة'))
    return
  }
  if (Math.trunc(num(get(o, 'amount_cents'))) !== toMinor(num(l.amount), l.currency) || text(o, 'currency').toUpperCase() !== l.currency.toUpperCase()) return void (await note(a, l, 'المبلغُ أو العملةُ لا يطابقان الرابط'))
  if (get(o, 'is_live') !== null && flag(o, 'is_live') !== l.is_live) return void (await note(a, l, 'بيئةُ الدفعة (Test/Live) لا تطابق الرابط'))
  if (id === '') return void (await note(a, l, 'إشعارٌ بلا رقم عمليّة'))
  await settle(a, l.id, id)
  await afterLinkPaid(a, l.id)
  // النقاطُ بعد أن ثبت المال: سقوطُها يبقى «بانتظار النقاط» للأمر المجدول
  await award(x, l.id).catch((e) => x.report(e))
}

/** وسيطُ T11 يقرأ جسمَ كلّ ‎POST /webhooks/*‎ خامًا ويحجبه عن محلّل Adonis: يُعاد هنا إلى مكانه، وإلّا أُجيب Paymob بـ200 والمالُ لم يُسجَّل */
const RAW = Symbol.for('abaad.t11.raw')
function unveil(ctx: HttpContext): void {
  const held = (ctx as unknown as Record<symbol, { body: Buffer; contentType: string } | undefined>)[RAW]
  if (!held) return
  ctx.request.request.headers['content-type'] = held.contentType
  ctx.request.updateRawBody(held.body.toString('utf8'))
}
/** أوصل إشعارٌ يُقرأ؟ فارغٌ أو JSON معطوب = خللٌ عندنا أو في الطريق: يُرفض صراحةً فيعيد Paymob إرساله. (Laravel يجيبه 200 بلا أثر — LARAVEL-DIFFERENCES) */
function readable(ctx: HttpContext): boolean {
  const raw = (ctx.request.raw() ?? '').trim()
  if (raw === '') return false
  if (!/[/+]json/i.test(ctx.request.header('content-type') ?? '')) return true
  try {
    const v = JSON.parse(raw)
    return v !== null && typeof v === 'object'
  } catch {
    return false
  }
}
export async function webhook(ctx: HttpContext): Promise<unknown> {
  unveil(ctx)
  if (!readable(ctx)) {
    ctx.logger.error({ bytes: ctx.request.raw()?.length ?? 0, type: ctx.request.header('content-type') ?? null }, 'paymob: إشعارٌ وصل فارغًا أو لا يُقرأ — لم يُسجَّل شيء')
    return ctx.response.status(400).header('content-type', 'text/plain; charset=utf-8').send('unreadable notice')
  }
  const request = await LaravelRequest.from(ctx, { locale: 'ar', db })
  const input = toJs(request.all) as Obj, o: Obj = input.obj !== null && typeof input.obj === 'object' ? input.obj : {}
  const hmac = new URL(ctx.request.url(true), 'http://x').searchParams.get('hmac'), ok = () => ctx.response.status(200).header('content-type', 'text/html; charset=utf-8').send('ok')
  // قبل حجز اتّصال: النيّةُ تأخذ اتّصالَها من المجمّع
  if (await storeNotice(ctx, request, o, hmac)) return ok()
  const client = await db.connect()
  request.opt.db = client
  const x = new Books(client, 'ar', () => {})
  try {
    const order = text(o, 'order.id'), merchant = text(o, 'order.merchant_order_id')
    const l = (order === '' ? null : await x.one('select * from customer_payment_links where provider_order_id = $1 limit 1', [order])) ?? (merchant.startsWith('pay-') ? await x.one('select * from customer_payment_links where reference = $1 limit 1', [merchant]) : null)
    if (l) {
      // لا مستخدمَ داخلًا: الفاعلُ «زائر» كما يكتبه Laravel
      const c = { http: ctx, user: { id: null, name: 'زائر', business_id: l.business_id }, impersonator: null, locale: 'ar', wrote: false } as any
      const a: Api = { c, x, bid: l.business_id, request, t: (k, r) => x.__(k, r as any), log: (what, said, subjectId, subjectType) => logActivity(client, c, what, said, { subjectId, subjectType }) }
      await linkCallback(a, l, o, hmac)
    }
    return ok()
  } catch (e) {
    // ‎ClosedPeriod::render‎: لا يُسجَّل المالُ واليومُ مقفل، ويعيد Paymob إشعارَه (ج٦-٨)
    if (e instanceof ClosedPeriod)
      return expectsJson((n) => ctx.request.header(n)) ? ctx.response.status(422).header('content-type', 'application/json').send(phpJson({ message: e.message, errors: { period: [e.message] } })) : ctx.response.status(302).header('location', laravelBase).send('')
    if (e instanceof NotPorted) return ctx.response.status(501).header('X-T5-Not-Ported', encodeURIComponent(e.message)).send('C6: not ported — ' + e.message)
    throw e
  } finally {
    await x.flush()
    client.release()
  }
}
