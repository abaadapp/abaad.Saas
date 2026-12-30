/**
 * موقفُ المتجر من Paymob: لماذا رصيدُ «تحت التسوية» بهذا الرقم؟ قراءةٌ وحدها، ولا تُصلح شيئًا.
 *
 * لكلّ دفعةٍ رقمان لا يُخلَطان:
 *   books   ما يحمله الدفترُ لها في 1360 بعد ما سُوّي منها   (بيعٌ يزيد، إلغاءٌ أو إرجاعٌ يُنقص، تسويةٌ تُقفل)
 *   paymob  ما ينبغي أن يكون لها عند Paymob                  (المدفوعُ ناقصًا ما ردّته البوّابةُ وما سُوّي)
 * تساويا: الرصيدُ مفسَّرٌ داخليًّا. واختلفا: السببُ مسمّى. وما في 1360 ولا تملكه دفعةٌ يُقال «غير مفسَّر» بمبلغه.
 * «مفسَّرٌ داخليًّا» ليس «مطابقًا لكشف Paymob»: الثانيةُ لا تُقال إلّا بعد مقارنةٍ بكشفها.
 */
import { num, type Row } from '../../console/ctx.js'
import { round3 } from '../../t3/money.js'
import type { F } from '../core.js'
import { behind, enabled, OFFERED, PARTIAL, returned, SETTLE, widened, type Of } from './paymob_refunds.js'

const SHOWN = 30
const zero = (v: number) => Math.abs(v) < 0.0005

/** كلُّ دفعةٍ مقبوضة، وما في 1360 باسمها، وما سُوّي منها. النسبةُ بمصدر القيد لا بالتخمين */
const paymentsSql = (wide: boolean) => `
  with clearing as (select id from accounts where business_id = $1 and system_key = 'paymob_clearing'),
  moved as (select e.sourceable_type as type, e.sourceable_id as id, sum(l.debit - l.credit) as v, sum(l.debit) as came from journal_lines l join journal_entries e on e.id = l.journal_entry_id
    where e.business_id = $1 and e.posted = true and l.account_id in (select id from clearing) group by 1, 2),
  of_order as (select order_id, sum(v) as v, sum(came) as came from (
      select m.id as order_id, m.v, m.came from moved m where m.type = 'App\\Models\\Order'
      union all select t.order_id, m.v, m.came from moved m join transactions t on t.id = m.id and t.business_id = $1 where m.type = 'App\\Models\\Transaction' and t.order_id is not null) o group by 1),
  closed as (select ${wide ? 'coalesce(i.store_payment_intent_id, r.store_payment_intent_id)' : 'i.store_payment_intent_id'} as intent, ${wide ? 'coalesce(i.customer_payment_link_id, r.customer_payment_link_id)' : 'i.customer_payment_link_id'} as link, sum(i.amount) as total, coalesce(sum(i.amount) filter (where i.booked <> 'bank'), 0) as from_clearing
    from paymob_settlement_items i join paymob_settlements s on s.id = i.paymob_settlement_id${wide ? ' left join paymob_refunds r on r.id = i.paymob_refund_id' : ''} where i.business_id = $1 and s.status in ('posted', 'legacy') group by 1, 2),
  payments as (
    select 'intent' as type, p.id, p.amount, p.paid_at, p.provider_transaction_id as transaction, p.order_id, o.number, o.status as state, null::bigint as invoice_id, null::varchar as invoice, coalesce(b.v, 0) as entered, coalesce(b.came, 0) as came, coalesce(c.total, 0) as settled, coalesce(c.from_clearing, 0) as taken
      from store_payment_intents p left join orders o on o.id = p.order_id and o.business_id = $1 left join of_order b on b.order_id = p.order_id left join closed c on c.intent = p.id where p.business_id = $1 and p.status = 'paid'
    union all
    select 'link', p.id, p.amount, p.paid_at, p.provider_transaction_id, null, k.number, case when k.id is null then null when k.cancelled_at is null then 'قائم' else 'ملغى' end, p.customer_invoice_id, i.number, coalesce(m.v, 0), coalesce(m.came, 0), coalesce(c.total, 0), coalesce(c.from_clearing, 0)
      from customer_payment_links p left join customer_payments k on k.id = p.customer_payment_id and k.business_id = $1 left join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = $1
      left join moved m on m.type = 'App\\Models\\CustomerPayment' and m.id = p.customer_payment_id left join closed c on c.link = p.id where p.business_id = $1 and p.status = 'paid' and p.is_live = true)`

export type Paid = { key: string; type: Of; id: number; amount: number; label: string; number: string | null; invoice: string | null; invoice_id: number | null; transaction: string | null; paid_at: string | null; paid_ts: string | null; refunds: number
  /** ما رُدّ عند Paymob؛ null: قالت «مستردّة» بلا مبلغ */
  returned: number | null; settled: number; entered: number; came: number; books: number; paymob: number | null; why: Why | null }
/** لماذا يختلف الدفترُ عن Paymob في هذه الدفعة */
export type Why = 'refund_not_handled' | 'given_back_here_only' | 'no_order' | 'in_bank' | 'amount_unknown' | 'origin_unknown' | 'returned_more_than_paid'

