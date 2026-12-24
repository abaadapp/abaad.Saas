// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class FlowerOrder {
  static fqcn = "App\\Support\\FlowerOrder"
  static get DELIVERY(): any { return R.once(this, 'DELIVERY', () => "delivery") }
  static get PICKUP(): any { return R.once(this, 'PICKUP', () => "pickup") }
  static get FULFILLMENT(): any { return R.once(this, 'FULFILLMENT', () => R.l(FlowerOrder.PICKUP, FlowerOrder.DELIVERY)) }
  static get PHONE_RULE(): any { return R.once(this, 'PHONE_RULE', () => R.l("nullable", "string", "max:32", "regex:/^[0-9+()\\-\\s]{8,}$/")) }
  static get CARD_MAX(): any { return R.once(this, 'CARD_MAX', () => 500) }
  static get OCCASIONS(): any { return R.once(this, 'OCCASIONS', () => R.l("birthday", "anniversary", "graduation", "wedding", "newborn", "congratulations", "apology", "thank_you", "love", "other")) }
  static get CUSTOM_KEY(): any { return R.once(this, 'CUSTOM_KEY', () => "custom_occasions") }
  static get CUSTOM_MAX(): any { return R.once(this, 'CUSTOM_MAX', () => 20) }
  static get OCCASION_LABELS(): any { return R.once(this, 'OCCASION_LABELS', () => R.m(["birthday", "عيد ميلاد"], ["anniversary", "ذكرى سنوية"], ["graduation", "تخرّج"], ["wedding", "زواج"], ["newborn", "مولود جديد"], ["congratulations", "تهنئة"], ["apology", "اعتذار"], ["thank_you", "شكر"], ["love", "حبّ"], ["other", "أخرى"])) }

  static async allOccasions($bid: any = null): Promise<any> {
if ($bid != null) $bid = R.int($bid); 
return F.array_merge(FlowerOrder.OCCASIONS, (await FlowerOrder.customOccasions($bid)));
  }

  static async customOccasions($bid: any = null): Promise<any> {
let $raw: any, $list: any, $clean: any, $v: any; if ($bid != null) $bid = R.int($bid); 
$bid ??= (await Demo.bid());
if (!R.t($bid)) {
return R.l();
}
$raw = (await R.call(R.call(Setting.query().where("business_id", $bid), "where", ["key", FlowerOrder.CUSTOM_KEY]), "value", ["value"]));
$list = F.json_decode(R.s($raw), true);
if (!F.is_array($list)) {
return R.l();
}
$clean = R.l();
L1: for (const [, v1] of R.each($list)) {
$v = v1;
$v = F.trim(R.s($v));
if ((($v !== "") && !F.in_array($v, R.cp($clean), true))) {
$clean = R.put($clean, [R.NEXT], R.cp($v));
}
}
return F.array_slice(R.cp($clean), 0, FlowerOrder.CUSTOM_MAX);
  }
}
R.register(FlowerOrder)
