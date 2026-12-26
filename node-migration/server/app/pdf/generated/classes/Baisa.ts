// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, BigInteger } from '../../runtime/index.js'

export class Baisa {
  static fqcn = 'App\\Support\\Baisa'

  static exact($x: any): any {
    let $s: any, $m: any, $fraction: any, $num: any, $scale: any, $den: any
    $s = R.t(F.is_finite(R.num($x))) ? F.json_encode(R.num($x)) : '0'
    if (
      !F.is_string($s) ||
      !R.t(F.preg_match('/^(-?)(\\d+)(?:\\.(\\d+))?(?:e([+-]?\\d+))?$/i', $s, (m: any) => ($m = m)))
    ) {
      return R.l(BigInteger.zero(), BigInteger.one())
    }
    $fraction = R.at($m, 3) ?? ''
    $num = BigInteger.of(R.s(R.at($m, 2)) + R.s($fraction))
    $scale = F.strlen($fraction) - R.int(R.at($m, 4) ?? 0)
    $den = BigInteger.one()
    if (R.cmp($scale, 0) >= 0) {
      $den = R.call(BigInteger.ten(), 'power', [$scale])
    } else {
      $num = R.call($num, 'multipliedBy', [R.call(BigInteger.ten(), 'power', [-R.num($scale)])])
    }
    return R.l(R.at($m, 1) === '-' ? R.call($num, 'negated', []) : $num, $den)
  }

  static halfUp($a: any, $b: any): any {
    return R.call(R.call(R.call($a, 'multipliedBy', [2]), 'plus', [$b]), 'quotient', [
      R.call($b, 'multipliedBy', [2]),
    ])
  }

  static of($x: any): any {
    let _t1: any, $n: any, $d: any
    ;((_t1 = Baisa.exact(F.max(0, R.num($x)))), ($n = R.at(_t1, 0)), ($d = R.at(_t1, 1)), _t1)
    return R.call(Baisa.halfUp(R.call($n, 'multipliedBy', [1000]), $d), 'toInt', [])
  }

  static async spread($amount: any, $weights: any): Promise<any> {
    let $shares: any, $sum: any, $k: any, $w: any, $left: any, $order: any, $add: any
    $amount = R.int($amount)
    $shares = R.cp(F.array_map((): any => 0, $weights))
    $sum = F.array_sum(F.array_map(($w: any): any => F.max(0, $w), $weights))
    if (R.cmp($amount, 0) <= 0 || R.cmp($sum, 0) <= 0) {
      return $shares
    }
    $amount = await F.min($amount, $sum)
    L1: for (const [k1, v1] of R.each($weights)) {
      $k = k1
      $w = v1
      $shares = R.put(
        $shares,
        [$k],
        R.cp(
          R.call(
            await R.call(
              R.call(BigInteger.of(F.max(0, $w)), 'multipliedBy', [$amount]),
              'quotient',
              [$sum]
            ),
            'toInt',
            []
          )
        )
      )
    }
    $left = R.num($amount) - R.num(F.array_sum(R.cp($shares)))
    $order = R.cp($weights)
    F.uasort($order, ($a: any, $b: any): any => R.cmp($b, $a))
    L2: for (const [k2, v2] of R.each($order)) {
      $k = k2
      $w = v2
      if (R.cmp($left, 0) <= 0) {
        break L2
      }
      $add = F.min(R.num(F.max(0, $w)) - R.num(R.at($shares, $k)), $left)
      $shares = R.put($shares, [$k], R.add(R.at($shares, $k), $add))
      $left = R.num($left) - R.num($add)
    }
    return $shares
  }

  static toMoney($baisa: any): any {
    $baisa = R.int($baisa)
    return R.div(R.num($baisa), 1000)
  }
}
R.register(Baisa)
