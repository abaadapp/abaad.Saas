// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class AssetCategories {
  static fqcn = "App\\Support\\AssetCategories"
  static get HIDDEN(): any { return R.once(this, 'HIDDEN', () => "asset_categories_hidden") }

  static async hidden($businessId: any): Promise<any> {
let $saved: any; $businessId = R.int($businessId); 
$saved = F.json_decode(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", AssetCategories.HIDDEN]), "value", ["value"]))), true);
if (!F.is_array($saved)) {
return R.l();
}
return F.array_values(F.array_filter(F.array_map((($c: any): any => F.trim(R.s($c))), $saved)));
  }

  static async remember($businessId: any, $categories: any): Promise<any> {
$businessId = R.int($businessId); 
(await Setting.query().updateOrCreate(R.m(["business_id", $businessId], ["key", AssetCategories.HIDDEN]), R.m(["value", F.json_encode(F.array_values(F.array_unique($categories)), 256)])));
  }

  static async unhide($businessId: any, $categories: any): Promise<any> {
let $hidden: any, $used: any, $rest: any; $businessId = R.int($businessId); 
$hidden = (await AssetCategories.hidden($businessId));
$used = F.array_filter(F.array_map((($c: any): any => F.trim(R.s($c))), $categories));
$rest = F.array_values(F.array_diff($hidden, $used));
if (!R.same(F.count($rest), F.count($hidden))) {
(await AssetCategories.remember($businessId, $rest));
}
  }
}
R.register(AssetCategories)
