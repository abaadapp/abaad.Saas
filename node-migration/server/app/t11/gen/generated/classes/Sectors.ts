// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Plan } from './Plan.js'
import { Sector } from './Sector.js'
import { R, F } from '../../runtime/index.js'

export class Sectors {
  static fqcn = "App\\Support\\Sectors"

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

  static refusal(): any {

return F.__("هذه الباقة ليست من قطاع الشركة — اختر من باقات قطاعها.");
  }

  static async retail(): Promise<any> {

return (await Sector.query().firstOrCreate(R.m(["code", Sector.CODE_RETAIL]), R.m(["name", "التجارة والتجزئة"], ["name_en", "Retail & Commerce"], ["icon", "store"], ["sort", 1], ["active", true], ["system", "abaad"])));
  }
}
R.register(Sectors)
