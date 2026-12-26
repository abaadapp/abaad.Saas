// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { PlanFeatures } from './PlanFeatures.js'
import { R, F } from '../../runtime/index.js'

export class Loyalty {
  static fqcn = "App\\Support\\Loyalty"
  static get PERCENT(): any { return R.once(this, 'PERCENT', () => "percent") }
  static get DEFAULTS(): any { return R.once(this, 'DEFAULTS', () => R.m(["loyalty_enabled", "1"], ["loyalty_earn_rate", "5"], ["loyalty_redeem_enabled", "1"], ["loyalty_redeem_min", "100"], ["loyalty_redeem_mode", Loyalty.FIXED], ["loyalty_redeem_points", "100"], ["loyalty_redeem_value", "1"], ["loyalty_redeem_percent", "10"], ["loyalty_redeem_min_invoice", "0"], ["loyalty_redeem_max_pct", "50"], ["loyalty_redeem_max_amount", ""])) }
  static get FIXED(): any { return R.once(this, 'FIXED', () => "fixed") }

  static optional($raw: any, $ceiling: any = null): any {
let $value: any; $raw = R.s($raw); if ($ceiling != null) $ceiling = R.num($ceiling); 
if ((F.trim($raw) === "")) {
return null;
}
$value = F.max(0, F.round(R.num($raw), 3));
return (($ceiling == null) ? $value : F.min($ceiling, $value));
  }

  static async rules($businessId: any): Promise<any> {
let $saved: any, $v: any, $on: any, $value: any, $percent: any, $mode: any; $businessId = R.int($businessId); 
$saved = R.call((await R.call(R.call(Setting.query().where("business_id", $businessId), "whereIn", ["key", F.array_keys(Loyalty.DEFAULTS)]), "pluck", ["value", "key"])), "all", []);
$v = (($key: any): any => { $key = R.s($key); return R.s((R.at($saved, $key) ?? R.at(Loyalty.DEFAULTS, $key))) });
$on = (($v("loyalty_enabled") !== "0") && R.t((await PlanFeatures.allows((await Business.query().find($businessId)), "loyalty"))));
$value = F.max(0, R.num($v("loyalty_redeem_value")));
$percent = F.max(0, F.min(100, R.num($v("loyalty_redeem_percent"))));
$mode = (R.same($v("loyalty_redeem_mode"), Loyalty.PERCENT) ? Loyalty.PERCENT : Loyalty.FIXED);
return R.m(["on", $on], ["redeem", ((R.t($on) && ($v("loyalty_redeem_enabled") !== "0")) && R.t((R.same($mode, Loyalty.PERCENT) ? (R.cmp($percent, 0) > 0) : (R.cmp($value, 0) > 0))))], ["earn_rate", F.max(0, R.num($v("loyalty_earn_rate")))], ["min_points", F.max(0, R.int($v("loyalty_redeem_min")))], ["mode", $mode], ["points", F.max(1, R.int($v("loyalty_redeem_points")))], ["value", $value], ["percent", $percent], ["min_invoice", F.max(0, R.num($v("loyalty_redeem_min_invoice")))], ["max_pct", Loyalty.optional($v("loyalty_redeem_max_pct"), 100)], ["max_amount", Loyalty.optional($v("loyalty_redeem_max_amount"))]);
  }
}
R.register(Loyalty)
