/**
 * أتمتةُ أحداث واتساب — ماذا حدث؟ قراءةٌ فقط لما كتبته أقسامُ النظام بعد أن كُتب وثبت: لا سطرَ في كود البيع ولا المال ولا
 * المخزون، ولا ينتظر بيعٌ رسالةً ولا يسقط بسببها. كلُّ استعلامٍ مقيّدٌ بالمتجر.
 *
 * ‎from‎ أقدمُ ما يُنظر إليه: لحظةُ نشر الأتمتة، ولا أبعدَ من ساعة. فما كان قبل النشر لا يُراسَل عنه أحد، واستعادةُ نسخةٍ قديمةٍ
 * أو عودةُ خادمٍ متوقّفٍ لا تفيض برسائل فات وقتُها.
 */
import type { Ctx } from '../console/ctx.js'
import { addDays, type DateTime, day, parse, stamp } from '../console/clock.js'
import { CLOSED, STATUSES } from './catalog.js'

export const LOOKBACK_MINUTES = 60
/** عملاءُ أكثرُ من هذا في ثانيةٍ واحدة استيرادٌ لا إضافة */
const IMPORTED = 3
export type Found = {
  /** ما لا يتكرّر للأتمتة الواحدة */
  key: string; at: string; customer_id: number | null; name: string | null; phone: string | null; language: string | null; label: string | null
  ref: string; id: number; values: Record<string, unknown>; test: { status?: string; branch_id?: number | null; fulfillment?: string | null; paid?: boolean; total?: number; points?: number; was?: number; balance?: number }
  expect?: Record<string, unknown>
}
export type Timing = { delay_minutes?: number; before_minutes?: number; days?: number; hour?: number }
type Ask = { bid: number; from: string; now: DateTime; timing: Timing; threshold: number }

const CUSTOMER = "c.id as customer_id, c.name, c.phone, c.contact_phone, c.language"
const ORDER = `select o.id, o.number, o.status, o.total, o.payment_status, o.branch_id, o.branch, o.fulfillment_type, o.scheduled_for, o.created_at, o.updated_at, ${CUSTOMER}
  from orders o join customers c on c.id = o.customer_id and c.business_id = o.business_id and c.deleted_at is null where o.business_id = $1 and not o.is_held`
const ON_BOARD = '(o.fulfillment_type is not null or o.scheduled_for is not null)'
const PREP = `select p.id, p.customer_invoice_id, i.number, p.status, i.total, p.branch_id, b.name as branch, p.fulfillment_type, p.scheduled_for, p.activated_at, p.status_changed_at, p.updated_at, ${CUSTOMER}
  from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id and i.business_id = p.business_id
  join customers c on c.id = i.customer_id and c.business_id = p.business_id and c.deleted_at is null left join branches b on b.id = p.branch_id and b.business_id = p.business_id
  where p.business_id = $1 and p.activated_at is not null and p.status is not null`
const INVOICE = `select i.id, i.number, i.total, i.branch_id, i.due_at, i.issued_by_at, ${CUSTOMER}
  from customer_invoices i join customers c on c.id = i.customer_id and c.business_id = i.business_id and c.deleted_at is null where i.business_id = $1 and i.status = 'صادرة'`
type Row = Record<string, any>
/** المعرّفُ الذي ما تحته قديمٌ حتمًا: يُقرأ من ذيل الجدول بمفتاحه، فلا يُمرّ كلَّ دقيقةٍ على تاريخ المتجر كلِّه. وخمسون صفًّا سماحًا لما كُتب بتاريخٍ سابق */
const floor = async (x: Ctx, table: 'orders' | 'customers' | 'point_transactions' | 'customer_payment_links', from: string): Promise<number> =>
  Number((await x.one(`select id from ${table} where created_at < $1 order by id desc offset 50 limit 1`, [from]))?.id ?? 0)
