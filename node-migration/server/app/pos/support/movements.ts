/** C5 — Books::recordMovement: القيدُ المبسّط من الدرج (مصروف، دخل آخر، مالك، تحويل). الدفترُ من C3 */
import { createHash } from 'node:crypto'
import { now, stamp } from '../../console/clock.js'
import { ensureSystemAccounts, post } from '../../console/support/ledger.js'
import { expenseAccount } from '../../console/support/books.js'
import { jsonEncode, trim } from '../../core/validation/php.js'
import { PERM } from '../../purchases/ctx.js'
import { type Ack, clearExpense, type Desk, log as logOverlap, NO_ACK } from '../../purchases/support/overlap.js'
import * as P from '../../settings/permissions.js'
import { first } from './conn.js'
import { baisa, round3 } from '../../t3/money.js'
import type { Ctx } from '../http.js'
import { C } from '../constants.js'
import { json } from './json.js'
import { num, type Row, type Work } from './work.js'

type Recipe = { label: string; hint: string; direction: string; asks: string | null; debit: string; credit: string }
const MOVEMENTS = C.MOVEMENTS as Record<string, Recipe>
/** RuntimeException — تُعرض على حقل المبلغ */
export class Refused extends Error {}
export const label = (c: Pick<Ctx, 't'>, kind: string) => c.t(MOVEMENTS[kind].label)
export const options = (c: Ctx) =>
  Object.entries(MOVEMENTS).map(([value, m]) => ({ value, label: c.t(m.label), hint: c.t(m.hint), asks: m.asks === null ? null : c.t(m.asks), direction: m.direction }))

export type Movement = { kind: string; amount: unknown; description: string | null; expense_type: string | null; client_uuid: string | null; branch_id: number | null }
/** ‎$by->may(INVOICE_OVERRIDE)‎ لمن على الصندوق: قد يكون غيرَ الداخل بحسابه */
async function deskOf(x: Work, c: Ctx, userId: number | null): Promise<Desk> {
  const user = userId === null ? null : userId === Number(c.user.id) ? c.user : await first('select * from users where id = $1 and deleted_at is null', [userId])
  return {
    x, bid: c.bid, by: { id: user && userId, overrides: user !== null && P.may({ ...user, flags: c.user.flags } as P.User, PERM.INVOICE_OVERRIDE) },
    log: (description, id) => x.log('created', description, { subjectId: id, subjectType: 'expense' }),
  }
}
export async function record(x: Work, c: Ctx, m: Movement, userId: number | null, employee: string, ack: Ack = NO_ACK): Promise<{ row: Row; replayed: boolean }> {
  const recipe = MOVEMENTS[m.kind]
  const amount = round3(num(m.amount))
  if (amount < 0.001) throw new Refused(c.t('المبلغ يجب أن يكون أكبر من صفر'))
  const side = recipe.asks === null ? null : 'cash'
  const description = trim(m.description ?? '') || label(c, m.kind)
  const key = m.client_uuid !== null && m.client_uuid !== '' && m.client_uuid !== '0' ? m.client_uuid : null
  await ensureSystemAccounts(x, c.bid)
  const type = trim(m.expense_type ?? '')
  const fingerprint = m.kind === 'expense' && key !== null
    ? createHash('sha256').update(json({ business: c.bid, kind: m.kind, amount: baisa(amount), side, description, expense_type: type, occurred_at: '', branch: m.branch_id, user: userId }, { unicode: true })).digest('hex')
    : null
  const used = () => new Refused(c.t('معرّف هذه الحركة استُعمل لحركةٍ بتفاصيل أخرى — لم يُكتب شيء. افتح النموذج من جديد.'))
  const replayed = async (tx: Row, expense: Row | null) => {
    expense ??= await x.one('select * from expenses where transaction_id = $1 limit 1', [tx.id])
    if (tx.kind !== 'expense' || (expense && expense.request_fingerprint !== null && expense.request_fingerprint !== fingerprint))
      throw used()
    return { row: tx, replayed: true }
  }
  try {
    return await x.tx(async () => {
      await x.q('select id from businesses where id = $1 for update', [c.bid])
      if (key !== null) {
        const existing = await x.one('select * from transactions where business_id = $1 and client_uuid = $2 and deleted_at is null limit 1 for update', [c.bid, key])
        if (existing) return fingerprint === null ? { row: existing, replayed: false } : await replayed(existing, null)
      }
      const at = now()
      // قد يغطّي سندات مورّدين سُجّلت — تحت القفل وبعد سؤال الإعادة
      const desk = m.kind === 'expense' ? await deskOf(x, c, userId) : null
      const overlap = desk && (await clearExpense(desk, type, amount, at.toFormat('yyyy-MM-dd'), ack))
      const last = (await x.one(`select reference from transactions where business_id = $1 and reference like 'TRX-%' order by id desc limit 1`, [c.bid]))?.reference
      const row = await x.insert('transactions', {
        business_id: c.bid, branch_id: m.branch_id, reference: 'TRX-' + String((last ? Number.parseInt(last.slice(4), 10) || 0 : 0) + 1).padStart(6, '0'), client_uuid: m.client_uuid,
        description, method: side === null ? 'تحويل بنكي' : 'نقدي', type: recipe.direction, kind: m.kind, amount, employee_name: employee, occurred_at: stamp(at),
      })
      if (m.kind === 'expense') {
        const ref = (await x.one('select reference from expenses where business_id = $1 and reference is not null order by id desc limit 1', [c.bid]))?.reference
        const digits = /(\d+)$/.exec(ref && ref !== '0' ? ref : '')?.[1]
        const expense = await x.insert('expenses', {
          overlap_ack: overlap && jsonEncode(overlap),
          business_id: c.bid, reference: 'EXP-' + (digits ? Number(digits) + 1 : 1001), type: type && type !== '0' ? type : c.t('مصروف عام'), description, amount: row.amount, method: row.method,
          employee_name: employee, spent_at: row.occurred_at.slice(0, 10), transaction_id: row.id, request_key: fingerprint === null ? null : m.client_uuid, request_fingerprint: fingerprint, branch_id: m.branch_id,
        })
        if (desk && overlap) await logOverlap(desk, `المصروف ${expense.reference}`, overlap, Number(expense.id))
      }
      const account = async (k: string) => (k === '@side' ? 'cash' : k === '@expense' ? await expenseAccount(x, m.expense_type, c.bid) : k)
      const entry = await post(x, {
        bid: c.bid, description,
        lines: [{ account: await account(recipe.debit), debit: num(row.amount) }, { account: await account(recipe.credit), credit: num(row.amount) }],
        date: at, source: [...label(c, m.kind)].slice(0, 30).join(''), branchId: m.branch_id, userId, from: { type: 'App\\Models\\Transaction', id: Number(row.id), business_id: c.bid },
      })
      await x.update('transactions', row, { journal_entry_id: Number(entry.id) })
      return { row, replayed: false }
    })
  } catch (e: any) {
    if (e?.code !== '23505') throw e
    const expense = fingerprint === null ? null : await x.one('select * from expenses where business_id = $1 and request_key = $2 limit 1', [c.bid, key])
    const earlier = expense?.transaction_id ? await x.one('select * from transactions where id = $1 and deleted_at is null', [expense.transaction_id]) : null
    // مصروفٌ حُذفت حركتُه ثمّ أُعيد إرسالُه: خطأُ القاعدة كما هو، ونصُّه للتاجر في المتحكّم (Refusal::message، #482)
    if (!earlier) throw e
    return replayed(earlier, expense)
  }
}
