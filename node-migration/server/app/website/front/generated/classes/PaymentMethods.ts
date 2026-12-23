// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class PaymentMethods {
  static fqcn = "App\\Support\\PaymentMethods"
  static get TRANSFER(): any { return R.once(this, 'TRANSFER', () => "تحويل بنكي") }
  static get CARD(): any { return R.once(this, 'CARD', () => "بطاقة") }
  static get CASH(): any { return R.once(this, 'CASH', () => "نقدي") }
  static get KEYS(): any { return R.once(this, 'KEYS', () => R.m([PaymentMethods.CASH, "pay_cash"], [PaymentMethods.CARD, "pay_card"], [PaymentMethods.TRANSFER, "pay_transfer"])) }

  static enabled($settings: any): any {
let $on: any, $label: any, $key: any, _t1: any; 
$on = R.l();
L1: for (const [k1, v1] of R.each(PaymentMethods.KEYS)) {
$label = k1;
$key = v1;
if (((R.at($settings, $key) ?? "1") !== "0")) {
$on = R.put($on, [R.NEXT], R.cp($label));
}
}
return (R.t(_t1 = $on) ? _t1 : R.l(PaymentMethods.CASH));
  }

  static async enabledFor($businessId: any): Promise<any> {
let $settings: any; $businessId = R.int($businessId); 
$settings = R.call((await R.call(R.call(Setting.query().where("business_id", $businessId), "whereIn", ["key", F.array_values(PaymentMethods.KEYS)]), "pluck", ["value", "key"])), "all", []);
return PaymentMethods.enabled($settings);
  }
}
R.register(PaymentMethods)
