/** C7 — ما تقرؤه شاشاتُ الرواتب وتكتبه من App\Support ونماذجها: المسيرةُ وسطورُها والسلفُ والحمايةُ الاجتماعيّة */
import { num, type Casts, type Row } from '../../console/ctx.js'
import { type DateTime, day, parse } from '../../console/clock.js'
import { syncMonth } from '../../console/support/payroll.js'
import { policyOn } from '../../console/support/policies.js'
import { round3 } from '../../t3/money.js'
import { trim } from '../../core/validation/php.js'
import type { X } from '../core.js'
import { amount, of, socialProtection } from './payroll_rules.js'

export const DRAFT = 'مسودة'
export const APPROVED = 'معتمدة'
export const PAID = 'مصروفة'
export const RUN = 'App\\Models\\PayrollRun'
export const RUN_CASTS: Casts = { gross: 'dec3', deductions: 'dec3', net: 'dec3', approved_at: 'datetime', paid_at: 'datetime' }
export const LINE_CASTS: Casts = {
  basic: 'dec3', allowances: 'dec3', overtime: 'dec3', deductions: 'dec3', net: 'dec3', paid_amount: 'dec3', paid: 'bool', paid_at: 'datetime',
  eosb_accrued: 'dec3', sp_employer: 'dec3', sp_employee: 'dec3', penalty_held: 'dec3',
}
/** قيمةُ عمودٍ محوَّلٍ decimal:3 كما يقرؤها النموذج قبل حفظها */
export const dec3 = (v: unknown) => round3(num(v))
export const ym = (d: string | null) => d?.slice(0, 7) ?? null
export const endOfMonth = (period: string): DateTime => parse(period).endOf('month')

export const linesOf = (x: X, runId: number) => x.q('select * from payroll_lines where payroll_run_id = $1 order by id asc', [runId])
/** PayrollLine::remaining */
export const remaining = (l: Row) => (l.paid ? 0 : round3(Math.max(0, num(l.net) - num(l.paid_amount))))
/** PayrollLine::computeNet */
export const computeNet = (l: Row) =>
  round3(Math.max(0, dec3(l.basic) + dec3(l.allowances) + dec3(l.overtime) - dec3(l.deductions) - dec3(l.sp_employee)))
/** PayrollRun::recalculate */
export async function recalculate(x: X, run: Row): Promise<void> {
  const t = (await x.one('select coalesce(sum(basic + allowances + overtime), 0) as g, coalesce(sum(deductions), 0) as d, coalesce(sum(net), 0) as n from payroll_lines where payroll_run_id = $1', [run.id]))!
  await x.update('payroll_runs', run, { gross: t.g, deductions: t.d, net: t.n }, RUN_CASTS)
}
/** PayrollRunController::unpaidNet */
export const unpaidNet = async (x: X, runId: number) =>
  round3(num(await x.value('select sum(net - paid_amount) from payroll_lines where payroll_run_id = $1 and paid = false', [runId])))
/** PayrollAccruals::safely — مرآةُ المصروف لا تُسقط ما كُتب */
export async function mirror(x: X, bid: number, period: string): Promise<void> {
  try {
    await syncMonth(x, bid, parse(period))
  } catch (e) {
    x.report(e)
  }
}

/** EmployeeAdvance::reserved / remaining — ما بقي من السلفة بعد أقساطها (كلِّها، أو المعتمدِ منها) */
export async function advanceLeft(x: X, a: Row, o: { approvedOnly?: boolean; exceptLine?: number } = {}): Promise<number> {
  const sum = await x.value(
    `select sum(d.amount) from payroll_deductions d where d.employee_advance_id = $1${o.exceptLine ? ' and d.payroll_line_id != $2' : ''}${
      o.approvedOnly ? ` and exists (select 1 from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where l.id = d.payroll_line_id and r.status != '${DRAFT}')` : ''
    }`,
    o.exceptLine ? [a.id, o.exceptLine] : [a.id]
  )
  return round3(num(a.amount) - num(sum))
}

