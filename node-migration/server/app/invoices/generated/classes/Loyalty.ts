// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Baisa } from './Baisa.js'
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Customer } from './Customer.js'
import { PointTransaction } from './PointTransaction.js'
import { R, F, BigInteger, DB, ValidationException } from '../../render/runtime.js'

export class Loyalty {
  static fqcn = 'App\\Support\\Loyalty'
  static get OFF(): any {
    return R.once(this, 'OFF', () => 'off')
  }
  static get REDEEM_OFF(): any {
    return R.once(this, 'REDEEM_OFF', () => 'redeem_off')
  }
  static get BELOW_MIN_POINTS(): any {
    return R.once(this, 'BELOW_MIN_POINTS', () => 'below_min_points')
  }
  static get NOTHING_TO_DISCOUNT(): any {
    return R.once(this, 'NOTHING_TO_DISCOUNT', () => 'nothing_to_discount')
  }
  static get BELOW_MIN_INVOICE(): any {
    return R.once(this, 'BELOW_MIN_INVOICE', () => 'below_min_invoice')
  }
  static get DEFAULTS(): any {
    return R.once(this, 'DEFAULTS', () =>
      R.m(
        ['loyalty_enabled', '1'],
        ['loyalty_earn_rate', '5'],
        ['loyalty_redeem_enabled', '1'],
        ['loyalty_redeem_min', '100'],
        ['loyalty_redeem_mode', Loyalty.FIXED],
        ['loyalty_redeem_points', '100'],
        ['loyalty_redeem_value', '1'],
        ['loyalty_redeem_percent', '10'],
        ['loyalty_redeem_min_invoice', '0'],
        ['loyalty_redeem_max_pct', '50'],
        ['loyalty_redeem_max_amount', '']
      )
    )
  }
  static get PERCENT(): any {
    return R.once(this, 'PERCENT', () => 'percent')
  }
  static get FIXED(): any {
    return R.once(this, 'FIXED', () => 'fixed')
  }

