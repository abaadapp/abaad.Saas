// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PricingPolicy } from './PricingPolicy.js'
import { Business } from './Business.js'
import { Plan } from './Plan.js'
import { Catalog } from './Catalog.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Agreement } from './Agreement.js'
import { Sectors } from './Sectors.js'
import { Billing } from './Billing.js'
import { AddonOrders } from './AddonOrders.js'
import { Activity } from './Activity.js'
import { Signup } from './Signup.js'
import { Tenancy } from './Tenancy.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class NewMerchantSubscription {
  static fqcn = "App\\Support\\NewMerchantSubscription"
  static get TRIAL(): any { return R.once(this, 'TRIAL', () => "trial") }
  static get PAID(): any { return R.once(this, 'PAID', () => "paid") }
  static get GRANT(): any { return R.once(this, 'GRANT', () => "grant") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(NewMerchantSubscription.TRIAL, NewMerchantSubscription.PAID, NewMerchantSubscription.GRANT)) }

  static async options(): Promise<any> {
let $policy: any, $probe: any, $plans: any, $addons: any; 
$policy = (await PricingPolicy.forNewMerchant());
$probe = new Business(R.m(["pricing_policy", $policy]));
$plans = (await R.call(R.call(R.call(Plan.query(), "offered", []), "orderBy", ["monthly_price"]), "get", []));
$addons = (R.same($policy, PricingPolicy.ADDONS) ? R.call(R.call((await R.call(R.call(R.call(R.call(R.call(SubscriptionAddon.query().with("plans"), "where", ["for_sale", true]), "where", ["for_new_merchants", true]), "orderBy", ["sort"]), "orderBy", ["id"]), "get", [])), "reject", [(($a: any): any => R.same(R.prop($a, "capability"), Catalog.OWN_NUMBER))]), "values", []) : F.collect());
return R.m(["policy", $policy], ["trial_days", (await NewMerchantSubscription.trialDays())], ["basic_plan_id", (await R.call(Plan.query().where("code", Plan.CODE_BASIC), "value", ["id"]))], ["cycles", R.l(R.m(["value", "monthly"], ["label", "شهري"]), R.m(["value", "semiannual"], ["label", "نصف سنوي"]), R.m(["value", "yearly"], ["label", "سنوي"]))], ["plans", R.call((await R.call($plans, "map", [(async ($plan: any) => { let $modes: any; $modes = (await R.call($addons, "mapWithKeys", [(async ($a: any) => R.m([R.prop($a, "id"), R.prop(R.prop(R.call((await R.prop($a, "plans")), "firstWhere", ["id", R.prop($plan, "id")]), "pivot"), "mode")]))]));
return R.m(["id", R.prop($plan, "id")], ["name", R.prop($plan, "name")], ["prices", (await NewMerchantSubscription.prices($probe, $plan))], ["basic", R.call($plan, "isBasic", [])], ["gives", F.array_values((await F.array_filter(Agreement.customizable(), (async ($k: any) => { $k = R.s($k); return (await Agreement.planGives($plan, $k, $policy)) }))))], ["combined", R.t(R.prop($plan, "for_combined"))], ["included", R.call(R.call(R.call($addons, "filter", [(($a: any): any => R.same(R.at($modes, R.prop($a, "id")), Catalog.INCLUDED))]), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")]))]), "values", [])], ["eligible", R.call((await R.call(R.call($addons, "filter", [(($a: any): any => R.same(R.at($modes, R.prop($a, "id")), Catalog.ELIGIBLE))]), "map", [(async ($a: any) => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["pricing", R.prop($a, "pricing")], ["counted", Catalog.counted(R.prop($a, "unit"))], ["prices", (R.same(R.prop($a, "pricing"), Catalog.PAID) ? (await Catalog.prices($a)) : null)]))])), "values", [])]); })])), "values", [])]);
  }

  static async prices($probe: any, $plan: any): Promise<any> {

try {
return R.m(["monthly", (await PricingPolicy.planPriceFor($probe, $plan, "monthly"))], ["semiannual", (await PricingPolicy.planPriceFor($probe, $plan, "semiannual"))], ["yearly", (await PricingPolicy.planPriceFor($probe, $plan, "yearly"))]);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
return null;
} else throw err
}
  }

  static async shape($data: any, $planId: any = null, $sectorIds: any = R.l()): Promise<any> {
let $today: any, _t1: any, _t2: any; 
$today = R.call(F.now(), "startOfDay", []);
return (_t1 = R.at($data, "subscription_mode"), (R.same(_t1, NewMerchantSubscription.TRIAL)) ? R.m(["plan_id", (R.prop((await Sectors.trialPlan($sectorIds)), "id") ?? (R.t(_t2 = $planId) ? _t2 : null))], ["status", "نشط"], ["starts_at", R.call($today, "toDateString", [])], ["ends_at", R.call(R.call(R.call($today, "copy", []), "addDays", [(await NewMerchantSubscription.trialDays())]), "toDateString", [])]) : (R.same(_t1, NewMerchantSubscription.PAID)) ? R.m(["status", Business.AWAITING_PAYMENT], ["starts_at", R.call($today, "toDateString", [])], ["ends_at", R.call($today, "toDateString", [])]) : (R.same(_t1, NewMerchantSubscription.GRANT)) ? R.m(["status", "نشط"], ["starts_at", R.call($today, "toDateString", [])], ["ends_at", R.call(Carbon.parse(R.at($data, "grant_until")), "toDateString", [])]) : R.unmatched());
  }

  static async start($business: any, $data: any, $by: any): Promise<any> {
let $mode: any, $invoices: any, $row: any, $order: any; 
$mode = R.at($data, "subscription_mode");
$invoices = R.l();
if (R.same($mode, NewMerchantSubscription.TRIAL)) {
return R.m(["invoices", R.l()]);
}
if (!!R.t(R.at($data, "cycle"))) {
$invoices = R.put($invoices, [R.NEXT], R.cp(R.prop(R.at((await Billing.renew($business, R.at($data, "cycle"))), "invoice"), "number")));
}
L1: for (const [, v1] of R.each((R.at($data, "addons") ?? R.l()))) {
$row = v1;
$order = (await AddonOrders.orderFor($business, (await SubscriptionAddon.query().findOrFail(R.at($row, "addon_id"))), R.at($data, "cycle"), R.int((R.at($row, "quantity") ?? 1)), $by, (((R.at($row, "unit_price") != null) && (R.at($row, "unit_price") !== "")) ? R.num(R.at($row, "unit_price")) : null), (R.at($row, "note") ?? null)));
if (R.t((await R.prop($order, "invoice")))) {
$invoices = R.put($invoices, [R.NEXT], R.cp(R.prop((await R.prop($order, "invoice")), "number")));
}
}
if (R.same($mode, NewMerchantSubscription.GRANT)) {
(await Activity.log("created", ((((((("منح «" + R.s(R.prop($business, "name"))) + "» اشتراك «") + R.s(R.prop((await R.prop($business, "plan")), "name"))) + "» بلا سداد حتى ") + R.s(R.call(R.prop($business, "ends_at"), "format", ["Y-m-d"], true))) + " — ") + F.mb_substr(F.trim(R.s(R.at($data, "grant_reason"))), 0, 150)), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
}
return R.m(["invoices", R.cp($invoices)]);
  }

  static async trialDays(): Promise<any> {

return F.max(1, R.int((await Tenancy.platform("trial_days", Signup.TRIAL_DAYS))));
  }
}
R.register(NewMerchantSubscription)
