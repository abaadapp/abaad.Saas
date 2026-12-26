// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Catalog } from './Catalog.js'
import { AddonOrders } from './AddonOrders.js'
import { AddonOrder } from './AddonOrder.js'
import { Agreement } from './Agreement.js'
import { Tenancy } from './Tenancy.js'
import { BusinessAddon } from './BusinessAddon.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { R, F } from '../../runtime/index.js'

export class AddonViews {
  static fqcn = "App\\Support\\Addons\\AddonViews"

  static async merchantAddon($a: any): Promise<any> {
let $en: any; 
$en = (R.call(F.app(), "getLocale", []) === "en");
return R.m(["code", R.prop($a, "code")], ["capability", R.prop($a, "capability")], ["name", ((R.t($en) && F.filled(R.prop($a, "name_en"))) ? R.prop($a, "name_en") : R.prop($a, "name"))], ["description", (await Catalog.describe($a, $en))], ["pricing", R.prop($a, "pricing")], ["note", ((R.at(Catalog.SEPARATE_NOTES, (R.prop($a, "capability") ?? "")) != null) ? F.__(R.at(Catalog.SEPARATE_NOTES, R.prop($a, "capability"))) : null)], ["unit", R.prop($a, "unit")], ["counted", Catalog.counted(R.prop($a, "unit"))], ["monthly_price", ((R.prop($a, "monthly_price") == null) ? null : R.num(R.prop($a, "monthly_price")))], ["semiannual_price", ((R.prop($a, "monthly_price") == null) ? null : F.round((R.num(R.prop($a, "monthly_price")) * 6), 3))], ["yearly_price", ((R.prop($a, "yearly_price") == null) ? null : R.num(R.prop($a, "yearly_price")))]);
  }

  static async missingIntegrations($business: any): Promise<any> {

return F.array_values(F.array_filter((await AddonViews.separateOffers($business)), (($o: any): any => !R.t(R.at($o, "active")))));
  }

  static async openOrders_($business: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(AddonOrder.query().with(R.l("addon:id,name,name_en,pricing,unit", "invoice:id,number,status")), "where", ["business_id", R.prop($business, "id")]), "whereIn", ["status", AddonOrders.OPEN]), "latest", ["id"]), "get", []));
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
}
R.register(AddonViews)