  static capBaisa($rules: any, $baseB: any, $remB: any): any {
    let $cap: any, _t1: any, $mn: any, $md: any, _t2: any, $an: any, $ad: any
    $cap = $remB
    if ((R.at($rules, 'max_pct') ?? null) != null) {
      ;((_t1 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'max_pct'))))),
        ($mn = R.at(_t1, 0)),
        ($md = R.at(_t1, 1)),
        _t1)
      $cap = BigInteger.min(
        $cap,
        R.call(R.call($baseB, 'multipliedBy', [$mn]), 'quotient', [
          R.call($md, 'multipliedBy', [100]),
        ])
      )
    }
    if ((R.at($rules, 'max_amount') ?? null) != null) {
      ;((_t2 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'max_amount'))))),
        ($an = R.at(_t2, 0)),
        ($ad = R.at(_t2, 1)),
        _t2)
      $cap = BigInteger.min($cap, R.call(R.call($an, 'multipliedBy', [1000]), 'quotient', [$ad]))
    }
    return R.t(R.call($cap, 'isNegative', [])) ? BigInteger.zero() : $cap
  }

  static exact($x: any): any {
    return Baisa.exact($x)
  }

  static fewest($rules: any, $points: any, $eligibleB: any): any {
    let $worth: any, _t1: any, $vn: any, $vd: any, $fewest: any
    $points = R.int($points)
    $worth = Loyalty.worthBaisa($rules, $points, $eligibleB)
    if (R.cmp($points, 0) <= 0 || R.cmp($worth, 0) <= 0) {
      return 0
    }
    ;((_t1 = Loyalty.perPoint($rules, $eligibleB)), ($vn = R.at(_t1, 0)), ($vd = R.at(_t1, 1)), _t1)
    $fewest = R.call(
      R.call(
        R.call(
          R.call(R.call(BigInteger.of($worth), 'multipliedBy', [$vd]), 'plus', [$vn]),
          'minus',
          [1]
        ),
        'quotient',
        [$vn]
      ),
      'toInt',
      []
    )
    return F.max(1, F.min($points, $fewest))
  }

  static halfUp($a: any, $b: any): any {
    return Baisa.halfUp($a, $b)
  }

  static isPercent($rules: any): any {
    return R.same(R.at($rules, 'mode') ?? Loyalty.FIXED, Loyalty.PERCENT)
  }

  static milli($x: any): any {
    let _t1: any, $n: any, $d: any
    $x = R.num($x)
    ;((_t1 = Loyalty.exact(F.max(0, $x))), ($n = R.at(_t1, 0)), ($d = R.at(_t1, 1)), _t1)
    return Loyalty.halfUp(R.call($n, 'multipliedBy', [1000]), $d)
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.at(await Loyalty.rules($businessId), 'on')
  }

  static optional($raw: any, $ceiling: any = null): any {
    let $value: any
    $raw = R.s($raw)
    if ($ceiling != null) $ceiling = R.num($ceiling)
    if (F.trim($raw) === '') {
      return null
    }
    $value = F.max(0, F.round(R.num($raw), 3))
    return $ceiling == null ? $value : F.min($ceiling, $value)
  }

  static perPoint($rules: any, $eligibleB: any): any {
    let $per: any, _t1: any, $pn: any, $pd: any, _t2: any, $vn: any, $vd: any
    $per = BigInteger.of(F.max(1, R.int(R.at($rules, 'points'))))
    if (R.t(Loyalty.isPercent($rules))) {
      ;((_t1 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'percent') ?? 0)))),
        ($pn = R.at(_t1, 0)),
        ($pd = R.at(_t1, 1)),
        _t1)
      return R.l(
        R.call($eligibleB, 'multipliedBy', [$pn]),
        R.call(R.call($pd, 'multipliedBy', [100]), 'multipliedBy', [$per])
      )
    }
    ;((_t2 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'value'))))),
      ($vn = R.at(_t2, 0)),
      ($vd = R.at(_t2, 1)),
      _t2)
    return R.l(R.call($vn, 'multipliedBy', [1000]), R.call($vd, 'multipliedBy', [$per]))
  }

  static percentOf($rules: any, $points: any): any {
    let _t1: any, $pn: any, $pd: any, $hundredths: any
    $points = R.int($points)
    if (!R.t(Loyalty.isPercent($rules))) {
      return null
    }
    if (R.cmp($points, 0) <= 0 || R.cmp(R.at($rules, 'points'), 0) <= 0) {
      return 0
    }
    ;((_t1 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'percent') ?? 0)))),
      ($pn = R.at(_t1, 0)),
      ($pd = R.at(_t1, 1)),
      _t1)
    $hundredths = R.call(
      R.call(R.call(BigInteger.of($points), 'multipliedBy', [$pn]), 'multipliedBy', [100]),
      'quotient',
      [R.call($pd, 'multipliedBy', [R.at($rules, 'points')])]
    )
    return R.t(R.call($hundredths, 'isGreaterThan', [10000]))
      ? 100
      : R.div(R.num(R.call($hundredths, 'toInt', [])), 100)
  }

  static quote(
    $rules: any,
    $balance: any,
    $base: any,
    $other: any = 0,
    $requested: any = null
  ): any {
    let $none: any,
      $baseB: any,
      $remB: any,
      _t1: any,
      $minN: any,
      $minD: any,
      $capB: any,
      _t2: any,
      $vn: any,
      $vd: any,
      $byCap: any,
      $max: any,
      $points: any
    if ($balance != null) $balance = R.int($balance)
    $base = R.num($base)
    $other = R.num($other)
    if ($requested != null) $requested = R.int($requested)
    $balance = F.max(0, R.int($balance))
    $none = ($why: any): any => {
      $why = R.s($why)
      return R.m(
        ['eligible', false],
        ['reason', $why],
        ['balance', $balance],
        ['max_points', 0],
        ['max_discount', 0],
        ['points', 0],
        ['discount', 0]
      )
    }
    if (!R.t(R.at($rules, 'on'))) {
      return $none(Loyalty.OFF)
    }
    if (!R.t(R.at($rules, 'redeem'))) {
      return $none(Loyalty.REDEEM_OFF)
    }
    $baseB = Loyalty.milli(F.max(0, $base))
    $remB = Loyalty.remainder($baseB, F.max(0, $other))
    if (R.cmp($balance, 0) <= 0 || R.cmp($balance, R.at($rules, 'min_points')) < 0) {
      return $none(Loyalty.BELOW_MIN_POINTS)
    }
    if (R.t(R.call($remB, 'isZero', []))) {
      return $none(Loyalty.NOTHING_TO_DISCOUNT)
    }
    ;((_t1 = Loyalty.exact(F.max(0, R.num(R.at($rules, 'min_invoice'))))),
      ($minN = R.at(_t1, 0)),
      ($minD = R.at(_t1, 1)),
      _t1)
    if (
      R.t(
        R.call(R.call($remB, 'multipliedBy', [$minD]), 'isLessThan', [
          R.call($minN, 'multipliedBy', [1000]),
        ])
      )
    ) {
      return $none(Loyalty.BELOW_MIN_INVOICE)
    }
    $capB = Loyalty.capBaisa($rules, $baseB, $remB)
    ;((_t2 = Loyalty.perPoint($rules, $remB)), ($vn = R.at(_t2, 0)), ($vd = R.at(_t2, 1)), _t2)
    if (!R.t(R.call($vn, 'isPositive', []))) {
      return $none(Loyalty.NOTHING_TO_DISCOUNT)
    }
    $byCap = R.call(R.call($capB, 'multipliedBy', [$vd]), 'quotient', [$vn])
    $max = Loyalty.fewest(
      $rules,
      R.t(R.call($byCap, 'isLessThan', [$balance])) ? R.call($byCap, 'toInt', []) : $balance,
      $remB
    )
    if (R.cmp($max, 0) <= 0) {
      return $none(Loyalty.NOTHING_TO_DISCOUNT)
    }
    $points =
      $requested == null ? $max : Loyalty.fewest($rules, F.max(0, F.min($requested, $max)), $remB)
    return R.m(
      ['eligible', true],
      ['reason', null],
      ['balance', $balance],
      ['max_points', $max],
      ['max_discount', R.div(R.num(Loyalty.worthBaisa($rules, $max, $remB)), 1000)],
      ['points', $points],
      ['discount', R.div(R.num(Loyalty.worthBaisa($rules, $points, $remB)), 1000)]
    )
  }

  static remainder($baseB: any, $other: any): any {
    let _t1: any, $on: any, $od: any, $left: any
    $other = R.num($other)
    ;((_t1 = Loyalty.exact($other)), ($on = R.at(_t1, 0)), ($od = R.at(_t1, 1)), _t1)
    $left = R.call(R.call($baseB, 'multipliedBy', [$od]), 'minus', [
      R.call($on, 'multipliedBy', [1000]),
    ])
    return R.t(R.call($left, 'isPositive', [])) ? Loyalty.halfUp($left, $od) : BigInteger.zero()
  }

  static async rules($businessId: any): Promise<any> {
    let $saved: any, $v: any, $on: any, $value: any, $percent: any, $mode: any
    $businessId = R.int($businessId)
    $saved = R.call(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
          'key',
          F.array_keys(Loyalty.DEFAULTS),
        ]),
        'pluck',
        ['value', 'key']
      ),
      'all',
      []
    )
    $v = ($key: any): any => {
      $key = R.s($key)
      return R.s(R.at($saved, $key) ?? R.at(Loyalty.DEFAULTS, $key))
    }
    $on =
      $v('loyalty_enabled') !== '0' &&
      R.t(await PlanFeatures.allows(await Business.query().find($businessId), 'loyalty'))
    $value = F.max(0, R.num($v('loyalty_redeem_value')))
    $percent = F.max(0, F.min(100, R.num($v('loyalty_redeem_percent'))))
    $mode = R.same($v('loyalty_redeem_mode'), Loyalty.PERCENT) ? Loyalty.PERCENT : Loyalty.FIXED
    return R.m(
      ['on', $on],
      [
        'redeem',
        R.t($on) &&
          $v('loyalty_redeem_enabled') !== '0' &&
          R.t(R.same($mode, Loyalty.PERCENT) ? R.cmp($percent, 0) > 0 : R.cmp($value, 0) > 0),
      ],
      ['earn_rate', F.max(0, R.num($v('loyalty_earn_rate')))],
      ['min_points', F.max(0, R.int($v('loyalty_redeem_min')))],
      ['mode', $mode],
      ['points', F.max(1, R.int($v('loyalty_redeem_points')))],
      ['value', $value],
      ['percent', $percent],
      ['min_invoice', F.max(0, R.num($v('loyalty_redeem_min_invoice')))],
      ['max_pct', Loyalty.optional($v('loyalty_redeem_max_pct'), 100)],
      ['max_amount', Loyalty.optional($v('loyalty_redeem_max_amount'))]
    )
  }

  static async spend(
    $customer: any,
    $points: any,
    $note: any,
    $columns: any = R.l(),
    $field: any = 'redeem_points'
  ): Promise<any> {
    let $taken: any
    $points = R.int($points)
    $note = R.s($note)
    $field = R.s($field)
    $taken = await R.call(
      R.call(
        R.call(Customer.query().whereKey(R.prop($customer, 'id')), 'where', [
          'business_id',
          R.prop($customer, 'business_id'),
        ]),
        'where',
        ['points', '>=', $points]
      ),
      'update',
      [R.m(['points', DB.raw('points - ' + R.s(R.int($points)))], ['updated_at', F.now()])]
    )
    if (!R.t($taken)) {
      R.raise(
        ValidationException.withMessages(
          R.m([$field, F.__('تغيّر رصيد نقاط العميل — أعد احتساب الاستبدال.')])
        )
      )
    }
    await R.call($customer, 'refresh', [])
    return await PointTransaction.query().create(
      R.add(
        R.m(
          ['business_id', R.int(R.prop($customer, 'business_id'))],
          ['customer_id', R.prop($customer, 'id')],
          ['type', 'redeem'],
          ['points', -F.abs($points)],
          ['balance_after', R.int(R.prop($customer, 'points'))],
          ['note', F.mb_substr($note, 0, 250)]
        ),
        $columns
      )
    )
  }

  static worthBaisa($rules: any, $points: any, $eligibleB: any): any {
    let _t1: any, $vn: any, $vd: any
    $points = R.int($points)
    if (R.cmp($points, 0) <= 0 || R.cmp(R.at($rules, 'points'), 0) <= 0) {
      return 0
    }
    ;((_t1 = Loyalty.perPoint($rules, $eligibleB)), ($vn = R.at(_t1, 0)), ($vd = R.at(_t1, 1)), _t1)
    return R.call(
      R.call(R.call(BigInteger.of($points), 'multipliedBy', [$vn]), 'quotient', [$vd]),
      'toInt',
      []
    )
  }
}
R.register(Loyalty)
