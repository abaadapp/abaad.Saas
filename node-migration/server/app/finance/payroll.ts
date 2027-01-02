/** C7 — مسيراتُ الرواتب: Admin\Payroll\PayrollRunController */
import * as rules from '../core/validation/generated/admin_payroll_payroll_run_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { num, type Row } from '../console/ctx.js'
import { now, parse, stamp } from '../console/clock.js'
import { openDraft } from '../console/support/payroll.js'
import { policyOn } from '../console/support/policies.js'
import { LedgerRefused, type Line } from '../console/support/ledger.js'
import { round3 } from '../t3/money.js'
import { Abort, modelNotFound, routeUrl, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { idParam } from '../settings/rows.js'
import { dateColumn, findOrFail, given, id, query, runtimeMessage, toast, today, type F } from './core.js'
import { ensureSystemAccounts, post } from './support/ledger.js'
import * as Pay from './support/payroll.js'
import * as R from './support/payroll_rules.js'
import { money, params, periodOf, screen } from './support/reports.js'

export const VIEW = 'payroll.view'
export const APPROVE = 'payroll.approve'
export const PAY = 'payroll.pay'
/** ‎abort(403)‎ بلا رسالة */
export const need = (f: F, action: string) => {
  if (!f.may(action)) throw new Abort(403)
}
const CLOSED = 'المسيرة اعتُمدت — لا تُعدَّل سطورها'
const editable = (run: Row) => run.status === Pay.DRAFT
export const refuse = (f: F, messages: Record<string, string>) => ValidationException.withMessages(messages, f.c.locale)

export async function index(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const period = periodOf(f, 'all')
  const all = await x.q('select * from payroll_runs where business_id = $1 order by period desc', [bid])
  const [from, to] = [period.fromDate(), period.end === null ? null : new Date(period.end).toISOString().slice(0, 10)]
  const runs = all.filter((r) => (from === null || r.period >= from) && (to === null || r.period < to))
  const counts = new Map(
    (await x.q('select payroll_run_id as run, count(*) as n, count(*) filter (where paid) as paid from payroll_lines where payroll_run_id = any($1) group by 1', [runs.map((r) => r.id)])).map((r) => [r.run, r])
  )
  const asked = query(f, 'run')
  const current = given(asked) ? runs.find((r) => r.id === Math.trunc(num(asked))) : runs[0]
  const taken = new Set(all.map((r) => Pay.ym(r.period)))
  const t = now()
  // من أوّل الشهر لا من يومه: في ٣١ يفيض الشهرُ القصير إلى ما بعده فيغيب عن القائمة
  const open = [0, 1, 2, 3, 4, 5].map((i) => new Date(Date.UTC(t.year, t.month - 1 - i, 1)).toISOString().slice(0, 7)).filter((m) => !taken.has(m))
  return {
    page: 'Admin/Payroll/Index',
    props: {
      runs: runs.map((r) => ({
        id: r.id,
        number: r.number,
        period: Pay.ym(r.period),
        status: r.status,
        gross: num(r.gross),
        deductions: num(r.deductions),
        net: num(r.net),
        employees: Number(counts.get(r.id)?.n ?? 0),
        paid_count: Number(counts.get(r.id)?.paid ?? 0),
      })),
      current: current ? await Pay.runDetail(x, current) : null,
      openPeriods: open,
      period: await screen(f, period),
      filters: params(period),
      employeeCount: await payableCount(f),
      today: today(),
      canApprove: f.may(APPROVE),
      canPay: f.may(PAY),
    },
  }
}
/** PayrollDraft::payableEmployees بلا تقسيمٍ على الأيّام: السياسةُ `payroll_proration` تُسأل حين يُعطى الشهر وحدَه */
const payableCount = (f: F) =>
  f.x.count(`select count(*) as n from users where business_id = $1 and (basic_salary > 0 or allowances > 0) and status = 'نشط' and deleted_at is null`, [f.bid])

export async function store(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  const data = await f.r.validateSet(rules.store())
  const [y, m] = data.period.split('-').map(Number)
  const period = parse(`${String(y).padStart(4, '0')}-01-01`).plus({ months: m - 1 })
  const ym = period.toFormat('yyyy-MM')
  const taken = () => x.has('select 1 from payroll_runs where business_id = $1 and period::date = $2 limit 1', [bid, period.toFormat('yyyy-MM-dd')])
  const openAlready: Reply = { back: true, errors: { period: f.t('لهذا الشهر مسيرةٌ مفتوحة أصلًا') }, input: false }
  if (await taken()) return openAlready
  if (!(await anyPayable(f, period.toFormat('yyyy-MM-dd'), period.endOf('month').toFormat('yyyy-MM-dd'))))
    return { back: true, errors: { period: f.t('لا موظّف له راتبٌ مسجَّل — اضبط الرواتب في صفحة الموظفين أولًا') }, input: false }
  const run = await openDraft(x, bid, period, f.uid)
  if (!run) return openAlready
  await x.log('created', 'فتح مسيرة رواتب ' + ym)
  return { to: `${routeUrl('admin.payroll.index')}?run=${run.id}`, toast: { msg: f.t('فُتحت مسيرة :m', { m: ym }), type: 'success' } }
}
async function anyPayable(f: F, first: string, last: string): Promise<boolean> {
  if (!(await policyOn(f.x, f.bid, 'payroll_proration'))) return (await payableCount(f)) > 0
  return f.x.has(
    `select 1 from users where business_id = $1 and (basic_salary > 0 or allowances > 0) and deleted_at is null and (status = 'نشط' or left_on >= $2) and (hired_on is null or hired_on <= $3) and (left_on is null or left_on >= $2) limit 1`,
    [f.bid, first, last]
  )
}

/** سطرٌ في مسيرةٍ لهذا المتجر، ومعه مسيرتُه */
async function lineOf(f: F): Promise<{ line: Row; run: Row }> {
  const line = await f.x.one('select l.* from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = $1 and l.id = $2 limit 1', [f.bid, idParam(id(f))])
  if (!line) throw modelNotFound('PayrollLine', id(f))
  return { line, run: (await f.x.one('select * from payroll_runs where id = $1', [line.payroll_run_id]))! }
}
/** PayrollRunController::lockedDraft — المسيرةُ مقفولةً ما دامت مسودة، وnull إن اعتُمدت منذ فُتحت الشاشة. الاعتمادُ يقفل الصفَّ نفسَه ثمّ يقرأ السطور، فكلُّ من يمسّها يمرّ من هنا داخل معاملته */
async function lockedDraft(f: F, runId: unknown): Promise<Row | null> {
  const run = await findOrFail(f, 'PayrollRun', runId, true)
  return editable(run) ? run : null
}
/** والسطرُ يُقرأ ثانيةً تحت القفل: نسخةٌ سبقته تُسقط من الكتابة ما ظنّته لم يتغيّر، ومن حُذف سطرُه فـ404 */
async function freshLine(f: F, line: Row): Promise<Row> {
  const row = await f.x.one('select * from payroll_lines where id = $1', [line.id])
  if (!row) throw modelNotFound('PayrollLine', line.id)
  return row
}
const own = (f: F, userId: number) => Number(userId) === f.uid && !P.isOwner(f.c.user)

export async function updateLine(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  const { line: read, run } = await lineOf(f)
  // لا يعدّل أحدٌ راتبَ نفسه إلّا صاحبُ النشاط
  if (own(f, read.user_id)) throw new Abort(403)
  if (!editable(run)) return toast(f.t(CLOSED), 'warning')
  const { items: given_, ...data } = await f.r.validateSet(rules.updateLine())
  const items: Row[] = Object.values(given_ ?? {})
  const typed = f.r.all.has('items')
  if (typed) data.deductions = round3(items.reduce((t, i) => t + num(i.amount), 0))
  const shown = await money(f)
  const earned = round3(num(data.basic) + num(data.allowances) + num(data.overtime))
  if (round3(num(data.deductions)) > earned)
    throw refuse(f, { deductions: f.t('الخصم أكبر من مستحقّ :name (:earned) — لا يُخصم أكثر ممّا استحقّ.', { name: read.employee_name, earned: shown(earned) }) })
  const saved = await x.tx(async () => {
    const fresh = await lockedDraft(f, read.payroll_run_id)
    if (!fresh) return false
    const line = await freshLine(f, read)
    const installments = items.filter((i) => i.type === 'advance_installment')
    const advanceIds = [...new Set(installments.map((i) => Number(i.employee_advance_id ?? 0)).filter(Boolean))]
    if (advanceIds.length) await x.q('select * from employee_advances where id = any($1) order by id asc for update', [advanceIds])
    await x.q('select id from businesses where id = $1 for update', [bid])
    if (await policyOn(x, bid, 'payroll_penalty_liability')) checkPenalties(f, items, R.of(data.basic), parse(fresh.period).daysInMonth!)
    const seen = new Set<number>()
    for (const [i, item] of items.entries()) {
      if (item.type !== 'advance_installment') continue
      const advance = await x.one('select * from employee_advances where business_id = $1 and user_id = $2 and id = $3 limit 1', [bid, line.user_id, Number(item.employee_advance_id ?? 0)])
      if (!advance) throw refuse(f, { [`items.${i}.employee_advance_id`]: f.t('اختر سلفةً مسجَّلةً لهذا الموظّف.') })
      if (seen.has(advance.id)) throw refuse(f, { [`items.${i}.amount`]: f.t('قسطٌ واحدٌ للسلفة في السطر — لا قسطان.') })
      seen.add(advance.id)
      const left = await Pay.advanceLeft(x, advance, { exceptLine: line.id })
      if (round3(num(item.amount)) > left)
        throw refuse(f, { [`items.${i}.amount`]: f.t('القسط أكبر من رصيد السلفة (:left) — لا يُسترد أكثر ممّا صُرف.', { left: shown(Math.max(0, left)) }) })
    }
    await x.update('payroll_lines', line, { ...data, net: Pay.computeNet({ ...line, ...data }) }, Pay.LINE_CASTS)
    await x.q('delete from payroll_deductions where payroll_line_id = $1', [line.id])
    if (typed)
      for (const i of items) {
        const penalty = i.type === 'penalty'
        await x.insert('payroll_deductions', {
          business_id: bid,
          payroll_line_id: line.id,
          type: i.type,
          amount: round3(num(i.amount)),
          reason: i.reason ?? null,
          employee_advance_id: i.type === 'advance_installment' ? i.employee_advance_id : null,
          penalty_notice_on: penalty ? dateColumn(i.penalty_notice_on) : null,
          penalty_hearing_on: penalty ? dateColumn(i.penalty_hearing_on) : null,
          penalty_days: penalty ? (i.penalty_days ?? null) : null,
        })
      }
    await Pay.recalculate(x, fresh)
    return true
  })
  if (!saved) return toast(f.t(CLOSED), 'warning')
  await Pay.mirror(x, bid, run.period)
  return toast(f.t('حُفظ السطر'))
}
function checkPenalties(f: F, items: Row[], basic: number, daysInMonth: number) {
  let days100 = 0
  for (const [i, item] of items.entries()) {
    if (item.type !== 'penalty') continue
    let problem = R.penaltyProblem(f.t, item, basic, daysInMonth)
    days100 += Math.trunc(R.of(item.penalty_days ?? 0) / 10)
    if (problem === null && days100 > 500) problem = ['penalty_days', f.t('أيام الجزاء لا تزيد على 5 أيام في الشهر.')]
    if (problem) throw refuse(f, { [`items.${i}.${problem[0]}`]: problem[1] })
  }
}

export async function addLine(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  const run = await findOrFail(f, 'PayrollRun', id(f))
  if (!editable(run)) return toast(f.t(CLOSED), 'warning')
  const data = await f.r.validateSet(rules.addLine())
  const employee = await x.one('select * from users where business_id = $1 and id = $2 and deleted_at is null limit 1', [bid, data.user_id])
  if (!employee) throw refuse(f, { user_id: f.t('اختر موظّفًا من المتجر.') })
  if (own(f, employee.id)) throw new Abort(403)
  const once = async () => {
    if (await x.has('select 1 from payroll_lines where payroll_run_id = $1 and user_id = $2 limit 1', [run.id, employee.id])) throw refuse(f, { user_id: f.t('للموظّف سطرٌ في هذه المسيرة أصلًا.') })
  }
  await once()
  if (round3(num(data.basic) + num(data.allowances) + num(data.overtime)) <= 0) throw refuse(f, { basic: f.t('سطرٌ بلا مستحقّ لا يُضاف.') })
  const added = await x.tx(async () => {
    const fresh = await lockedDraft(f, run.id)
    if (!fresh) return false
    await once()
    const line = {
      payroll_run_id: run.id,
      user_id: employee.id,
      employee_name: employee.name,
      basic: round3(num(data.basic)),
      allowances: round3(num(data.allowances)),
      overtime: round3(num(data.overtime)),
      notes: data.notes ?? null,
    }
    await x.insert('payroll_lines', { ...line, net: Pay.computeNet(line) })
    await Pay.recalculate(x, fresh)
    return true
  })
  if (!added) return toast(f.t(CLOSED), 'warning')
  await Pay.mirror(x, bid, run.period)
  return toast(f.t('أُضيف السطر'))
}
export async function destroyLine(f: F): Promise<Reply> {
  need(f, VIEW)
  const { line, run } = await lineOf(f)
  if (!editable(run)) return toast(f.t(CLOSED), 'warning')
  const deleted = await f.x.tx(async () => {
    const fresh = await lockedDraft(f, run.id)
    if (!fresh) return false
    await f.x.q('delete from payroll_lines where id = $1', [(await freshLine(f, line)).id])
    await Pay.recalculate(f.x, fresh)
    return true
  })
  if (!deleted) return toast(f.t(CLOSED), 'warning')
  await Pay.mirror(f.x, f.bid, run.period)
  return toast(f.t('حُذف السطر'), 'warning')
}
export async function destroy(f: F): Promise<Reply> {
  need(f, VIEW)
  const run = await findOrFail(f, 'PayrollRun', id(f))
  const deleted = await f.x.tx(async () => {
    if (!(await lockedDraft(f, run.id))) return false
    await f.x.log('deleted', 'حذف مسيرة ' + Pay.ym(run.period), { subjectId: run.id })
    await f.x.q('delete from payroll_runs where id = $1', [run.id])
    return true
  })
  if (!deleted) return toast(f.t('المسيرة دخلت الدفتر — لا تُحذف'), 'warning')
  await Pay.mirror(f.x, f.bid, run.period)
  return { to: routeUrl('admin.payroll.index'), toast: { msg: f.t('حُذفت المسيرة'), type: 'warning' } }
}

export async function approve(f: F): Promise<Reply> {
  need(f, APPROVE)
  const { x, bid } = f
  const run = await findOrFail(f, 'PayrollRun', id(f))
  const already = () => toast(f.t('المسيرة معتمدةٌ أصلًا'), 'info')
  const refused = (message: string): Reply => ({ back: true, errors: { approve: message }, input: false, toast: { msg: message, type: 'danger' } })
  if (!editable(run)) return already()
  const lines = await Pay.linesOf(x, run.id)
  if (!lines.length || num(run.net) <= 0) return refused(f.t('مسيرةٌ بلا صافٍ لا تُعتمد'))
  for (const l of lines)
    if (round3(num(l.deductions)) > round3(num(l.basic) + num(l.allowances) + num(l.overtime)))
      return refused(f.t('خصم :name أكبر من مستحقّه — صحّح سطره قبل الاعتماد.', { name: l.employee_name }))
  let approved: boolean
  try {
    approved = await x.tx(() => approveLocked(f, run))
  } catch (e) {
    return refused(runtimeMessage(e, f.t))
  }
  if (!approved) return already()
  await Pay.mirror(x, bid, run.period)
  await x.log('updated', 'اعتمد مسيرة ' + Pay.ym(run.period), { subjectId: run.id })
  return toast(f.t('اعتُمدت المسيرة وقُيّد المستحقّ'))
}
/** القفل: المسيرة ← السلف ← المتجر. ثمّ قيدٌ واحد: راتبُ كلّ موظّف مدينًا، وما خُصم وما يُستحقّ دائنًا */
async function approveLocked(f: F, run: Row): Promise<boolean> {
  const { x, bid } = f
  const fresh = await x.one('select * from payroll_runs where business_id = $1 and id = $2 limit 1 for update', [bid, run.id])
  if (!fresh || !editable(fresh)) return false
  const rows = await Pay.linesOf(x, run.id)
  // مسيرةٌ أُفرغت من سطورها والاعتمادُ ينتظر القفل
  if (!rows.length || num(fresh.net) <= 0) throw new LedgerRefused(f.t('مسيرةٌ بلا صافٍ لا تُعتمد'))
  const ids = rows.map((l) => l.id)
  const items = await x.q('select * from payroll_deductions where payroll_line_id = any($1)', [ids])
  const advanceIds = [...new Set(items.filter((i) => i.type === 'advance_installment' && i.employee_advance_id).map((i) => i.employee_advance_id))]
  if (advanceIds.length)
    for (const a of await x.q('select * from employee_advances where id = any($1) order by id asc for update', [advanceIds])) {
      const here = num(await x.value('select sum(amount) from payroll_deductions where employee_advance_id = $1 and payroll_line_id = any($2)', [a.id, ids]))
      if (round3((await Pay.advanceLeft(x, a, { approvedOnly: true })) - here) < 0)
        throw new LedgerRefused(f.t('أقساط السلف في هذه المسيرة تتجاوز رصيد سلفةٍ — راجع الأقساط ثم اعتمد.'))
    }
  await x.q('select id from businesses where id = $1 for update', [bid])
  const byType = await policyOn(x, bid, 'payroll_deduction_treatment')
  const eosbOn = await policyOn(x, bid, 'payroll_eosb')
  const spOn = await policyOn(x, bid, 'payroll_social_protection')
  const penaltyOn = await policyOn(x, bid, 'payroll_penalty_liability')
  const flags = new Map(
    eosbOn || spOn
      ? (await x.q('select id, covered_by_art61, social_protection_covered from users where business_id = $1 and id = any($2) and deleted_at is null', [bid, rows.map((l) => l.user_id)])).map((u) => [u.id, u])
      : []
  )
  const rates = spOn ? await Pay.ratesOn(x, bid, Pay.endOfMonth(run.period)) : []
  unambiguous(f, rates)
  const entry: Line[] = []
  const extra = new Map<number, Row>()
  const eosb: Line[] = []
  const employer: Line[] = []
  let toIncome = 0
  let toAdvances = 0
  let held = 0
  let employees = 0
  let eosbTotal = 0
  let employerTotal = 0
  for (const l of rows) {
    const mine = items.filter((i) => i.payroll_line_id === l.id)
    const sum = (...types: string[]) => round3(mine.filter((i) => types.includes(i.type)).reduce((t, i) => t + num(i.amount), 0))
    const advances = sum('advance_installment')
    const rest = round3(round3(num(l.deductions)) - advances)
    // الغيابُ والتأخّر يُنقصان الراتب نفسه لا يُقيَّدان إيرادًا — بسياسته وحدها
    const reducing = byType ? sum('absence', 'lateness') : 0
    const gross = round3(round3(num(l.basic) + num(l.allowances) + num(l.overtime)) - reducing)
    toAdvances += advances
    toIncome += round3(rest - reducing)
    if (gross > 0) entry.push({ account: 'salaries', debit: gross, memo: l.employee_name })
    const record: Row = {}
    const [basic, allowances] = [R.of(l.basic), R.of(l.allowances)]
    if (penaltyOn) {
      const penalties = mine.filter((i) => i.type === 'penalty')
      for (const i of penalties) {
        const problem = R.penaltyProblem(f.t, i, basic, parse(run.period).daysInMonth!)
        if (problem) throw new LedgerRefused(`${l.employee_name}: ${problem[1]}`)
      }
      const baisa = penalties.reduce((t, i) => t + R.of(i.amount), 0)
      toIncome -= R.amount(baisa)
      held += baisa
      record.penalty_held = R.dec(baisa)
    }
    const flag = flags.get(l.user_id)
    if (eosbOn) {
      const accrual = flag?.covered_by_art61 ? R.eosbAccrual(basic) : 0
      record.eosb_accrued = R.dec(accrual)
      eosbTotal += accrual
      if (accrual > 0) eosb.push({ account: 'eosb_expense', debit: R.amount(accrual), memo: l.employee_name })
    }
    if (spOn) {
      const sp = flag?.social_protection_covered ? R.socialProtection(rates, basic, allowances) : { employer: 0, employee: 0 }
      if (sp.employee > R.of(l.net))
        throw new LedgerRefused(f.t('حصّة :name من الحماية الاجتماعية أكبر من صافي راتبه — صحّح سطره قبل الاعتماد.', { name: l.employee_name }))
      record.sp_employer = R.dec(sp.employer)
      record.sp_employee = R.dec(sp.employee)
      record.net = R.dec(R.of(l.net) - sp.employee)
      employerTotal += sp.employer
      employees += sp.employee
      if (sp.employer > 0) employer.push({ account: 'social_protection_expense', debit: R.amount(sp.employer), memo: l.employee_name })
    }
    if (Object.keys(record).length) extra.set(l.id, record)
  }
  const credit = (account: string, value: number, memo?: string): Line => ({ account, credit: value, ...(memo === undefined ? {} : { memo }) })
  if (eosb.length) entry.push(...eosb, credit('eosb_provision', R.amount(eosbTotal), f.t('استحقاق مكافأة نهاية الخدمة')))
  if (employer.length) entry.push(...employer, credit('social_protection_payable', R.amount(employerTotal), f.t('حصة صاحب العمل')))
  if (employees > 0) entry.push(credit('social_protection_payable', R.amount(employees), f.t('حصة الموظفين المحجوزة')))
  if (round3(toAdvances) > 0) entry.push(credit('employee_advances', round3(toAdvances), f.t('أقساط سلف')))
  if (round3(toIncome) > 0) entry.push(credit('other_income', round3(toIncome), f.t('خصومات المسيرة')))
  if (held > 0) entry.push(credit('penalties_held', R.amount(held), f.t('جزاءات محتجزة')))
  entry.push(credit('salaries_payable', R.amount(R.of(fresh.net) - employees)))
  await post(x, {
    bid,
    description: f.t('رواتب :m', { m: Pay.ym(run.period)! }),
    lines: entry,
    date: Pay.endOfMonth(run.period),
    source: 'رواتب',
    userId: f.uid,
    from: { type: Pay.RUN, id: run.id, business_id: bid },
  })
  for (const l of rows) if (extra.has(l.id)) await x.update('payroll_lines', l, extra.get(l.id)!, Pay.LINE_CASTS)
  if (extra.size) await Pay.recalculate(x, fresh)
  await x.update('payroll_runs', fresh, { status: Pay.APPROVED, approved_at: stamp() }, Pay.RUN_CASTS)
  return true
}
/** SocialProtection::assertUnambiguous */
function unambiguous(f: F, rates: Row[]) {
  const seen = new Set<string>()
  for (const r of rates) {
    const key = `${Pay.branchKey(r.branch_code)}|${r.party}`
    if (seen.has(key)) throw new LedgerRefused(f.t('في جدول نسب الحماية الاجتماعية صفّان ساريان للفرع «:b» والجهة نفسها — صحّح التواريخ ثم اعتمد.', { b: r.branch_code }))
    seen.add(key)
  }
}
