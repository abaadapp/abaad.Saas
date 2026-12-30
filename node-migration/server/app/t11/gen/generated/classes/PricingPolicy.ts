// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Plan } from './Plan.js'
import { Catalog } from './Catalog.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Tenancy } from './Tenancy.js'
import { PlanPolicyPrice } from './PlanPolicyPrice.js'
import { Business } from './Business.js'
import { Activity } from './Activity.js'
import { R, F, Log, DB, DomainException } from '../../runtime/index.js'

export class PricingPolicy {
  static fqcn = "App\\Support\\Addons\\PricingPolicy"
  static get ADDONS(): any { return R.once(this, 'ADDONS', () => "addons_v1") }
  static get LEGACY(): any { return R.once(this, 'LEGACY', () => "legacy") }
  static get SWITCH(): any { return R.once(this, 'SWITCH', () => "new_merchant_addon_pricing_enabled") }
  static get POLICIES(): any { return R.once(this, 'POLICIES', () => R.l(PricingPolicy.LEGACY, PricingPolicy.ADDONS)) }

  static async blockers($checks: any = null): Promise<any> {

return F.array_values((F.array_merge as any)(...R.vals(F.array_column(($checks ?? (await PricingPolicy.checks())), "problems"))));
  }

  static async catalogPrices($plan: any, $policy: any): Promise<any> {
let $row: any; $policy = R.s($policy); 
if (R.same($policy, PricingPolicy.ADDONS)) {
if (R.t(($row = (await PricingPolicy.price($plan, PricingPolicy.ADDONS))))) {
return Plan.cyclePrices(R.prop($row, "monthly_price"), R.prop($row, "semiannual_price"), R.prop($row, "yearly_price"));
}
if (R.same(R.prop($plan, "code"), Plan.CODE_BASIC)) {
return null;
}
}
return Plan.cyclePrices(R.prop($plan, "monthly_price"), R.prop($plan, "semiannual_price"), R.prop($plan, "yearly_price"));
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
$mode = (R.t($pos) ? (await R.call(R.call((await R.call($pos, "plans", [])), "whereKey", [R.prop($basic, "id")]), "value", ["subscription_addon_plans.mode"])) : null);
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

  static async lockOf($business: any, $plan: any): Promise<any> {
let $row: any; 
$row = (await R.call(R.call(R.call(DB.table("plan_price_locks"), "where", ["business_id", R.prop($business, "id")]), "where", ["plan_id", R.prop($plan, "id")]), "first", []));
return (R.t($row) ? Plan.cyclePrices(R.prop($row, "monthly_price"), R.prop($row, "semiannual_price"), R.prop($row, "yearly_price")) : null);
  }

  static of($business: any): any {

return (F.in_array(R.prop($business, "pricing_policy"), PricingPolicy.POLICIES, true) ? R.prop($business, "pricing_policy") : PricingPolicy.LEGACY);
  }

  static async planPrice($business: any, $cycle: any): Promise<any> {
$cycle = R.s($cycle); 
return (await PricingPolicy.planPriceFor($business, (await R.prop($business, "plan")), $cycle));
  }

  static async planPriceFor($business: any, $plan: any, $cycle: any): Promise<any> {
let $lock: any, $prices: any; $cycle = R.s($cycle); 
if (!R.t($plan)) {
return 0;
}
if ((R.t(R.prop($business, "exists")) && R.t(($lock = (await PricingPolicy.lockOf($business, $plan)))))) {
return (R.at($lock, $cycle) ?? R.at($lock, "monthly"));
}
$prices = (await PricingPolicy.catalogPrices($plan, PricingPolicy.of($business)));
if (($prices == null)) {
R.raise(new DomainException(F.__("سعر الباقة الأساسيّة في السياسة الجديدة لم يُعتمد — لا تُصدر فاتورة قبل اعتماده.")));
}
return (R.at($prices, $cycle) ?? R.at($prices, "monthly"));
  }

  static async price($plan: any, $policy: any): Promise<any> {
$policy = R.s($policy); 
return (await R.call(R.call(PlanPolicyPrice.query().where("plan_id", R.prop($plan, "id")), "where", ["policy", $policy]), "first", []));
  }

  static async repricing($plan: any, $applyToExisting: any, $change: any): Promise<any> {
$applyToExisting = R.t($applyToExisting); 
return (await DB.transaction((($plan$0: any): any => (async () => { let $before: any, $result: any, $policy: any, $shops: any; let $plan: any = R.cp($plan$0); $plan = (await R.call(R.call(Plan.query().whereKey(R.prop($plan, "id")), "lockForUpdate", []), "firstOrFail", []));
$before = (await F.array_map((async ($policy: any) => { $policy = R.s($policy); return (await PricingPolicy.catalogPrices($plan, $policy)) }), F.array_combine(PricingPolicy.POLICIES, PricingPolicy.POLICIES)));
$result = (await R.fn($change)());
(await R.call($plan, "refresh", []));
L1: for (const [, v1] of R.each(PricingPolicy.POLICIES)) {
$policy = v1;
if (((R.at($before, $policy) == null) || R.same(R.at($before, $policy), (await PricingPolicy.catalogPrices($plan, $policy))))) {
continue L1;
}
$shops = R.call(Business.query().where("plan_id", R.prop($plan, "id")), "where", ["pricing_policy", $policy]);
if (R.t($applyToExisting)) {
(await R.call(R.call(R.call(DB.table("plan_price_locks"), "where", ["plan_id", R.prop($plan, "id")]), "whereIn", ["business_id", R.call($shops, "select", ["id"])]), "delete", []));
continue L1;
}
(await R.call(R.call(R.call($shops, "select", ["id"]), "orderBy", ["id"]), "chunkById", [500, (($policy: any): any => (async ($rows: any) => { (await R.call(DB.table("plan_price_locks"), "insertOrIgnore", [R.call(R.call($rows, "map", [(($policy: any): any => (($b: any): any => R.m(["business_id", R.prop($b, "id")], ["plan_id", R.prop($plan, "id")], ["monthly_price", R.at(R.at($before, $policy), "monthly")], ["semiannual_price", R.at(R.at($before, $policy), "semiannual")], ["yearly_price", R.at(R.at($before, $policy), "yearly")], ["created_at", F.now()], ["updated_at", F.now()])))($policy)]), "all", [])])); }))($policy)]));
}
return $result; }))(R.cp($plan))));
  }

  static async setPlanPrice($plan: any, $policy: any, $monthly: any, $yearly: any, $semiannual: any = null, $applyToExisting: any = false): Promise<any> {
let $row: any; $policy = R.s($policy); $monthly = R.num($monthly); $yearly = R.num($yearly); if ($semiannual != null) $semiannual = R.num($semiannual); $applyToExisting = R.t($applyToExisting); 
if (!R.same($policy, PricingPolicy.ADDONS)) {
R.raise(new DomainException(F.__("سعر السياسة السابقة هو سعر الباقة نفسها — يُعدَّل من شاشة الباقات.")));
}
if ((((R.cmp($monthly, 0) <= 0) || (R.cmp($yearly, 0) <= 0)) || (($semiannual != null) && (R.cmp($semiannual, 0) <= 0)))) {
R.raise(new DomainException(F.__("السعر الشهريّ والسنويّ أكبر من صفر.")));
}
$row = (await PricingPolicy.repricing($plan, $applyToExisting, (async () => (await PlanPolicyPrice.query().updateOrCreate(R.m(["plan_id", R.prop($plan, "id")], ["policy", $policy]), R.m(["monthly_price", F.round($monthly, 3)], ["semiannual_price", (($semiannual == null) ? null : F.round($semiannual, 3))], ["yearly_price", F.round($yearly, 3)]))))));
(await Activity.log("updated", (((((("اعتمد سعر «" + R.s(R.prop($plan, "name"))) + "» في سياسة الإضافات: ") + F.number_format($monthly, 3)) + " شهريًّا — ") + F.number_format($yearly, 3)) + " سنويًّا"), R.m(["business_id", null], ["subject_id", R.prop($plan, "id")])));
return $row;
  }
}
R.register(PricingPolicy)
