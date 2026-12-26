// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { LiveStamp } from './LiveStamp.js'
import { R, F, Cache, Carbon, HttpException } from '../../runtime/index.js'

export class ReportingPeriod {
  static fqcn = 'App\\Support\\ReportingPeriod'
  static get EVERYTHING(): any {
    return R.once(this, 'EVERYTHING', () =>
      R.m(
        ['presets', Demo.RANGES],
        ['yesterday', true],
        ['previous_week', true],
        ['previous_month', true],
        ['previous_year', true],
        ['month', true],
        ['month_range', true],
        ['year', true],
        ['custom', true],
        ['all', true]
      )
    )
  }
  static get MAX_MONTHS(): any {
    return R.once(this, 'MAX_MONTHS', () => 1200)
  }
  static get FIRST_YEAR_SECONDS(): any {
    return R.once(this, 'FIRST_YEAR_SECONDS', () => 600)
  }
  static get RELATIVE(): any {
    return R.once(this, 'RELATIVE', () =>
      R.l('yesterday', 'previous_week', 'previous_month', 'previous_year')
    )
  }
  static get SOURCES(): any {
    return R.once(this, 'SOURCES', () =>
      R.m(
        ['App\\Models\\Order', 'ordered_at'],
        ['App\\Models\\JournalEntry', 'entry_date'],
        ['App\\Models\\Expense', 'spent_at'],
        ['App\\Models\\Transaction', 'occurred_at'],
        ['App\\Models\\SupplierInvoice', 'issued_at'],
        ['App\\Models\\BankStatementLine', 'date'],
        ['App\\Models\\PurchaseOrder', 'ordered_at'],
        ['App\\Models\\StockAdjustment', 'adjusted_at'],
        ['App\\Models\\ActivityLog', 'created_at'],
        ['App\\Models\\InventoryMovement', 'created_at']
      )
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

  static boundedEnd($range: any): any {
    let _t1: any
    $range = R.s($range)
    return (
      (_t1 = $range),
      _t1 === 'today'
        ? R.call(R.call(F.now(), 'addDay', []), 'startOfDay', [])
        : _t1 === 'week'
          ? R.call(R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]), 'addWeek', [])
          : _t1 === 'month'
            ? R.call(R.call(F.now(), 'startOfMonth', []), 'addMonth', [])
            : _t1 === 'year'
              ? R.call(R.call(F.now(), 'startOfYear', []), 'addYear', [])
              : null
    )
  }

  static async canonical($kind: any, $get: any): Promise<any> {
    let _t1: any
    $kind = R.s($kind)
    return (
      (_t1 = $kind),
      _t1 === 'yesterday'
        ? ReportingPeriod.yesterday()
        : _t1 === 'previous_week'
          ? ReportingPeriod.previousWeek()
          : _t1 === 'previous_month'
            ? ReportingPeriod.previousMonth()
            : _t1 === 'previous_year'
              ? ReportingPeriod.previousYear()
              : _t1 === 'month'
                ? ReportingPeriod.month(
                    (await R.fn($get)('month')) ?? ReportingPeriod.refuse(F.__('اختر الشهر.'))
                  )
                : _t1 === 'month_range'
                  ? ReportingPeriod.monthRange(
                      (await R.fn($get)('month_from')) ??
                        ReportingPeriod.refuse(F.__('اختر شهر البداية.')),
                      (await R.fn($get)('month_to')) ??
                        ReportingPeriod.refuse(F.__('اختر شهر النهاية.'))
                    )
                  : _t1 === 'year'
                    ? ReportingPeriod.year(
                        (await R.fn($get)('year')) ?? ReportingPeriod.refuse(F.__('اختر السنة.'))
                      )
                    : _t1 === 'custom'
                      ? ReportingPeriod.custom(
                          (await R.fn($get)('from')) ??
                            ReportingPeriod.refuse(F.__('اختر تاريخ البداية.')),
                          (await R.fn($get)('to')) ??
                            ReportingPeriod.refuse(F.__('اختر تاريخ النهاية.'))
                        )
                      : _t1 === 'all'
                        ? ReportingPeriod.all()
                        : ReportingPeriod.refuse(F.__('نوع الفترة غير معروف.'))
    )
  }

