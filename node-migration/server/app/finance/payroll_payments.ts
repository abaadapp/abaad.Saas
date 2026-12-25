/** C7 — صرفُ الرواتب والسلفُ ونهايةُ الخدمة ونسبُ الحماية الاجتماعيّة: بقيّةُ متحكّمات Admin\Payroll */
import * as advanceRules from '../core/validation/generated/admin_payroll_employee_advance_controller.js'
import * as eosbRules from '../core/validation/generated/admin_payroll_end_of_service_controller.js'
import * as payRules from '../core/validation/generated/admin_payroll_payroll_payment_controller.js'
import * as rateRules from '../core/validation/generated/admin_payroll_social_protection_rate_controller.js'
import { flt, num, type Row } from '../console/ctx.js'
import { stamp, now } from '../console/clock.js'
import { bankLeaf, LedgerRefused, type Line } from '../console/support/ledger.js'
import { policyOn } from '../console/support/policies.js'
import { trim } from '../core/validation/php.js'
import { amount3, round3 } from '../t3/money.js'
import type { Reply } from '../settings/http.js'
import { carbon, dateColumn, errors, findOrFail, given, id, query, runtimeMessage, toast, today, type F } from './core.js'
import { APPROVE, need, PAY, refuse, VIEW } from './payroll.js'
import * as Bank from './support/bank.js'
import { ensureSystemAccounts, post } from './support/ledger.js'
import * as Pay from './support/payroll.js'
import * as R from './support/payroll_rules.js'

const bankChoice = (f: F) => policyOn(f.x, f.bid, 'outflow_bank_choice')
const partial = (f: F) => policyOn(f.x, f.bid, 'payroll_part_payment')
const lockShop = (f: F) => f.x.q('select id from businesses where id = $1 for update', [f.bid])

export async function payments(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const runs = await x.q('select * from payroll_runs where business_id = $1 and status = any($2) order by period desc', [bid, [Pay.APPROVED, Pay.PAID]])
  const asked = query(f, 'run')
  const current = given(asked) ? runs.find((r) => r.id === Math.trunc(num(asked))) : (runs.find((r) => r.status === Pay.APPROVED) ?? runs[0])
  const rows = []
  let due = 0
  for (const r of runs) {
    const lines = await Pay.linesOf(x, r.id)
    const left = await Pay.unpaidNet(x, r.id)
    if (r.status === Pay.APPROVED) due += left
    rows.push({
      id: r.id,
      number: r.number,
      period: Pay.ym(r.period),
      status: r.status,
      net: num(r.net),
      remaining: left,
      employees: lines.length,
      paid_count: lines.filter((l) => l.paid).length,
    })
  }
  return {
    page: 'Admin/Payroll/Payments',
    props: {
      runs: rows,
      current: current ? await Pay.runDetail(x, current) : null,
      remaining: current ? await Pay.unpaidNet(x, current.id) : 0,
      due: round3(due),
      today: today(),
      canPay: f.may(PAY),
      bankChoice: (await bankChoice(f))
        ? (await x.q('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc', [bid])).map((a) => ({ value: String(a.id), label: Bank.displayName(x, a) }))
        : null,
      partialOn: await partial(f),
    },
  }
}

