// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Billing } from './Billing.js'
import { Invoice } from './Invoice.js'
import { Business } from './Business.js'
import { SignupRequests } from './SignupRequests.js'
import { SignupRequest } from './SignupRequest.js'
import { Catalog } from './Catalog.js'
import { BusinessAddon } from './BusinessAddon.js'
import { Sector } from './Sector.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class PlatformInsights {
  static fqcn = "App\\Support\\Platform\\PlatformInsights"
  static get EXPIRING_DAYS(): any { return R.once(this, 'EXPIRING_DAYS', () => 14) }

  static async build($period: any): Promise<any> {
let _t1: any, $from: any, $to: any, $within: any, $issued: any, $unpaid: any, $today: any, $trial: any; 
(_t1 = R.l(R.at($period, "from"), R.at($period, "to")), $from = R.at(_t1, 0), $to = R.at(_t1, 1), _t1);
$within = (($q: any, $column: any): any => { $column = R.s($column); return R.call(R.call($q, "when", [$from, (($w: any): any => R.call($w, "where", [$column, ">=", $from]))]), "where", [$column, "<=", $to]) });
$issued = (($q: any): any => R.call(R.call($q, "when", [$from, (($w: any): any => R.call($w, "whereDate", ["issued_at", ">=", R.call($from, "toDateString", [])]))]), "whereDate", ["issued_at", "<=", R.call($to, "toDateString", [])]));
$unpaid = Invoice.query().where("status", Billing.UNPAID);
$today = R.call(F.now(), "startOfDay", []);
$trial = (await PlatformInsights.conversion($from, $to));
return R.m(["period", R.m(["key", R.at($period, "key")], ["from", R.call($from, "toDateString", [], true)], ["to", R.call($to, "toDateString", [])])], ["now", R.m(["companies", (await R.call(R.call(Business.query(), "real", []), "count", []))], ["active", (await R.call(R.call(Business.query(), "subscribed", []), "count", []))], ["trials", (await R.call(R.call(Business.query(), "trialing", []), "count", []))], ["expired", (await R.call(R.call(R.call(R.call(Business.query(), "real", []), "whereNotNull", ["ends_at"]), "where", ["ends_at", "<", $today]), "count", []))], ["expiring", (await R.call(R.call(R.call(R.call(Business.query(), "live", []), "whereNotNull", ["ends_at"]), "where", ["ends_at", "<=", R.call(R.call($today, "copy", []), "addDays", [PlatformInsights.EXPIRING_DAYS])]), "count", []))], ["expiring_days", PlatformInsights.EXPIRING_DAYS], ["open_requests", (await R.call(SignupRequest.query().whereNotIn("status", R.l(SignupRequests.COMPLETED, SignupRequests.CANCELLED)), "count", []))], ["unpaid_count", (await R.call(R.clone($unpaid), "count", []))], ["unpaid_amount", F.round(R.num((await R.call(R.clone($unpaid), "sum", ["amount"]))), 3)])], ["during", R.m(["collected", F.round(R.num((await R.call($issued(Invoice.query().where("status", Billing.PAID)), "sum", ["amount"]))), 3)], ["new_companies", (await R.call($within(R.call(Business.query(), "real", []), "created_at"), "count", []))], ["new_requests", R.add((await R.call($within(SignupRequest.query(), "created_at"), "count", [])), (await R.call($within(R.call(Business.query(), "selfSignup", []), "created_at"), "count", [])))], ["trials_started", R.at($trial, "started")], ["trials_converted", R.at($trial, "converted")], ["conversion_rate", ((R.cmp(R.at($trial, "started"), 0) > 0) ? F.round((R.div(R.num(R.at($trial, "converted")), R.num(R.at($trial, "started"))) * 100), 1) : null)])], ["by_sector", (await PlatformInsights.bySector())], ["by_plan", R.call(R.call((await R.call(R.call(R.call(R.call(R.call(R.call(Business.query(), "subscribed", []), "leftJoin", ["plans", "plans.id", "=", "businesses.plan_id"]), "selectRaw", ["plans.name as name, COUNT(*) as n"]), "groupBy", ["plans.name"]), "orderByDesc", ["n"]), "get", [])), "map", [(($r: any): any => R.m(["name", (R.prop($r, "name") ?? F.__("بدون باقة"))], ["count", R.int(R.prop($r, "n"))]))]), "all", [])], ["apps", R.call(R.call(R.call((await R.call(R.call((await R.call(R.call(R.call(R.call(BusinessAddon.query().with("addon:id,name"), "active", []), "whereHas", ["business", (($q: any): any => R.call($q, "where", ["is_demo", false]))]), "whereHas", ["addon", (($q: any): any => R.call($q, "where", ["kind", Catalog.KIND_INTEGRATION]))]), "get", [R.l("subscription_addon_id", "business_id")])), "groupBy", ["subscription_addon_id"]), "map", [(async ($rows: any) => R.m(["name", R.prop((await R.prop((await R.call($rows, "first", [])), "addon")), "name")], ["count", (await R.call(R.call($rows, "unique", ["business_id"]), "count", []))]))])), "sortByDesc", ["count"]), "values", []), "all", [])]);
  }

  static async bySector(): Promise<any> {
let $live: any, $extra: any; 
$live = (await R.call(R.call(Business.query(), "subscribed", []), "pluck", ["sector_id", "id"]));
$extra = (await R.call(R.call(DB.table("business_sectors"), "whereIn", ["business_id", R.call($live, "keys", [])]), "get", [R.l("business_id", "sector_id")]));
return R.call((await R.call((await R.call(R.call(Sector.query().orderBy("sort"), "orderBy", ["id"]), "get", [R.l("id", "name", "name_en")])), "map", [(async ($s: any) => R.m(["name", (((R.call(F.app(), "getLocale", []) === "en") && F.filled(R.prop($s, "name_en"))) ? R.prop($s, "name_en") : R.prop($s, "name"))], ["count", (await R.call(R.call(R.call(R.call(R.call($live, "filter", [(($id: any): any => R.same(R.int($id), R.prop($s, "id")))]), "keys", []), "merge", [(await R.call(R.call($extra, "where", ["sector_id", R.prop($s, "id")]), "pluck", ["business_id"]))]), "unique", []), "count", []))]))])), "all", []);
  }

  static async conversion($from: any, $to: any): Promise<any> {
let $trials: any; 
$trials = R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["created_at", "<=", $to]), "when", [$from, (($q: any): any => R.call($q, "where", ["created_at", ">=", $from]))]), "where", [(($q: any): any => R.call(R.call($q, "where", ["registration_source", Business.SOURCE_SELF_SIGNUP]), "orWhereIn", ["id", R.call(R.call(SignupRequest.query().whereNotNull("business_id"), "where", ["subscription_mode", "trial"]), "select", ["business_id"])]))]);
return R.m(["started", (await R.call(R.clone($trials), "count", []))], ["converted", (await R.call(R.call(R.clone($trials), "whereExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", Billing.PAID]), "where", ["invoices.kind", Billing.KIND_SUBSCRIPTION]))]), "count", []))]);
  }

  static period($key: any, $from: any = null, $to: any = null): any {
let $today: any, $date: any, $a: any, $b: any, _t1: any; if ($key != null) $key = R.s($key); if ($from != null) $from = R.s($from); if ($to != null) $to = R.s($to); 
$today = R.call(F.now(), "endOfDay", []);
$date = (($v: any): any => { if ($v != null) $v = R.s($v); return (((($v != null) && R.t(F.preg_match("/^\\d{4}-\\d{2}-\\d{2}$/", $v))) && R.t(F.checkdate(R.int(F.substr($v, 5, 2)), R.int(F.substr($v, 8, 2)), R.int(F.substr($v, 0, 4))))) ? Carbon.createFromFormat("!Y-m-d", $v) : null); });
if ((((($key === "custom") && R.t(($a = $date($from)))) && R.t(($b = $date($to)))) && R.t(R.call($a, "lte", [$b])))) {
return R.m(["key", "custom"], ["from", $a], ["to", R.call($b, "endOfDay", [])]);
}
return (_t1 = $key, (_t1 === "last_month") ? R.m(["key", "last_month"], ["from", R.call(R.call(F.now(), "subMonthNoOverflow", []), "startOfMonth", [])], ["to", R.call(R.call(F.now(), "subMonthNoOverflow", []), "endOfMonth", [])]) : (_t1 === "quarter") ? R.m(["key", "quarter"], ["from", R.call(F.now(), "startOfQuarter", [])], ["to", $today]) : (_t1 === "year") ? R.m(["key", "year"], ["from", R.call(F.now(), "startOfYear", [])], ["to", $today]) : (_t1 === "all") ? R.m(["key", "all"], ["from", null], ["to", $today]) : R.m(["key", "month"], ["from", R.call(F.now(), "startOfMonth", [])], ["to", $today]));
  }
}
R.register(PlatformInsights)
