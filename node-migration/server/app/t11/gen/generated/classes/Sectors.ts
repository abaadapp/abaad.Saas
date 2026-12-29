// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Sector } from './Sector.js'
import { Plan } from './Plan.js'
import { R, F, DomainException, ValidationException, DB } from '../../runtime/index.js'

export class Sectors {
  static fqcn = "App\\Support\\Sectors"

  static async active(): Promise<any> {

return (await R.call(R.call(R.call(Sector.query().where("active", true), "orderBy", ["sort"]), "orderBy", ["id"]), "get", []));
  }

  static async assertOffered($sectorIds: any, $plan: any): Promise<any> {

if (!R.t(R.prop($plan, "for_new_subscriptions"))) {
R.raise(new DomainException(F.__("«:p» موقوفةٌ عن الاشتراكات الجديدة.", R.m(["p", R.prop($plan, "name")]))));
}
if ((!R.same($sectorIds, R.l()) && !R.t(R.call((await Sectors.plansFor($sectorIds)), "contains", ["id", R.prop($plan, "id")])))) {
R.raise(new DomainException(((F.count($sectorIds) > 1) ? F.__("«:p» لا تُعرض لمن اختار أكثر من قطاع — اختر الباقة المشتركة بينها.", R.m(["p", R.prop($plan, "name")])) : Sectors.refusal())));
}
  }

  static async assertPlanFits($sectorId: any, $planId: any, $field: any = "plan_id"): Promise<any> {
$field = R.s($field); 
if (!R.t((await Sectors.fits($sectorId, $planId)))) {
R.raise(ValidationException.withMessages(R.m([$field, Sectors.refusal()])));
}
  }

  static chosen($business: any): any {
let $ids: any; 
$ids = F.array_filter(R.m(R.spread(F.array_map("intval", R.arr((R.at($business, "sector_ids") ?? R.l())))), [R.NEXT, R.int((R.at($business, "sector_id") ?? 0))]));
return F.array_values(F.array_unique($ids));
  }

  static async fits($sectorId: any, $planId: any): Promise<any> {
let $planSector: any; 
if ((F.blank($sectorId) || F.blank($planId))) {
return true;
}
$planSector = (await R.call(Plan.query().whereKey($planId), "value", ["sector_id"]));
return (($planSector == null) || R.same(R.int($planSector), R.int($sectorId)));
  }

  static async forNew($planId: any): Promise<any> {
let $fromPlan: any, _t1: any; 
$fromPlan = (F.filled($planId) ? (await R.call(Plan.query().whereKey($planId), "value", ["sector_id"])) : null);
return R.int((R.t(_t1 = $fromPlan) ? _t1 : R.prop((await Sectors.retail()), "id")));
  }

  static async of($business: any): Promise<any> {

return F.array_values(F.array_unique(F.array_filter(R.m([R.NEXT, R.int(R.prop($business, "sector_id"))], R.spread(R.call(R.call((await R.call(R.call(R.call(DB.table("business_sectors"), "where", ["business_id", R.prop($business, "id")]), "orderBy", ["id"]), "pluck", ["sector_id"])), "map", [(($id: any): any => R.int($id))]), "all", []))))));
  }

  static async only(): Promise<any> {
let $active: any; 
$active = (await Sectors.active());
if ((R.t(R.call($active, "isEmpty", [])) && !R.t((await Sector.query().exists())))) {
return (await Sectors.retail());
}
return (((await R.call($active, "count", [])) === 1) ? (await R.call($active, "first", [])) : null);
  }

  static async plansFor($sectorIds: any): Promise<any> {
let $plans: any, $combined: any; 
$plans = (await R.call(R.call(R.call(R.call(R.call(Plan.query(), "offered", []), "when", [!R.same($sectorIds, R.l()), (($q: any): any => R.call($q, "whereIn", ["sector_id", $sectorIds]))]), "orderBy", ["monthly_price"]), "orderBy", ["id"]), "get", []));
$combined = R.call(R.call($plans, "where", ["for_combined", true]), "values", []);
return (((F.count($sectorIds) > 1) && R.t(R.call($combined, "isNotEmpty", []))) ? $combined : $plans);
  }

  static async primary($sectorIds: any, $planId: any): Promise<any> {
let $plan: any; 
$plan = (F.filled($planId) ? R.int((await R.call(Plan.query().whereKey($planId), "value", ["sector_id"]))) : 0);
return ((R.t($plan) && F.in_array($plan, $sectorIds, true)) ? $plan : (R.at($sectorIds, 0) ?? null));
  }

  static refusal(): any {

return F.__("هذه الباقة ليست من قطاع الشركة — اختر من باقات قطاعها.");
  }

  static async retail(): Promise<any> {

return (await Sector.query().firstOrCreate(R.m(["code", Sector.CODE_RETAIL]), R.m(["name", "التجارة والتجزئة"], ["name_en", "Retail & Commerce"], ["icon", "store"], ["sort", 1], ["active", true], ["system", "abaad"])));
  }

  static async sync($business: any, $sectorIds: any): Promise<any> {
let $others: any; 
$others = F.array_values(F.array_diff($sectorIds, R.l(R.int(R.prop($business, "sector_id")))));
(await R.call(R.call(R.call(DB.table("business_sectors"), "where", ["business_id", R.prop($business, "id")]), "whereNotIn", ["sector_id", $others]), "delete", []));
(await R.call(DB.table("business_sectors"), "insertOrIgnore", [F.array_map((($id: any): any => { $id = R.int($id); return R.m(["business_id", R.prop($business, "id")], ["sector_id", $id], ["created_at", F.now()], ["updated_at", F.now()]) }), $others)]));
  }

  static async trialPlan($sectorIds: any): Promise<any> {
let $basic: any, $plans: any; 
$basic = (await R.call(Plan.query().where("code", Plan.CODE_BASIC), "first", []));
if ((R.same($sectorIds, R.l()) || ((R.t($basic) && (F.count($sectorIds) === 1)) && R.same(R.int(R.prop($basic, "sector_id")), R.at($sectorIds, 0))))) {
return $basic;
}
$plans = (await Sectors.plansFor($sectorIds));
return ((await R.call($plans, "first", [(($p: any): any => R.call($p, "isBasic", []))])) ?? ((await R.call($plans, "first", [])) ?? $basic));
  }
}
R.register(Sectors)