export async function pay(f: F): Promise<Reply> {
  need(f, PAY)
  const { x, bid } = f
  const run = await findOrFail(f, 'PayrollRun', id(f))
  if (run.status === Pay.DRAFT) return errors({ lines: f.t('لا يُصرف ما لم يُعتمد') })
  const data = await f.r.validateSet(payRules.pay())
  const waiting = `select * from payroll_lines where payroll_run_id = $1 and id = any($2) and paid = false`
  const lines = await x.q(waiting, [run.id, Object.values(data.lines).map(Number)])
  const nothing = () => toast(f.t('لا سطور تنتظر الصرف'), 'info')
  if (!lines.length) return nothing()
  if (round3(lines.reduce((t, l) => t + Pay.remaining(l), 0)) <= 0) return errors({ lines: f.t('لا مبلغ يُصرف') })
  const method = data.from === 'bank' ? 'تحويل بنكي' : 'نقدي'
  let done: { count: number; total: number }
  try {
    done = await x.tx(async () => {
      // القفل: السطور ← المتجر. من سبق إليها صرفها، ومن بعده يجدها مدفوعة
      const ready = await x.q(`${waiting} for update`, [run.id, lines.map((l) => l.id)])
      if (!ready.length) return { count: 0, total: 0 }
      await lockShop(f)
      const bankId = await chosenBank(f, data)
      const amounts: Record<string, unknown> = (await partial(f)) ? { ...data.amounts } : {}
      const pays = new Map<number, number>()
      for (const l of ready) {
        const left = Pay.remaining(l)
        const asked = amounts[l.id] ?? ''
        const value = asked === '' ? left : round3(num(asked))
        if (value > left + 0.0005) throw new LedgerRefused(f.t('المبلغ المدخل لـ:name يتجاوز المتبقّي من راتبه (:left).', { name: l.employee_name, left: amount3(left) }))
        if (
          value > 0 &&
          value < left - 0.0005 &&
          (await x.has('select 1 from payroll_payments where payroll_line_id = $1 and amount = $2 and created_at >= $3 limit 1', [l.id, flt(value), stamp(now().minus({ seconds: 15 }))]))
        )
          throw new LedgerRefused(f.t('سُجّلت دفعةٌ بالمبلغ نفسه لـ:name قبل لحظات — لم تُكرَّر.', { name: l.employee_name }))
        if (value > 0) pays.set(l.id, value)
      }
      if (!pays.size) return { count: 0, total: 0 }
      const total = round3([...pays.values()].reduce((a, b) => a + b, 0))
      const paid = ready.filter((l) => pays.has(l.id))
      const at = carbon(data.paid_at)
      const source = bankId ? await bankLeaf(x, bid, bankId) : data.from
      if (!source) throw new LedgerRefused(f.t('البنك المختار بلا حسابٍ في الدفتر — لا يُرحَّل إلى بنكٍ آخر بصمت. راجع حسابات البنوك.'))
      const entry = await post(x, {
        bid,
        description: f.t('صرف رواتب :m', { m: Pay.ym(run.period)! }),
        lines: [...paid.map((l) => ({ account: 'salaries_payable', debit: pays.get(l.id), memo: l.employee_name })), { account: source, credit: total }],
        date: at,
        source: 'صرف رواتب',
        userId: f.uid,
        from: { type: Pay.RUN, id: run.id, business_id: bid },
      })
      for (const l of paid) {
        const soFar = round3(num(l.paid_amount) + pays.get(l.id)!)
        await x.insert('payroll_payments', {
          business_id: bid,
          payroll_run_id: run.id,
          payroll_line_id: l.id,
          amount: pays.get(l.id),
          paid_on: at.toFormat('yyyy-MM-dd'),
          method,
          bank_account_id: bankId,
          journal_entry_id: entry.id,
          created_by: f.uid,
        })
        const complete = soFar >= round3(num(l.net)) - 0.0005
        await x.update('payroll_lines', l, { paid_amount: soFar, payment_method: method, ...(complete ? { paid: true, paid_at: stamp(at) } : {}) }, Pay.LINE_CASTS)
      }
      if ((await Pay.unpaidNet(x, run.id)) <= 0.0005) await x.update('payroll_runs', run, { status: Pay.PAID, paid_at: stamp(at) }, Pay.RUN_CASTS)
      return { count: paid.length, total }
    })
  } catch (e) {
    return errors({ lines: runtimeMessage(e, f.t) })
  }
  if (done.count === 0) return nothing()
  await Pay.mirror(x, bid, run.period)
  await x.log('updated', `صرف رواتب ${Pay.ym(run.period)} لـ${done.count} موظّفًا بقيمة ${flt(done.total)}`, { subjectId: run.id })
  return toast(f.t('صُرف :n موظّفًا بقيمة :v', { n: done.count, v: amount3(done.total) }))
}
/** بنكٌ سمّاه الدافع — بسياسته وحدها، وإلّا فالرئيسيّ */
async function chosenBank(f: F, data: Row): Promise<number | null> {
  if (data.from !== 'bank' || (data.bank_account_id ?? '') === '' || !(await bankChoice(f))) return null
  if (!(await f.x.has('select 1 from bank_accounts where business_id = $1 and id = $2 limit 1', [f.bid, data.bank_account_id])))
    throw refuse(f, { bank_account_id: f.t('هذا الحساب البنكي ليس من حسابات متجرك.') })
  return Number(data.bank_account_id)
}

