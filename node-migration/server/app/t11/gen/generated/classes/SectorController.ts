// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Sector } from './Sector.js'
import { Plan } from './Plan.js'
import { PageController } from './PageController.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Demo } from './Demo.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class SectorController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\SectorController"
  static sig: Record<string, string[]> = {"index":[],"show":["*request","#id"],"store":["*request"],"update":["*request","#id"]}

  static card($s: any): any {

return R.m(["id", R.prop($s, "id")], ["code", R.prop($s, "code")], ["name", R.prop($s, "name")], ["name_en", R.prop($s, "name_en")], ["icon", (F.in_array(R.prop($s, "icon"), Sector.ICONS, true) ? R.prop($s, "icon") : "store")], ["sort", R.int(R.prop($s, "sort"))], ["active", R.t(R.prop($s, "active"))], ["system", (R.at(R.at(Sector.SYSTEMS, R.prop($s, "system")), "name") ?? R.prop($s, "system"))], ["plans_count", R.int((R.prop($s, "plans_count") ?? 0))], ["businesses_count", R.int((R.prop($s, "businesses_count") ?? 0))]);
  }

  async index(): Promise<any> {
let $sectors: any; 
$sectors = (await R.call(R.call(R.call(Sector.query().withCount(R.m([R.NEXT, "plans"], ["businesses", (($q: any): any => R.call($q, "real", []))])), "orderBy", ["sort"]), "orderBy", ["id"]), "get", []));
return (await this.page("Platform/Sectors/Index", R.m(["sectors", R.call((await R.call($sectors, "map", [(async ($s: any) => R.add(SectorController.card($s), R.m(["plans", (await PageController.planCards((await R.call(R.call(R.call(Plan.query().where("sector_id", R.prop($s, "id")), "orderBy", ["monthly_price"]), "orderBy", ["id"]), "get", []))))])))])), "all", [])], ["capabilityOptions", PlanFeatures.options()], ["icons", Sector.ICONS])));
  }

  async page($component: any, $props: any): Promise<any> {
$component = R.s($component); 
return Inertia.render($component, R.m(R.spread($props), ["currency", (await Demo.displayCurrency())]));
  }
}
R.register(SectorController)