  static custom($from: any, $to: any, $open: any = false): any {
    let $start: any, $last: any
    if ($from != null) $from = R.s($from)
    if ($to != null) $to = R.s($to)
    $open = R.t($open)
    if (!R.t($open) && ($from == null || $to == null)) {
      ReportingPeriod.refuse(F.__('اختر تاريخي البداية والنهاية.'))
    }
    $start = $from == null ? null : ReportingPeriod.parseDate($from)
    $last = $to == null ? null : ReportingPeriod.parseDate($to)
    if ($start != null && $last != null && R.t(R.call($start, 'gt', [$last]))) {
      ReportingPeriod.refuse(F.__('تاريخ البداية بعد تاريخ النهاية.'))
    }
    return new ReportingPeriod(
      'custom',
      false,
      $start,
      R.call(R.call($last, 'copy', [], true), 'addDay', [], true),
      F.array_filter(
        R.m(
          ['period', R.t($open) ? null : 'custom'],
          ['from', R.call($start, 'toDateString', [], true)],
          ['to', R.call($last, 'toDateString', [], true)]
        )
      )
    )
  }

  fileParts(): any {
    let _t1: any
    if (R.t(this.p$preset)) {
      return R.l(this.kind)
    }
    return (
      (_t1 = this.kind),
      _t1 === 'yesterday'
        ? R.l(R.call(this.start, 'toDateString', []))
        : _t1 === 'previous_week'
          ? R.l(
              R.call(this.start, 'toDateString', []),
              'to',
              R.call(R.call(R.call(this.end, 'copy', []), 'subDay', []), 'toDateString', [])
            )
          : _t1 === 'previous_year'
            ? R.l(R.s(R.prop(this.start, 'year')))
            : _t1 === 'previous_month' || _t1 === 'month'
              ? R.l(R.call(this.start, 'format', ['Y-m']))
              : _t1 === 'month_range'
                ? R.same(R.at(this.p$params, 'month_from'), R.at(this.p$params, 'month_to'))
                  ? R.l(R.at(this.p$params, 'month_from'))
                  : R.l(R.at(this.p$params, 'month_from'), 'to', R.at(this.p$params, 'month_to'))
                : _t1 === 'year'
                  ? R.l(R.at(this.p$params, 'year'))
                  : _t1 === 'custom'
                    ? R.l(
                        this.fromDate() ?? 'start',
                        'to',
                        R.call(
                          R.call(R.call(this.end, 'copy', [], true), 'subDay', [], true),
                          'toDateString',
                          [],
                          true
                        ) ?? R.call(F.now(), 'toDateString', [])
                      )
                    : R.l(this.kind)
    )
  }

  static async firstYear($bid: any): Promise<any> {
    let $key: any, $kept: any, $year: any
    $bid = R.int($bid)
    if (R.t(LiveStamp.pending($bid))) {
      return await ReportingPeriod.readFirstYear($bid)
    }
    try {
      $key = 'period-first-year:' + R.s($bid) + ':' + R.s(LiveStamp.current($bid))
      $kept = Cache.get($key)
    } catch (err: any) {
      err = R.caught(err)
      {
        return await ReportingPeriod.readFirstYear($bid)
      }
    }
    if (F.is_array($kept)) {
      return R.at($kept, 0)
    }
    $year = await ReportingPeriod.readFirstYear($bid)
    try {
      Cache.put($key, R.l($year), ReportingPeriod.FIRST_YEAR_SECONDS)
    } catch (err: any) {
      err = R.caught(err)
      {
      }
    }
    return $year
  }

  fromDate(): any {
    return R.call(this.start, 'toDateString', [], true)
  }

