// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class PurchaseUnits {
  static fqcn = "App\\Support\\PurchaseUnits"
  static get HIDDEN(): any { return R.once(this, 'HIDDEN', () => "purchase_units_hidden") }

  static async hidden($businessId: any): Promise<any> {
let $saved: any; $businessId = R.int($businessId); 
$saved = F.json_decode(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", PurchaseUnits.HIDDEN]), "value", ["value"]))), true);
if (!F.is_array($saved)) {
return R.l();
}
return F.array_values(F.array_filter(F.array_map((($u: any): any => F.trim(R.s($u))), $saved)));
  }

  static async remember($businessId: any, $units: any): Promise<any> {
$businessId = R.int($businessId); 
(await Setting.query().updateOrCreate(R.m(["business_id", $businessId], ["key", PurchaseUnits.HIDDEN]), R.m(["value", F.json_encode(F.array_values(F.array_unique($units)), 256)])));
  }

  static async unhide($businessId: any, $units: any): Promise<any> {
let $hidden: any, $used: any, $rest: any; $businessId = R.int($businessId); 
$hidden = (await PurchaseUnits.hidden($businessId));
$used = F.array_filter(F.array_map((($u: any): any => F.trim(R.s($u))), $units));
$rest = F.array_values(F.array_diff($hidden, $used));
if (!R.same(F.count($rest), F.count($hidden))) {
(await PurchaseUnits.remember($businessId, $rest));
}
  }
}
R.register(PurchaseUnits)
