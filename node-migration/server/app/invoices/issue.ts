/** C6 — إصدارُ الفاتورة: ‎CustomerInvoices::issue‎ — الرقمُ واللقطةُ والقيدُ والنقاطُ في معاملةٍ واحدة تحت قفل المتجر ثمّ الورقة */
import { parse, stamp } from '../console/clock.js'
import { assertOpen, post } from './ledger.js'
import { C } from '../reports/constants.js'
import { phpJson } from '../t5/php.js'
import { may } from '../settings/permissions.js'
import { Abort } from '../settings/http.js'
import { CANCELLED, invoices, ISSUED, lockInvoice } from './figures.js'
import { coversOrders } from './guards.js'
import { action, done, empty, guarded, key, Missing, nextNumber, num, Refused, round3, type Api, type Books, type Row } from './kit.js'
import { spendPoints } from './points.js'
import { afterIssuedPaid, assertPortable } from './preparation.js'

export const MODEL = 'App\\Models\\CustomerInvoice', SOURCE = 'فاتورة عميل'

/** ‎Demo::currencyFor‎ — عملةُ المتجر الأساس بصيغة كتابتها */
async function currencyFor(x: Books, bid: number): Promise<Row> {
  const set = new Map((await x.q("select key, value from settings where business_id = $1 and key in ('currency', 'decimals', 'symbol_pos')", [bid])).map((r) => [r.key, r.value]))
  const row = await x.one('select * from currencies where business_id = $1 and is_base = true limit 1', [bid])
  const typed = String(set.get('currency') ?? '').trim().toUpperCase()
  const code = row?.code ?? (/^[A-Z]{3}$/.test(typed) ? typed : 'OMR')
  const decimals = set.get('decimals') ?? ''
  return {
    code, symbol: row ? (empty(row.symbol) ? code : row.symbol) : ((C.SYMBOLS as Record<string, string>)[code] ?? code), rate: row ? num(row.rate) : 1, is_base: true,
    decimals: decimals === '' ? (['OMR', 'KWD', 'BHD'].includes(code) ? 3 : 2) : Math.max(0, Math.min(4, Math.trunc(num(decimals)))),
    before: (set.get('symbol_pos') ?? 'after') === 'before',
  }
}
/** ‎Document\Snapshot::capture‎ — من باع، وبأيّ رقمٍ ضريبيّ وعملةٍ وقالب، يومَ صدرت الورقة */
export async function capture(x: Books, bid: number): Promise<Row> {
  const shop = (await x.one('select * from businesses where id = $1', [bid]))!
  const get = (k: string) => String(shop[k] ?? '').trim()
  const setting = async (k: string) => String((await x.one('select value from settings where business_id = $1 and key = $2 limit 1', [bid, k]))?.value ?? '').trim()
  return {
    v: 2, seller: Object.fromEntries(['name', 'name_en', 'type', 'city', 'address', 'phone', 'email'].map((k) => [k, get(k)])),
    vat: await setting('vat_number'), cr: await setting('cr_number'), currency: await currencyFor(x, bid), template: 'abaad-modern-v1',
  }
}
/** ‎postEntry‎ — مدين الذمم / دائن المبيعات والضريبة المستحقّة؛ وما وُلد من طلبٍ قيدُه معه */
async function postEntry(a: Api, i: Row): Promise<void> {
  const net = round3(num(i.subtotal) - num(i.discount_total)), tax = round3(num(i.tax_total)), total = round3(num(i.total))
  if (total <= 0 && net <= 0 && tax <= 0) return assertOpen(a.x, a.bid, parse(i.issued_at))
  await post(a.x, {
    bid: a.bid, description: a.x.__('فاتورة عميل ') + i.number,
    lines: [{ account: 'receivable', debit: total }, ...(net > 0 ? [{ account: 'sales', credit: net }] : []), ...(tax > 0 ? [{ account: 'tax_payable', credit: tax }] : [])],
    date: parse(i.issued_at), source: SOURCE, branchId: i.branch_id, userId: a.c.user.id, from: { type: MODEL, id: i.id, business_id: a.bid },
  })
}
/** سياسةُ المخزون (`invoice_stock`) وسياساتُ البوتيك غيرُ متاحةٍ في السجلّ: لا رفَّ يتحرّك ولا سطرَ بوتيكٍ يُكتب مع الإصدار */
export async function issue(a: Api, invoiceId: number): Promise<Row> {
  const { x, bid } = a
  const issued = await x.tx(async () => {
    const i = await lockInvoice(x, bid, invoiceId)
    if (i.status === CANCELLED) throw new Refused(x.__('لا تُصدَر فاتورةٌ ملغاة.'))
    if (i.status === ISSUED) return i
    const free = num(i.total) <= 0
    if (free && !(i.loyalty_points > 0 && num(i.loyalty_discount) > 0)) throw new Refused(x.__('لا تُصدَر فاتورةٌ بلا مبلغ.'))
    if (free) await assertPortable(x, bid, [i.id])
    await spendPoints(a, i)
    const number = i.number || (await nextNumber(x, bid, 'customer_invoices', 'CINV-'))
    await x.update('customer_invoices', i, { number, status: ISSUED, issued_by_at: stamp(), document_snapshot: phpJson(await capture(x, bid)) })
    if (!(await coversOrders(x, i.id))) await postEntry(a, i)
    await a.log('updated', `أصدر فاتورة عميل ${number} بمبلغ ${i.total}`, i.id, 'customer_invoice')
    return { ...i, free }
  })
  if (issued.free) await afterIssuedPaid(a, invoiceId)
  return issued
}
export async function find({ x, bid, c }: Api): Promise<Row> {
  const [i] = await invoices(x, 'i.business_id = $1 and i.id = $2', [bid, key(c.http.params.id)])
  if (!i) throw new Missing('CustomerInvoice')
  return i
}
export const issueInvoice = action(async (a) => {
  if (!may(a.c.user, 'customerInvoice.issue')) throw new Abort(403)
  return guarded(a.t, 'invoice', async () => {
    const i = await issue(a, (await find(a)).id)
    return done(a.t('صدرت الفاتورة :n', { n: i.number }))
  })
})
