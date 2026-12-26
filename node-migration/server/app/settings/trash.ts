/** C4 — المحذوفات: TrashController::index. قراءةٌ وحدها؛ واستعادةُ الفرع في branches.ts وما سواه لأقسامه */
import { carbonParse, formatTime } from '../core/validation/timelib.js'
import { C } from './constants.js'
import type { Ctx, Reply } from './http.js'
import * as P from './permissions.js'
import { all } from './rows.js'
import { readSetting } from './settings.js'

type Row = Record<string, any>
const { WINDOW_DAYS, STOCK_LOSS_METHOD, EXPENSE, PAID, SOLD_SQL, KEPT_SQL, CUSTOMER_KEPT_SQL } =
  C.TRASH
const NOW_AT = `(now() at time zone '${C.APP_TZ}')`
const RECENT = `deleted_at >= ${NOW_AT} - interval '${WINDOW_DAYS} days'`

/** المحذوفُ من جدول، ومن حذفه (آخرُ سطر حذفٍ في السجلّ)، وكم بقي له قبل أن يُمحى */
const deleted = (
  c: Ctx,
  table: string,
  type: string,
  columns: string,
  where: string
): Promise<Row[]> => {
  // till_review_owner_only على السجلّ لا يمسّ هذه الأنواع
  const by = `(select l.user_name from activity_logs l where l.subject_id = ${table}.id and l.subject_type = '${type}' and l.action = 'deleted' order by l.id desc limit 1)`
  const left = `greatest(0, ${WINDOW_DAYS} - floor(extract(epoch from (${NOW_AT} - deleted_at)) / 86400))::int`
  return all(
    `select id::int as id, ${columns}, to_char(deleted_at, 'YYYY-MM-DD HH24:MI') as "deletedAt", ${by} as "deletedBy", ${left} as "daysLeft"
       from ${table} where business_id = $1 and deleted_at is not null and (${where}) order by ${table}.deleted_at desc`,
    [c.bid]
  )
}

/** ‎BooksPeriod::context‎: آخرُ يومٍ مقفل (بالدفاتر أو بالإقرار)، وهل أُعلن قفلٌ أصلًا */
async function period(c: Ctx) {
  const day = (v: string | null) => (v ? formatTime(carbonParse(v)!, 'Y-m-d') : null)
  const books = day(await readSetting(c.bid, 'books_closed_through'))
  const filed = day(await readSetting(c.bid, 'vat_filed_through'))
  const closed =
    [books, filed]
      .filter((d) => d !== null)
      .sort()
      .at(-1) ?? null
  return { closed, declared: books !== null, owner: P.isOwner(c.user) }
}
type Period = Awaited<ReturnType<typeof period>>
/** ‎BooksPeriod::describe‎: أيعبر القيدُ شهرَه؟ وهل يُسمح بتاريخه الأصليّ */
export function describe(p: Period, date: string | null, today: string) {
  const crosses = date !== null && date.slice(0, 7) !== today.slice(0, 7)
  if (!crosses)
    return {
      crosses,
      entry_date: date,
      status: null,
      original_allowed: false,
      closed_through: p.closed,
    }
  const status =
    p.closed && date <= p.closed
      ? 'closed'
      : date.slice(0, 7) > today.slice(0, 7) || p.declared
        ? 'open'
        : 'unknown'
  return {
    crosses,
    entry_date: date,
    status,
    original_allowed: status === 'open' && p.owner,
    closed_through: p.closed,
  }
}

const ENTRY = `journal_entries j where j.sourceable_type = '${EXPENSE}' and j.sourceable_id = expenses.id`
const MOVED = `transactions t where t.id = expenses.transaction_id and t.journal_entry_id is not null`
async function expenses(c: Ctx) {
  const rows = await deleted(
    c,
    'expenses',
    'expense',
    `reference, coalesce(nullif(description, ''), type) as title, amount, to_char(spent_at, 'YYYY-MM-DD') as "spentAt", method = '${STOCK_LOSS_METHOD}' as loss, payroll_key is not null as payroll,
     (status is null or status = '${PAID}') as paid, exists (select 1 from ${ENTRY}) as posted, exists (select 1 from ${MOVED}) as moved,
     exists (select 1 from ${ENTRY} and j.reversed_at is null and j.reverses_id is null) as live,
     exists (select 1 from transactions t join journal_entries j on j.id = t.journal_entry_id and j.reversed_at is null where t.id = expenses.transaction_id) as moving,
     (select to_char(j.entry_date, 'YYYY-MM-DD') from ${ENTRY} and j.reverses_id is not null order by j.id desc limit 1) as reversal, to_char(${NOW_AT}, 'YYYY-MM-DD') as today`,
    `${RECENT} or exists (select 1 from ${ENTRY}) or exists (select 1 from ${MOVED}) or method = '${STOCK_LOSS_METHOD}'`
  )
  const books = await period(c)
  return rows.map((e) => {
    // ‎Books::restorePosting‎: أيكتب الردُّ قيدًا، وبأيّ تاريخ
    const posts = e.paid && !e.live && !e.payroll && !e.loss && !e.moving
    const kept = e.posted || e.moved || e.loss
    return {
      id: e.id,
      reference: e.reference,
      title: e.title,
      amount: Number(e.amount),
      spentAt: e.spentAt,
      deletedAt: e.deletedAt,
      deletedBy: e.deletedBy,
      kept,
      daysLeft: kept ? null : e.daysLeft,
      correction: describe(books, posts ? (e.reversal ?? e.spentAt ?? e.today) : null, e.today),
      correctionSubject: posts && e.reversal === null ? 'unposted' : 'deletion',
      stillCounted: e.live || e.moving || (e.loss && e.reversal === null),
    }
  })
}
/** ‎TrashController::panelData‎ — تقرؤها أيضًا الإعدادات ← المحذوفات */
export async function trashData(c: Ctx) {
  const products = await deleted(
    c,
    'products',
    'product',
    'name, sku, price, quantity',
    `${RECENT} or ${SOLD_SQL} or ${KEPT_SQL}`
  )
  const branches = await deleted(c, 'branches', 'branch', 'name, address', 'true')
  const customers = await deleted(
    c,
    'customers',
    'customer',
    'name, phone, points::int as points',
    // من له مستندٌ ماليّ لا يُمحى، فلا يُخفى بانقضاء المهلة
    `${RECENT} or ${CUSTOMER_KEPT_SQL}`
  )
  return {
    products: products.map((p) => ({ ...p, price: Number(p.price) })),
    expenses: await expenses(c),
    customers,
    trashedBranches: branches.map(({ daysLeft: _left, ...b }) => b),
    windowDays: WINDOW_DAYS,
    mayRestoreExpenses: P.may(c.user, C.PERMISSIONS.EXPENSE_DELETE),
  }
}
export const index = async (c: Ctx): Promise<Reply> => ({
  page: 'Admin/Settings/Trash',
  props: await trashData(c),
})
