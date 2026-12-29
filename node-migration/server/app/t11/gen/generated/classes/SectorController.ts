// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Sector } from './Sector.js'
import { Plan } from './Plan.js'
import { PageController } from './PageController.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Demo } from './Demo.js'
import { BusinessesList } from './BusinessesList.js'
import { Tenancy } from './Tenancy.js'
import { Pagination } from './Pagination.js'
import { Business } from './Business.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class SectorController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\SectorController"
  static sig: Record<string, string[]> = {"index":[],"show":["*request","#id"],"store":["*request"],"update":["*request","#id"]}
  static get STATES(): any { return R.once(this, 'STATES', () => R.l("subscribed", "trial", "awaiting", "expired", "disabled")) }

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

  async show($request: any, $id: any): Promise<any> {
let $sector: any, $plans: any, $q: any, $state: any, $page: any; $id = R.int($id); 
$sector = (await R.call(Sector.query().withCount(R.m([R.NEXT, "plans"], ["businesses", (($q: any): any => R.call($q, "real", []))])), "findOrFail", [$id]));
$plans = (await R.call(R.call(R.call(Plan.query().where("sector_id", R.prop($sector, "id")), "orderBy", ["monthly_price"]), "orderBy", ["id"]), "get", []));
$q = R.call((await BusinessesList.query($request, R.prop($sector, "id"))), "withExists", [R.m(["invoices as has_paid", (($w: any): any => R.call($w, "where", ["status", "مدفوعة"]))])]);
if (F.in_array(($state = R.s(R.call($request, "query", ["state"]))), SectorController.STATES, true)) {
SectorController.whereState($q, $state);
}
$page = (await R.call(R.call((await R.call($q, "paginate", [15])), "withQueryString", []), "through", [(async ($b: any) => R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["type", R.prop($b, "type")], ["plan", R.prop((await R.prop($b, "plan")), "name")], ["state", SectorController.state($b)], ["expires", R.call(F.optional(R.prop($b, "ends_at")), "format", ["Y-m-d"])], ["daysLeft", Tenancy.daysLeft($b)]))]));
return (await this.page("Platform/Sectors/Show", R.m(["sector", SectorController.card($sector)], ["icons", Sector.ICONS], ["tab", (F.in_array(R.call($request, "query", ["tab"]), R.l("plans", "businesses", "system"), true) ? R.call($request, "query", ["tab"]) : "plans")], ["plans", (await PageController.planCards($plans))], ["capabilityOptions", PlanFeatures.options()], ["businesses", R.call($page, "items", [])], ["pagination", Pagination.meta($page)], ["filters", R.call($request, "only", ["q", "state", "plan"])], ["planNames", R.call((await R.call($plans, "pluck", ["name"])), "all", [])], ["system", R.m(["code", R.prop($sector, "system")], ["name", (R.at(R.at(Sector.SYSTEMS, R.prop($sector, "system")), "name") ?? R.prop($sector, "system"))], ["name_en", (R.at(R.at(Sector.SYSTEMS, R.prop($sector, "system")), "name_en") ?? R.prop($sector, "system"))], ["running", R.t(R.prop($sector, "active"))], ["live", (await R.call(R.call(R.call(Business.query(), "live", []), "where", ["sector_id", R.prop($sector, "id")]), "count", []))])])));
  }

  static state($b: any): any {

return ((F.in_array(R.s(R.prop($b, "status")), R.l("معطل", "معطّل"), true)) ? "disabled" : (R.same(R.prop($b, "status"), Business.AWAITING_PAYMENT)) ? "awaiting" : (((R.prop($b, "ends_at") != null) && R.t(R.call(R.prop($b, "ends_at"), "lt", [R.call(F.now(), "startOfDay", [])])))) ? "expired" : (R.t(R.prop($b, "has_paid"))) ? "subscribed" : "trial");
  }

  static whereState($q: any, $state: any): any {
let $paid: any, $notDisabled: any, $running: any, _t1: any; $state = R.s($state); 
$paid = (($w: any): any => R.call(R.call(R.call(R.call($w, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", "مدفوعة"]));
$notDisabled = (($w: any): any => R.call($w, "whereNotIn", ["status", R.l("معطل", "معطّل", Business.AWAITING_PAYMENT)]));
$running = (($w: any): any => R.call(R.call($w, "whereNull", ["ends_at"]), "orWhere", ["ends_at", ">=", R.call(F.now(), "startOfDay", [])]));
(_t1 = $state, (_t1 === "disabled") ? R.call($q, "whereIn", ["status", R.l("معطل", "معطّل")]) : (_t1 === "awaiting") ? R.call($q, "where", ["status", Business.AWAITING_PAYMENT]) : (_t1 === "expired") ? R.call(R.call($q, "where", [$notDisabled]), "where", ["ends_at", "<", R.call(F.now(), "startOfDay", [])]) : (_t1 === "subscribed") ? R.call(R.call(R.call($q, "where", [$notDisabled]), "where", [$running]), "whereExists", [$paid]) : (_t1 === "trial") ? R.call(R.call(R.call($q, "where", [$notDisabled]), "where", [$running]), "whereNotExists", [$paid]) : R.unmatched());
  }
}
R.register(SectorController)