function reason(p: Row, refunds: Row[], amount: number, back: number | null, books: number, paymob: number | null): Why | null {
  if (back === null) return refunds.some((r) => r.kind === 'unsure') ? 'origin_unknown' : 'amount_unknown'
  if (back > amount + 0.0005) return 'returned_more_than_paid'
  const gap = round3(books - paymob!)
  if (zero(gap)) return null
  if (gap > 0) return 'refund_not_handled'
  if (p.number === null) return 'no_order'
  // لم يدخل 1360 قطّ والبيعُ قائم: قُيّد في البنك يومَ البيع، قبل حساب التسوية
  if (zero(num(p.entered)) && p.state !== 'ملغي' && p.state !== 'ملغى' && zero(back)) return 'in_bank'
  return 'given_back_here_only'
}
export async function payments(f: F): Promise<Paid[]> {
  const rows = await f.x.q(`${paymentsSql(await widened(f.x))} select * from payments order by paid_at desc nulls last, type, id desc`, [f.bid])
  const refunds = new Map<string, Row[]>()
  for (const r of await f.x.q('select * from paymob_refunds where business_id = $1', [f.bid])) {
    const key = r.store_payment_intent_id === null ? `link:${r.customer_payment_link_id}` : `intent:${r.store_payment_intent_id}`
    refunds.set(key, [...(refunds.get(key) ?? []), r])
  }
  return rows.map((p) => {
    const key = `${p.type}:${p.id}`, amount = round3(num(p.amount)), mine = refunds.get(key) ?? [], back = returned(mine as any), books = round3(num(p.entered) - num(p.taken))
    const paymob = back === null ? null : round3(amount - back - num(p.settled))
    const label = p.type === 'intent' ? (p.number ? f.t('طلب الموقع :n', { n: p.number }) : f.t('دفعٌ من الموقع بلا طلب')) : p.number ? f.t('رابط دفع — تحصيل :n', { n: p.number }) : f.t('رابط دفع')
    return { key, type: p.type, id: Number(p.id), amount, label, number: p.number, invoice: p.invoice, invoice_id: p.invoice_id === null ? null : Number(p.invoice_id), transaction: p.transaction, paid_at: p.paid_at?.slice(0, 10) ?? null, paid_ts: p.paid_at, refunds: mine.filter((r) => r.kind !== 'other').length,
      returned: back, settled: round3(num(p.settled)), entered: round3(num(p.entered)), came: round3(num(p.came)), books, paymob, why: reason(p, mine, amount, back, books, paymob) }
  })
}
const total = (rows: Paid[], of: (p: Paid) => number) => round3(rows.reduce((t, p) => t + of(p), 0))

/** هل عولج الردُّ في المتجر؟ يُقرأ من الدفتر: كم خرج من 1360 مقابلَ ما ردّته Paymob */
export function handled(p: Paid): 'none' | 'part' | 'done' | 'over' | 'unknown' {
  if (p.returned === null || p.why === 'no_order' || (zero(p.entered) && p.why === 'in_bank')) return 'unknown'
  const here = round3(p.amount - p.entered)
  if (zero(here - p.returned)) return 'done'
  if (here > p.returned) return 'over'
  return here < 0.0005 ? 'none' : 'part'
}
/** ما بقي من تحويلاتٍ قديمةٍ لا تسمّي مدفوعاتها: خرج من 1360 ولا يُعرف لأيّ دفعة */
const oldPayouts = async (f: F) =>
  round3(num(await f.x.value(`select sum(s.gross - coalesce((select sum(i.amount) from paymob_settlement_items i where i.paymob_settlement_id = s.id), 0)) from paymob_settlements s
    where s.business_id = $1 and s.status = 'legacy' and exists (select 1 from journal_entries e where e.business_id = $1 and e.sourceable_type = 'App\\Models\\PaymobSettlement' and e.sourceable_id = s.id)`, [f.bid])))

/** ما في 1360 ولا تملكه دفعةٌ ولا تحويلٌ قديم */
const stray = (balance: number, all: Paid[], old: number) => round3(balance - total(all, (p) => p.books) + old)
export const unexplained = async (f: F, balance: number) => stray(balance, await payments(f), await oldPayouts(f))

/** رصيدُ 1360 في آخر يومٍ بعينه: كشفُ يومٍ مضى يُقارن بدفتر يومه لا بدفتر اليوم */
export const balanceOn = async (f: F, day: string) =>
  round3(num(await f.x.value(`select sum(l.debit - l.credit) from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id
    where e.business_id = $1 and e.posted = true and a.business_id = $1 and a.system_key = 'paymob_clearing' and e.entry_date <= $2`, [f.bid, day])))
