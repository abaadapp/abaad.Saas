// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PaymobRefunds {
  static fqcn = 'App\\Support\\PaymobRefunds'

  static flagged($meta: any): any {
    return (
      F.filled(R.at($meta, 'provider_refund') ?? null) ||
      !R.same(R.arr(R.at($meta, 'provider_refunds') ?? R.l()), R.l())
    )
  }
}
R.register(PaymobRefunds)
