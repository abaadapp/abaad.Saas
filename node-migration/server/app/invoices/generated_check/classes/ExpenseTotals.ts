// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Workbook } from './Workbook.js'
import { Expense } from './Expense.js'
import { Permissions } from './Permissions.js'
import { PayrollAccruals } from './PayrollAccruals.js'
import { SupplierBillRows } from './SupplierBillRows.js'
import { SaudPurchases } from './SaudPurchases.js'
import { R, F } from '../../render/runtime.js'

export class ExpenseTotals {
  static fqcn = 'App\\Support\\ExpenseTotals'

  static async exportLines($t: any): Promise<any> {
    let $lines: any, $p: any
    $lines = R.l()
    $lines = R.put(
      $lines,
      [R.NEXT],
      R.l(await Workbook.money('المصروفات المسجلة: المدفوع'), R.at(R.at($t, 'expenses'), 'paid'))
    )
    $lines = R.put(
      $lines,
      [R.NEXT],
      R.l(await Workbook.money('المصروفات المسجلة: المستحق'), R.at(R.at($t, 'expenses'), 'unpaid'))
    )
    if (R.at($t, 'salaries') != null) {
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(await Workbook.money('رواتب الموظفين: المدفوع'), R.at(R.at($t, 'salaries'), 'paid'))
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('رواتب الموظفين: المتبقي'),
          R.at(R.at($t, 'salaries'), 'remaining')
        )
      )
    }
    if (R.at(R.at($t, 'purchases'), 'profit') != null) {
      $p = R.at($t, 'purchases')
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('مشتريات تدخل الربح (تشغيلية ومباشرة): المدفوع'),
          R.at(R.at($p, 'profit'), 'paid')
        )
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('مشتريات تدخل الربح (تشغيلية ومباشرة): المتبقي'),
          R.at(R.at($p, 'profit'), 'outstanding')
        )
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('مشتريات مخزونية (لا تدخل الربح حتى البيع): الإجمالي'),
          R.at(R.at($p, 'stock'), 'total')
        )
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('مشتريات مخزونية (لا تدخل الربح حتى البيع): المدفوع'),
          R.at(R.at($p, 'stock'), 'paid')
        )
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(
          await Workbook.money('مشتريات مخزونية (لا تدخل الربح حتى البيع): المتبقي'),
          R.at(R.at($p, 'stock'), 'outstanding')
        )
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(await Workbook.money('إجمالي المدفوع في الفترة (يدخل الربح)'), R.at($t, 'paid'))
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(await Workbook.money('إجمالي المستحق في الفترة (يدخل الربح)'), R.at($t, 'unpaid'))
      )
    } else {
      if (R.at($t, 'purchases') != null) {
        $lines = R.put(
          $lines,
          [R.NEXT],
          R.l(
            await Workbook.money('مشتريات الموردين: المدفوع'),
            R.at(R.at($t, 'purchases'), 'paid')
          )
        )
        $lines = R.put(
          $lines,
          [R.NEXT],
          R.l(
            await Workbook.money('مشتريات الموردين: المتبقي'),
            R.at(R.at($t, 'purchases'), 'outstanding')
          )
        )
      }
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(await Workbook.money('إجمالي المدفوع في الفترة'), R.at($t, 'paid'))
      )
      $lines = R.put(
        $lines,
        [R.NEXT],
        R.l(await Workbook.money('إجمالي المستحق في الفترة'), R.at($t, 'unpaid'))
      )
    }
    $lines = R.put(
      $lines,
      [R.NEXT],
      R.l(F.__('عدد السجلات في الفترة'), R.at($t, 'count'), Workbook.INT)
    )
    return $lines
  }

  static async of($businessId: any, $period: any, $user: any): Promise<any> {
    let $bounded: any,
      $base: any,
      $expenses: any,
      $salaries: any,
      $chosen: any,
      $purchases: any,
      $inProfit: any
    $businessId = R.int($businessId)
    $bounded = R.prop($period, 'start') != null || R.prop($period, 'end') != null
    $base = R.call(Expense.query().where('business_id', $businessId), 'notPayroll', [])
    if (R.t($bounded)) {
      $base = R.call($period, 'bound', [$base, 'spent_at', true])
    }
    $expenses = R.m(
      [
        'paid',
        F.round(
          R.num(await R.call(await R.call(R.clone($base), 'paid', []), 'sum', ['amount'])),
          3
        ),
      ],
      [
        'unpaid',
        F.round(R.num(await R.call(R.call(R.clone($base), 'unpaid', []), 'sum', ['amount'])), 3),
      ],
      ['count', await R.call(R.clone($base), 'count', [])],
      ['open', await R.call(R.call(R.clone($base), 'unpaid', []), 'count', [])]
    )
    $salaries = R.t(await R.call($user, 'may', [Permissions.PAYROLL_VIEW], true))
      ? await PayrollAccruals.summary($businessId, R.t($bounded) ? $period : null)
      : null
    $chosen = await SupplierBillRows.active($businessId)
    $purchases = R.t($chosen)
      ? await SupplierBillRows.totals($businessId, $period)
      : R.t(SaudPurchases.allowed($businessId))
        ? await SaudPurchases.totals($businessId, $period)
        : null
    $inProfit = R.t($chosen) ? R.at($purchases, 'profit') : $purchases
    return R.m(
      [
        'paid',
        F.round(
          R.add(
            R.add(R.at($expenses, 'paid'), R.at($salaries, 'paid') ?? 0),
            R.at($inProfit, 'paid') ?? 0
          ),
          3
        ),
      ],
      [
        'unpaid',
        F.round(
          R.add(
            R.add(R.at($expenses, 'unpaid'), R.at($salaries, 'remaining') ?? 0),
            R.at($inProfit, 'outstanding') ?? 0
          ),
          3
        ),
      ],
      [
        'count',
        R.add(
          R.add(R.at($expenses, 'count'), R.at($salaries, 'count') ?? 0),
          R.at($purchases, 'count') ?? 0
        ),
      ],
      ['open', R.add(R.at($expenses, 'open'), R.at($salaries, 'open') ?? 0)],
      ['expenses', $expenses],
      ['salaries', $salaries],
      ['purchases', $purchases]
    )
  }
}
R.register(ExpenseTotals)
