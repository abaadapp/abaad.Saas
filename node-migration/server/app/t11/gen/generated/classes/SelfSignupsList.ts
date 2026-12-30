// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { User } from './User.js'
import { Order } from './Order.js'
import { Signup } from './Signup.js'
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { Search } from './Search.js'
import { Tenancy } from './Tenancy.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class SelfSignupsList {
  static fqcn = "App\\Support\\Lists\\SelfSignupsList"
  static get PER_PAGE(): any { return R.once(this, 'PER_PAGE', () => 20) }
  static get TRIALING(): any { return R.once(this, 'TRIALING', () => "trialing") }
  static get SUBSCRIBED(): any { return R.once(this, 'SUBSCRIBED', () => "subscribed") }
  static get EXPIRED(): any { return R.once(this, 'EXPIRED', () => "expired") }
  static get STATES(): any { return R.once(this, 'STATES', () => R.l(SelfSignupsList.TRIALING, SelfSignupsList.EXPIRED, SelfSignupsList.SUBSCRIBED)) }
  static get BELL_DAYS(): any { return R.once(this, 'BELL_DAYS', () => 7) }

  static expiredUnpaid($q: any): any {

return R.call(R.call(R.call($q, "whereNotNull", ["ends_at"]), "where", ["ends_at", "<", R.call(F.now(), "startOfDay", [])]), "whereNotExists", [(($w: any): any => R.call(R.call(R.call(R.call($w, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", "مدفوعة"]))]);
  }

  static query($request: any): any {
let $owner: any, $sales: any, $q: any, $s: any, $op: any, _t1: any; 
$owner = (($column: any): any => { $column = R.s($column); return R.call(R.call(R.call(R.call(User.query().select($column), "whereColumn", ["users.business_id", "businesses.id"]), "where", ["role", "admin"]), "orderBy", ["id"]), "limit", [1]) });
$sales = (($aggregate: any): any => { $aggregate = R.s($aggregate); return R.call(R.call(Order.query().selectRaw((R.s($aggregate) + "(ordered_at)")), "whereColumn", ["orders.business_id", "businesses.id"]), "sold", []) });
$q = R.call(R.call(R.call(R.call(R.call(Business.query(), "selfSignup", []), "with", ["plan:id,name"]), "addSelect", [R.m(["owner_email", $owner("email")], ["owner_last_login", $owner("last_login_at")], ["team_size", R.call(R.call(R.call(Setting.query().select("value"), "whereColumn", ["settings.business_id", "businesses.id"]), "where", ["key", Signup.TEAM_SIZE]), "limit", [1])], ["first_sale", $sales("MIN")], ["last_sale", $sales("MAX")])]), "withCount", ["products"]), "withExists", [R.m(["invoices as paid", (($w: any): any => R.call($w, "where", ["status", "مدفوعة"]))])]);
if (R.t(($s = Search.term($request)))) {
$op = Search.like();
R.call($q, "where", [(($w: any): any => R.call(R.call(R.call(R.call(R.call($w, "where", ["name", $op, ("" + "%" + R.s($s) + "%")]), "orWhere", ["owner_name", $op, ("" + "%" + R.s($s) + "%")]), "orWhere", ["email", $op, ("" + "%" + R.s($s) + "%")]), "orWhere", ["phone", $op, ("" + "%" + R.s($s) + "%")]), "orWhereHas", ["users", (($u: any): any => R.call(R.call($u, "where", ["role", "admin"]), "where", ["email", $op, ("" + "%" + R.s($s) + "%")]))]))]);
}
(_t1 = SelfSignupsList.state($request), (R.same(_t1, SelfSignupsList.TRIALING)) ? R.call($q, "trialing", []) : (R.same(_t1, SelfSignupsList.SUBSCRIBED)) ? R.call($q, "subscribed", []) : (R.same(_t1, SelfSignupsList.EXPIRED)) ? SelfSignupsList.expiredUnpaid($q) : null);
return R.call(R.call($q, "orderByDesc", ["created_at"]), "orderByDesc", ["id"]);
  }

  static async rows($page: any): Promise<any> {
let $live: any, $today: any; 
$live = (R.t(R.call($page, "isEmpty", [])) ? F.collect() : R.call((await R.call(R.call(R.call(Business.query(), "live", []), "whereKey", [R.call($page, "modelKeys", [])]), "pluck", ["id"])), "flip", []));
$today = R.call(F.now(), "startOfDay", []);
return R.call(R.call((await R.call($page, "map", [(async ($b: any) => { let $paid: any, $isLive: any, $state: any; $paid = R.t(R.prop($b, "paid"));
$isLive = R.call($live, "has", [R.prop($b, "id")]);
$state = (((R.t($isLive) && R.t($paid))) ? SelfSignupsList.SUBSCRIBED : (R.t($isLive)) ? SelfSignupsList.TRIALING : (((!R.t($paid) && (R.prop($b, "ends_at") != null)) && R.t(R.call(R.prop($b, "ends_at"), "lt", [$today])))) ? SelfSignupsList.EXPIRED : null);
return R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["owner", R.prop($b, "owner_name")], ["type", R.prop($b, "type")], ["phone", R.prop($b, "phone")], ["contactEmail", R.prop($b, "email")], ["loginEmail", R.prop($b, "owner_email")], ["teamSize", R.prop($b, "team_size")], ["address", R.prop($b, "address")], ["city", R.prop($b, "city")], ["registeredAt", R.call(R.prop($b, "created_at"), "format", ["Y-m-d H:i"], true)], ["plan", R.prop((await R.prop($b, "plan")), "name")], ["trialStarts", R.call(R.prop($b, "starts_at"), "format", ["Y-m-d"], true)], ["trialEnds", R.call(R.prop($b, "ends_at"), "format", ["Y-m-d"], true)], ["daysLeft", Tenancy.daysLeft($b)], ["state", $state], ["status", R.prop($b, "status")], ["setupConfirmedAt", R.call(R.prop($b, "identity_confirmed_at"), "format", ["Y-m-d H:i"], true)], ["lastLogin", (R.t(R.prop($b, "owner_last_login")) ? R.call(Carbon.parse(R.prop($b, "owner_last_login")), "format", ["Y-m-d H:i"]) : null)], ["products", R.int(R.prop($b, "products_count"))], ["firstSale", (R.t(R.prop($b, "first_sale")) ? R.call(Carbon.parse(R.prop($b, "first_sale")), "format", ["Y-m-d"]) : null)], ["lastSale", (R.t(R.prop($b, "last_sale")) ? R.call(Carbon.parse(R.prop($b, "last_sale")), "format", ["Y-m-d"]) : null)]); })])), "values", []), "all", []);
  }

  static state($request: any): any {
let $state: any; 
$state = R.call($request, "query", ["state"]);
return (F.in_array($state, SelfSignupsList.STATES, true) ? $state : null);
  }

  static async stats(): Promise<any> {

return R.m(["total", (await R.call(R.call(Business.query(), "selfSignup", []), "count", []))], ["trialing", (await R.call(R.call(R.call(Business.query(), "selfSignup", []), "trialing", []), "count", []))], ["expired", (await R.call(SelfSignupsList.expiredUnpaid(R.call(Business.query(), "selfSignup", [])), "count", []))], ["subscribed", (await R.call(R.call(R.call(Business.query(), "selfSignup", []), "subscribed", []), "count", []))]);
  }
}
R.register(SelfSignupsList)
