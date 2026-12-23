/**
 * C4 — بابُ PayrollAccruals::syncEmployee: مصروفُ الراتب المتوقَّع يتبع راتب الموظّف وحالته. منطقُه ليس من هذا القسم (مسار الدفتر)،
 * فلا يُكتب هنا شيء: إن كان الحفظ سيغيّر مصروفًا رُدّ الطلب 501 قبل أيّ كتابة، وإلّا مرّ لأنّ Laravel لا يكتب شيئًا في هذه الحال.
 */
import { NotPorted } from '../t3/sale.js'
import type { Queryable } from './business.js'
import { C } from './constants.js'

export type Paid = {
  id: number | null
  basic_salary: unknown
  allowances: unknown
  status: string
  left_on: string | null
}
export async function refusePayrollChange(db: Queryable, bid: number, u: Paid): Promise<void> {
  const month = `date_trunc('month', now() at time zone '${C.APP_TZ}')::date`
  const { rows } = await db.query(
    `select coalesce((select value from settings where business_id is null and key = $3 order by id limit 1), '1') <> '0' as mirrored,
            exists (select 1 from payroll_runs where business_id = $1 and period = ${month}) as run,
            exists (select 1 from payroll_lines l join payroll_runs r on r.id = l.payroll_run_id where r.business_id = $1 and r.period = ${month} and l.user_id = $2) as line,
            exists (select 1 from expenses where business_id = $1 and payroll_key is not null and payroll_period = ${month} and payroll_user_id = $2 and coalesce(payroll_paid, 0) <= 0) as unpaid`,
    [bid, u.id, C.PAYROLL_SWITCH]
  )
  const { mirrored, run, line, unpaid } = rows[0]
  const salaried = Number(u.basic_salary ?? 0) > 0 || Number(u.allowances ?? 0) > 0
  const payable = !run && salaried && (u.status === 'نشط' || u.left_on !== null)
  if (mirrored && (line || payable || unpaid)) throw new NotPorted('PayrollAccruals::syncEmployee')
}
