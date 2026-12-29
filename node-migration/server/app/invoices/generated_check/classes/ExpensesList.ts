// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Expense } from './Expense.js'
import { ListFilters } from './ListFilters.js'
import { Sort } from './Sort.js'
import { R, F } from '../../render/runtime.js'

export class ExpensesList {
  static fqcn = 'App\\Support\\Lists\\ExpensesList'
  static get SORTS(): any {
    return R.once(this, 'SORTS', () =>
      R.m(
        ['reference', 'reference'],
        ['due_date', 'due_date'],
        ['type', 'type'],
        ['amount', 'amount'],
        ['status', 'status']
      )
    )
  }

  static async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  static billsInFile($request: any): any {
    return (
      !R.t(R.call($request, 'filled', ['q'])) &&
      !R.t(R.call($request, 'filled', ['type'])) &&
      !R.t(R.call($request, 'filled', ['status']))
    )
  }

  static async filtered($request: any): Promise<any> {
    return await ListFilters.expenses(
      Expense.query().where('business_id', await ExpensesList.bid()),
      $request
    )
  }

  static async query($request: any): Promise<any> {
    let $q: any
    $q = await ExpensesList.filtered($request)
    await Sort.apply($q, $request, ExpensesList.SORTS, ($w: any): any =>
      R.call($w, 'orderByDesc', ['spent_at'])
    )
    R.call($q, 'orderByDesc', ['id'])
    return $q
  }

  static async rows($request: any): Promise<any> {
    return R.call(
      R.call(
        await R.call(
          R.call(await ExpensesList.query($request), 'with', ['branch:id,name']),
          'get',
          []
        ),
        'map',
        [
          ($e: any): any =>
            R.m(
              ['date', R.call(F.optional(R.prop($e, 'spent_at')), 'format', ['Y-m-d']) ?? '—'],
              ['reference', R.prop($e, 'reference')],
              ['type', R.prop($e, 'type')],
              ['description', R.prop($e, 'description')],
              ['amount', R.num(R.prop($e, 'amount'))],
              ['status', R.prop($e, 'status')],
              ['method', R.prop($e, 'method')],
              ['employee', R.prop($e, 'employee_name')],
              ['payroll', R.call($e, 'isPayroll', [])]
            ),
        ]
      ),
      'all',
      []
    )
  }
}
R.register(ExpensesList)
