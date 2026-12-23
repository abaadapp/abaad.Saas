/** C3 — PayrollAccruals::syncMonth وPayrollDraft::open وPayrollExpenseSwitch::on: مصروفُ راتبٍ غيرُ مدفوع لكلّ موظّفٍ وشهر، بلا قيدٍ ولا صرف */
import { type Ctx, type Row, type Casts, num } from '../ctx.js'
import { type DateTime, day, diffDays, now, parse } from '../clock.js'
import { round3 } from '../../t3/money.js'
import { policyOn } from './policies.js'

const TYPE = 'رواتب', PARTIAL = 'مدفوع جزئيًا', PAID = 'مدفوع', UNPAID = 'غير مدفوع'
/** Expense::$casts — وأعمدةُ payroll_* الرقميّة بلا تحويل، فيقارنها Eloquent نصًّا («300» ≠ «300.000») ويكتبها كلَّ مرّة */
const EXPENSE: Casts = { amount: 'dec3', spent_at: 'date', due_date: 'date', payroll_period: 'date' }
const dbError = (e: any) => typeof e?.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)
const ym = (d: DateTime) => d.toFormat('yyyy-MM')

export async function mirrorOn(x: Ctx): Promise<boolean> {
  try { return (await x.one(`select value from settings where business_id is null and key = 'payroll_expense_mirror' order by id desc limit 1`))?.value !== '0' } catch (e) { x.report(e); return false }
}
export const prorating = (x: Ctx, bid: number) => policyOn(x, bid, 'payroll_proration')
export const autoDraft = (x: Ctx, bid: number) => policyOn(x, bid, 'payroll_auto_draft')

/** PayrollDraft::payableEmployees */
async function payable(x: Ctx, bid: number, period: DateTime, prorate: boolean): Promise<Row[]> {
  const base = 'select * from users where business_id = $1 and (basic_salary > 0 or allowances > 0) and deleted_at is null'
  if (!prorate) return x.q(`${base} and status = 'نشط' order by name asc`, [bid])
  return x.q(`${base} and (status = 'نشط' or left_on >= $2) and (hired_on is null or hired_on <= $3) and (left_on is null or left_on >= $2) order by name asc`, [bid, day(period.startOf('month')), day(period.endOf('month'))])
}
/** PayrollDraft::share — حصّةُ الشهر بأيّام التقويم من تاريخَي التعيين والمغادرة */
export function share(hired: string | null, left: string | null, period: DateTime): { share: number; days: number; total: number } {
  const first = period.startOf('month'), last = period.endOf('month')
  const from = hired && parse(hired) > first ? parse(hired) : first
  const to = left && parse(left) < last ? parse(left) : last
  const total = first.daysInMonth!
  const days = to < from ? 0 : Math.min(total, diffDays(from, to) + 1)
  return { share: days / total, days, total }
}

async function nextReference(x: Ctx, bid: number): Promise<string> {
  const last = (await x.one('select reference from expenses where business_id = $1 and reference is not null order by id desc limit 1', [bid]))?.reference
  const m = last ? /(\d+)\n?$/.exec(last) : null
  return 'EXP-' + (m ? Number(m[1]) + 1 : 1001)
}
async function create(x: Ctx, bid: number, period: DateTime, userId: number, values: Row): Promise<boolean> {
  if (!(await x.one('select id from expense_types where business_id = $1 and name = $2 limit 1', [bid, TYPE]))) await x.insert('expense_types', { business_id: bid, name: TYPE, description: x.__('رواتب الموظفين') })
  try {
    await x.tx(async () => x.insert('expenses', {
      business_id: bid, payroll_key: `${bid}:${userId}:${ym(period)}`, payroll_user_id: userId, payroll_period: day(period), type: TYPE, reference: await nextReference(x, bid),
      spent_at: day(period), due_date: day(period.endOf('month')), method: 'نقدي', ...values,
    }))
    return true
  } catch (e) { if (dbError(e)) return false; throw e }
}
const rowOf = (x: Ctx, bid: number, userId: number, period: DateTime) => x.one('select * from expenses where payroll_key = $1 limit 1', [`${bid}:${userId}:${ym(period)}`])

