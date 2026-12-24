// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Loyalty {
  static fqcn = "App\\Support\\Loyalty"
  static get DEFAULTS(): any { return R.once(this, 'DEFAULTS', () => R.m(["loyalty_enabled", "1"], ["loyalty_earn_rate", "5"], ["loyalty_redeem_enabled", "1"], ["loyalty_redeem_min", "100"], ["loyalty_redeem_mode", Loyalty.FIXED], ["loyalty_redeem_points", "100"], ["loyalty_redeem_value", "1"], ["loyalty_redeem_percent", "10"], ["loyalty_redeem_min_invoice", "0"], ["loyalty_redeem_max_pct", "50"], ["loyalty_redeem_max_amount", ""])) }
  static get FIXED(): any { return R.once(this, 'FIXED', () => "fixed") }
}
R.register(Loyalty)
