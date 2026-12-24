// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Plan } from './Plan.js'
import { Catalog } from './Catalog.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Tenancy } from './Tenancy.js'
import { PlanPolicyPrice } from './PlanPolicyPrice.js'
import { R, F, Log } from '../../runtime/index.js'

export class PricingPolicy {
  static fqcn = "App\\Support\\Addons\\PricingPolicy"
  static get LEGACY(): any { return R.once(this, 'LEGACY', () => "legacy") }
  static get ADDONS(): any { return R.once(this, 'ADDONS', () => "addons_v1") }
  static get SWITCH(): any { return R.once(this, 'SWITCH', () => "new_merchant_addon_pricing_enabled") }
  static get POLICIES(): any { return R.once(this, 'POLICIES', () => R.l(PricingPolicy.LEGACY, PricingPolicy.ADDONS)) }

  static async blockers($checks: any = null): Promise<any> {

return F.array_values((F.array_merge as any)(...R.vals(F.array_column(($checks ?? (await PricingPolicy.checks())), "problems"))));
  }

  static async checks(): Promise<any> {
let $check: any, $basic: any, $price: any, $capabilities: any, $pos: any, $mode: any, $separate: any, $unpriced: any; 
$check = (($key: any, $label: any, $problems: any): any => { $key = R.s($key); $label = R.s($label); return R.m(["key", $key], ["label", F.__($label)], ["ok", R.same($problems, R.l())], ["problems", $problems]) });
$basic = (await R.call(Plan.query().where("code", Plan.CODE_BASIC), "first", []));
if (!R.t($basic)) {
return R.l($check("basic_plan", "الباقة الأساسيّة موجودة", R.l(F.__("لا باقة أساسيّة برمز basic."))));
}
$price = (R.t((await PricingPolicy.price($basic, PricingPolicy.ADDONS))) ? R.l() : R.l(F.__("سعر الباقة الأساسيّة في السياسة الجديدة لم يُعتمد.")));
$capabilities = (F.is_array(R.prop($basic, "capabilities")) ? R.l() : R.l(F.__("قدرات الباقة الأساسيّة غير محدّدة — حدّدها في شاشة الباقات.")));
$pos = (await R.call(SubscriptionAddon.query().where("capability", Catalog.POS), "first", []));
$mode = (R.t($pos) ? (await R.call(R.call(R.call($pos, "plans", []), "whereKey", [R.prop($basic, "id")]), "value", ["subscription_addon_plans.mode"])) : null);
$separate = ((R.same($mode, Catalog.INCLUDED)) ? R.l(F.__("نقطة البيع مشمولةٌ في الباقة الأساسيّة — والسياسة الجديدة تفصلها عنها. اجعلها «تُشترى» في الأساسيّة قبل الإطلاق.")) : (!R.same($mode, Catalog.ELIGIBLE)) ? R.l(F.__("نقطة البيع ليست إضافةً تُشترى في الباقة الأساسيّة.")) : ((!R.t(R.prop($pos, "for_sale")) || !R.t(R.prop($pos, "for_new_merchants")))) ? R.l(F.__("نقطة البيع لا تُعرض للبيع للمتاجر الجديدة — اعرضها قبل الإطلاق.")) : R.l());
$unpriced = R.call(R.call((await R.call(R.call(R.call(R.call(SubscriptionAddon.query().where("for_sale", true), "where", ["for_new_merchants", true]), "where", ["pricing", Catalog.PAID]), "where", [(($q: any): any => R.call(R.call(R.call(R.call($q, "whereNull", ["monthly_price"]), "orWhereNull", ["yearly_price"]), "orWhere", ["monthly_price", "<=", 0]), "orWhere", ["yearly_price", "<=", 0]))]), "pluck", ["name"])), "map", [(($name: any): any => F.__("الإضافة المدفوعة «:n» بلا سعرٍ شهريّ وسنويّ.", R.m(["n", $name])))]), "all", []);
return R.l($check("basic_price", "سعر الباقة الأساسيّة الجديدة معتمد", $price), $check("basic_capabilities", "قدرات الباقة الأساسيّة محدّدة", $capabilities), $check("pos_separate", "نقطة البيع منفصلة عن الأساسيّة الجديدة ومعروضة للبيع", $separate), $check("catalog_priced", "كل إضافة مدفوعة معروضة لها سعر شهري وسنوي", $unpriced));
  }

  static async enabled(): Promise<any> {

return (R.s((await Tenancy.platform(PricingPolicy.SWITCH, "0"))) === "1");
  }

  static async forNewMerchant(): Promise<any> {
let $blockers: any; 
try {
if (!R.t((await PricingPolicy.enabled()))) {
return PricingPolicy.LEGACY;
}
$blockers = (await PricingPolicy.blockers());
if (!R.same($blockers, R.l())) {
Log.warning("pricing policy: الإطلاق مفتوح وشرطُه ناقص — أُنشئ المتجر على السياسة السابقة", R.m(["blockers", $blockers]));
return PricingPolicy.LEGACY;
}
return PricingPolicy.ADDONS;
} catch (err: any) {
R.fatal(err);
{
return PricingPolicy.LEGACY;
}
}
  }

  static isAddons($business: any): any {

return R.same(PricingPolicy.of($business), PricingPolicy.ADDONS);
  }

  static of($business: any): any {

return (F.in_array(R.prop($business, "pricing_policy"), PricingPolicy.POLICIES, true) ? R.prop($business, "pricing_policy") : PricingPolicy.LEGACY);
  }

  static async price($plan: any, $policy: any): Promise<any> {
$policy = R.s($policy); 
return (await R.call(R.call(PlanPolicyPrice.query().where("plan_id", R.prop($plan, "id")), "where", ["policy", $policy]), "first", []));
  }
}
R.register(PricingPolicy)