/** ما لا مسيرةَ له بعد: من راتب الموظّف المسجَّل */
async function expected(x: Ctx, bid: number, period: DateTime, u: Row, prorate: boolean): Promise<boolean> {
  const part = prorate ? share(u.hired_on, u.left_on, period).share : 1
  const basic = round3(num(u.basic_salary) * part), allowances = round3(num(u.allowances) * part), amount = round3(basic + allowances)
  if (amount <= 0) return false
  const values: Row = {
    amount, payroll_basic: basic, payroll_allowances: allowances, payroll_deductions: 0,
    description: x.__('راتب :name — :m (متوقَّع)', { name: u.name, m: ym(period) }), employee_name: u.name,
  }
  const row = await rowOf(x, bid, Number(u.id), period)
  if (row) {
    if (row.deleted_at !== null || num(row.payroll_paid) > 0) return false
    await x.update('expenses', row, { ...values, payroll_run_id: null, payroll_line_id: null, status: UNPAID }, EXPENSE)
    return false
  }
  return create(x, bid, period, Number(u.id), { ...values, status: UNPAID })
}
/** وما له سطرٌ في مسيرة: من السطر نفسه وما صُرف منه */
async function fromLine(x: Ctx, bid: number, period: DateTime, run: Row, line: Row): Promise<boolean> {
  const net = round3(num(line.net)), gross = round3(num(line.basic) + num(line.allowances) + num(line.overtime))
  const paid = line.paid ? net : Math.min(net, round3(num(line.paid_amount)))
  const values: Row = {
    amount: net, payroll_basic: round3(num(line.basic)), payroll_allowances: round3(num(line.allowances) + num(line.overtime)), payroll_deductions: round3(Math.max(0, gross - net)),
    payroll_run_id: Number(run.id), payroll_line_id: Number(line.id), payroll_paid: paid, status: paid >= net - 0.0005 && net > 0 ? PAID : paid > 0 ? PARTIAL : UNPAID,
    employee_name: line.employee_name, description: x.__('راتب :name — :m', { name: line.employee_name, m: ym(period) }),
  }
  if (paid > 0) {
    const last = await x.one('select * from payroll_payments where payroll_line_id = $1 order by id desc limit 1', [line.id])
    values.method = last?.method ?? line.payment_method ?? 'نقدي'
    values.bank_account_id = last?.bank_account_id ?? null
  }
  const row = await rowOf(x, bid, Number(line.user_id), period)
  if (row) { if (row.deleted_at === null) await x.update('expenses', row, values, EXPENSE); return false }
  return create(x, bid, period, Number(line.user_id), values)
}

/** PayrollAccruals::syncMonth */
export async function syncMonth(x: Ctx, bid: number, month: DateTime): Promise<number> {
  if (!(await mirrorOn(x))) return 0
  const period = month.startOf('month'); let created = 0
  await x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [bid])
    const run = await x.one('select * from payroll_runs where business_id = $1 and period = $2 limit 1', [bid, day(period)])
    const keep: number[] = []
    if (run) {
      for (const line of await x.q('select * from payroll_lines where payroll_run_id = $1 and user_id is not null', [run.id])) { keep.push(Number(line.user_id)); if (await fromLine(x, bid, period, run, line)) created++ }
    } else if (period >= now().startOf('month')) {
      const prorate = await prorating(x, bid)
      for (const u of await payable(x, bid, period, prorate)) { keep.push(Number(u.id)); if (await expected(x, bid, period, u, prorate)) created++ }
    }
    // من خرج من الشهر ولم يُصرف له شيء
    await x.q('delete from expenses where business_id = $1 and payroll_key is not null and payroll_period = $2 and not (payroll_user_id = any($3)) and (payroll_paid is null or payroll_paid <= 0)', [bid, day(period), keep])
  })
  return created
}

/** PayrollDraft::open — مسودّةُ الشهر إن لم تكن له مسيرة، ثمّ مصروفُها */
export async function openDraft(x: Ctx, bid: number, month: DateTime, createdBy: number | null): Promise<Row | null> {
  const period = month.startOf('month')
  if (await x.one('select 1 from payroll_runs where business_id = $1 and period = $2 limit 1', [bid, day(period)])) return null
  try {
    const opened = await x.tx(async () => {
      await x.q('select id from businesses where id = $1 for update', [bid])
      const prorate = await prorating(x, bid)
      const employees = await payable(x, bid, period, prorate)
      if (!employees.length) return null
      const last = (await x.one('select number from payroll_runs where business_id = $1 order by id desc limit 1', [bid]))?.number
      const run = await x.insert('payroll_runs', { business_id: bid, number: 'PR-' + String((last ? Math.trunc(num(last.slice(3))) : 0) + 1).padStart(5, '0'), period: day(period), created_by: createdBy })
      for (const u of employees) {
        const s = prorate ? share(u.hired_on, u.left_on, period) : { share: 1, days: 0, total: 0 }
        const basic = round3(num(u.basic_salary) * s.share), allowances = round3(num(u.allowances) * s.share)
        await x.insert('payroll_lines', {
          payroll_run_id: run.id, user_id: u.id, employee_name: u.name, basic, allowances,
          notes: s.share < 1 ? x.__('حصّة جزئية: :d من :t يومًا', { d: s.days, t: s.total }) : null, net: round3(Math.max(0, basic + allowances)),
        })
      }
      const t = (await x.one('select sum(basic + allowances + overtime) as g, sum(deductions) as d, sum(net) as n from payroll_lines where payroll_run_id = $1', [run.id]))!
      await x.update('payroll_runs', { id: run.id }, { gross: t.g, deductions: t.d, net: t.n })
      return run
    })
    if (opened) { try { await syncMonth(x, bid, period) } catch (e) { x.report(e) } }
    return opened
  } catch (e) { if (dbError(e)) return null; throw e }
}
/** ‎--period=YYYY-MM أو الشهرُ الجاري */
export function periodOption(v: string | null): DateTime {
  if (v === null || v === '' || v === '0') return now().startOf('month')
  if (!/^\d{4}-(0?[1-9]|1[0-2])$/.test(v)) throw new Error(`invalid period: ${v}`)
  const [y, m] = v.split('-'); return parse(`${y}-${m.padStart(2, '0')}-01`)
}
