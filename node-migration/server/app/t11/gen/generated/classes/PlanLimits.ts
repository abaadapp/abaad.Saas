// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Agreement } from './Agreement.js'
import { Entitlements } from './Entitlements.js'
import { Branch } from './Branch.js'
import { User } from './User.js'
import { Product } from './Product.js'
import { R, F } from '../../runtime/index.js'

export class PlanLimits {
  static fqcn = "App\\Support\\PlanLimits"
  static get LIMITS(): any { return R.once(this, 'LIMITS', () => R.m(["branches", R.m(["column", "max_branches"], ["label", "الفروع"])], ["employees", R.m(["column", "max_employees"], ["label", "الموظفين"])], ["products", R.m(["column", "max_products"], ["label", "المنتجات"])])) }

  static async cap($business: any, $key: any): Promise<any> {
let $column: any, $agreed: any, $cap: any; $key = R.s($key); 
$column = (R.at(R.at(PlanLimits.LIMITS, $key), "column") ?? null);
if ((R.t($column) && (($agreed = (await Agreement.limit($business, $key))) != null))) {
return (R.t(R.at($agreed, "unlimited")) ? null : R.add(R.at($agreed, "cap"), (await PlanLimits.extra($business, $key))));
}
$cap = (R.t($column) ? (await R.propd((await R.prop($business, "plan")), $column)) : null);
return (R.t($cap) ? R.add(R.int($cap), (await PlanLimits.extra($business, $key))) : null);
  }

  static async extra($business: any, $key: any): Promise<any> {
$key = R.s($key); 
return ((($key === "branches") && ($business != null)) ? (await Entitlements.extraBranches($business)) : 0);
  }

  static async usage($business: any): Promise<any> {

return R.call(R.call((await R.call(F.collect(PlanLimits.LIMITS), "map", [(async ($meta: any, $key: any) => R.m(["key", $key], ["label", F.__(R.at($meta, "label"))], ["used", (await PlanLimits.used(R.prop($business, "id"), $key))], ["cap", (await PlanLimits.cap($business, $key))]))])), "values", []), "all", []);
  }

  static async used($businessId: any, $key: any): Promise<any> {
let _t1: any; $businessId = R.int($businessId); $key = R.s($key); 
return (_t1 = $key, (_t1 === "branches") ? (await R.call(Branch.query().where("business_id", $businessId), "count", [])) : (_t1 === "employees") ? (await R.call(R.call(User.query().where("business_id", $businessId), "where", ["status", "نشط"]), "count", [])) : (_t1 === "products") ? (await R.call(Product.query().where("business_id", $businessId), "count", [])) : 0);
  }
}
R.register(PlanLimits)
