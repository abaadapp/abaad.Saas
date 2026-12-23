// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Baisa } from './Baisa.js'
import { R, BigInteger } from '../../runtime/index.js'

export class VatLines {
  static fqcn = 'App\\Support\\VatLines'

  static lineTax($netB: any, $rate: any, $inclusive: any): any {
    let _t1: any, $rn: any, $rd: any, $num: any, $den: any
    $netB = R.int($netB)
    $rate = R.num($rate)
    $inclusive = R.t($inclusive)
    if (R.cmp($netB, 0) <= 0 || R.cmp($rate, 0) <= 0) {
      return 0
    }
    ;((_t1 = Baisa.exact($rate)), ($rn = R.at(_t1, 0)), ($rd = R.at(_t1, 1)), _t1)
    $num = R.call(BigInteger.of($netB), 'multipliedBy', [$rn])
    $den = R.t($inclusive)
      ? R.call(R.call($rd, 'multipliedBy', [100]), 'plus', [$rn])
      : R.call($rd, 'multipliedBy', [100])
    return R.call(Baisa.halfUp($num, $den), 'toInt', [])
  }
}
R.register(VatLines)