// ── السلف
const advancesOn = async (f: F) => (await policyOn(f.x, f.bid, 'employee_advances_enabled')) && (await policyOn(f.x, f.bid, 'payroll_deduction_treatment'))
export async function advances(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const rows = await x.q(
    'select a.*, u.name as employee from employee_advances a left join users u on u.id = a.user_id and u.deleted_at is null where a.business_id = $1 order by a.granted_on desc, a.id desc',
    [bid]
  )
  const parts = await x.q(
    'select d.employee_advance_id as advance, d.amount, r.status, r.period from payroll_deductions d left join payroll_lines l on l.id = d.payroll_line_id left join payroll_runs r on r.id = l.payroll_run_id where d.employee_advance_id = any($1)',
    [rows.map((a) => a.id)]
  )
  return {
    page: 'Admin/Payroll/Advances',
    props: {
      advances: rows.map((a) => {
        const mine = parts.filter((p) => p.advance === a.id)
        const repaid = mine.filter((p) => p.status !== Pay.DRAFT).reduce((t, p) => t + num(p.amount), 0)
        return {
          id: a.id,
          employee: a.employee,
          granted_on: a.granted_on,
          amount: num(a.amount),
          repaid: round3(repaid),
          left: round3(num(a.amount) - repaid),
          note: a.note,
          installments: mine
            .sort((p, q) => String(p.period ?? '').localeCompare(String(q.period ?? ''), 'en'))
            .map((p) => ({ period: Pay.ym(p.period), amount: num(p.amount), approved: p.status !== Pay.DRAFT })),
        }
      }),
      employees: await x.q(`select id, name from users where business_id = $1 and status = 'نشط' and deleted_at is null order by name asc`, [bid]),
      enabled: await advancesOn(f),
      canGrant: f.may(PAY),
      today: today(),
    },
  }
}
const employeeOf = async (f: F, userId: unknown) => {
  const u = await f.x.one('select * from users where business_id = $1 and id = $2 and deleted_at is null limit 1', [f.bid, userId])
  if (!u) throw refuse(f, { user_id: f.t('اختر موظّفًا من المتجر.') })
  return u
}
export async function grantAdvance(f: F): Promise<Reply> {
  need(f, PAY)
  const { x, bid } = f
  const data = await f.r.validateSet(advanceRules.store())
  const employee = await employeeOf(f, data.user_id)
  let advance: Row
  try {
    const off = () => new LedgerRefused(f.t('سلف الموظفين غير مفعّلة لهذا المتجر.'))
    if (!(await advancesOn(f))) throw off()
    const value = round3(num(data.amount))
    if (value <= 0) throw new LedgerRefused(f.t('مبلغ السلفة يجب أن يكون أكبر من صفر.'))
    advance = await x.tx(async () => {
      await lockShop(f)
      if (!(await advancesOn(f))) throw off()
      const a = await x.insert('employee_advances', { business_id: bid, user_id: employee.id, amount: value, granted_on: dateColumn(data.granted_on), note: data.note ?? null })
      await post(x, {
        bid,
        description: f.t('سلفة موظّف'),
        lines: [
          { account: 'employee_advances', debit: value, memo: data.note ?? null },
          { account: 'cash', credit: value },
        ],
        date: carbon(data.granted_on),
        source: 'سلفة',
        userId: f.uid,
        from: { type: 'App\\Models\\EmployeeAdvance', id: a.id, business_id: bid },
      })
      return a
    })
  } catch (e) {
    return toast(runtimeMessage(e, f.t), 'danger')
  }
  await x.log('created', `صرف سلفة لـ${employee.name} بقيمة ${advance.amount}`, { subjectId: advance.id })
  return toast(f.t('صُرفت السلفة'))
}

