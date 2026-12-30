// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Billing } from './Billing.js'
import { Tenancy } from './Tenancy.js'
import { SubscriptionAgreement } from './SubscriptionAgreement.js'
import { NewMerchantSubscription } from './NewMerchantSubscription.js'
import { Catalog } from './Catalog.js'
import { BusinessAddon } from './BusinessAddon.js'
import { AddonViews } from './AddonViews.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Business } from './Business.js'
import { R, F, DomainException } from '../../runtime/index.js'

export class IntegrationApps {
  static fqcn = "App\\Support\\Addons\\IntegrationApps"
  static get STATUSES(): any { return R.once(this, 'STATUSES', () => R.l(IntegrationApps.AVAILABLE, IntegrationApps.PAUSED, IntegrationApps.COMING_SOON)) }
  static get SERVICE(): any { return R.once(this, 'SERVICE', () => "service") }
  static get PLANNED(): any { return R.once(this, 'PLANNED', () => "planned") }
  static get AVAILABLE(): any { return R.once(this, 'AVAILABLE', () => "available") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => "open") }
  static get PAUSED(): any { return R.once(this, 'PAUSED', () => "paused") }
  static get COMING_SOON(): any { return R.once(this, 'COMING_SOON', () => "coming_soon") }
  static get LIVE(): any { return R.once(this, 'LIVE', () => "live") }
  static get GATEWAYS(): any { return R.once(this, 'GATEWAYS', () => "payment_gateways") }
  static get SHIPPING(): any { return R.once(this, 'SHIPPING', () => "shipping_companies") }

  static assertSellable($addon: any): any {

if (!R.t(IntegrationApps.sellable($addon))) {
R.raise(new DomainException(((R.same(IntegrationApps.technical($addon), IntegrationApps.PLANNED)) ? F.__("«:n» لم يُنفَّذ في النظام بعد — لا يُضاف إلى اشتراك.", R.m(["n", R.prop($addon, "name")])) : (R.same(IntegrationApps.technical($addon), IntegrationApps.OPEN)) ? F.__("«:n» متاحةٌ لكلّ الباقات — لا تُشترى.", R.m(["n", R.prop($addon, "name")])) : F.__("«:n» موقوفٌ عن الاشتراك الجديد.", R.m(["n", R.prop($addon, "name")])))));
}
  }

  static async assertSubscribed($business: any, $addon: any): Promise<any> {

if ((R.t(R.call($addon, "isIntegration", [])) && !R.t((await IntegrationApps.subscribed($business))))) {
R.raise(new DomainException(F.__("«:n» يحتاج اشتراكًا فعّالًا في أبعاد — رقِّ التجربة أو جدّد الاشتراك أوّلًا.", R.m(["n", R.prop($addon, "name")]))));
}
  }

  static async fitsSectors($addon: any, $sectorIds: any): Promise<any> {
let $allowed: any; 
$allowed = R.call(R.call((await R.call(R.call($addon, "sectors", []), "pluck", ["sectors.id"])), "map", [(($id: any): any => R.int($id))]), "all", []);
return ((R.same($allowed, R.l()) || R.same($sectorIds, R.l())) || !R.same(F.array_intersect($allowed, $sectorIds), R.l()));
  }

  static async onTrial($business: any): Promise<any> {

if (R.t((await Billing.hasPaidSubscription($business)))) {
return false;
}
return (R.t((await Tenancy.isUnpaidSelfSignup($business))) || R.same((R.at(R.prop((await R.call(SubscriptionAgreement.query().where("business_id", R.prop($business, "id")), "first", [])), "terms"), "mode") ?? null), NewMerchantSubscription.TRIAL));
  }

  static async rows(): Promise<any> {
let $entitlements: any; 
$entitlements = R.call((await R.call(R.call(R.call(R.call(BusinessAddon.query().with("business:id,name,status,ends_at"), "whereHas", ["addon", (($q: any): any => R.call($q, "where", ["kind", Catalog.KIND_INTEGRATION]))]), "orderByDesc", ["ends_at"]), "limit", [1000]), "get", [])), "groupBy", ["subscription_addon_id"]);
return R.call((await R.call((await R.call(R.call(R.call(R.call(SubscriptionAddon.query().with(R.l("plans:id,name", "sectors:id,name")), "where", ["kind", Catalog.KIND_INTEGRATION]), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "map", [(async ($a: any) => { let $held: any; $held = (await R.call($entitlements, "get", [R.prop($a, "id"), F.collect()]));
return R.add((await AddonViews.catalogRow($a, R.m([R.prop($a, "id"), (await R.call(R.call((await R.call(R.call($held, "filter", [(($it: any): any => R.call($it, "isActive", []))]), "pluck", ["business_id"])), "unique", []), "count", []))]))), R.m(["technical", (await IntegrationApps.technical($a))], ["sellable", (await IntegrationApps.sellable($a))], ["companies", R.call(R.call((await R.call($held, "map", [(async ($e: any) => R.add((await AddonViews.entitlementRow($e)), R.m(["business", R.m(["id", R.prop($e, "business_id")], ["name", R.prop((await R.prop($e, "business")), "name")])])))])), "values", []), "all", [])])); })])), "all", []);
  }

  static sellable($addon: any): any {

return (!R.t(R.call($addon, "isIntegration", [])) || (R.same(R.prop($addon, "app_status"), IntegrationApps.AVAILABLE) && !F.in_array(IntegrationApps.technical($addon), R.l(IntegrationApps.PLANNED, IntegrationApps.OPEN), true)));
  }

  static async subscribed($business: any): Promise<any> {

if ((F.in_array(R.s(R.prop($business, "status")), R.l("معطل", "معطّل", "منتهي", Business.AWAITING_PAYMENT), true) || R.t(Tenancy.expired($business)))) {
return false;
}
return !R.t((await IntegrationApps.onTrial($business)));
  }

  static technical($app: any): any {

return (((R.prop($app, "capability") != null)) ? IntegrationApps.LIVE : (R.same(R.prop($app, "code"), IntegrationApps.GATEWAYS)) ? IntegrationApps.OPEN : (R.same(R.prop($app, "code"), IntegrationApps.SHIPPING)) ? IntegrationApps.PLANNED : IntegrationApps.SERVICE);
  }
}
R.register(IntegrationApps)
