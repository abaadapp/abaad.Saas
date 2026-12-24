/**
 * C4 — PayrollAccruals::syncEmployee: مصروفُ راتب الشهر الجاري يتبع راتب الموظّف وحالته. مصروفٌ غيرُ مدفوع بلا قيدٍ ولا صرف؛
 * وما صُرف منه شيءٌ لا يُمسّ. الشهرُ كلُّه نقله C3 في console/support/payroll.ts، وهذا نظيرُه لموظّفٍ واحد (`$onlyUser`)
 * بأدواته نفسها: السياق والمرآة والحصّة. (حين تقبل `syncMonth` هناك موظّفًا واحدًا يصير هذا الملفُّ سطرًا.)
 */
import { day, now, type DateTime } from '../console/clock.js'
import { Ctx as Console, num, type Casts, type Row } from '../console/ctx.js'
import { mirrorOn, prorating, share } from '../console/support/payroll.js'
import { round3 } from '../t3/money.js'
import { db } from '../t4/env.js'

const [TYPE, PAID, PARTIAL, UNPAID] = ['رواتب', 'مدفوع', 'مدفوع جزئيًا', 'غير مدفوع']
const CASTS: Casts = { amount: 'dec3', spent_at: 'date', due_date: 'date', payroll_period: 'date' }
const month = (d: DateTime) => d.toFormat('yyyy-MM')

/** لا يُسقط حفظَ الموظّف مهما وقع فيه (‎safely‎) */
export async function syncEmployee(bid: number, userId: number, locale: string): Promise<void> {
  const client = await db.connect()
  const x = new Console(client, locale, () => {})
  try {
    if (await mirrorOn(x)) await x.tx(() => sync(x, bid, userId, now().startOf('month')))
  } catch (e) {
    x.report(e, { business_id: bid, user_id: userId })
  } finally {
    client.release()
  }
}

async function sync(x: Console, bid: number, userId: number, period: DateTime): Promise<void> {
  await x.q('select id from businesses where id = $1 for update', [bid])
  const run = await x.one(
    'select * from payroll_runs where business_id = $1 and period = $2 limit 1',
    [bid, day(period)]
  )
  const values = run
    ? await fromRun(x, run, userId, period)
    : await fromSalary(x, bid, userId, period)
  if (values) await write(x, bid, userId, period, values)
  // من خرج من الشهر ولم يُصرف له شيء
  else
    await x.q(
      'delete from expenses where business_id = $1 and payroll_key is not null and payroll_period = $2 and payroll_user_id = $3 and (payroll_paid is null or payroll_paid <= 0)',
      [bid, day(period), userId]
    )
}
/** ما لا مسيرةَ له بعد: من راتبه المسجَّل. ومن لا يُدفع له null */
async function fromSalary(
  x: Console,
  bid: number,
  userId: number,
  period: DateTime
): Promise<Row | null> {
  const prorate = await prorating(x, bid)
  const [first, last] = [day(period), day(period.endOf('month'))]
  const due = prorate
    ? "(status = 'نشط' or left_on >= $3) and (hired_on is null or hired_on <= $4) and (left_on is null or left_on >= $3)"
    : "status = 'نشط' and $3::date <= $4::date"
  const u = await x.one(
    `select * from users where business_id = $1 and id = $2 and deleted_at is null and (basic_salary > 0 or allowances > 0) and ${due}`,
    [bid, userId, first, last]
  )
  if (!u) return null
  const part = prorate ? share(u.hired_on, u.left_on, period).share : 1
  const [basic, allowances] = [round3(num(u.basic_salary) * part), round3(num(u.allowances) * part)]
  return {
    amount: round3(basic + allowances),
    payroll_basic: basic,
    payroll_allowances: allowances,
    payroll_deductions: 0,
    description: x.__('راتب :name — :m (متوقَّع)', { name: u.name, m: month(period) }),
    employee_name: u.name,
    status: UNPAID,
  }
}
/** وما له سطرٌ في مسيرة الشهر: من السطر نفسه وما صُرف منه */
async function fromRun(
  x: Console,
  run: Row,
  userId: number,
  period: DateTime
): Promise<Row | null> {
  const line = await x.one(
    'select * from payroll_lines where payroll_run_id = $1 and user_id = $2 limit 1',
    [run.id, userId]
  )
  if (!line) return null
  const net = round3(num(line.net))
  const gross = round3(num(line.basic) + num(line.allowances) + num(line.overtime))
  const paid = line.paid ? net : Math.min(net, round3(num(line.paid_amount)))
  const values: Row = {
    amount: net,
    payroll_basic: round3(num(line.basic)),
    payroll_allowances: round3(num(line.allowances) + num(line.overtime)),
    payroll_deductions: round3(Math.max(0, gross - net)),
    payroll_run_id: Number(run.id),
    payroll_line_id: Number(line.id),
    payroll_paid: paid,
    status: net > 0 && paid >= net - 0.0005 ? PAID : paid > 0 ? PARTIAL : UNPAID,
    employee_name: line.employee_name,
    description: x.__('راتب :name — :m', { name: line.employee_name, m: month(period) }),
  }
  if (paid > 0) {
    const last = await x.one(
      'select * from payroll_payments where payroll_line_id = $1 order by id desc limit 1',
      [line.id]
    )
    values.method = last?.method ?? line.payment_method ?? 'نقدي'
    values.bank_account_id = last?.bank_account_id ?? null
  }
  return values
}
async function write(
  x: Console,
  bid: number,
  userId: number,
  period: DateTime,
  values: Row
): Promise<void> {
  const key = `${bid}:${userId}:${month(period)}`
  const row = await x.one('select * from expenses where payroll_key = $1 limit 1', [key])
  const fromLine = 'payroll_line_id' in values
  if (!fromLine && values.amount <= 0) return
  if (row) {
    // المحذوفُ بيد صاحبه لا يعود؛ والمتوقَّعُ لا يغلب ما صُرف
    if (row.deleted_at !== null || (!fromLine && num(row.payroll_paid) > 0)) return
    await x.update(
      'expenses',
      row,
      fromLine ? values : { ...values, payroll_run_id: null, payroll_line_id: null },
      CASTS
    )
    return
  }
  if (
    !(await x.one('select id from expense_types where business_id = $1 and name = $2 limit 1', [
      bid,
      TYPE,
    ]))
  )
    await x.insert('expense_types', {
      business_id: bid,
      name: TYPE,
      description: x.__('رواتب الموظفين'),
    })
  const last = await x.one(
    'select reference from expenses where business_id = $1 and reference is not null order by id desc limit 1',
    [bid]
  )
  const number = /(\d+)\n?$/.exec(last?.reference ?? '')
  await x.insert('expenses', {
    business_id: bid,
    payroll_key: key,
    payroll_user_id: userId,
    payroll_period: day(period),
    type: TYPE,
    reference: `EXP-${number ? Number(number[1]) + 1 : 1001}`,
    spent_at: day(period),
    due_date: day(period.endOf('month')),
    method: 'نقدي',
    ...values,
  })
}