const who = (r: Row, contact = false) => ({ customer_id: Number(r.customer_id), name: r.name, phone: (contact && r.contact_phone) || r.phone, language: r.language })
const order = (r: Row, key: string, at: string): Found => ({
  key, at, ...who(r), label: r.number, ref: 'order', id: Number(r.id),
  values: { order_number: r.number, total: r.total, branch: r.branch, status: r.status, schedule: r.scheduled_for?.slice(0, 16) ?? null },
  test: { status: r.status, branch_id: r.branch_id, fulfillment: r.fulfillment_type, paid: r.payment_status === 'مدفوع', total: Number(r.total) },
})
/** مهمّةُ تجهيزٍ لفاتورة عميل: على اللوحة نفسها كالطلب */
const prep = (r: Row, key: string, at: string): Found => ({ ...order({ ...r, payment_status: null }, key, at), ...who(r, true), ref: 'prep', id: Number(r.id) })
const invoice = (r: Row, key: string, at: string): Found => ({
  key, at, ...who(r, true), label: r.number, ref: 'invoice', id: Number(r.id),
  values: { invoice_number: r.number, total: r.total, due_date: r.due_at }, test: { branch_id: r.branch_id, total: Number(r.total) },
})
/** ساعةُ اليوم التي اختارها التاجر، إن كنّا فيها ولم تسبق النشر */
const atHour = (a: Ask): string | null => { const t = a.now.set({ hour: a.timing.hour ?? 10, minute: 0, second: 0, millisecond: 0 }); return t <= a.now && stamp(t) >= a.from ? stamp(t) : null }