  static async fromQuery($query: any, $default: any = 'month', $legacy: any = R.l()): Promise<any> {
    let $get: any, $kind: any, $month: any, $range: any, $rolling: any
    $get = ($key: any): any => {
      $key = R.s($key)
      return F.is_string(R.at($query, $key) ?? null) && F.trim(R.at($query, $key)) !== ''
        ? F.trim(R.at($query, $key))
        : null
    }
    if (($kind = await $get('period')) != null) {
      return await ReportingPeriod.canonical($kind, $get)
    }
    if (
      F.in_array('dates', $legacy, true) &&
      ((await $get('from')) != null || (await $get('to')) != null)
    ) {
      return ReportingPeriod.custom(await $get('from'), await $get('to'), true)
    }
    if (F.in_array('month', $legacy, true) && ($month = await $get('month')) != null) {
      return $month === 'all' ? ReportingPeriod.all() : ReportingPeriod.month($month)
    }
    if (($range = await $get('range')) != null) {
      return ReportingPeriod.preset(
        $range,
        R.isA($default, 'App\\Support\\ReportingPeriod') ? 'month' : $default
      )
    }
    if (R.isA($default, 'App\\Support\\ReportingPeriod')) {
      $rolling = R.clone($default)
      R.setProp($rolling, 'default', true)
      return $rolling
    }
    return ReportingPeriod.preset($default)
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

  static month($month: any): any {
    let $start: any
    $month = R.s($month)
    $start = ReportingPeriod.parseMonth($month)
    return new ReportingPeriod(
      'month',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addMonthNoOverflow', []),
      R.m(['period', 'month'], ['month', R.call($start, 'format', ['Y-m'])])
    )
  }

  static monthRange($from: any, $to: any): any {
    let $start: any, $last: any
    $from = R.s($from)
    $to = R.s($to)
    $start = ReportingPeriod.parseMonth($from)
    $last = ReportingPeriod.parseMonth($to)
    if (R.t(R.call($start, 'gt', [$last]))) {
      ReportingPeriod.refuse(F.__('شهر البداية بعد شهر النهاية.'))
    }
    if (R.cmp(R.call($start, 'diffInMonths', [$last]), ReportingPeriod.MAX_MONTHS) >= 0) {
      ReportingPeriod.refuse(F.__('نطاق الأشهر أطول من المسموح.'))
    }
    return new ReportingPeriod(
      'month_range',
      false,
      $start,
      R.call(R.call($last, 'copy', []), 'addMonthNoOverflow', []),
      R.m(
        ['period', 'month_range'],
        ['month_from', R.call($start, 'format', ['Y-m'])],
        ['month_to', R.call($last, 'format', ['Y-m'])]
      )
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

  static parseDate($date: any): any {
    let $m: any
    $date = R.s($date)
    if (
      !R.t(F.preg_match('/^(\\d{4})-(\\d{2})-(\\d{2})$/', $date, (m: any) => ($m = m))) ||
      !R.t(F.checkdate(R.int(R.at($m, 2)), R.int(R.at($m, 3)), R.int(R.at($m, 1)))) ||
      R.int(R.at($m, 1)) < 1970 ||
      R.int(R.at($m, 1)) > 2999
    ) {
      ReportingPeriod.refuse(
        F.__('التاريخ غير صالح: :date', R.m(['date', F.mb_substr($date, 0, 20)]))
      )
    }
    return R.call(
      Carbon.create(R.int(R.at($m, 1)), R.int(R.at($m, 2)), R.int(R.at($m, 3))),
      'startOfDay',
      []
    )
  }

  static parseMonth($month: any): any {
    let $m: any
    $month = R.s($month)
    if (
      !R.t(F.preg_match('/^(\\d{4})-(0[1-9]|1[0-2])$/', $month, (m: any) => ($m = m))) ||
      R.int(R.at($m, 1)) < 1970 ||
      R.int(R.at($m, 1)) > 2999
    ) {
      ReportingPeriod.refuse(F.__('الشهر غير صالح — المطلوب سنة وشهر مثل 2025-09.'))
    }
    return R.call(Carbon.create(R.int(R.at($m, 1)), R.int(R.at($m, 2)), 1), 'startOfDay', [])
  }

  static preset($range: any, $fallback: any = 'month'): any {
    if ($range != null) $range = R.s($range)
    $fallback = R.s($fallback)
    $range = Demo.range($range, $fallback)
    return new ReportingPeriod(
      $range,
      true,
      Demo.rangeStart($range),
      ReportingPeriod.boundedEnd($range),
      R.m(['range', $range])
    )
  }

  static previousMonth(): any {
    let $start: any
    $start = R.call(R.call(F.now(), 'startOfMonth', []), 'subMonthNoOverflow', [])
    return new ReportingPeriod(
      'previous_month',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addMonthNoOverflow', []),
      R.m(['period', 'previous_month'])
    )
  }

  static previousWeek(): any {
    let $start: any
    $start = R.call(R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]), 'subWeek', [])
    return new ReportingPeriod(
      'previous_week',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addWeek', []),
      R.m(['period', 'previous_week'])
    )
  }

  static previousYear(): any {
    let $start: any
    $start = R.call(R.call(F.now(), 'startOfYear', []), 'subYear', [])
    return new ReportingPeriod(
      'previous_year',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addYear', []),
      R.m(['period', 'previous_year'])
    )
  }

  range(): any {
    return R.t(this.p$preset) ? this.kind : null
  }

  static async readFirstYear($bid: any): Promise<any> {
    let $earliest: any, $model: any, $column: any
    $bid = R.int($bid)
    $earliest = R.l()
    L1: for (const [k1, v1] of R.each(ReportingPeriod.SOURCES)) {
      $model = k1
      $column = v1
      $earliest = R.put(
        $earliest,
        [R.NEXT],
        R.cp(await R.call(await R.dyn($model, 'where', ['business_id', $bid]), 'min', [$column]))
      )
    }
    $earliest = R.cp(F.array_filter(R.cp($earliest)))
    return R.same($earliest, R.l())
      ? null
      : F.min(F.array_map(($d: any): any => R.int(F.substr(R.s($d), 0, 4)), R.cp($earliest)))
  }

  static refuse($message: any): any {
    $message = R.s($message)
    R.raise(new HttpException(422, $message))
  }

  async screen($bid: any, $capabilities: any = null): Promise<any> {
    $bid = R.int($bid)
    return R.add(
      this.toArray(),
      R.m(
        ['capabilities', $capabilities ?? ReportingPeriod.EVERYTHING],
        ['years', await ReportingPeriod.years($bid, this)]
      )
    )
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

  static year($year: any): any {
    let $start: any
    $year = R.s($year)
    if (!R.t(F.preg_match('/^\\d{4}$/', $year)) || R.int($year) < 1970 || R.int($year) > 2999) {
      ReportingPeriod.refuse(F.__('السنة غير صالحة.'))
    }
    $start = R.call(Carbon.create(R.int($year), 1, 1), 'startOfDay', [])
    return new ReportingPeriod(
      'year',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addYear', []),
      R.m(['period', 'year'], ['year', $year])
    )
  }

  static async years($bid: any, $period: any = null): Promise<any> {
    let $first: any, $last: any
    $bid = R.int($bid)
    $first = (await ReportingPeriod.firstYear($bid)) ?? R.prop(F.now(), 'year')
    $first = F.max(1970, F.min($first, R.prop(F.now(), 'year')))
    $last = R.prop(F.now(), 'year')
    if (R.prop($period, 'start') != null) {
      $first = F.min($first, R.prop(R.prop($period, 'start'), 'year'))
      $last = F.max(
        $last,
        R.prop(
          R.call(R.call(R.prop($period, 'end'), 'copy', [], true), 'subSecond', [], true),
          'year'
        ) ?? $last
      )
    }
    return F.range($last, $first)
  }

  static yesterday(): any {
    let $start: any
    $start = R.call(R.call(F.now(), 'startOfDay', []), 'subDay', [])
    return new ReportingPeriod(
      'yesterday',
      false,
      $start,
      R.call(R.call($start, 'copy', []), 'addDay', []),
      R.m(['period', 'yesterday'])
    )
  }
}
R.register(ReportingPeriod)
