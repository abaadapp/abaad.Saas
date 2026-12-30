// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { IntegrationApps } from './IntegrationApps.js'
import { Plan } from './Plan.js'
import { Sector } from './Sector.js'
import { AddonViews } from './AddonViews.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Contention } from './Contention.js'
import { Activity } from './Activity.js'
import { R, F, Inertia, Rule, ValidationException } from '../../runtime/index.js'

export class IntegrationAppController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\IntegrationAppController"
  static sig: Record<string, string[]> = {"index":[],"store":["*request"],"update":["*request","#id"]}

  async index(): Promise<any> {

return Inertia.render("Platform/Integrations/Index", R.m(["currency", (await Demo.displayCurrency())], ["apps", (await IntegrationApps.rows())], ["plans", R.call((await R.call(R.call(Plan.query().orderBy("sector_id"), "orderBy", ["monthly_price"]), "get", [R.l("id", "name", "sector_id")])), "all", [])], ["sectors", R.call((await R.call(Sector.query().orderBy("sort"), "get", [R.l("id", "name", "name_en", "active")])), "all", [])], ["orders", F.array_values(F.array_filter((await AddonViews.openOrders()), (($o: any): any => R.same((R.at(R.at($o, "addon"), "kind") ?? null), Catalog.KIND_INTEGRATION))))]));
  }

  async link($app: any, $links: any): Promise<any> {

R.call((await R.call($app, "plans", [])), "sync", [F.array_map((($mode: any): any => R.m(["mode", $mode])), R.at($links, "plans"))]);
R.call(R.call($app, "sectors", []), "sync", [R.at($links, "sectors")]);
Entitlements.flush();
  }

  async links($request: any): Promise<any> {
let $data: any, $plans: any; 
$data = (await R.call($request, "validate", [R.m(["plans", R.l("present", "array")], ["plans.*", R.l("nullable", Rule.in(Catalog.MODES))], ["sectors", R.l("present", "array")], ["sectors.*", R.l("integer", "distinct", "exists:sectors,id")])]));
$plans = R.call(R.call(F.collect(R.at($data, "plans")), "filter", []), "mapWithKeys", [(($mode: any, $planId: any): any => R.m([R.int($planId), $mode]))]);
if (!R.same((await R.call(Plan.query().whereIn("id", R.call($plans, "keys", [])), "count", [])), (await R.call($plans, "count", [])))) {
R.raise(ValidationException.withMessages(R.m(["plans", F.__("باقةٌ غير موجودة.")])));
}
return R.m(["plans", R.call($plans, "all", [])], ["sectors", F.array_map("intval", R.at($data, "sectors"))]);
  }

  async store($request: any): Promise<any> {
let $data: any, $links: any, $app: any; 
$data = (await this.validated($request, null));
$links = (await this.links($request));
$app = (await Contention.retry((async () => (await SubscriptionAddon.query().create(R.add(R.m(["code", (await Catalog.newCode())], ["kind", Catalog.KIND_INTEGRATION], ["capability", null], ["unit", Catalog.UNIT_STORE]), $data)))), 3));
(await this.link($app, $links));
(await Activity.log("created", ("أضاف تطبيقًا تكامليًّا: " + R.s(R.prop($app, "name"))), R.m(["business_id", null], ["subject_id", R.prop($app, "id")])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُضيف التطبيق")], ["type", "success"])]);
  }

  async update($request: any, $id: any): Promise<any> {
let $app: any, $data: any, $links: any; $id = R.int($id); 
$app = (await R.call(SubscriptionAddon.query().where("kind", Catalog.KIND_INTEGRATION), "findOrFail", [$id]));
$data = (await this.validated($request, $app));
$links = (await this.links($request));
if (((R.prop($app, "capability") != null) && F.in_array(Catalog.INCLUDED, R.at($links, "plans"), true))) {
R.raise(ValidationException.withMessages(R.m(["plans", F.__("«:n» اشتراكٌ مدفوعٌ مستقلّ في كلّ الباقات — لا يُشمل في باقة. امنحه لشركةٍ بعينها إن أردت.", R.m(["n", R.prop($app, "name")]))])));
}
(await R.call($app, "update", [$data]));
(await this.link($app, $links));
(await Activity.log("updated", ("عدّل التطبيق التكامليّ: " + R.s(R.prop($app, "name"))), R.m(["business_id", null], ["subject_id", R.prop($app, "id")])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ التطبيق — المشتركون فيه بأسعارهم ومددهم")], ["type", "success"])]);
  }

  async validated($request: any, $app: any): Promise<any> {
let $data: any, $technical: any, _t1: any, _t2: any; 
$data = R.cp((await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:100")], ["name_en", R.l("nullable", "string", "max:100")], ["description", R.l("nullable", "string", "max:500")], ["description_en", R.l("nullable", "string", "max:500")], ["pricing", R.l("required", Rule.in(Catalog.PRICING))], ["monthly_price", R.l("nullable", ("required_if:pricing," + R.s(Catalog.PAID)), "numeric", "min:0.001", "max:100000", "decimal:0,3")], ["semiannual_price", R.l("nullable", "numeric", "min:0.001", "max:1000000", "decimal:0,3")], ["yearly_price", R.l("nullable", ("required_if:pricing," + R.s(Catalog.PAID)), "numeric", "min:0.001", "max:1000000", "decimal:0,3")], ["setup_fee", R.l("nullable", "numeric", "min:0", "max:100000", "decimal:0,3")], ["app_status", R.l("required", Rule.in(IntegrationApps.STATUSES))], ["for_sale", R.l("required", "boolean")], ["activation_terms", R.l("nullable", "string", "max:2000")], ["renewal_terms", R.l("nullable", "string", "max:2000")], ["sort", R.l("nullable", "integer", "min:0", "max:10000")]), R.l(), R.m(["name", F.__("الاسم")], ["monthly_price", F.__("السعر الشهري")], ["semiannual_price", F.__("السعر نصف السنوي")], ["yearly_price", F.__("السعر السنوي")], ["setup_fee", F.__("رسوم التأسيس")], ["app_status", F.__("حالة التطبيق")])])));
$technical = (R.t($app) ? IntegrationApps.technical($app) : IntegrationApps.SERVICE);
if ((R.same($technical, IntegrationApps.PLANNED) && (R.same(R.at($data, "app_status"), IntegrationApps.AVAILABLE) || R.t(R.at($data, "for_sale"))))) {
R.raise(ValidationException.withMessages(R.m(["app_status", F.__("هذا التطبيق لم يُنفَّذ تقنيًّا بعد — لا يُعرض متاحًا ولا يُباع.")])));
}
if ((R.same($technical, IntegrationApps.OPEN) && R.t(R.at($data, "for_sale")))) {
R.raise(ValidationException.withMessages(R.m(["for_sale", F.__("هذا التطبيق مفتوحٌ لكلّ الباقات — لا يُباع.")])));
}
$data = R.put($data, ["for_sale"], R.cp((R.t(R.at($data, "for_sale")) && R.same(R.at($data, "app_status"), IntegrationApps.AVAILABLE))));
if (!R.same(R.at($data, "pricing"), Catalog.PAID)) {
$data = R.put($data, ["monthly_price"], R.cp((_t2 = R.cp((_t1 = null, $data = R.put($data, ["yearly_price"], _t1), _t1)), $data = R.put($data, ["semiannual_price"], _t2), _t2)));
}
$data = R.put($data, ["sort"], R.int((R.at($data, "sort") ?? (R.prop($app, "sort") ?? 0))));
$data = R.put($data, ["for_new_merchants"], R.cp(R.at($data, "for_sale")));
return $data;
  }
}
R.register(IntegrationAppController)
