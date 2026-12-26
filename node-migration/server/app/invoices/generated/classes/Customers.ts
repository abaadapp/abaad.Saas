// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Digits } from './Digits.js'
import { R, F } from '../../render/runtime.js'

export class Customers {
  static fqcn = 'App\\Support\\Customers'

  static phoneKeys(...$phones$: any[]): any {
    let $keys: any, $raw: any
    let $phones: any = R.l(...$phones$)
    $keys = R.l()
    L1: for (const [, v1] of R.each($phones)) {
      $raw = v1
      if (F.blank($raw)) {
        continue L1
      }
      $keys = R.put($keys, [R.NEXT], R.cp(WhatsAppPhone.normalize($raw)))
      $keys = R.put($keys, [R.NEXT], R.cp(F.preg_replace('/\\D+/', '', Digits.western(R.s($raw)))))
    }
    return F.array_values(
      F.array_unique(F.array_filter(R.cp($keys), ($k: any): any => $k != null && $k !== ''))
    )
  }
}
R.register(Customers)
