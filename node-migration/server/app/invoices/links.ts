/** C6 — طلبُ رابط دفعٍ لفاتورةٍ أو لعميل: ‎PaymentLinks::create/forInvoice‎ و‎PaymentRequestController‎ */
import { randomInt, randomUUID } from 'node:crypto'
import { forCustomer as customerRules, forInvoice as invoiceRules } from '../core/validation/generated/admin_payment_request_controller.js'
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { now, stamp, unix } from '../console/clock.js'
import { cachePrefix } from '../console/ctx.js'
import { strLimit } from '../console/support/str.js'
import { may } from '../settings/permissions.js'
import { Abort, type Reply } from '../settings/http.js'
import { amount3 } from '../t3/money.js'
import { laravelBase } from '../t4/env.js'
import { phpJson } from '../t5/php.js'
import { invoices, ISSUED, outstanding } from './figures.js'
import { action, blank, empty, Invalid, key, Missing, num, Refused, refusal, round3, type Api, type Row } from './kit.js'
import { decrypt, toMinor } from './paymob_webhook.js'
import { cancelLink as cancelAtPaymob, LinkFailed, requestLink } from './paymob_api.js'

/** ‎UncertainPaymentLink‎ — يُسأل التاجر قبل طلبٍ ثانٍ */
class Uncertain extends Refused {}
const LINK = 'customer_payment_link', PENDING = 'pending', DAYS = 7

const phone = (raw: string | null): string | null => {
  const d = (raw ?? '').replace(/\D+/g, '')
  return d === '' ? null : d.startsWith('968') && d.length === 11 ? '+' + d : d.length === 8 ? '+968' + d : '+' + d.replace(/^0+/, '')
}
/** ‎PaymentGateway::linksReady‎ — المفاتيحُ كلُّها والبيئةُ والتشغيل، أو null */
async function gateway({ x, bid }: Api): Promise<{ apiKey: string; live: boolean; methods: number[] } | null> {
  const g = await x.one("select * from payment_gateways where business_id = $1 and provider = 'paymob' limit 1", [bid])
  if (!g || !g.active || blank(g.public_key) || blank(g.card_integration_id) || !['test', 'live'].includes(g.mode)) return null
  const apiKey = decrypt(g.api_key)
  if ([apiKey, decrypt(g.secret_key), decrypt(g.hmac_secret)].some(blank)) return null
  const live = g.mode === 'live', apple = Math.trunc(num(g.apple_pay_integration_id))
  const ids = [g.card_integration_id, g.omannet_integration_id, g.apple_pay_integration_id].map((v) => String(v ?? '').trim()).filter((v) => /^\d+$/.test(v) && Number(v) > 0).map(Number)
  return { apiKey, live, methods: [...new Set(ids)].filter((id) => live || !apple || id !== apple) }
}

