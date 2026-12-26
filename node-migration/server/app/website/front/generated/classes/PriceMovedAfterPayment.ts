// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, RuntimeException } from '../../runtime/index.js'

export class PriceMovedAfterPayment extends RuntimeException {
  static fqcn = "App\\Support\\Store\\PriceMovedAfterPayment"
  charged: any
  now: any

  constructor($charged: any, $now: any) {
super()
$charged = R.int($charged); $now = R.int($now); this.charged = $charged; this.now = $now; 
super.__construct(F.sprintf("تبدّل المبلغ بعد الدفع: قُبض %d وصار %d", $charged, $now));
  }
}
R.register(PriceMovedAfterPayment)
