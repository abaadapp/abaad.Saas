// حُرّر بيد منذ 2027-01-01 (followTrial): لا يُشغَّل المولّدُ فوقه
// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { SignupRequests } from './SignupRequests.js'
import { IntegrationApps } from './IntegrationApps.js'
import { Activity } from './Activity.js'
import { Search } from './Search.js'
import { SignupRequest } from './SignupRequest.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { Tenancy } from './Tenancy.js'
import { Pagination } from './Pagination.js'
import { NewMerchantSubscription } from './NewMerchantSubscription.js'
import { Billing } from './Billing.js'
import { followTrial } from '../../../../settings/open_trial.js'
import { ctx } from '../../runtime/ctx.js'
import { R, F, DB, Inertia } from '../../runtime/index.js'

export class TrialController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\TrialController"
  static sig: Record<string, string[]> = {"index":["*request"],"extend":["*request","#id"],"convert":["*request","#id"]}
  static get MAX_EXTENSION(): any { return R.once(this, 'MAX_EXTENSION', () => 60) }
  static get STATES(): any { return R.once(this, 'STATES', () => R.l("running", "ending", "expired")) }
  static get ENDING_DAYS(): any { return R.once(this, 'ENDING_DAYS', () => 3) }

  async convert($request: any, $id: any): Promise<any> {
let $signup: any, $e: any; $id = R.int($id); 
try {
$signup = (await SignupRequests.startConversion((await Business.query().findOrFail($id)), R.call($request, "user", [])));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
return R.call(F.back(), "with", ["toast", R.m(["msg", R.call($e, "getMessage", [])], ["type", "warning"])]);
} else throw err
}
return R.call(F.redirect(), "route", ["super-admin.signup-requests.edit", R.prop($signup, "id")]);
  }

  async extend($request: any, $id: any): Promise<any> {
let $data: any, $until: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["days", R.l("required", "integer", "min:1", ("max:" + R.s(TrialController.MAX_EXTENSION)))], ["reason", R.l("required", "string", "min:5", "max:255")]), R.l(), R.m(["days", F.__("عدد الأيام")], ["reason", F.__("السبب")])]));
$until = (await DB.transaction((async () => { let $business: any, $from: any, $until: any; $business = (await R.call(R.call(Business.query().whereKey($id), "lockForUpdate", []), "firstOrFail", []));
if (((!R.t((await IntegrationApps.onTrial($business))) || R.t(R.prop($business, "is_demo"))) || F.in_array(R.prop($business, "status"), R.l("معطل", "معطّل", Business.AWAITING_PAYMENT), true))) {
return null;
}
$from = (R.t(R.call(R.prop($business, "ends_at"), "isFuture", [], true)) ? R.call(R.prop($business, "ends_at"), "copy", []) : R.call(F.now(), "startOfDay", []));
$until = R.call($from, "addDays", [R.int(R.at($data, "days"))]);
(await R.call($business, "update", [R.m(["ends_at", R.call($until, "toDateString", [])], ["status", "نشط"])]));
// بيد (2027-01-01): ما فُتح للتجربة يتبع نهايتَها — settings/open_trial.ts
await followTrial(ctx().db as any, Number(R.prop($business, "id")));
(await Activity.log("updated", ((((((("مدّد تجربة «" + R.s(R.prop($business, "name"))) + "» ") + R.s(R.at($data, "days"))) + " يومًا حتى ") + R.s(R.call($until, "toDateString", []))) + " — ") + F.mb_substr(F.trim(R.at($data, "reason")), 0, 150)), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
return $until; })));
return R.call(F.back(), "with", ["toast", (R.t($until) ? R.m(["msg", F.__("مُدّدت التجربة حتى :d", R.m(["d", R.call($until, "toDateString", [])]))], ["type", "success"]) : R.m(["msg", F.__("هذه الشركة ليست في تجربة — جدّد اشتراكها بفاتورته.")], ["type", "warning"]))]);
  }

  async index($request: any): Promise<any> {
let $state: any, $q: any, $page: any, $requests: any, $open: any, $names: any; 
$state = (F.in_array(R.call($request, "query", ["state"]), TrialController.STATES, true) ? R.call($request, "query", ["state"]) : null);
$q = TrialController.whereState(R.call(TrialController.query(), "with", [R.l("plan:id,name", "sector:id,name")]), $state);
Search.match($q, R.l("name", "owner_name", "phone"), Search.term($request));
$page = R.call((await R.call(R.call(R.call($q, "orderBy", ["ends_at"]), "orderByDesc", ["id"]), "paginate", [20])), "withQueryString", []);
$requests = R.call((await R.call(SignupRequest.query().whereIn("business_id", (await R.call($page, "pluck", ["id"]))), "get", [])), "keyBy", ["business_id"]);
$open = (await R.call(R.call(SignupRequest.query().whereIn("converts_business_id", (await R.call($page, "pluck", ["id"]))), "whereNotIn", ["status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)]), "pluck", ["id", "converts_business_id"]));
$names = (await SubscriptionAddon.query().pluck("name", "id"));
return Inertia.render("Platform/Trials/Index", R.m(["rows", R.call((await R.call(R.call($page, "getCollection", []), "map", [(async ($b: any) => R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["owner", R.prop($b, "owner_name")], ["phone", R.prop($b, "phone")], ["type", R.prop($b, "type")], ["sector", R.prop((await R.prop($b, "sector")), "name")], ["plan", R.prop((await R.prop($b, "plan")), "name")], ["source", R.prop($b, "registration_source")], ["started", R.call(R.prop($b, "starts_at"), "format", ["Y-m-d"], true)], ["ends", R.call(R.prop($b, "ends_at"), "format", ["Y-m-d"], true)], ["days_left", Tenancy.daysLeft($b)], ["expired", Tenancy.expired($b)], ["interests", R.call(R.call(R.call(R.call(F.collect((R.at(R.at(R.prop(R.at($requests, R.prop($b, "id")), "payload"), "interests"), "addons") ?? R.l())), "map", [(($id: any): any => (R.at($names, $id) ?? null))]), "filter", []), "values", []), "all", [])], ["conversion_id", (R.at($open, R.prop($b, "id")) ?? null)]))])), "all", [])], ["pagination", Pagination.meta($page)], ["filters", R.m(["q", Search.term($request)], ["state", $state])], ["stats", R.call((await R.call(F.collect(TrialController.STATES), "mapWithKeys", [(async ($s: any) => R.m([$s, (await R.call(TrialController.whereState(TrialController.query(), $s), "count", []))]))])), "all", [])], ["maxDays", TrialController.MAX_EXTENSION]));
  }

  static query(): any {

return R.call(R.call(R.call(R.call(Business.query(), "real", []), "whereNotIn", ["status", R.l("معطل", "معطّل", Business.AWAITING_PAYMENT)]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", Billing.PAID]), "where", ["invoices.kind", Billing.KIND_SUBSCRIPTION]))]), "where", [(($q: any): any => R.call(R.call($q, "where", ["registration_source", Business.SOURCE_SELF_SIGNUP]), "orWhereIn", ["id", R.call(R.call(SignupRequest.query().whereNotNull("business_id"), "where", ["subscription_mode", NewMerchantSubscription.TRIAL]), "select", ["business_id"])]))]);
  }

  static whereState($q: any, $state: any): any {
let $today: any, _t1: any; if ($state != null) $state = R.s($state); 
$today = R.call(F.now(), "startOfDay", []);
return (_t1 = $state, (_t1 === "running") ? R.call($q, "where", [(($w: any): any => R.call(R.call($w, "whereNull", ["ends_at"]), "orWhere", ["ends_at", ">=", $today]))]) : (_t1 === "ending") ? R.call($q, "whereBetween", ["ends_at", R.l($today, R.call(R.call($today, "copy", []), "addDays", [TrialController.ENDING_DAYS]))]) : (_t1 === "expired") ? R.call($q, "where", ["ends_at", "<", $today]) : $q);
  }
}
R.register(TrialController)
