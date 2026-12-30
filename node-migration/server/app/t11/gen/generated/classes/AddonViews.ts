// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BusinessAddon } from './BusinessAddon.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Catalog } from './Catalog.js'
import { PricingPolicy } from './PricingPolicy.js'
import { AddonOrder } from './AddonOrder.js'
import { IntegrationApps } from './IntegrationApps.js'
import { AddonOrders } from './AddonOrders.js'
import { Business } from './Business.js'
import { Billing } from './Billing.js'
import { Plan } from './Plan.js'
import { Agreement } from './Agreement.js'
import { Tenancy } from './Tenancy.js'
import { R, F, DB } from '../../runtime/index.js'

export class AddonViews {
  static fqcn = "App\\Support\\Addons\\AddonViews"

  static async catalog(): Promise<any> {
let $subscribers: any; 
$subscribers = R.call(R.call((await R.call(R.call(R.call(R.call(BusinessAddon.query(), "active", []), "selectRaw", ["subscription_addon_id, COUNT(DISTINCT business_id) as n"]), "groupBy", ["subscription_addon_id"]), "pluck", ["n", "subscription_addon_id"])), "map", [(($n: any): any => R.int($n))]), "all", []);
return R.call((await R.call((await R.call(R.call(R.call(SubscriptionAddon.query().with(R.l("plans:id,name", "sectors:id,name")), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "map", [(async ($a: any) => (await AddonViews.catalogRow($a, $subscribers)))])), "all", []);
  }

  static async catalogRow($addon: any, $subscribers: any): Promise<any> {

return R.m(["id", R.prop($addon, "id")], ["code", R.prop($addon, "code")], ["name", R.prop($addon, "name")], ["name_en", R.prop($addon, "name_en")], ["description", R.prop($addon, "description")], ["description_en", R.prop($addon, "description_en")], ["capability", R.prop($addon, "capability")], ["pricing", R.prop($addon, "pricing")], ["unit", R.prop($addon, "unit")], ["monthly_price", ((R.prop($addon, "monthly_price") == null) ? null : R.num(R.prop($addon, "monthly_price")))], ["semiannual_price", ((R.prop($addon, "monthly_price") == null) ? null : Catalog.unitPrice($addon, "semiannual"))], ["semiannual_own", ((R.prop($addon, "semiannual_price") == null) ? null : R.num(R.prop($addon, "semiannual_price")))], ["yearly_price", ((R.prop($addon, "yearly_price") == null) ? null : R.num(R.prop($addon, "yearly_price")))], ["setup_fee", ((R.prop($addon, "setup_fee") == null) ? null : R.num(R.prop($addon, "setup_fee")))], ["kind", R.prop($addon, "kind")], ["app_status", R.prop($addon, "app_status")], ["activation_terms", R.prop($addon, "activation_terms")], ["renewal_terms", R.prop($addon, "renewal_terms")], ["sectors", R.call((await R.call((await R.prop($addon, "sectors")), "pluck", ["id"])), "all", [])], ["for_sale", R.t(R.prop($addon, "for_sale"))], ["for_new_merchants", R.t(R.prop($addon, "for_new_merchants"))], ["sort", R.int(R.prop($addon, "sort"))], ["plans", R.call(R.call((await R.prop($addon, "plans")), "mapWithKeys", [(($p: any): any => R.m([R.s(R.prop($p, "id")), R.prop(R.prop($p, "pivot"), "mode")]))]), "all", [])], ["subscribers", R.int((R.at($subscribers, R.prop($addon, "id")) ?? 0))]);
  }

  static async entitlementRow($e: any): Promise<any> {

return R.m(["id", R.prop($e, "id")], ["addon", R.add(R.m(["id", R.prop($e, "subscription_addon_id")], ["name", R.prop((await R.prop($e, "addon")), "name")], ["code", R.prop((await R.prop($e, "addon")), "code")]), (R.t(R.prop((await R.prop($e, "addon")), "kind")) ? R.m(["kind", R.prop((await R.prop($e, "addon")), "kind")]) : R.l()))], ["quantity", R.int(R.prop($e, "quantity"))], ["source", R.prop($e, "source")], ["cycle", R.prop($e, "cycle")], ["unit_price", R.num(R.prop($e, "unit_price"))], ["starts_at", R.call(R.prop($e, "starts_at"), "format", ["Y-m-d"], true)], ["ends_at", R.call(R.prop($e, "ends_at"), "format", ["Y-m-d"], true)], ["renews", R.t((await R.prop($e, "renews")))], ["cancelled_at", R.call(R.prop($e, "cancelled_at"), "format", ["Y-m-d"], true)], ["active", R.call($e, "isActive", [])]);
  }

  static async forBusiness($business: any): Promise<any> {

return R.m(["policy", PricingPolicy.of($business)], ["entitlements", R.call((await R.call((await R.call(R.call(R.call(R.call(BusinessAddon.query().with("addon:id,name,code,unit,kind"), "where", ["business_id", R.prop($business, "id")]), "latest", ["id"]), "limit", [100]), "get", [])), "map", [(async ($e: any) => R.add((await AddonViews.entitlementRow($e)), R.m(["reason", R.prop($e, "reason")])))])), "all", [])], ["orders", R.call((await R.call((await R.call(R.call(R.call(R.call(AddonOrder.query().with(R.l("addon:id,name,pricing,unit,kind", "invoice:id,number,status")), "where", ["business_id", R.prop($business, "id")]), "latest", ["id"]), "limit", [50]), "get", [])), "map", [(async ($o: any) => (await AddonViews.orderRow($o)))])), "all", [])], ["grantable", R.call(R.call(R.call((await R.call((await R.call(R.call(SubscriptionAddon.query().orderBy("sort"), "orderBy", ["id"]), "get", [R.l("id", "code", "name", "unit", "kind", "capability", "app_status")])), "reject", [(async ($a: any) => F.in_array((await IntegrationApps.technical($a)), R.l(IntegrationApps.PLANNED, IntegrationApps.OPEN), true))])), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["kind", R.prop($a, "kind")], ["counted", Catalog.counted(R.prop($a, "unit"))]))]), "values", []), "all", [])], ["orderable", ((R.t(PricingPolicy.isAddons($business)) && R.t(R.prop($business, "plan_id"))) ? R.call(R.call((await R.call((await R.call((await R.call(R.call(R.call(SubscriptionAddon.query().where("for_sale", true), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "filter", [(async ($a: any) => (R.same((await AddonOrders.modeFor($business, $a)), Catalog.ELIGIBLE) && R.t((await AddonOrders.offeredTo($business, $a)))))])), "map", [(async ($a: any) => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["pricing", R.prop($a, "pricing")], ["counted", Catalog.counted(R.prop($a, "unit"))], ["kind", R.prop($a, "kind")], ["prices", (R.same(R.prop($a, "pricing"), Catalog.PAID) ? (await Catalog.prices($a)) : null)]))])), "values", []), "all", []) : R.l())]);
  }

  static async launch(): Promise<any> {
let $checks: any; 
$checks = (await PricingPolicy.checks());
return R.m(["enabled", (await PricingPolicy.enabled())], ["checks", $checks], ["blockers", (await PricingPolicy.blockers($checks))], ["counts", R.m(["legacy", (await R.call(Business.query().where("pricing_policy", PricingPolicy.LEGACY), "count", []))], ["addons", (await R.call(Business.query().where("pricing_policy", PricingPolicy.ADDONS), "count", []))])]);
  }

  static async merchantAddon($a: any): Promise<any> {
let $en: any; 
$en = (R.call(F.app(), "getLocale", []) === "en");
return R.m(["code", R.prop($a, "code")], ["capability", R.prop($a, "capability")], ["name", ((R.t($en) && F.filled(R.prop($a, "name_en"))) ? R.prop($a, "name_en") : R.prop($a, "name"))], ["description", (await Catalog.describe($a, $en))], ["pricing", R.prop($a, "pricing")], ["note", ((R.at(Catalog.SEPARATE_NOTES, (R.prop($a, "capability") ?? "")) != null) ? F.__(R.at(Catalog.SEPARATE_NOTES, R.prop($a, "capability"))) : null)], ["unit", R.prop($a, "unit")], ["counted", Catalog.counted(R.prop($a, "unit"))], ["monthly_price", ((R.prop($a, "monthly_price") == null) ? null : R.num(R.prop($a, "monthly_price")))], ["semiannual_price", ((R.prop($a, "monthly_price") == null) ? null : (await Catalog.unitPrice($a, "semiannual")))], ["yearly_price", ((R.prop($a, "yearly_price") == null) ? null : R.num(R.prop($a, "yearly_price")))]);
  }

  static async missingIntegrations($business: any): Promise<any> {

return F.array_values(F.array_filter((await AddonViews.separateOffers($business)), (($o: any): any => !R.t(R.at($o, "active")))));
  }

  static async openOrders(): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(R.call(AddonOrder.query().with(R.l("addon:id,name,pricing,unit", "business:id,name", "invoice:id,number,status")), "whereIn", ["status", AddonOrders.OPEN]), "orderBy", ["id"]), "limit", [200]), "get", [])), "map", [(async ($o: any) => R.add((await AddonViews.orderRow($o)), R.m(["business", R.m(["id", R.prop($o, "business_id")], ["name", R.prop((await R.prop($o, "business")), "name")])])))])), "all", []);
  }

  static async openOrders_($business: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(AddonOrder.query().with(R.l("addon:id,name,name_en,pricing,unit", "invoice:id,number,status")), "where", ["business_id", R.prop($business, "id")]), "whereIn", ["status", AddonOrders.OPEN]), "latest", ["id"]), "get", []));
  }

  static async orderRow($o: any): Promise<any> {

return R.m(["id", R.prop($o, "id")], ["addon", R.add(R.m(["id", R.prop($o, "subscription_addon_id")], ["name", R.prop((await R.prop($o, "addon")), "name")], ["pricing", R.prop($o, "pricing")]), (R.t(R.prop((await R.prop($o, "addon")), "kind")) ? R.m(["kind", R.prop((await R.prop($o, "addon")), "kind")]) : R.l()))], ["kind", R.prop($o, "kind")], ["cycle", R.prop($o, "cycle")], ["quantity", R.int(R.prop($o, "quantity"))], ["unit_price", ((R.prop($o, "unit_price") == null) ? null : R.num(R.prop($o, "unit_price")))], ["amount", ((R.prop($o, "amount") == null) ? null : R.num(R.prop($o, "amount")))], ["status", R.prop($o, "status")], ["invoice", (R.t((await R.prop($o, "invoice"))) ? R.m(["id", R.prop((await R.prop($o, "invoice")), "id")], ["number", R.prop((await R.prop($o, "invoice")), "number")], ["paid", R.same(R.prop((await R.prop($o, "invoice")), "status"), Billing.PAID)]) : null)], ["requested_by", R.prop($o, "requested_by_name")], ["created_at", R.call(R.prop($o, "created_at"), "format", ["Y-m-d"], true)]);
  }

  static async plans(): Promise<any> {
let $prices: any; 
$prices = R.call((await R.call(R.call(DB.table("plan_policy_prices"), "where", ["policy", PricingPolicy.ADDONS]), "get", [])), "keyBy", ["plan_id"]);
return R.call((await R.call((await R.call(Plan.query().orderBy("id"), "get", [])), "map", [(async ($p: any) => R.m(["id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["code", R.prop($p, "code")], ["sector_id", R.prop($p, "sector_id")], ["offered", R.t(R.prop($p, "for_new_subscriptions"))], ["legacy", Plan.cyclePrices(R.prop($p, "monthly_price"), R.prop($p, "semiannual_price"), R.prop($p, "yearly_price"))], ["addons", ((R.at($prices, R.prop($p, "id")) != null) ? Plan.cyclePrices(R.prop(R.at($prices, R.prop($p, "id")), "monthly_price"), R.prop(R.at($prices, R.prop($p, "id")), "semiannual_price"), R.prop(R.at($prices, R.prop($p, "id")), "yearly_price")) : null)], ["capabilities_set", F.is_array(R.prop($p, "capabilities"))], ["businesses", R.m(["legacy", (await R.call(R.call(Business.query().where("plan_id", R.prop($p, "id")), "where", ["pricing_policy", PricingPolicy.LEGACY]), "count", []))], ["addons", (await R.call(R.call(Business.query().where("plan_id", R.prop($p, "id")), "where", ["pricing_policy", PricingPolicy.ADDONS]), "count", []))])]))])), "all", []);
  }

  static async separateOffers($business: any): Promise<any> {
let $trial: any, $active: any, $open: any; 
if ((!R.t(R.prop($business, "plan_id")) || !R.t((await Agreement.strictIntegrations($business))))) {
return R.l();
}
$trial = (await Tenancy.isUnpaidSelfSignup($business));
$active = (await R.call(R.call(BusinessAddon.query().where("business_id", R.prop($business, "id")), "active", []), "pluck", ["subscription_addon_id"]));
$open = (await AddonViews.openOrders_($business));
return R.call(R.call((await R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(SubscriptionAddon.query().whereIn("capability", Catalog.INTEGRATIONS), "where", ["for_sale", true]), "where", ["for_new_merchants", true]), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "filter", [(async ($a: any) => R.same((await AddonOrders.modeFor($business, $a)), Catalog.ELIGIBLE))])), "map", [(async ($a: any) => R.add((await AddonViews.merchantAddon($a)), R.m(["active", R.call($active, "contains", [R.prop($a, "id")])], ["pending", R.call($open, "contains", [(($o: any): any => (R.same(R.prop($o, "subscription_addon_id"), R.prop($a, "id")) && R.same(R.prop($o, "kind"), AddonOrders.KIND_NEW)))])], ["requestable", (!R.t($trial) || R.t((await AddonOrders.quoteOnly($business, $a))))])))])), "values", []), "all", []);
  }

  static async subscribers(): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(R.call(BusinessAddon.query().with(R.l("addon:id,name,code", "business:id,name")), "active", []), "orderBy", ["ends_at"]), "limit", [500]), "get", [])), "map", [(async ($e: any) => R.add((await AddonViews.entitlementRow($e)), R.m(["business", R.m(["id", R.prop($e, "business_id")], ["name", R.prop((await R.prop($e, "business")), "name")])])))])), "all", []);
  }
}
R.register(AddonViews)
