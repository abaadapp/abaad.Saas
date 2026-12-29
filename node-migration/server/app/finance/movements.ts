/** C7 — الحركاتُ الماليّة: Admin\FinanceController وTransactionsList وBooks::recordMovement */
import { createHash } from 'node:crypto'
import * as rules from '../core/validation/generated/admin_finance_controller.js'
import { jsonEncode, str, trim } from '../core/validation/php.js'
import { num, type Row } from '../console/ctx.js'
import { now, stamp, type DateTime } from '../console/clock.js'
import { expenseAccount } from '../console/support/books.js'
import { LedgerRefused } from '../console/support/ledger.js'
import { baisa, round3 } from '../t3/money.js'
import { NOT_CANCELLED } from '../reports/report_data.js'
import { compile, raw, sql } from '../reports/sql.js'
import { Period } from '../reports/period.js'
import type { Reply } from '../settings/http.js'
import { AUTOMATIC, MOVEMENTS } from './constants.js'
import { branchId, carbon, given, jsonUnicode, only, orderBy, paginate, perPage, query, runtimeMessage, sortParams, term, toast, today, type F } from './core.js'
import { PERM } from '../purchases/ctx.js'
import { type Ack, ackFrom, clearExpense, type Desk, log as logOverlap, OverlapRefused } from '../purchases/support/overlap.js'
import { cut, ensureSystemAccounts, post } from './support/ledger.js'
import { periodOf, screen } from './support/reports.js'

const TRANSACTION = 'App\\Models\\Transaction'
const SORTS = { reference: 'reference', date: 'occurred_at', description: 'description', amount: 'amount' }
type Kind = keyof typeof MOVEMENTS
/** Books::label */
export const label = (f: F, kind: string | null): string =>
  f.t(MOVEMENTS[kind as Kind]?.label ?? (AUTOMATIC as Record<string, string>)[kind ?? ''] ?? 'حركة')

/** Transaction::isCancelled */
const cancelled = (r: Row): boolean =>
  r.kind === 'supplier_payment' && r.journal_entry_id !== null ? r.unwound : r.pay_cancelled !== null || (r.order_id !== null && r.order_status === 'ملغي')

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  const period = periodOf(f, (c) => Period.all(c), ['dates'])
  const s = term(f)
  const kind = query(f, 'kind')
  const like = `%${s}%`
  const where = sql`where business_id = ${bid}${given(s) ? sql` and (reference ilike ${like} or description ilike ${like})` : raw('')}${given(kind) ? sql` and kind = ${kind}` : raw('')}${period.bound('occurred_at')}`
  const live = compile(sql`${where} and deleted_at is null`)
  const sums = compile(sql`select type, coalesce(sum(amount), 0) as total from transactions ${where}${NOT_CANCELLED} group by type`)
  const totals = new Map((await x.q(sums.text, sums.values as any[])).map((r) => [r.type, round3(num(r.total))]))
  const { rows, meta } = await paginate(f, {
    select: `select transactions.*, (select number from orders o where o.id = transactions.order_id) as order_number, (select status from orders o where o.id = transactions.order_id) as order_status,
      (select cancelled_at from customer_payments p where p.id = transactions.customer_payment_id) as pay_cancelled, exists (select 1 from journal_entries e where e.reverses_id = transactions.journal_entry_id) as unwound`,
    from: `from transactions ${live.text}`,
    values: live.values,
    order: `${orderBy(f, SORTS, 'occurred_at desc')}, id desc`,
    per: perPage(f, 20),
  })
  return {
    page: 'Admin/Finance/Transactions',
    props: {
      rows: rows.map((t) => ({
        id: t.id,
        reference: t.reference,
        date: t.occurred_at?.slice(0, 16) ?? null,
        description: t.description,
        method: t.method,
        type: t.type,
        kind: t.kind,
        kind_label: label(f, t.kind),
        amount: num(t.amount),
        employee: t.employee_name,
        posted: t.journal_entry_id !== null,
        cancelled: cancelled(t),
        invoice: t.order_number,
      })),
      pagination: meta,
      filters: { ...period.params, ...only(f, 'q', 'kind'), ...sortParams(f, SORTS) },
      period: await screen(f, period),
      sorts: Object.keys(SORTS),
      movements: Object.entries(MOVEMENTS).map(([value, m]) => ({ value, label: f.t(m.label), hint: f.t(m.hint), asks: m.asks ? f.t(m.asks) : null, direction: m.direction })),
      kinds: (await x.q('select distinct "kind" from "transactions" where "business_id" = $1 and "transactions"."deleted_at" is null', [bid]))
        .map((r) => r.kind)
        .filter(given)
        .map((k) => ({ value: k, label: label(f, k) })),
      expenseTypes: (await x.q('select name from expense_types where business_id = $1 order by name asc', [bid])).map((r) => r.name),
      summary: { in: totals.get('دخل') ?? 0, out: totals.get('مصروف') ?? 0, transfers: totals.get('تحويل') ?? 0 },
      today: today(),
    },
  }
}