// ── مكافأةُ نهاية الخدمة
async function eosbBalance(f: F, userId: number): Promise<number> {
  const accrued = await f.x.q(
    `select l.eosb_accrued as v from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = $1 and r.status != '${Pay.DRAFT}' and l.user_id = $2 and l.eosb_accrued is not null`,
    [f.bid, userId]
  )
  const released = await f.x.q('select released as v from eosb_settlements where business_id = $1 and user_id = $2', [f.bid, userId])
  const sum = (rows: Row[]) => rows.reduce((t, r) => t + R.of(r.v), 0)
  return sum(accrued) - sum(released)
}
export async function endOfService(f: F): Promise<Reply> {
  need(f, VIEW)
  const { x, bid } = f
  await ensureSystemAccounts(x, bid)
  const employees = []
  for (const u of await x.q('select id, name, covered_by_art61, status from users where business_id = $1 and deleted_at is null order by name asc', [bid])) {
    const balance = R.amount(await eosbBalance(f, u.id))
    const covered = Boolean(u.covered_by_art61)
    if (covered || balance !== 0) employees.push({ id: u.id, name: u.name, covered, status: u.status, balance })
  }
  const settled = await x.q(
    'select s.*, u.name as employee from eosb_settlements s left join users u on u.id = s.user_id and u.deleted_at is null where s.business_id = $1 order by s.paid_on desc, s.id desc limit 100',
    [bid]
  )
  return {
    page: 'Admin/Payroll/EndOfService',
    props: {
      enabled: await policyOn(x, bid, 'payroll_eosb'),
      employees,
      settlements: settled.map((s) => ({
        id: s.id,
        employee: s.employee,
        paid_on: s.paid_on,
        amount: num(s.amount),
        released: num(s.released),
        shortfall: num(s.shortfall),
        method: s.method,
        note: s.note,
      })),
      canSettle: f.may(PAY),
      today: today(),
    },
  }
}
export async function settle(f: F): Promise<Reply> {
  need(f, PAY)
  const { x, bid } = f
  const data = await f.r.validateSet(eosbRules.settle())
  const employee = await employeeOf(f, data.user_id)
  const value = R.of(data.amount)
  let row: Row
  try {
    if (value <= 0) throw new LedgerRefused(f.t('مبلغ التسوية يجب أن يكون أكبر من صفر.'))
    row = await x.tx(async () => {
      await lockShop(f)
      if (!(await policyOn(x, bid, 'payroll_eosb'))) throw new LedgerRefused(f.t('استحقاق مكافأة نهاية الخدمة غير مفعّل لهذا المتجر.'))
      await x.q('select id from users where id = $1 for update', [employee.id])
      const released = Math.min(value, Math.max(0, await eosbBalance(f, employee.id)))
      const shortfall = value - released
      const s = await x.insert('eosb_settlements', {
        business_id: bid,
        user_id: employee.id,
        amount: R.dec(value),
        released: R.dec(released),
        shortfall: R.dec(shortfall),
        paid_on: dateColumn(data.paid_on),
        method: data.method,
        note: data.note ?? null,
        created_by: f.uid,
      })
      const lines: Line[] = []
      if (released > 0) lines.push({ account: 'eosb_provision', debit: R.amount(released), memo: employee.name })
      if (shortfall > 0) lines.push({ account: 'eosb_expense', debit: R.amount(shortfall), memo: employee.name })
      lines.push({ account: data.method === 'بنكي' ? 'bank' : 'cash', credit: R.amount(value) })
      await post(x, {
        bid,
        description: f.t('تسوية مكافأة نهاية الخدمة :n', { n: employee.name }),
        lines,
        date: carbon(data.paid_on),
        source: 'رواتب',
        userId: f.uid,
        from: { type: 'App\\Models\\EosbSettlement', id: s.id, business_id: bid },
      })
      return s
    })
  } catch (e) {
    return toast(runtimeMessage(e, f.t), 'danger')
  }
  await x.log('created', 'سوّى مكافأة نهاية الخدمة بقيمة ' + row.amount, { subjectId: row.id })
  return toast(f.t('سُوّيت المكافأة'))
}

