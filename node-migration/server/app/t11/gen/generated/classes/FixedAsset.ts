// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class FixedAsset extends R.Model {
  static fqcn = "App\\Models\\FixedAsset"
  static meta = {"table":"fixed_assets","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","purchased_at":"date","disposed_at":"date","depreciated_through":"date","cost":"decimal:3","salvage_value":"decimal:3","accumulated":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\FixedAsset","foreign":"fixed_asset_id","fillable":[],"with":[],"appends":[],"events":false}

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  dueThrough($through: any): any {
let $from: any, $months: any, $depreciable: any, $remaining: any; 
if (((R.prop(this, "status") !== "نشط") || (R.cmp(R.prop(this, "life_months"), 0) <= 0))) {
return 0;
}
$from = (R.t(R.prop(this, "depreciated_through")) ? R.call(R.call(R.call(R.prop(this, "depreciated_through"), "copy", []), "startOfMonth", []), "addMonth", []) : R.call(R.call(R.prop(this, "purchased_at"), "copy", []), "startOfMonth", []));
$months = F.max(0, R.add(R.call($from, "diffInMonths", [R.call(R.call($through, "copy", []), "startOfMonth", [])]), (R.t(R.call($from, "lte", [$through])) ? 1 : 0)));
$depreciable = (R.num(R.prop(this, "cost")) - R.num(R.prop(this, "salvage_value")));
$remaining = F.max(0, (R.num($depreciable) - R.num(R.prop(this, "accumulated"))));
return F.round(F.min((R.num($months) * R.num(R.call(this, "monthlyDepreciation", []))), $remaining), 3);
  }

  monthlyDepreciation(): any {
let $base: any; 
$base = (R.num(R.prop(this, "cost")) - R.num(R.prop(this, "salvage_value")));
return ((R.cmp(R.prop(this, "life_months"), 0) > 0) ? F.round(R.div(R.num($base), R.num(R.prop(this, "life_months"))), 3) : 0);
  }
}
R.register(FixedAsset)
