// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class Money {
  static fqcn = 'App\\Support\\Money'
  static get SCALE(): any {
    return R.once(this, 'SCALE', () => 3)
  }
  static get THREE(): any {
    return R.once(this, 'THREE', () => R.l('OMR', 'KWD', 'BHD'))
  }

  static amount($value: any, $currency: any): any {
    $value = R.num($value)
    return F.number_format($value, Money.shown($value, $currency), '.', ',')
  }

  static decimals($currency: any): any {
    let $set: any
    $set = R.at($currency, 'decimals') ?? null
    if ($set != null && $set !== '') {
      return F.max(0, F.min(4, R.int($set)))
    }
    return F.in_array(R.s(R.at($currency, 'code') ?? ''), Money.THREE, true) ? 3 : 2
  }

  static format($value: any, $currency: any): any {
    let $symbol: any, $amount: any
    $value = R.num($value)
    $symbol = F.__(R.s(R.at($currency, 'symbol') ?? ''))
    $amount = Money.amount($value, $currency)
    return R.t(R.at($currency, 'before') ?? false)
      ? R.s($symbol) + ' ' + R.s($amount)
      : R.s($amount) + ' ' + R.s($symbol)
  }

  static async of($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await Demo.currencyFor($businessId)
  }

  static shown($value: any, $currency: any): any {
    let $chosen: any, $stored: any, $d: any
    $value = R.num($value)
    $chosen = Money.decimals($currency)
    if (R.cmp($chosen, Money.SCALE) >= 0) {
      return $chosen
    }
    $stored = F.round($value, Money.SCALE)
    L1: for ($d = $chosen; R.cmp($d, Money.SCALE) < 0; ($d = R.num($d) + 1) - 1) {
      if (F.abs(F.round($value, $d) - R.num($stored)) < 0.0005) {
        return $d
      }
    }
    return Money.SCALE
  }
}
R.register(Money)
