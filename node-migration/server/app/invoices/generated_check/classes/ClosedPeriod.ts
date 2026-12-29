// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { LedgerRefused } from './LedgerRefused.js'
import { R, F } from '../../render/runtime.js'

export class ClosedPeriod extends LedgerRefused {
  static fqcn = 'App\\Exceptions\\ClosedPeriod'
  date: any
  closedThrough: any
  byVatReturn: any

  constructor($date: any, $closedThrough: any, $byVatReturn: any) {
    super()
    $byVatReturn = R.t($byVatReturn)
    this.date = $date
    this.closedThrough = $closedThrough
    this.byVatReturn = $byVatReturn
    super.__construct(
      R.t($byVatReturn)
        ? F.__(
            'قُدِّم إقرارُ الضريبة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعد :through.',
            R.m(
              ['through', R.call($closedThrough, 'toDateString', [])],
              ['date', R.call($date, 'toDateString', [])]
            )
          )
        : F.__(
            'الدفاتر مقفلة حتى :through، فلا يُكتب قيدٌ بتاريخ :date. اختر تاريخًا بعده، أو يُعيد صاحبُ النشاط فتحَ الفترة من الإعدادات.',
            R.m(
              ['through', R.call($closedThrough, 'toDateString', [])],
              ['date', R.call($date, 'toDateString', [])]
            )
          )
    )
  }

  render($request: any): any {
    if (R.t(R.call($request, 'expectsJson', []))) {
      return R.call(F.response(), 'json', [
        R.m(['message', this.getMessage()], ['errors', R.m(['period', R.l(this.getMessage())])]),
        422,
      ])
    }
    return R.call(R.call(F.back(), 'withErrors', [R.m(['period', this.getMessage()])]), 'with', [
      'toast',
      R.m(['msg', this.getMessage()], ['type', 'danger']),
    ])
  }
}
R.register(ClosedPeriod)
