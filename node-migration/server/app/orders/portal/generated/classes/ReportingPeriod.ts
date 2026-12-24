// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime.js'

export class ReportingPeriod {
  static fqcn = 'App\\Support\\ReportingPeriod'
  static get RELATIVE(): any {
    return R.once(this, 'RELATIVE', () =>
      R.l('yesterday', 'previous_week', 'previous_month', 'previous_year')
    )
  }
  kind: any
  p$preset: any
  start: any
  end: any
  p$params: any
  default: any = false

  constructor($kind: any, $preset: any, $start: any, $end: any, $params: any) {
    $kind = R.s($kind)
    $preset = R.t($preset)
    this.kind = $kind
    this.p$preset = $preset
    this.start = $start
    this.end = $end
    this.p$params = $params
  }

  static all(): any {
    return new ReportingPeriod('all', false, null, null, R.m(['period', 'all']))
  }

  bound($query: any, $column: any, $date: any = false): any {
    let $asDate: any
    $column = R.s($column)
    $date = R.t($date)
    $asDate = R.t($date) || !R.t(this.p$preset)
    if (this.start != null) {
      R.call($query, 'where', [
        $column,
        '>=',
        R.t($asDate) ? R.call(this.start, 'toDateString', []) : this.start,
      ])
    }
    if (this.end != null) {
      R.call($query, 'where', [
        $column,
        '<',
        R.t($asDate) ? R.call(this.end, 'toDateString', []) : this.end,
      ])
    }
    return $query
  }

  fromDate(): any {
    return R.call(this.start, 'toDateString', [], true)
  }

  isLive(): any {
    return this.p$preset
  }

  label(): any {
    let $month: any, $day: any, $span: any, _t1: any
    if (R.t(this.p$preset)) {
      return Demo.rangeLabel(this.kind)
    }
    $month = ($c: any): any => R.call($c, 'translatedFormat', ['F Y'])
    $day = ($c: any): any => R.call($c, 'translatedFormat', ['j F Y'])
    $span = (): any =>
      R.s($day(this.start)) + ' – ' + R.s($day(R.call(R.call(this.end, 'copy', []), 'subDay', [])))
    return (
      (_t1 = this.kind),
      _t1 === 'yesterday'
        ? R.s(F.__('أمس')) + ' (' + R.s($day(this.start)) + ')'
        : _t1 === 'previous_week'
          ? R.s(F.__('الأسبوع السابق')) + ' (' + R.s($span()) + ')'
          : _t1 === 'previous_year'
            ? R.s(F.__('السنة السابقة')) + ' (' + R.s(R.prop(this.start, 'year')) + ')'
            : _t1 === 'previous_month' || _t1 === 'month'
              ? $month(this.start)
              : _t1 === 'month_range'
                ? R.same(
                    R.call(this.start, 'format', ['Y-m']),
                    R.call(
                      R.call(R.call(this.end, 'copy', []), 'subMonthNoOverflow', []),
                      'format',
                      ['Y-m']
                    )
                  )
                  ? $month(this.start)
                  : R.s($month(this.start)) +
                    ' – ' +
                    R.s($month(R.call(R.call(this.end, 'copy', []), 'subMonthNoOverflow', [])))
                : _t1 === 'year'
                  ? R.s(R.prop(this.start, 'year'))
                  : _t1 === 'custom'
                    ? this.start != null && this.end != null
                      ? R.t(
                          R.call(this.start, 'equalTo', [
                            R.call(R.call(this.end, 'copy', []), 'subDay', []),
                          ])
                        )
                        ? $day(this.start)
                        : R.s($day(this.start)) +
                          ' – ' +
                          R.s($day(R.call(R.call(this.end, 'copy', []), 'subDay', [])))
                      : this.start != null
                        ? F.__('من :date', R.m(['date', $day(this.start)]))
                        : this.end != null
                          ? F.__(
                              'حتى :date',
                              R.m([
                                'date',
                                $day(R.call(R.call(this.end, 'copy', []), 'subDay', [])),
                              ])
                            )
                          : F.__('كل الفترات')
                    : _t1 === 'all'
                      ? F.__('كل الفترات')
                      : Demo.rangeLabel(this.kind)
    )
  }

  nextBoundary(): any {
    let $key: any, _t1: any
    $key = R.t(this.p$preset)
      ? this.kind
      : F.in_array(this.kind, ReportingPeriod.RELATIVE, true)
        ? this.kind
        : null
    if ($key == null && R.t(this.default) && (this.start != null || this.end != null)) {
      return R.call(R.call(F.now(), 'startOfDay', []), 'addDay', [])
    }
    return (
      (_t1 = $key),
      _t1 === 'today' || _t1 === 'yesterday'
        ? R.call(R.call(F.now(), 'startOfDay', []), 'addDay', [])
        : _t1 === 'week' || _t1 === 'previous_week'
          ? R.call(R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]), 'addWeek', [])
          : _t1 === 'month' || _t1 === 'previous_month'
            ? R.call(R.call(F.now(), 'startOfMonth', []), 'addMonthNoOverflow', [])
            : _t1 === 'year' || _t1 === 'previous_year'
              ? R.call(R.call(F.now(), 'startOfYear', []), 'addYear', [])
              : null
    )
  }

  range(): any {
    return R.t(this.p$preset) ? this.kind : null
  }

  toArray(): any {
    return R.m(
      ['kind', this.kind],
      ['range', this.range()],
      ['label', this.label()],
      ['params', this.p$params],
      ['from', this.fromDate()],
      ['to', this.toDate()],
      ['live', this.isLive()],
      ['next_boundary', R.call(this.nextBoundary(), 'toIso8601String', [], true)]
    )
  }

  toDate(): any {
    if (R.t(this.p$preset)) {
      return this.start != null ? R.call(F.now(), 'toDateString', []) : null
    }
    if (this.end != null) {
      return R.call(R.call(R.call(this.end, 'copy', []), 'subDay', []), 'toDateString', [])
    }
    return this.start != null ? R.call(F.now(), 'toDateString', []) : null
  }
}
R.register(ReportingPeriod)