export const DETECT: Record<string, (x: Ctx, a: Ask) => Promise<Found[]>> = {
  website_order: async (x, a) => (await x.q(`${ORDER} and o.channel = 'website' and o.status <> 'ملغي' and o.created_at >= $2 and o.id > $3`, [a.bid, a.from, await floor(x, 'orders', a.from)])).map((r) => order(r, `order:${r.id}:new`, r.created_at)),
  sale_completed: async (x, a) => (await x.q(`${ORDER} and o.channel = 'pos' and not ${ON_BOARD} and o.status = 'مكتمل' and o.created_at >= $2 and o.id > $3`, [a.bid, a.from, await floor(x, 'orders', a.from)])).map((r) => order(r, `order:${r.id}:sale`, r.created_at)),
  invoice_issued: async (x, a) => (await x.q(`${INVOICE} and i.issued_by_at >= $2 and i.replaces_invoice_id is null`, [a.bid, a.from])).map((r) => invoice(r, `invoice:${r.id}:issued`, r.issued_by_at)),
  payment_link_created: async (x, a) =>
    (await x.q(`select l.id, l.amount, l.short_url, l.created_at, i.number, ${CUSTOMER} from customer_payment_links l join customers c on c.id = l.customer_id and c.business_id = l.business_id and c.deleted_at is null
      left join customer_invoices i on i.id = l.customer_invoice_id and i.business_id = l.business_id where l.business_id = $1 and l.status = 'pending' and l.short_url is not null and l.created_at >= $2 and l.id > $3`, [a.bid, a.from, await floor(x, 'customer_payment_links', a.from)]))
      .map((r) => ({ key: `link:${r.id}`, at: r.created_at, ...who(r, true), label: r.number, ref: 'link', id: Number(r.id), values: { amount: r.amount, payment_link: r.short_url, invoice_number: r.number }, test: { total: Number(r.amount) } })),
  payment_received: async (x, a) =>
    (await x.q(`select * from (select p.id, p.number, p.amount, case when p.cheque_status is null then p.created_at else p.cheque_settled_at end as at,
        (select i.number from customer_payment_allocations pa join customer_invoices i on i.id = pa.customer_invoice_id and i.business_id = p.business_id where pa.customer_payment_id = p.id order by pa.id limit 1) as invoice, ${CUSTOMER}
      from customer_payments p join customers c on c.id = p.customer_id and c.business_id = p.business_id and c.deleted_at is null
      where p.business_id = $1 and p.cancelled_at is null and p.amount > 0 and (p.cheque_status is null or p.cheque_status = 'محصَّل')) t where at >= $2`, [a.bid, a.from]))
      .map((r) => ({ key: `payment:${r.id}`, at: r.at, ...who(r, true), label: r.number, ref: 'payment', id: Number(r.id), values: { amount: r.amount, payment_number: r.number, invoice_number: r.invoice }, test: { total: Number(r.amount) } })),
  invoice_due_soon: (x, a) => due(x, a, a.timing.days ?? 3),
  invoice_overdue: (x, a) => due(x, a, -(a.timing.days ?? 3)),
  customer_created: async (x, a) =>
    (await x.q(`select c.id, c.branch_id, c.created_at, ${CUSTOMER} from customers c where c.business_id = $1 and c.deleted_at is null and c.created_at >= $2 and c.id > $3
      and (select count(*) from customers o where o.business_id = c.business_id and o.id > $3 and o.created_at = c.created_at) <= ${IMPORTED}`, [a.bid, a.from, await floor(x, 'customers', a.from)]))
      .map((r) => ({ key: `customer:${r.id}:new`, at: r.created_at, ...who(r), label: r.name, ref: 'customer', id: Number(r.id), values: {}, test: { branch_id: r.branch_id } })),
  points_earned: (x, a) => points(x, a, () => true, 'earned'),
  points_reached: (x, a) => points(x, a, (r) => Number(r.balance_after) >= a.threshold && Number(r.balance_after) - Number(r.points) < a.threshold, `reached-${a.threshold}`),
  birthday: async (x, a) => {
    const at = atHour(a); if (!at) return []
    // من وُلد في 29 فبراير يُهنّأ في 28 حين لا يكون في السنة
    const leap = a.now.month === 2 && a.now.day === 28 && !a.now.isInLeapYear
    return (await x.q(`select c.id, c.branch_id, ${CUSTOMER} from customers c where c.business_id = $1 and c.deleted_at is null and c.birth_month = $2 and (c.birth_day = $3 or ($4 and c.birth_day = 29))`, [a.bid, a.now.month, a.now.day, leap]))
      .map((r) => ({ key: `customer:${r.id}:birthday:${a.now.year}`, at, ...who(r), label: r.name, ref: 'customer', id: Number(r.id), values: {}, test: { branch_id: r.branch_id } }))
  },
  customer_inactive: async (x, a) => {
    const at = atHour(a); if (!at) return []
    const the = day(addDays(a.now, -(a.timing.days ?? 60)))
    // من طلبات ذلك اليوم وحدَه، ومن لم يشترِ بعدها
    return (await x.q(`select distinct on (c.id) c.id, c.branch_id, o.id as last_id, ${CUSTOMER} from orders o join customers c on c.id = o.customer_id and c.business_id = o.business_id and c.deleted_at is null
      where o.business_id = $1 and o.created_at >= $2::date and o.created_at < $2::date + 1 and o.status <> 'ملغي' and not o.is_held
        and not exists (select 1 from orders n where n.customer_id = c.id and n.business_id = o.business_id and n.created_at >= $2::date + 1 and n.status <> 'ملغي' and not n.is_held) order by c.id, o.created_at desc, o.id desc`, [a.bid, the]))
      .map((r) => ({ key: `customer:${r.id}:away:${r.last_id}`, at, ...who(r), label: r.name, ref: 'away', id: Number(r.id), values: {}, test: { branch_id: r.branch_id }, expect: { last_order: Number(r.last_id) } }))
  },
  appointment: async (x, a) => {
    // ما دخل موعدُ تذكيره الآن: موعدُه بعد ‎before‎ دقيقةٍ أو أقلّ، ولم يفُت. ومن حُجز بعد أن فات وقتُ التذكير لا يُذكَّر
    const before = a.timing.before_minutes ?? 120, to = stamp(a.now.plus({ minutes: before })), low = stamp(parse(a.from).plus({ minutes: before }))
    const own = `and scheduled_for >= $2 and scheduled_for <= $3 and scheduled_for > $4 and status <> all($5)`, p = [a.bid, low, to, stamp(a.now), [...CLOSED, 'خرج للتوصيل']]
    const at = (r: Row) => stamp(parse(r.scheduled_for).minus({ minutes: before }))
    const kept = (f: Found, r: Row, born: string): Found[] => (born <= f.at ? [{ ...f, expect: { scheduled_for: r.scheduled_for } }] : [])
    return [
      ...(await x.q(`${ORDER} ${own.replaceAll('scheduled_for', 'o.scheduled_for').replace('and status', 'and o.status')}`, p)).flatMap((r) => kept(order(r, `order:${r.id}:at:${r.scheduled_for}`, at(r)), r, r.created_at)),
      ...(await x.q(`${PREP} ${own.replaceAll('scheduled_for', 'p.scheduled_for').replace('and status', 'and p.status')}`, p)).flatMap((r) => kept(prep(r, `prep:${r.id}:at:${r.scheduled_for}`, at(r)), r, r.activated_at)),
    ]
  },
}
async function due(x: Ctx, a: Ask, ahead: number): Promise<Found[]> {
  const at = atHour(a); if (!at) return []
  const the = day(addDays(a.now, ahead))
  // المتبقّي يُحسب ساعةَ الإرسال بقاعدة النظام نفسها (CustomerInvoice::outstanding): المسدّدةُ تُتخطّى هناك
  return (await x.q(`${INVOICE} and i.due_at = $2`, [a.bid, the])).map((r) => ({ ...invoice(r, `invoice:${r.id}:due:${the}:${ahead}`, at), expect: { owes: true } }))
}
/** كسبٌ بشراءٍ أو سداد. وتكتب ‎earn‎ أيضًا لما رُدّ من نقاطٍ مستبدلةٍ عند الإرجاع والإلغاء، ولتصحيح الفواتير، ولأرصدة ملفٍّ مستورد: لا شيءَ منها كسب */
const EARNED = `(t.order_id is not null and t.source_key is null and coalesce(t.note, '') not like 'تصحيح%' or t.source_key like 'link:%')
      and not exists (select 1 from point_transactions e where e.order_id = t.order_id and e.type = 'earn' and e.id < t.id)`
