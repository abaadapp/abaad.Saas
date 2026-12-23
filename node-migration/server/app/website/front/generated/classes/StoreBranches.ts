// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { Branch } from './Branch.js'
import { FlowerOrder } from './FlowerOrder.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class StoreBranches {
  static fqcn = "App\\Support\\Store\\StoreBranches"
  static get FIELD(): any { return R.once(this, 'FIELD', () => "pickup_branch") }
  static get DEFAULT(): any { return R.once(this, 'DEFAULT', () => "store_branch_id") }
  static get CHOICE(): any { return R.once(this, 'CHOICE', () => "store_pickup_branch_choice") }

  static async default($bid: any): Promise<any> {
let $live: any, $chosen: any; $bid = R.int($bid); 
$live = (await StoreBranches.live($bid));
$chosen = R.int((R.at((await MarketingSettings.group($bid, "website")), StoreBranches.DEFAULT) ?? 0));
return (((R.cmp($chosen, 0) > 0) ? R.call($live, "firstWhere", ["id", $chosen]) : null) ?? (await R.call($live, "first", [])));
  }

  static async forPage($bid: any): Promise<any> {
$bid = R.int($bid); 
return R.call(R.call(R.call((await StoreBranches.pickupChoices($bid)), "map", [(($b: any): any => { let _t1c1: any; return R.m(["id", R.int(R.prop($b, "id"))], ["name", R.s(R.prop($b, "name"))], ["address", (R.t(_t1c1 = R.prop($b, "address")) ? _t1c1 : null)]) })]), "values", []), "all", []);
  }

  static async live($bid: any): Promise<any> {
$bid = R.int($bid); 
return (await R.call(R.call(Branch.query().where("business_id", $bid), "orderBy", ["id"]), "get", [R.l("id", "business_id", "name", "address")]));
  }

  static async pickupChoices($bid: any): Promise<any> {
let $live: any; $bid = R.int($bid); 
if (((R.at((await MarketingSettings.group($bid, "website")), StoreBranches.CHOICE) ?? "0") !== "1")) {
return F.collect();
}
$live = (await StoreBranches.live($bid));
return ((R.cmp((await R.call($live, "count", [])), 1) > 0) ? $live : F.collect());
  }

  static async resolve($bid: any, $fulfil: any, $requested: any, $strict: any = true): Promise<any> {
let $choices: any, $id: any, $hit: any; $bid = R.int($bid); if ($fulfil != null) $fulfil = R.s($fulfil); $strict = R.t($strict); 
$choices = (R.same($fulfil, FlowerOrder.PICKUP) ? (await StoreBranches.pickupChoices($bid)) : F.collect());
if (R.t(R.call($choices, "isEmpty", []))) {
return (await StoreBranches.default($bid));
}
$id = ((R.t(F.is_scalar($requested)) && R.t(F.ctype_digit(R.s($requested)))) ? R.int($requested) : 0);
if (((R.cmp($id, 0) > 0) && (($hit = R.call($choices, "firstWhere", ["id", $id])) != null))) {
return $hit;
}
if (R.t($strict)) {
R.raise(ValidationException.withMessages(R.m([StoreBranches.FIELD, F.__("اختر فرع الاستلام من القائمة.")])));
}
return (await StoreBranches.default($bid));
  }
}
R.register(StoreBranches)
