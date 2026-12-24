// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F, Carbon } from '../../runtime.js'
import { Demo as Base } from '../../../../website/front/generated/classes/Demo.js'
import { extend } from '../../../render/extend.js'

export const Demo: any = extend(
  Base,
  class extends (Base as any) {
    static get WEEK_START(): any {
      return R.once(this, 'WEEK_START', () => Carbon.SUNDAY)
    }
    static get RANGES(): any {
      return R.once(this, 'RANGES', () => R.l('today', 'week', 'month', 'year', 'all'))
    }

    static range($range: any, $fallback: any = 'month'): any {
      if ($range != null) $range = R.s($range)
      $fallback = R.s($fallback)
      return F.in_array($range, Demo.RANGES, true) ? $range : $fallback
    }

    static rangeLabel($range: any): any {
      let _t1: any, _t2: any, $name: any, $start: any
      if ($range != null) $range = R.s($range)
      ;((_t1 =
        ((_t2 = Demo.range($range)),
        _t2 === 'today'
          ? R.l(F.__('اليوم'), R.call(F.now(), 'startOfDay', []))
          : _t2 === 'week'
            ? R.l(F.__('هذا الأسبوع'), R.call(F.now(), 'startOfWeek', [Demo.WEEK_START]))
            : _t2 === 'year'
              ? R.l(F.__('هذه السنة'), R.call(F.now(), 'startOfYear', []))
              : _t2 === 'all'
                ? R.l(F.__('كل الفترات'), null)
                : R.l(F.__('هذا الشهر'), R.call(F.now(), 'startOfMonth', [])))),
        ($name = R.at(_t1, 0)),
        ($start = R.at(_t1, 1)),
        _t1)
      return R.t($start)
        ? R.s($name) +
            ' (' +
            R.s(R.call($start, 'format', ['Y-m-d'])) +
            ' — ' +
            R.s(R.call(F.now(), 'format', ['Y-m-d'])) +
            ')'
        : $name
    }
  }
)
