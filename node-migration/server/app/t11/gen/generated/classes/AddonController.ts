// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { AddonViews } from './AddonViews.js'
import { Sector } from './Sector.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Plan } from './Plan.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Business } from './Business.js'
import { Activity } from './Activity.js'
import { Contention } from './Contention.js'
import { AddonOrders } from './AddonOrders.js'
import { AddonOrder } from './AddonOrder.js'
import { R, F, Inertia, DomainException, DB, Rule, ValidationException } from '../../runtime/index.js'

export class AddonController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\AddonController"
  static sig: Record<string, string[]> = {"index":[],"store":["*request"],"update":["*request","#id"],"plans":["*request","#id"],"approve":["*request","#id"],"order":["*request","#businessId"],"orderMany":["*request","#businessId"],"cancelOrder":["*request","#id"],"grant":["*request","#businessId"],"renew":["#id"],"renews":["*request","#id"],"end":["*request","#id"],"launch":["*request"],"planPrice":["*request","#planId"]}

  async attempt($action: any, $ok: any): Promise<any> {
let $e: any; $ok = R.s($ok); 
try {
(await R.fn($action)());
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
return R.call(R.call(F.back(), "with", ["toast", R.m(["msg", R.call($e, "getMessage", [])], ["type", "danger"])]), "withErrors", [R.m(["addon", R.call($e, "getMessage", [])])]);
} else throw err
}
return R.call(F.back(), "with", ["toast", R.m(["msg", $ok], ["type", "success"])]);
  }

  async index(): Promise<any> {

return Inertia.render("Platform/Subscriptions/Addons", R.m(["currency", (await Demo.displayCurrency())], ["catalog", (await AddonViews.catalog())], ["plans", (await AddonViews.plans())], ["sectors", R.call((await R.call(Sector.query().orderBy("sort"), "get", [R.l("id", "name", "name_en")])), "all", [])], ["orders", (await AddonViews.openOrders())], ["subscribers", (await AddonViews.subscribers())], ["launch", (await AddonViews.launch())], ["capabilityOptions", Catalog.capabilityOptions()], ["options", R.m(["pricing", Catalog.PRICING], ["units", Catalog.UNITS], ["modes", Catalog.MODES])]));
  }

  async keepingTheLaunch($field: any, $change: any): Promise<any> {
let $e: any; $field = R.s($field); 
try {
(await DB.transaction((async () => { let $blockers: any; (await R.fn($change)());
Entitlements.flush();
if ((R.t((await PricingPolicy.enabled())) && !R.same(($blockers = (await PricingPolicy.blockers())), R.l()))) {
R.raise(new DomainException(F.__("الإطلاق مفتوح وهذا التعديل يتركه ناقصًا: :list — أطفئ الإطلاق أوّلًا إن أردته.", R.m(["list", F.implode(" · ", $blockers)]))));
} })));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
return R.call(R.call(F.back(), "withErrors", [R.m([$field, R.call($e, "getMessage", [])])]), "with", ["toast", R.m(["msg", R.call($e, "getMessage", [])], ["type", "danger"])]);
} else throw err
} finally {
Entitlements.flush();
}
return null;
  }

  async planPrice($request: any, $planId: any): Promise<any> {
let $data: any; $planId = R.int($planId); 
$data = (await R.call($request, "validate", [R.m(["monthly", R.l("required", "numeric", "min:0.001", "max:100000")], ["semiannual", R.l("nullable", "numeric", "min:0.001", "max:1000000", "decimal:0,3")], ["yearly", R.l("required", "numeric", "min:0.001", "max:1000000")], ["apply_to_existing", R.l("sometimes", "boolean")])]));
return (await this.attempt((async () => (await PricingPolicy.setPlanPrice((await Plan.query().findOrFail($planId)), PricingPolicy.ADDONS, R.num(R.at($data, "monthly")), R.num(R.at($data, "yearly")), ((R.at($data, "semiannual") != null) ? R.num(R.at($data, "semiannual")) : null), R.t((R.at($data, "apply_to_existing") ?? false))))), F.__("اعتُمد سعر الباقة في سياسة الإضافات")));
  }

  async plans($request: any, $id: any): Promise<any> {
let $addon: any, $data: any, $wanted: any, $known: any, $current: any, $planId: any, $mode: any, $refused: any; $id = R.int($id); 
$addon = (await SubscriptionAddon.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["plans", R.l("present", "array")], ["plans.*", R.l("nullable", Rule.in(Catalog.MODES))], ["sectors", R.l("sometimes", "array")], ["sectors.*", R.l("integer", "distinct", "exists:sectors,id")])]));
$wanted = R.call(R.call(F.collect(R.at($data, "plans")), "filter", []), "mapWithKeys", [(($mode: any, $planId: any): any => R.m([R.int($planId), $mode]))]);
$known = R.call((await R.call(Plan.query().whereIn("id", R.call($wanted, "keys", [])), "pluck", ["id"])), "all", []);
if (!R.same(F.count($known), (await R.call($wanted, "count", [])))) {
return R.call(F.back(), "withErrors", [R.m(["plans", F.__("باقةٌ غير موجودة.")])]);
}
$current = (await R.call(R.call(DB.table("subscription_addon_plans"), "where", ["subscription_addon_id", R.prop($addon, "id")]), "pluck", ["mode", "plan_id"]));
L1: for (const [k1, v1] of R.each($current)) {
$planId = k1;
$mode = v1;
if (((R.same($mode, Catalog.INCLUDED) && !R.same((R.at($wanted, $planId) ?? null), Catalog.INCLUDED)) && R.t((await R.call(R.call(Business.query().where("plan_id", $planId), "where", ["pricing_policy", PricingPolicy.ADDONS]), "exists", []))))) {
return R.call(F.back(), "withErrors", [R.m(["plans", F.__("«:n» مشمولةٌ في باقةٍ عليها متاجرُ السياسة الجديدة — لا يُسحب شمولُها.", R.m(["n", R.prop($addon, "name")]))])]);
}
}
$refused = (await this.keepingTheLaunch("plans", (async () => { if (F.array_key_exists("sectors", $data)) {
R.call(R.call($addon, "sectors", []), "sync", [R.at($data, "sectors")]);
}
R.call((await R.call($addon, "plans", [])), "sync", [R.call(R.call($wanted, "map", [(($mode: any): any => R.m(["mode", $mode]))]), "all", [])]);
(await Activity.log("updated", ("عدّل باقات إضافة الاشتراك: " + R.s(R.prop($addon, "name"))), R.m(["business_id", null], ["subject_id", R.prop($addon, "id")]))); })));
if (R.t($refused)) {
return $refused;
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظت باقات الإضافة")], ["type", "success"])]);
  }

  async store($request: any): Promise<any> {
let $data: any, $addon: any; 
$data = (await this.validated($request, null));
$addon = (await Contention.retry((async () => (await SubscriptionAddon.query().create(R.add(R.m(["code", (await Catalog.newCode())]), $data)))), 3));
Entitlements.flush();
(await Activity.log("created", (((("أضاف إضافة اشتراك: " + R.s(R.prop($addon, "name"))) + " (") + R.s(R.prop($addon, "code"))) + ")"), R.m(["business_id", null], ["subject_id", R.prop($addon, "id")])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُضيفت الإضافة")], ["type", "success"])]);
  }

  async update($request: any, $id: any): Promise<any> {
let $addon: any, $data: any, $refused: any; $id = R.int($id); 
$addon = (await SubscriptionAddon.query().findOrFail($id));
$data = (await this.validated($request, $addon));
if ((!R.same((R.at($data, "capability") ?? null), R.prop($addon, "capability")) && (R.t((await R.call(R.call($addon, "entitlements", []), "exists", []))) || R.t((await R.call(R.call(AddonOrder.query().where("subscription_addon_id", R.prop($addon, "id")), "whereIn", ["status", AddonOrders.OPEN]), "exists", [])))))) {
return R.call(F.back(), "withErrors", [R.m(["capability", F.__("لهذه الإضافة استحقاقاتٌ أو طلباتٌ مفتوحة — لا يتغيّر ما تفتحه. أنشئ إضافةً أخرى.")])]);
}
$refused = (await this.keepingTheLaunch("addon", (async () => { (await R.call($addon, "update", [$data]));
(await Activity.log("updated", ("عدّل إضافة الاشتراك: " + R.s(R.prop($addon, "name"))), R.m(["business_id", null], ["subject_id", R.prop($addon, "id")]))); })));
if (R.t($refused)) {
return $refused;
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظت الإضافة — الطلبات والفواتير الصادرة بأسعارها")], ["type", "success"])]);
  }

  async validated($request: any, $addon: any): Promise<any> {
let $data: any, _t1: any, _t2: any; 
$data = R.cp((await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:100")], ["name_en", R.l("nullable", "string", "max:100")], ["description", R.l("nullable", "string", "max:500")], ["description_en", R.l("nullable", "string", "max:500")], ["capability", R.l("nullable", Rule.in(F.array_keys(Catalog.CAPABILITIES)), R.call(Rule.unique("subscription_addons", "capability"), "ignore", [R.prop($addon, "id")]))], ["pricing", R.l("required", Rule.in(Catalog.PRICING))], ["unit", R.l("required", Rule.in(Catalog.UNITS))], ["monthly_price", R.l("nullable", ("required_if:pricing," + R.s(Catalog.PAID)), "numeric", "min:0.001", "max:100000")], ["semiannual_price", R.l("nullable", "numeric", "min:0.001", "max:1000000", "decimal:0,3")], ["yearly_price", R.l("nullable", ("required_if:pricing," + R.s(Catalog.PAID)), "numeric", "min:0.001", "max:1000000")], ["setup_fee", R.l("nullable", "numeric", "min:0", "max:100000", "decimal:0,3")], ["for_sale", R.l((R.t($addon) ? "required" : "nullable"), "boolean")], ["for_new_merchants", R.l("required", "boolean")], ["sort", R.l("nullable", "integer", "min:0", "max:10000")]), R.l(), R.m(["name", F.__("الاسم")], ["capability", F.__("ما تفتحه")], ["monthly_price", F.__("السعر الشهري")], ["yearly_price", F.__("السعر السنوي")])])));
if ((R.same((R.at($data, "capability") ?? null), Catalog.BRANCHES) && !R.same(R.at($data, "unit"), Catalog.UNIT_BRANCH))) {
R.raise(ValidationException.withMessages(R.m(["unit", F.__("الفروع الإضافيّة تُباع بالفرع.")])));
}
if (!R.same(R.at($data, "pricing"), Catalog.PAID)) {
$data = R.put($data, ["monthly_price"], R.cp((_t2 = R.cp((_t1 = null, $data = R.put($data, ["yearly_price"], _t1), _t1)), $data = R.put($data, ["semiannual_price"], _t2), _t2)));
}
$data = R.put($data, ["sort"], R.int((R.at($data, "sort") ?? 0)));
if (($addon == null)) {
$data = R.put($data, ["for_sale"], R.t((R.at($data, "for_sale") ?? false)));
}
return $data;
  }
}
R.register(AddonController)