type Move = { kind: Kind; amount: number; side: string | null; at: DateTime; description: string; branch: number | null; uuid: string | null; expenseType: string | null; fingerprint: string | null }
export async function store(f: F): Promise<Reply> {
  const { x } = f
  const data = await f.r.validateSet(rules.store())
  const kind = data.kind as Kind
  const asks = MOVEMENTS[kind].asks !== null
  if (asks && !given(data.side ?? null)) return { back: true, errors: { side: f.t('اختر: من الصندوق أم من البنك؟') } }
  const ack = await ackFrom(f.r)
  let row: Row
  let replayed: boolean
  try {
    ;({ row, replayed } = await recordMovement(f, data, asks, ack))
  } catch (e) {
    if (e instanceof OverlapRefused) return { back: true, errors: { overlap: e.message } }
    return { back: true, errors: { amount: runtimeMessage(e, f.t) } }
  }
  if (replayed) return toast(f.t('هذه الحركة سُجّلت من قبل (:n) — ولم تُكتب ثانيةً.', { n: row.reference }), 'info')
  await x.log('created', `سجّل حركة ${label(f, kind)} بقيمة ${str(data.amount)}`, { subjectId: row.id })
  return toast(f.t('سُجّلت الحركة ورُحّلت إلى الدفتر'))
}
/** Books::recordMovement — بمفتاح المحاولة لا تُكتب الحركةُ مرّتين، وللمصروف بصمةٌ تردّ مفتاحًا أُعيد لغير ما كُتب به */
async function recordMovement(f: F, data: Row, asks: boolean, ack: Ack): Promise<{ row: Row; replayed: boolean }> {
  const { x, bid } = f
  const kind = data.kind as Kind
  const amount = round3(num(data.amount))
  if (amount < 0.001) throw new LedgerRefused(f.t('المبلغ يجب أن يكون أكبر من صفر'))
  const branch = await branchId(f)
  const side = asks ? (data.side ?? 'cash') : null
  const typed = trim(str(data.description ?? ''))
  const m: Move = {
    kind,
    amount,
    side,
    at: given(data.occurred_at ?? null) ? carbon(data.occurred_at) : now(),
    description: given(typed) ? typed : label(f, kind),
    branch,
    uuid: given(data.client_uuid ?? null) ? data.client_uuid : null,
    expenseType: data.expense_type ?? null,
    fingerprint: null,
  }
  await ensureSystemAccounts(x, bid)
  if (kind === 'expense' && m.uuid)
    m.fingerprint = createHash('sha256')
      .update(
        jsonUnicode({
          business: bid,
          kind,
          amount: baisa(amount),
          side,
          description: m.description,
          expense_type: trim(str(data.expense_type ?? '')),
          occurred_at: trim(str(data.occurred_at ?? '')),
          branch,
          user: f.uid,
        })
      )
      .digest('hex')
  try {
    return await x.tx(() => write(f, m, ack))
  } catch (e) {
    // السباقُ على المفتاح نفسه: الفهرسُ الفريد يردّ الثاني فيُجاب بما كتبه الأوّل
    if ((e as any)?.code !== '23505' || m.fingerprint === null) throw e
    const earlier = await x.one('select * from expenses where business_id = $1 and request_key = $2 limit 1', [bid, m.uuid])
    const existing = earlier?.transaction_id && (await x.one('select * from transactions where id = $1 and deleted_at is null', [earlier.transaction_id]))
    if (!existing) throw e
    return replay(f, existing, m.fingerprint, earlier)
  }
}
async function replay(f: F, existing: Row, fingerprint: string, given_: Row | null): Promise<{ row: Row; replayed: boolean }> {
  const expense = given_ ?? (await f.x.one('select * from expenses where transaction_id = $1 limit 1', [existing.id]))
  if (existing.kind !== 'expense' || (expense && expense.request_fingerprint !== null && expense.request_fingerprint !== fingerprint))
    throw new LedgerRefused(f.t('معرّف هذه الحركة استُعمل لحركةٍ بتفاصيل أخرى — لم يُكتب شيء. افتح النموذج من جديد.'))
  return { row: existing, replayed: true }
}
async function write(f: F, m: Move, ack: Ack): Promise<{ row: Row; replayed: boolean }> {
  const { x, bid } = f
  await x.q('select id from businesses where id = $1 for update', [bid])
  if (m.uuid) {
    const existing = await x.one('select * from transactions where business_id = $1 and client_uuid = $2 and deleted_at is null limit 1 for update', [bid, m.uuid])
    if (existing) return m.fingerprint === null ? { row: existing, replayed: false } : replay(f, existing, m.fingerprint, null)
  }
  const recipe = MOVEMENTS[m.kind]
  const desk: Desk = {
    x,
    bid,
    by: { id: f.uid, overrides: f.may(PERM.INVOICE_OVERRIDE) },
    log: (description, id) => x.log('created', description, { subjectId: id, subjectType: 'expense' }),
  }
  // مصروفٌ من هذا الباب كمصروف شاشته: قد يغطّي سندات مورّدين سُجّلت — تحت القفل وبعد سؤال الإعادة
  const overlap = m.kind === 'expense' ? await clearExpense(desk, trim(m.expenseType ?? ''), m.amount, m.at.toFormat('yyyy-MM-dd'), ack) : null
  const last = await x.value(`select reference from transactions where business_id = $1 and reference like 'TRX-%' order by id desc limit 1`, [bid])
  const row = await x.insert('transactions', {
    business_id: bid,
    branch_id: m.branch,
    reference: 'TRX-' + String((last ? Math.trunc(num(last.slice(4))) : 0) + 1).padStart(6, '0'),
    client_uuid: m.uuid,
    description: m.description,
    method: (m.side ?? 'bank') === 'bank' ? 'تحويل بنكي' : 'نقدي',
    type: recipe.direction,
    kind: m.kind,
    amount: m.amount,
    employee_name: f.c.user.name,
    occurred_at: stamp(m.at),
  })
  if (m.kind === 'expense') {
    const previous = await x.value('select reference from expenses where business_id = $1 and reference is not null order by id desc limit 1', [bid])
    const digits = previous ? /(\d+)\n?$/.exec(previous) : null
    const type = trim(m.expenseType ?? '')
    const expense = await x.insert('expenses', {
      overlap_ack: overlap && jsonEncode(overlap),
      business_id: bid,
      reference: 'EXP-' + (digits ? Number(digits[1]) + 1 : 1001),
      type: given(type) ? type : f.t('مصروف عام'),
      description: row.description,
      amount: row.amount,
      method: row.method,
      employee_name: f.c.user.name,
      spent_at: m.at.toFormat('yyyy-MM-dd'),
      transaction_id: row.id,
      request_key: m.fingerprint === null ? null : m.uuid,
      request_fingerprint: m.fingerprint,
      branch_id: m.branch,
    })
    if (overlap) await logOverlap(desk, `المصروف ${expense.reference}`, overlap, Number(expense.id))
  }
  const account = async (key: string) => (key === '@side' ? (m.side ?? 'cash') : key === '@expense' ? expenseAccount(x, m.expenseType, bid) : key)
  const entry = await post(x, {
    bid,
    description: row.description,
    lines: [
      { account: await account(recipe.debit), debit: num(row.amount) },
      { account: await account(recipe.credit), credit: num(row.amount) },
    ],
    date: m.at,
    source: cut(label(f, m.kind), 30),
    branchId: m.branch,
    userId: f.uid,
    from: { type: TRANSACTION, id: row.id, business_id: bid },
  })
  await x.update('transactions', row, { journal_entry_id: entry.id })
  return { row, replayed: false }
}