/** SocialProtection::rowsOn */
export const ratesOn = (x: X, bid: number, on: DateTime) =>
  x.q('select * from social_protection_rates where business_id = $1 and effective_from <= $2 and (effective_to is null or effective_to >= $2) order by branch_code asc, party asc, id asc', [bid, day(on)])
export const branchKey = (code: string) => trim(code).toLowerCase()

/** PayrollRunController::runDetail */
export async function runDetail(x: X, run: Row) {
  const lines = await linesOf(x, run.id)
  const lineIds = lines.map((l) => l.id)
  const users = lines.map((l) => l.user_id).filter((u) => u)
  const editable = run.status === DRAFT
  const bid = run.business_id
  const items = await x.q('select * from payroll_deductions where payroll_line_id = any($1)', [lineIds])
  const advances = editable ? await x.q('select * from employee_advances where business_id = $1 and user_id = any($2)', [bid, users]) : []
  const spOn = await policyOn(x, bid, 'payroll_social_protection')
  const rates = spOn ? await ratesOn(x, bid, endOfMonth(run.period)) : []
  const covered = new Map(
    spOn && editable ? (await x.q('select id, social_protection_covered as c from users where business_id = $1 and id = any($2) and deleted_at is null', [bid, users])).map((u) => [u.id, u.c]) : []
  )
  const out = []
  for (const l of lines) {
    const open = []
    for (const a of advances.filter((r) => r.user_id === l.user_id)) {
      const left = Math.max(0, await advanceLeft(x, a, { exceptLine: l.id }))
      if (left > 0) open.push({ id: a.id, granted_on: a.granted_on, note: a.note, left })
    }
    const optional = (v: unknown) => (v === null ? null : num(v))
    out.push({
      id: l.id,
      name: l.employee_name,
      basic: num(l.basic),
      allowances: num(l.allowances),
      overtime: num(l.overtime),
      deductions: num(l.deductions),
      net: num(l.net),
      paid: l.paid,
      paid_amount: num(l.paid_amount),
      remaining: remaining(l),
      paid_at: l.paid_at?.slice(0, 10) ?? null,
      method: l.payment_method,
      notes: l.notes,
      sp_employee: l.sp_employee !== null ? num(l.sp_employee) : covered.get(l.user_id) ? amount(socialProtection(rates, of(l.basic), of(l.allowances)).employee) : null,
      sp_employer: optional(l.sp_employer),
      eosb_accrued: optional(l.eosb_accrued),
      penalty_held: optional(l.penalty_held),
      items: items
        .filter((i) => i.payroll_line_id === l.id)
        .map((i) => ({
          type: i.type,
          amount: num(i.amount),
          reason: i.reason,
          employee_advance_id: i.employee_advance_id,
          penalty_notice_on: i.penalty_notice_on,
          penalty_hearing_on: i.penalty_hearing_on,
          penalty_days: optional(i.penalty_days),
        })),
      advances: open,
    })
  }
  return {
    id: run.id,
    number: run.number,
    period: ym(run.period),
    status: run.status,
    compliance: {
      social_protection: spOn,
      social_protection_rates: rates.length,
      eosb: await policyOn(x, bid, 'payroll_eosb'),
      penalty_liability: await policyOn(x, bid, 'payroll_penalty_liability'),
    },
    editable,
    addable: editable
      ? (await x.q('select id, name, status, basic_salary, allowances from users where business_id = $1 and not (id = any($2)) and deleted_at is null order by name asc', [bid, users])).map((u) => ({
          id: u.id,
          name: u.name,
          status: u.status,
          basic: num(u.basic_salary),
          allowances: num(u.allowances),
        }))
      : [],
    gross: num(run.gross),
    deductions: num(run.deductions),
    net: num(run.net),
    approved_at: run.approved_at?.slice(0, 10) ?? null,
    paid_at: run.paid_at?.slice(0, 10) ?? null,
    lines: out,
  }
}