// ── نسبُ الحماية الاجتماعيّة
export async function rates(f: F): Promise<Reply> {
  need(f, VIEW)
  const rows = await f.x.q('select * from social_protection_rates where business_id = $1 order by branch_code asc, party asc, effective_from asc', [f.bid])
  return {
    page: 'Admin/Payroll/SocialProtection',
    props: {
      rates: rows.map((r) => ({
        id: r.id,
        branch_code: r.branch_code,
        party: r.party,
        rate_percent: r.rate_percent,
        ceiling: r.ceiling,
        wage_basis: r.wage_basis,
        effective_from: r.effective_from,
        effective_to: r.effective_to,
        notes: r.notes,
      })),
      policyOn: await policyOn(f.x, f.bid, 'payroll_social_protection'),
      canEdit: f.may(APPROVE),
      today: today(),
    },
  }
}
async function saveRate(f: F, rowId: number | null, data: Row): Promise<void> {
  const { x, bid } = f
  const to = data.effective_to ?? null
  try {
    await x.tx(async () => {
      await lockShop(f)
      for (const o of await x.q(`select * from social_protection_rates where business_id = $1 and party = $2${rowId ? ' and id != $3' : ''}`, rowId ? [bid, data.party, rowId] : [bid, data.party]))
        if (Pay.branchKey(o.branch_code) === Pay.branchKey(data.branch_code) && (to === null || to >= o.effective_from) && (o.effective_to === null || o.effective_to >= data.effective_from))
          throw new LedgerRefused(f.t('يتداخل سريانُ هذا الصفّ مع صفٍّ آخر للفرع «:b» والجهة نفسها.', { b: data.branch_code }))
      const values = {
        branch_code: trim(data.branch_code),
        party: data.party,
        rate_percent: data.rate_percent,
        ceiling: data.ceiling ?? null,
        wage_basis: data.wage_basis,
        effective_from: data.effective_from,
        effective_to: to,
        notes: data.notes ?? null,
      }
      if (rowId) {
        // تعديلٌ جماعيّ في Laravel: يُكتب كلُّ عمودٍ وختمُه ولو لم يتبدّل
        const keys = Object.keys(values)
        await x.q(`update social_protection_rates set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}, updated_at = $2 where id = $1`, [rowId, stamp(), ...Object.values(values).map((v) => (typeof v === 'number' ? flt(v) : v))])
      } else await x.insert('social_protection_rates', { ...values, business_id: bid, effective_from: dateColumn(values.effective_from), effective_to: dateColumn(to) })
    })
  } catch (e) {
    throw refuse(f, { effective_from: runtimeMessage(e, f.t) })
  }
}
const rateInput = (f: F, rule: typeof rateRules.store) => f.r.validateSet(rule({ context: f.r.filled('effective_from') ? 'from' : 'open' }))
export async function storeRate(f: F): Promise<Reply> {
  need(f, APPROVE)
  const data = await rateInput(f, rateRules.store)
  await saveRate(f, null, data)
  await f.x.log('created', 'أضاف صفَّ نسبة حماية اجتماعية: ' + data.branch_code)
  return toast(f.t('حُفظ الصفّ'))
}
export async function updateRate(f: F): Promise<Reply> {
  need(f, APPROVE)
  const row = await findOrFail(f, 'SocialProtectionRate', id(f))
  const data = await rateInput(f, rateRules.update)
  await saveRate(f, row.id, data)
  await f.x.log('updated', 'عدّل صفَّ نسبة حماية اجتماعية: ' + data.branch_code, { subjectId: row.id })
  return toast(f.t('حُفظ الصفّ'))
}
export async function destroyRate(f: F): Promise<Reply> {
  need(f, APPROVE)
  const row = await findOrFail(f, 'SocialProtectionRate', id(f))
  await f.x.tx(async () => {
    await lockShop(f)
    await f.x.q('delete from social_protection_rates where id = $1', [row.id])
  })
  await f.x.log('deleted', 'حذف صفَّ نسبة حماية اجتماعية: ' + row.branch_code, { subjectId: row.id })
  return toast(f.t('حُذف الصفّ'))
}