/** آخرُ مقارنةٍ بكشف Paymob. «مطابق» حين يساوي الكشفُ دفترَ يومه الآن أيضًا ولم يتحرّك بعده شيء؛ وإلّا فالفرقُ بمبلغه */
async function statement(f: F, balance: number) {
  const c = await f.x.one('select * from paymob_statement_checks where business_id = $1 order by id desc limit 1', [f.bid])
  if (!c) return null
  const said = num(c.stated), on = String(c.stated_on).slice(0, 10), books = await balanceOn(f, on)
  return { stated_on: on, stated: said, reference: c.reference, difference: round3(books - said),
    // ساواه حين قورن أو يساويه الآن: مطابقٌ ما لم يتحرّك الحسابُ بعده، فيُقال «تحرّك» لا «يختلف»
    state: zero(said - books) || zero(said - num(c.books)) ? (zero(balance - said) && zero(books - said) ? 'matched' : 'moved') : c.expected !== null && zero(said - num(c.expected)) ? 'review' : 'differs' }
}
export async function check(f: F, data: Row, today: string): Promise<number> {
  const day = String(data.stated_on).slice(0, 10), books = await balanceOn(f, day), all = await payments(f)
  // ما ينبغي أن يكون عند Paymob يُعرف اليومَ وحدَه: لكشف يومٍ مضى يبقى فارغًا ولا يُخمَّن
  const expected = day === today && all.every((p) => p.paymob !== null) ? total(all, (p) => p.paymob!) : null
  await f.x.insert('paymob_statement_checks', { business_id: f.bid, stated_on: day, stated: round3(num(data.stated)), books, expected, reference: data.reference || null, created_by: f.uid })
  return books
}

export async function position(f: F, balance: number) {
  const wide = await widened(f.x), may = enabled(SETTLE, f.bid), all = await payments(f), byKey = new Map(all.map((p) => [p.key, p]))
  const agreed = all.filter((p) => p.why === null), waiting = agreed.filter((p) => p.books > 0.0005), owed = agreed.filter((p) => p.books < -0.0005), old = await oldPayouts(f)
  const left = stray(balance, all, old)
  const apart = all.filter((p) => p.why !== null)
  const log = await f.x.q(`select r.*${wide ? `, (select i.paymob_settlement_id from paymob_settlement_items i join paymob_settlements s on s.id = i.paymob_settlement_id where i.paymob_refund_id = r.id and s.status = 'posted') as deducted, not ${OFFERED} as closed` : ''} from paymob_refunds r where r.business_id = $1 order by coalesce(r.refunded_at, r.created_at) desc, r.id desc limit 50`, [f.bid])
  const cut = (rows: Paid[]) => rows.slice(0, SHOWN).map((p) => ({ key: p.key, label: p.label, invoice: p.invoice, paid_at: p.paid_at, amount: p.amount, returned: p.returned, books: p.books, paymob: p.paymob, why: p.why }))
  // الأسطرُ الخمسةُ تُجمع إلى الرصيد: ينتظر، ويُخصم لاحقًا، ومختلَفٌ فيه، وتحويلاتٌ قديمة، وغيرُ مفسَّر
  return {
    balance,
    waiting: { count: waiting.length, amount: total(waiting, (p) => p.books) },
    owed: { count: owed.length, amount: total(owed, (p) => p.books), rows: cut(owed) },
    old_payouts: old === 0 ? 0 : -old,
    unexplained: zero(left) ? 0 : left,
    explained: zero(left),
    /** null: لا كشفَ من Paymob قورن به بعد، فلا يُقال «مطابق» */
    statement: may ? await statement(f, balance) : null,
    ...(may ? { may_check: f.may('paymob.settle') } : {}),
    apart: { count: apart.length, amount: total(apart, (p) => p.books), rows: cut(apart) },
    behind: await behind(f.x, f.bid),
    refunds: log.map((r) => {
      const p = byKey.get(r.store_payment_intent_id === null ? `link:${r.customer_payment_link_id}` : `intent:${r.store_payment_intent_id}`)
      const state = ['other', 'unsure'].includes(r.kind) || !p ? 'unknown' : handled(p)
      return { id: Number(r.id), number: r.provider_refund_id, transaction: r.provider_transaction_id, kind: r.kind, amount: r.amount === null ? null : num(r.amount), at: (r.refunded_at ?? r.created_at)?.slice(0, 16) ?? null,
        label: p?.label ?? null, order: p?.type === 'intent' ? p.number : null, invoice: p?.invoice ?? null, invoice_id: p?.invoice_id ?? null,
        settled: p ? p.settled > 0.0005 : false, ...(may ? { deducted: r.deducted === null || r.deducted === undefined ? null : Number(r.deducted), within: r.deducted === null && r.closed === true && ['refund', 'void'].includes(r.kind), ...(r.kind === 'unsure' && p ? { ask: p.key } : {}), ...(r.source === 'manual' && r.deducted === null ? { removable: true } : {}) } : {}), handled: state,
        // جزءٌ من رابطٍ والعميلُ ما زال مدينًا به: بابُه هنا
        ...(p?.type === 'link' && state === 'none' && p.returned! < p.amount && enabled(PARTIAL, f.bid) && f.may('customerPayment.cancel') && f.may('customerPayment.create') && f.may('paymob.settle') ? { keep: p.id, back: p.returned } : {}) }
    }),
  }
}