async function points(x: Ctx, a: Ask, keep: (r: Row) => boolean, tag: string): Promise<Found[]> {
  return (await x.q(`select t.id, t.points, t.balance_after, t.created_at, ${CUSTOMER} from point_transactions t join customers c on c.id = t.customer_id and c.business_id = t.business_id and c.deleted_at is null
    where t.business_id = $1 and t.type = 'earn' and t.points > 0 and t.created_at >= $2 and t.id > $3 and ${EARNED}`, [a.bid, a.from, await floor(x, 'point_transactions', a.from)])).filter(keep)
    .map((r) => ({ key: tag === 'earned' ? `points:${r.id}` : `customer:${r.customer_id}:${tag}`, at: r.created_at, ...who(r), label: r.name, ref: 'customer', id: Number(r.customer_id), values: { points: r.points, points_balance: r.balance_after }, test: { points: Number(r.points) } }))
}

// ── لوحةُ التجهيز ──
/** ما على اللوحة وتبدّلت حالتُه منذ آخر مرّة. يُسأل داخل معاملةٍ تكتب ما وُجد ثمّ تُعلّمه (‎mark‎): لا يضيع بينهما ولا يتكرّر */
export async function moved(x: Ctx, bid: number, now: DateTime): Promise<{ found: Found[]; mark: () => Promise<void> }> {
  const low = stamp(now.minus({ minutes: LOOKBACK_MINUTES })), last = await x.one("select updated_at from whatsapp_flow_marks where business_id = $1 and kind = 'seen' and subject_id = 0", [bid])
  // غبنا عن اللوحة أكثرَ ممّا نرى إلى الوراء (مفتاحٌ أُغلق، أو خادمٌ توقّف): العلاماتُ قديمة، وما تبدّل في الغياب لا يُعرف متى. يُبدأ من حالها الآن بصمت
  if (!last || last.updated_at < low) return { found: [], mark: async () => { for (const sql of BASELINE) await x.q(sql, baselineArgs(sql, bid, now)) } }
  const since = await floor(x, 'orders', low)
  const both = [
    ...(await x.q(`${ORDER} and ${ON_BOARD} and o.updated_at >= $2 and o.id in (select id from orders where business_id = $1 and status = any($3) union select id from orders where business_id = $1 and id > $4
      union select subject_id from whatsapp_flow_marks where business_id = $1 and kind = 'order' and value <> all($5))`, [bid, low, STATUSES.filter((s) => !(CLOSED as readonly string[]).includes(s)), since, CLOSED])).map((r) => ({ kind: 'order', r, f: order(r, `order:${r.id}:${r.status}`, r.updated_at), born: r.created_at as string })),
    ...(await x.q(`${PREP} and p.updated_at >= $2`, [bid, low])).map((r) => ({ kind: 'prep', r, f: prep(r, `prep:${r.id}:${r.status}`, r.status_changed_at ?? r.activated_at), born: r.activated_at as string })),
  ]
  const known = new Map<string, string>()
  for (const kind of ['order', 'prep']) {
    const ids = both.filter((b) => b.kind === kind).map((b) => b.f.id)
    if (ids.length) for (const m of await x.q('select subject_id, value from whatsapp_flow_marks where business_id = $1 and kind = $2 and subject_id = any($3::bigint[])', [bid, kind, ids])) known.set(kind + m.subject_id, m.value)
  }
  const next = both.filter((b) => known.get(b.kind + b.f.id) !== b.r.status)
  // بلا علامةٍ: وُلد للتوّ فحالتُه حدث، أو قديمٌ لم نره مغلقًا فيُعلَّم بصمت
  const found = next.filter((b) => known.has(b.kind + b.f.id) || b.born >= low).map((b) => ({ ...b.f, born: b.born, seen: known.has(b.kind + b.f.id), expect: { status: b.r.status } }))
  return {
    found,
    mark: async () => {
      for (const b of next) await x.q(`insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) values ($1, $2, $3, $4, $5)
        on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at`, [bid, b.kind, b.f.id, b.r.status, stamp(now)])
      await x.q(SEEN, [bid, stamp(now)])
    },
  }
}
/** خطُّ البداية ساعةَ النشر: ما على اللوحة الآن معروفٌ بحالته، فلا يُراسَل عنه حتى يتحرّك */
const SEEN = `insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) values ($1, 'seen', 0, '', $2) on conflict (business_id, kind, subject_id) do update set updated_at = excluded.updated_at`
export const baselineArgs = (sql: string, bid: number, now: DateTime): unknown[] => [bid, stamp(now), CLOSED, stamp(now.minus({ minutes: LOOKBACK_MINUTES }))].slice(0, sql.includes('$4') ? 4 : 2)
export const BASELINE = [
  SEEN,
  // علاماتٌ من مرّةٍ سابقة لطلباتٍ أُغلقت منذئذٍ: تُحدَّث كلُّها، وإلّا حُسب إغلاقُها القديمُ حدثًا يومَ يُمسّ الطلبُ لسببٍ آخر
  `update whatsapp_flow_marks m set value = o.status, updated_at = $2 from orders o where m.business_id = $1 and m.kind = 'order' and o.id = m.subject_id and o.business_id = $1 and o.status <> m.value`,
  `update whatsapp_flow_marks m set value = p.status, updated_at = $2 from customer_invoice_preparations p where m.business_id = $1 and m.kind = 'prep' and p.id = m.subject_id and p.business_id = $1 and p.status <> m.value`,
  `insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) select o.business_id, 'order', o.id, o.status, $2 from orders o where o.business_id = $1 and not o.is_held and ${ON_BOARD} and (o.status <> all($3) or o.updated_at >= $4)
    on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at`,
  `insert into whatsapp_flow_marks (business_id, kind, subject_id, value, updated_at) select p.business_id, 'prep', p.id, p.status, $2 from customer_invoice_preparations p where p.business_id = $1 and p.activated_at is not null and p.status is not null and (p.status <> all($3) or p.updated_at >= $4)
    on conflict (business_id, kind, subject_id) do update set value = excluded.value, updated_at = excluded.updated_at`,
]
export const isStatus = (v: unknown): boolean => (STATUSES as readonly unknown[]).includes(v)
