/** C6 — النقاطُ المستبدلة على الفاتورة: تُخصم عند الإصدار تحت قفل العميل، وتعود بالإلغاء وبنسبة إشعار الدائن */
import { stamp } from '../console/clock.js'
import { DEFAULTS } from '../console/support/loyalty.js'
import { allows } from '../console/support/features.js'
import { baseCurrency, format } from '../reports/money.js'
import { quote, rulesFrom, type Rules } from '../t3/loyalty.js'
import { num, Refused, round3, type Api, type Books, type Row } from './kit.js'

const redeemKey = (i: Row) => `cinv:${i.id}:redeem`
const cut = (s: string) => [...s].slice(0, 250).join('')
async function rules(x: Books, bid: number): Promise<Rules> {
  const saved = Object.fromEntries((await x.q('select key, value from settings where business_id = $1 and key = any($2)', [bid, Object.keys(DEFAULTS)])).map((r) => [r.key, r.value]))
  return rulesFrom(saved, DEFAULTS, await allows(x, await x.one('select * from businesses where id = $1', [bid]), 'loyalty'))
}
export const pointsSpent = async (x: Books, i: Row): Promise<number> =>
  Math.abs((await x.one('select points from point_transactions where business_id = $1 and customer_invoice_id = $2 and source_key = $3 limit 1', [i.business_id, i.id, redeemKey(i)]))?.points ?? 0)
export const pointsReturned = async (x: Books, i: Row): Promise<number> =>
  Number((await x.one('select coalesce(sum(points), 0) as s from point_transactions where business_id = $1 and customer_invoice_id = $2 and source_key like $3', [i.business_id, i.id, redeemKey(i) + ':%']))!.s)

/** ‎spendPoints‎ — ما وافق عليه التاجرُ في المسودّة بعينه، أو لا إصدار */
export async function spendPoints(a: Api, i: Row): Promise<void> {
  const { x, bid } = a
  if (i.loyalty_points <= 0 || (await pointsSpent(x, i)) > 0) return
  const customer = await x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null for update', [bid, i.customer_id])
  if (!customer) throw new Refused(x.__('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — ألغِ المسودّة وأنشئ فاتورةً جديدة.'))
  let base = 0, other = 0, shares = 0
  for (const item of await x.q('select * from customer_invoice_items where customer_invoice_id = $1 order by sort_order, id', [i.id])) {
    base = round3(base + round3(num(item.quantity) * num(item.unit_price)))
    other = round3(other + num(item.discount) - num(item.loyalty_discount))
    shares = round3(shares + num(item.loyalty_discount))
  }
  if (Math.abs(shares - num(i.loyalty_discount)) > 0.0005) throw new Refused(x.__('تغيّرت بنود المسودّة بعد اختيار النقاط فلم تعد تحمل خصمها — ألغِ المسودّة وأنشئ فاتورةً جديدة.'))
  const r = await rules(x, bid)
  const wanted = quote(r, customer.points, base, other, i.loyalty_points)
  if (wanted.points !== i.loyalty_points || Math.abs(wanted.discount - num(i.loyalty_discount)) > 0.0005) {
    const now = quote(r, customer.points, base, other)
    const reports = { db: { query: (q: any) => x.q(q.text, q.values).then((rows) => ({ rows })) }, bid, locale: a.c.locale } as any
    throw new Refused(now.points > 0
      ? x.__('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، والخصم المتاح الآن :discount مقابل :points نقطة. ألغِ المسودّة وأنشئ فاتورةً جديدة.', {
          balance: customer.points, discount: format(reports, now.discount, await baseCurrency(reports)), points: now.points,
        })
      : x.__('تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط عليها الآن. ألغِ المسودّة وأنشئ فاتورةً جديدة.', { balance: customer.points }))
  }
  await x.q('update customers set points = points - $2, updated_at = $3 where id = $1', [customer.id, i.loyalty_points, stamp()])
  await x.insert('point_transactions', {
    business_id: bid, customer_id: customer.id, type: 'redeem', points: -i.loyalty_points, balance_after: customer.points - i.loyalty_points,
    note: cut('استبدال على فاتورة عميل ' + (i.number || '#' + i.id)), customer_invoice_id: i.id, source_key: redeemKey(i),
  })
}
async function givePoints(x: Books, i: Row, points: number, key: string, note: string): Promise<void> {
  if (points <= 0 || (await x.one('select 1 from point_transactions where source_key = $1', [key]))) return
  const customer = await x.one('select * from customers where business_id = $1 and id = $2 for update', [i.business_id, i.customer_id])
  if (!customer) return
  await x.q('update customers set points = points + $2, updated_at = $3 where id = $1', [customer.id, points, stamp()])
  await x.insert('point_transactions', {
    business_id: i.business_id, customer_id: customer.id, customer_invoice_id: i.id, type: 'earn', points, balance_after: customer.points + points, note: cut(note), source_key: key,
  })
}
/** إلغاءُ الفاتورة يعيد ما لم يعد من قبل */
export async function returnPoints(x: Books, i: Row): Promise<void> {
  const spent = await pointsSpent(x, i)
  if (spent > 0) await givePoints(x, i, spent - (await pointsReturned(x, i)), redeemKey(i) + ':reverse', 'إعادة نقاط مستبدلة — إلغاء فاتورة ' + (i.number || '#' + i.id))
}
/** إشعارُ دائنٍ بمبلغٍ يعيد من النقاط نسبةَ ما رُدّ من الفاتورة */
export async function returnPointsByAmount(x: Books, i: Row, note: Row): Promise<void> {
  const spent = i.loyalty_points > 0 ? await pointsSpent(x, i) : 0
  if (spent <= 0) return
  const milli = (v: unknown) => BigInt(Math.round(round3(num(v)) * 1000))
  const credited = milli((await x.one('select sum(amount) as s from customer_credit_notes where customer_invoice_id = $1', [i.id]))!.s), total = milli(i.total)
  const back = total <= 0n || credited <= 0n ? 0 : credited >= total ? spent : Number((BigInt(spent) * credited) / total)
  await givePoints(x, i, back - (await pointsReturned(x, i)), `${redeemKey(i)}:cn:${note.id}`, `إعادة نقاط مستبدلة بنسبة إشعار الدائن ${note.number} — فاتورة ${i.number}`)
}