export type Ask = { customer: Row; invoice: Row | null; amount: number | null; description: string | null; days?: number | null }
export async function create(a: Api, { customer, invoice, amount: asked, description: said, days }: Ask): Promise<Row> {
  const { x, bid, c, t } = a
  if (invoice) {
    if (invoice.status !== ISSUED) throw new Refused(t('لا يُطلب دفعُ فاتورةٍ غير صادرة.'))
    const left = outstanding(invoice)
    if (left <= 0) throw new Refused(t('هذه الفاتورة مسدَّدة — لا باقيَ يُطلب.'))
    asked ??= left
    if (round3(asked) > left) throw new Refused(t('المبلغ أكبر من باقي الفاتورة (:n).', { n: amount3(left) }))
  }
  const amount = round3(asked ?? 0)
  if (amount <= 0) throw new Refused(t('مبلغ الرابط يجب أن يكون أكبر من صفر.'))
  const g = await gateway(a)
  if (!g) throw new Refused(t('أكمل إعداد Paymob أولًا.'))
  const base = invoice?.currency || (await x.one('select code from currencies where business_id = $1 and is_base = true limit 1', [bid]))?.code || String((await x.one("select value from settings where business_id = $1 and key = 'currency' limit 1", [bid]))?.value ?? '').trim()
  const currency = (/^[A-Za-z]{3}$/.test(base) ? base : 'OMR').toUpperCase()
  const expires = now().plus({ days: days ?? DAYS }).endOf('day').startOf('minute')
  const reference = 'pay-' + Array.from({ length: 32 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[randomInt(36)]).join('')
  const description = blank(said) ? null : strLimit(said!.trim(), 250, '')
  const row = { business_id: bid, customer_id: customer.id, customer_invoice_id: invoice?.id ?? null, reference, amount, currency, description, is_live: g.live, created_by: c.user.id }
  let made
  try {
    made = await requestLink(a, g.apiKey, [
      ['amount_cents', String(toMinor(amount, currency))], ['currency', currency], ['reference_id', reference], ['expires_at', expires.toFormat("yyyy-MM-dd'T'HH:mm:ss")], ['notification_url', laravelBase + '/webhooks/paymob'],
      ['full_name', strLimit(String(customer.name).trim(), 100, '')], ['email', /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test((customer.email ?? '').trim()) ? customer.email.trim() : null], ['phone_number', phone(customer.phone)],
      ['description', description ?? (invoice ? t('فاتورة :n', { n: invoice.number }) : null)],
    ], g.methods, g.live)
  } catch (e) {
    if (!(e instanceof LinkFailed)) throw e
    await x.insert('customer_payment_links', { ...row, status: 'failed', error: strLimit(e.message, 500), expires_at: stamp(expires), meta: e.uncertain ? phpJson({ uncertain: true }) : null })
    throw new Refused(`${t('تعذّر إنشاء الرابط')} — ${e.message}${e.uncertain ? ' ' + t('وقد يكون أُنشئ عند Paymob دون أن يصلنا جوابُها.') : ''}`)
  }
  const until = typeof made.expires === 'string' && !blank(made.expires) ? carbonParse(made.expires) : null
  const link = await x.insert('customer_payment_links', {
    ...row, status: PENDING, provider_link_id: made.id, provider_order_id: made.order, short_url: made.url, expires_at: until ? formatTime(until, 'Y-m-d H:i:s') : stamp(expires), meta: phpJson({ state: made.state }),
  })
  await a.log('created', `أنشأ رابط دفع بمبلغ ${amount3(amount)} ${currency} لـ${customer.name}${invoice ? ' على الفاتورة ' + invoice.number : ''}`, link.id, LINK)
  return link
}

/** ‎Cache::lock‎ في جدول Laravel نفسه، فيصطفّ النظامان على القفل الواحد */
async function locked<T>({ x }: Api, name: string, seconds: number, busy: string, work: () => Promise<T>): Promise<T> {
  const lock = cachePrefix() + name, owner = randomUUID()
  const got = await x.exec('insert into cache_locks (key, owner, expiration) values ($1, $2, $3) on conflict (key) do update set owner = excluded.owner, expiration = excluded.expiration where cache_locks.expiration <= $4', [lock, owner, unix() + seconds, unix()])
  if (!got.count) throw new Refused(busy)
  try {
    return await work()
  } finally {
    await x.q('delete from cache_locks where key = $1 and owner = $2', [lock, owner])
  }
}
/** رابطٌ واحدٌ حيٌّ للفاتورة: القائمُ بالمبلغ نفسه يُعاد، وبغيره يُلغى أوّلًا، وما لم تُعرف نتيجتُه يُسأل عنه */
export const forInvoice = (a: Api, id: number, amount: number | null, description: string | null, anyway: boolean, days: number | null = null): Promise<{ link: Row; reused: boolean }> =>
  locked(a, 'payment-link:invoice:' + id, 90, a.t('يُنشأ رابطُ دفعٍ لهذه الفاتورة الآن — انتظر لحظة ثمّ حدّث الصفحة.'), async () => {
    const { x, bid, t } = a
    await x.q("update customer_payment_links set status = 'expired', updated_at = $2 where status = 'pending' and expires_at is not null and expires_at < $2 and business_id = $1", [bid, stamp()])
    const [invoice] = await invoices(x, 'i.business_id = $1 and i.id = $2', [bid, id])
    const customer = (await x.one('select * from customers where business_id = $1 and id = $2', [bid, invoice.customer_id]))!
    const wanted = round3(amount ?? outstanding(invoice))
    const open = await x.q('select * from customer_payment_links where business_id = $1 and customer_invoice_id = $2 and status = $3 and (expires_at is null or expires_at > $4) order by id desc', [bid, id, PENDING, stamp()])
    const same = open.find((l) => Math.abs(num(l.amount) - wanted) < 0.0005)
    if (same) return { link: same, reused: true }
    if (open.length) throw new Refused(t('على الفاتورة رابطُ دفعٍ قائم بمبلغ :n لم يُدفع بعد — ألغه أوّلًا من «المالية ← روابط الدفع» قبل طلب مبلغٍ آخر، فلا يُطلب المالُ مرّتين.', { n: amount3(num(open[0].amount)) }))
    const last = await x.one('select * from customer_payment_links where business_id = $1 and customer_invoice_id = $2 order by id desc limit 1', [bid, id])
    const meta: Row = last?.meta ? JSON.parse(last.meta) : {}
    const doubt = last && last.status === 'failed' && meta.uncertain && (meta.replaced_by ?? null) === null && (last.expires_at === null || last.expires_at > stamp())
    if (doubt && !anyway) throw new Uncertain(t('لم تُعرف نتيجةُ المحاولة السابقة: انقطع الاتصال بـ Paymob، فقد يكون الرابطُ أُنشئ هناك دون أن يصلنا. لا يُعاد الطلبُ وحده — إن طلبت رابطًا جديدًا فأرسل الجديدَ وحده للعميل.'))
    const link = await create(a, { customer, invoice, amount, description, days })
    if (doubt) {
      await x.update('customer_payment_links', last!, { meta: phpJson({ ...meta, replaced_by: link.id }) }, { meta: 'json' })
      await a.log('updated', `طُلب رابطُ دفعٍ جديد للفاتورة ${invoice.number} بعد محاولةٍ لم تُعرف نتيجتُها — بقرار من طلبه`, link.id, LINK)
    }
    return { link, reused: false }
  })

/** ‎PaymentLinks::cancel‎ — عند Paymob أوّلًا، ثمّ هنا إن بقي بانتظار الدفع: رابطٌ دُفع أثناء السؤال لا يُكتب ملغًى */
export async function cancel(a: Api, link: Row): Promise<void> {
  const { x, bid, t } = a
  if (link.status !== PENDING) throw new Refused(t('لا يُلغى إلّا رابطٌ بانتظار الدفع.'))
  const g = await x.one("select api_key from payment_gateways where business_id = $1 and provider = 'paymob' limit 1", [bid])
  const apiKey = g ? decrypt(g.api_key) : null
  if (blank(apiKey) || blank(link.provider_link_id)) throw new Refused(t('أكمل إعداد Paymob أولًا.'))
  let done: boolean
  try {
    done = await cancelAtPaymob(a, apiKey!, String(link.provider_link_id))
  } catch (e) {
    if (!(e instanceof LinkFailed)) throw e
    throw new Refused(`${t('تعذّر إلغاء الرابط')} — ${e.message}`)
  }
  if (!done) throw new Refused(t('لم تؤكّد Paymob إلغاء الرابط — لم يُلغَ.'))
  const changed = await x.exec("update customer_payment_links set status = 'cancelled', cancelled_at = $2, cancelled_by = $3, updated_at = $2 where id = $1 and status = $4", [link.id, stamp(), a.c.user.id, PENDING])
  if (!changed.count) throw new Refused(t('تغيّرت حالُ الرابط قبل إلغائه — افتحه من جديد.'))
  await a.log('deleted', `ألغى رابط دفع بمبلغ ${amount3(num(link.amount))} ${link.currency}`, link.id, LINK)
}

/** ‎PaymentLinks::row‎ */
export async function shown({ x }: Api, l: Row): Promise<Row> {
  const customer = await x.one('select name from customers where id = $1 and deleted_at is null', [l.customer_id])
  const invoice = l.customer_invoice_id === null ? null : await x.one('select id, number from customer_invoices where id = $1', [l.customer_invoice_id])
  const meta: Row = l.meta ? JSON.parse(l.meta) : {}, at = (v: string | null) => v?.slice(0, 16) ?? null
  return {
    id: l.id, reference: l.reference, customer: { id: l.customer_id, name: customer?.name ?? '—' }, invoice, description: l.description, amount: num(l.amount), currency: l.currency, status: l.status, is_live: l.is_live, url: l.short_url,
    created_at: at(l.created_at), expires_at: at(l.expires_at), paid_at: at(l.paid_at), payment: null, error: l.error, review: !empty(meta.extra_transactions) || !empty(meta.provider_refund) || Object.keys(meta.provider_refunds ?? {}).length > 0 || num(meta.excess) > 0.0005,
  }
}
export const guard = (a: Api) => { if (!may(a.c.user, 'paymentLink.create')) throw new Abort(403) }
async function answered<T>(t: Api['t'], work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (e) {
    const why = refusal(e, t)
    if (why === null) throw e
    throw new Invalid(e instanceof Uncertain ? 'payment_link' : 'amount', why)
  }
}
export const MADE = 'تم إنشاء رابط الدفع — انسخه وأرسله للعميل'
export const invoiceLink = action(async (a): Promise<Reply> => {
  guard(a)
  const data = await a.request.validateSet(invoiceRules())
  const id = key(a.c.http.params.id)
  if (!(await a.x.one('select 1 from customer_invoices where business_id = $1 and id = $2', [a.bid, id]))) throw new Missing('CustomerInvoice', a.c.http.params.id)
  const { link, reused } = await answered(a.t, () => forInvoice(a, id, (data.amount ?? null) === null ? null : num(data.amount), data.description ?? null, a.request.boolean('replace_uncertain')))
  return { back: true, flash: { paymentLink: await shown(a, link) }, toast: reused ? { msg: a.t('على الفاتورة رابطٌ قائم بالمبلغ نفسه — لم يُنشأ رابطٌ ثانٍ'), type: 'info' } : { msg: a.t(MADE), type: 'success' } }
})
export const customerLink = action(async (a): Promise<Reply> => {
  guard(a)
  const data = await a.request.validateSet(customerRules())
  const customer = await a.x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [a.bid, key(a.c.http.params.id)])
  if (!customer) throw new Missing('Customer', a.c.http.params.id)
  const link = await answered(a.t, () => create(a, { customer, invoice: null, amount: num(data.amount), description: data.description ?? null }))
  return { back: true, flash: { paymentLink: await shown(a, link) }, toast: { msg: a.t(MADE), type: 'success' } }
})
