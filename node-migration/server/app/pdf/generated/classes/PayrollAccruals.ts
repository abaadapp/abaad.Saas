// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Expense } from './Expense.js'
import { R, F } from '../../runtime/index.js'

export class PayrollAccruals {
  static fqcn = 'App\\Support\\PayrollAccruals'

  static async summary($bid: any, $period: any): Promise<any> {
    let $rows: any, $due: any, $paid: any
    $bid = R.int($bid)
    $rows = R.call(Expense.query().where('business_id', $bid), 'whereNotNull', ['payroll_key'])
    $rows = $period == null ? $rows : R.call($period, 'bound', [$rows, 'spent_at', true])
    $due = F.round(R.num(await R.call(R.clone($rows), 'sum', ['amount'])), 3)
    $paid = F.round(R.num(await R.call(R.clone($rows), 'sum', ['payroll_paid'])), 3)
    return R.m(
      ['count', await R.call(R.clone($rows), 'count', [])],
      ['due', $due],
      ['paid', $paid],
      ['remaining', F.round(F.max(0, R.num($due) - R.num($paid)), 3)],
      [
        'open',
        await R.call(R.call(R.clone($rows), 'where', ['status', '!=', Expense.PAID]), 'count', []),
      ]
    )
  }
}
R.register(PayrollAccruals)
