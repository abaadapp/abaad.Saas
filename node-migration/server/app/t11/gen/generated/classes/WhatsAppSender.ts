// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { Business } from './Business.js'
import { WhatsAppSenderAdoption } from './WhatsAppSenderAdoption.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppSenderReadiness } from './WhatsAppSenderReadiness.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { R, F, DB, Cache, EloquentCollection, Carbon } from '../../runtime/index.js'

export class WhatsAppSender {
  static fqcn = "App\\Support\\WhatsAppSender"
  static get VIA_MANUAL(): any { return R.once(this, 'VIA_MANUAL', () => "manual") }
  static get CLOSED_CHOSE_SHARED(): any { return R.once(this, 'CLOSED_CHOSE_SHARED', () => "chose_shared") }
  static get CLOSED_REPLACED(): any { return R.once(this, 'CLOSED_REPLACED', () => "replaced") }
  static get SEND_BROKEN(): any { return R.once(this, 'SEND_BROKEN', () => R.l("190", "10", "200", "131005", "131042", "131031", "368", "133010")) }
  static get BATCH(): any { return R.once(this, 'BATCH', () => 10) }
  static get KEY(): any { return R.once(this, 'KEY', () => "whatsapp_auto_sender") }
  static get CLOSED_UNLINKED(): any { return R.once(this, 'CLOSED_UNLINKED', () => "unlinked") }
  static get WATCH_BATCH(): any { return R.once(this, 'WATCH_BATCH', () => 40) }
  static get VIA_CLIENT_LINK(): any { return R.once(this, 'VIA_CLIENT_LINK', () => "client_link") }
  static get VIA_EMBEDDED(): any { return R.once(this, 'VIA_EMBEDDED', () => "embedded") }
  static get VIA_REGISTERED(): any { return R.once(this, 'VIA_REGISTERED', () => "registered") }
  static get TELL_AFTER_SEEN(): any { return R.once(this, 'TELL_AFTER_SEEN', () => 2) }
  static get TELL_AFTER_MINUTES(): any { return R.once(this, 'TELL_AFTER_MINUTES', () => 60) }
  static get BELL_DAYS(): any { return R.once(this, 'BELL_DAYS', () => 7) }
  static get CLOSED_OWN_APP(): any { return R.once(this, 'CLOSED_OWN_APP', () => "own_app") }
  static get RELINK(): any { return R.once(this, 'RELINK', () => R.l(WhatsAppLinkCheck.INVALID_TOKEN, WhatsAppLinkCheck.WRONG_APP, WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED, WhatsAppBillingLock.LINK_LOST, WhatsAppBillingLock.NO_ACCOUNT, WhatsAppOwnApp.BILLED_TO_ABAAD, WhatsAppOwnApp.PARTNER_OWNED, WhatsAppOwnApp.ACCOUNT_TAKEN, WhatsAppOwnApp.ACCOUNT_UNBOUND, "webhook_missing", "send_190", "send_10", "send_200", "send_131005", "send_133010")) }
  static get PACE(): any { return R.once(this, 'PACE', () => R.m([5, 1], [20, 5], [100, 30])) }
  static get PACE_LAST(): any { return R.once(this, 'PACE_LAST', () => 360) }

  static async accountChanged($waba: any): Promise<any> {
let $e: any; $waba = R.s($waba); 
if (($waba === "")) {
return null;
}
try {
(await R.call(R.call((await R.call(R.call(R.call(WhatsAppConnection.query().where("waba_id", $waba), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "whereNotNull", ["business_id"]), "get", [])), "filter", [(($c: any): any => WhatsAppSender.tracks($c))]), "each", [(async ($c: any) => (await WhatsAppSender.soon(R.int(R.prop($c, "business_id")))))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async adopt($row: any): Promise<any> {
let $done: any; 
$done = (await DB.transaction((async () => { let $business: any, $fresh: any, $c: any, $from: any; $business = (await R.call(R.call(Business.query().whereKey(R.prop($row, "business_id")), "lockForUpdate", []), "first", []));
$fresh = (await R.call(R.call(WhatsAppSenderAdoption.query().whereKey(R.prop($row, "id")), "lockForUpdate", []), "first", []));
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($row, "business_id"))));
if (((((((((!R.t((await WhatsAppSender.enabled())) || ($business == null)) || ($fresh == null)) || !R.same(R.prop($fresh, "state"), WhatsAppSenderAdoption.CHECKING)) || (WhatsAppSender.stale($fresh, $c) != null)) || !R.t((await R.call($c, "isUsable", [])))) || !R.t((await WhatsAppBillingLock.mayAdopt($c)))) || ((await WhatsAppSenderReadiness.gate($business)) != null)) || R.t((await WhatsAppSenderReadiness.draining(R.int(R.prop($business, "id"))))))) {
return null;
}
$from = (await WhatsAppFeature.effectiveMode($business));
if (!R.same(R.prop($business, "whatsapp_mode"), WhatsAppMode.BUSINESS_OWN)) {
(await R.call($business, "update", [R.m(["whatsapp_mode", WhatsAppMode.BUSINESS_OWN])]));
}
(await R.call($fresh, "update", [R.m(["state", WhatsAppSenderAdoption.ADOPTED], ["from_mode", $from], ["adopted_at", F.now()], ["code", null], ["next_check_at", null], ["health_checked_at", F.now()])]));
return $from; })));
if (($done == null)) {
return false;
}
(await Activity.log("settings", (R.same($done, WhatsAppMode.BUSINESS_OWN) ? (("واتساب — تحقّق النظام من رقم المتجر (" + R.s(R.prop($row, "phone"))) + ") وهو رقم إرساله") : (("واتساب — صار رقم المتجر (" + R.s(R.prop($row, "phone"))) + ") رقم إرساله تلقائيًّا: رقم أبعاد ← رقم المتجر")), R.m(["business_id", R.prop($row, "business_id")], ["subject_type", "App\\Models\\WhatsAppSenderAdoption"], ["subject_id", R.prop($row, "id")], ["by", "النظام"])));
return true;
  }

  static async adopted($c: any): Promise<any> {

return (($c == null) ? null : (await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("whatsapp_connection_id", R.prop($c, "id")), "where", ["phone_number_id", R.s(R.prop($c, "phone_number_id"))]), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "orderByDesc", ["id"]), "first", [])));
  }

  static async attempt($row: any): Promise<any> {
let $lock: any, $business: any, $connection: any, $why: any, $result: any; 
$lock = Cache.lock(("whatsapp-sender:" + R.s(R.prop($row, "business_id"))), 180);
if (!R.t((await R.call($lock, "get", [])))) {
return false;
}
try {
$row = (await WhatsAppSenderAdoption.query().find(R.prop($row, "id")));
if ((($row == null) || !R.same(R.prop($row, "state"), WhatsAppSenderAdoption.CHECKING))) {
return false;
}
$business = (await Business.query().find(R.prop($row, "business_id")));
$connection = (await WhatsAppConnections.forBusiness(R.int(R.prop($row, "business_id"))));
if ((($why = WhatsAppSender.stale($row, $connection)) != null)) {
(await R.call($row, "update", [R.m(["state", WhatsAppSenderAdoption.CLOSED], ["closed_why", $why], ["closed_at", F.now()], ["next_check_at", null])]));
return false;
}
$result = (await WhatsAppSenderReadiness.check($business, $connection));
(await R.call($row, "update", [R.m(["code", R.at($result, "code")], ["checks", R.at($result, "checks")], ["attempts", R.add(R.prop($row, "attempts"), 1)], ["checked_at", F.now()], ["next_check_at", R.call(F.now(), "addMinutes", [WhatsAppSender.pace(R.add(R.prop($row, "attempts"), 1))])])]));
return (R.t(R.at($result, "ok")) && R.t((await WhatsAppSender.adopt($row))));
} finally {
(await R.call($lock, "release", []));
}
  }

  static async bell($limit: any, $businessId: any, $who: any): Promise<any> {
let $e: any; $limit = R.int($limit); if ($businessId != null) $businessId = R.int($businessId); 
try {
return (await WhatsAppSender.news($limit, $businessId, $who));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return R.m(["adopted", F.collect()], ["waiting", F.collect()], ["broken", R.l()]);
}
}
  }

  static async brief($business: any, $c: any): Promise<any> {
let $row: any, $problem: any; 
$row = (await WhatsAppSender.open(R.int(R.prop($business, "id"))));
$problem = (($row == null) ? (await WhatsAppSender.problem($business, $c)) : null);
return ((($row != null)) ? R.m(["state", "checking"], ["text", (R.s(F.__("قيد التحقّق قبل اعتماده")) + R.s(((R.prop($row, "code") != null) ? (": " + R.s(R.at(WhatsAppSender.waitingFor($row), "text"))) : "")))]) : (($problem != null)) ? R.m(["state", "problem"], ["text", R.at(WhatsAppSender.say(R.at($problem, "code"), R.at($problem, "params")), "text")]) : (!R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN)) ? R.m(["state", "shared"], ["text", F.__("رسائله تخرج من رقم أبعاد")]) : (((await WhatsAppSender.adopted($c)) != null)) ? R.m(["state", "adopted"], ["text", F.__("رسائله تخرج من رقمه — اعتُمد تلقائيًّا")]) : R.m(["state", "own"], ["text", F.__("رسائله تخرج من رقمه")]));
  }

  static async checking($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await WhatsAppSender.open($businessId)) != null);
  }

  static async chosen($businessId: any, $mode: any): Promise<any> {
$businessId = R.int($businessId); $mode = R.s($mode); 
if (R.same($mode, WhatsAppMode.ABAAD_SHARED)) {
(await WhatsAppSender.close($businessId, WhatsAppSender.CLOSED_CHOSE_SHARED));
}
  }

  static async close($businessId: any, $why: any): Promise<any> {
$businessId = R.int($businessId); $why = R.s($why); 
return (await R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.CHECKING]), "update", [R.m(["state", WhatsAppSenderAdoption.CLOSED], ["closed_why", $why], ["closed_at", F.now()], ["next_check_at", null], ["updated_at", F.now()])]));
  }

  static async enabled(): Promise<any> {
let $e: any; 
try {
return ((await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WhatsAppSender.KEY]), "orderByDesc", ["id"]), "value", ["value"])) !== "0");
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return false;
}
}
  }

  static async examine($row: any, $c: any): Promise<any> {
let $h: any, $was: any, $same: any, $why: any; 
$h = (await WhatsAppSenderReadiness.health($c));
if ((R.at($h, "state") === "unknown")) {
(await R.call($row, "update", [R.m(["health_checked_at", F.now()])]));
return false;
}
$was = WhatsAppSender.told($row);
if ((R.at($h, "state") === "ok")) {
(await R.call($row, "update", [R.m(["health_code", null], ["health_params", null], ["health_seen", 0], ["health_since", null], ["health_checked_at", F.now()])]));
if (R.t($was)) {
(await WhatsAppSender.note($row, (("واتساب — عاد رقم المتجر (" + R.s(R.prop($row, "phone"))) + ") يعمل")));
}
return false;
}
$same = R.same(R.prop($row, "health_code"), R.at($h, "code"));
(await R.call($row, "update", [R.m(["health_code", R.at($h, "code")], ["health_params", R.at($h, "params")], ["health_seen", (R.t(R.at($h, "sure")) ? F.max(WhatsAppSender.TELL_AFTER_SEEN, R.add(R.prop($row, "health_seen"), 1)) : (R.t($same) ? F.min(60000, R.add(R.prop($row, "health_seen"), 1)) : 1))], ["health_since", (R.t($same) ? (R.prop($row, "health_since") ?? F.now()) : F.now())], ["health_checked_at", F.now()])]));
if ((!R.t($was) && R.t(WhatsAppSender.told($row)))) {
$why = (await WhatsAppSender.inArabic(((): any => R.at(WhatsAppSender.say(R.s(R.at($h, "code")), R.at($h, "params")), "text"))));
(await WhatsAppSender.note($row, ((("واتساب — تعطّل رقم المتجر (" + R.s(R.prop($row, "phone"))) + "): ") + R.s($why))));
}
return WhatsAppSender.told($row);
  }

  static async history($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.call(R.call((await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "orderByDesc", ["id"]), "limit", [5]), "get", [])), "map", [(($r: any): any => R.m(["at", WhatsAppSender.stamp(R.prop($r, "adopted_at"))], ["from", ((R.prop($r, "from_mode") != null) ? WhatsAppMode.label(R.prop($r, "from_mode")) : null)], ["to", WhatsAppMode.label(WhatsAppMode.BUSINESS_OWN)], ["phone", R.prop($r, "phone")], ["by", F.__("تلقائيًّا")]))]), "all", []);
  }

  static async inArabic($say: any): Promise<any> {
let $was: any; 
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", ["ar"]);
try {
return R.s((await R.fn($say)()));
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static label($step: any): any {
let _t1: any; $step = R.s($step); 
return (_t1 = $step, (R.same(_t1, WhatsAppSenderReadiness.LINK)) ? F.__("الرقم مربوط والتفويض سليم") : (R.same(_t1, WhatsAppSenderReadiness.BILLING)) ? F.__("رسوم واتساب على حساب المتجر — مثبتة") : (R.same(_t1, WhatsAppSenderReadiness.SEND)) ? F.__("الرقم متصل ويُرسل") : (R.same(_t1, WhatsAppSenderReadiness.RECEIVE)) ? F.__("رسائل العملاء تصل أبعاد") : (R.same(_t1, WhatsAppSenderReadiness.TEMPLATES)) ? F.__("قوالب الإشعارات معتمدة في حساب المتجر") : F.__("لا رسالة في الطريق من رقم أبعاد"));
  }

  static async lines($business: any): Promise<any> {
let $all: any; 
$all = R.call((await WhatsAppConnections.allForBusiness(R.int(R.prop($business, "id")))), "filter", [(($c: any): any => !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))]);
if ((R.cmp((await R.call($all, "count", [])), 2) < 0)) {
return R.l();
}
return R.call(R.call((await R.call($all, "map", [(async ($c: any) => { let $problem: any, _t1c1: any; $problem = (await WhatsAppSender.problem($business, $c));
return R.m(["kind", R.call($c, "kind", [])], ["kind_label", (R.t(R.prop($c, "coexistence")) ? F.__("رقم تطبيق واتساب للأعمال") : F.__("رقم API"))], ["phone", (R.t(_t1c1 = R.prop($c, "display_phone_number")) ? _t1c1 : null)], ["sends", (await R.call($c, "isUsable", []))], ["problem", (($problem != null) ? R.at(WhatsAppSender.say(R.at($problem, "code"), R.at($problem, "params")), "text") : null)]); })])), "values", []), "all", []);
  }

  static async linked($c: any, $via: any, $actor: any = null): Promise<any> {
let $e: any; $via = R.s($via); 
if ((!R.t(WhatsAppSender.tracks($c)) || !R.t(R.call($c, "isConnected", [])))) {
return null;
}
try {
(await DB.transaction((async () => { let _t1c1: any; (await R.call(R.call(Business.query().whereKey(R.prop($c, "business_id")), "lockForUpdate", []), "first", []));
(await WhatsAppSender.close(R.int(R.prop($c, "business_id")), WhatsAppSender.CLOSED_REPLACED));
(await WhatsAppSenderAdoption.query().create(R.m(["business_id", R.prop($c, "business_id")], ["whatsapp_connection_id", R.prop($c, "id")], ["phone_number_id", F.mb_substr(R.s(R.prop($c, "phone_number_id")), 0, 64)], ["phone", F.mb_substr(R.s((R.t(_t1c1 = R.prop($c, "display_phone_number")) ? _t1c1 : R.prop($c, "phone_number_id"))), 0, 40)], ["via", $via], ["started_by", R.prop($actor, "id")], ["started_by_name", (R.t($actor) ? F.mb_substr(R.s(R.prop($actor, "name")), 0, 120) : null)], ["state", WhatsAppSenderAdoption.CHECKING], ["next_check_at", F.now()]))); })));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async mayOwn($c: any): Promise<any> {

if (R.t((await WhatsAppBillingLock.applies($c)))) {
return (R.t((await R.call($c, "isUsable", []))) && (R.t((await WhatsAppSender.proven($c))) || (R.t((await WhatsAppBillingLock.proven($c))) && !R.t((await WhatsAppSender.checking(R.int(R.prop($c, "business_id"))))))));
}
return (R.t((await WhatsAppSender.proven($c))) || R.t((await WhatsAppOwnApp.readyForOwnMode($c))));
  }

  static async needsRelink($business: any, $c: any): Promise<any> {

return (R.t(WhatsAppSender.tracks($c)) && F.in_array((R.at((await WhatsAppSender.problem($business, $c)), "code") ?? null), WhatsAppSender.RELINK, true));
  }

  static async news($limit: any, $businessId: any, $who: any): Promise<any> {
let $numbers: any, $problems: any, $rows: any; $limit = R.int($limit); if ($businessId != null) $businessId = R.int($businessId); 
$numbers = (await WhatsAppConnections.ownNumbers($businessId));
$problems = (await WhatsAppSender.problems($numbers));
$rows = (await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().with("business:id,name"), "when", [$businessId, (($q: any): any => R.call($q, "where", ["business_id", $businessId]))]), "where", [(($q: any): any => R.call(R.call($q, "where", [(($q: any): any => R.call(R.call($q, "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "where", ["adopted_at", ">=", R.call(F.now(), "subDays", [WhatsAppSender.BELL_DAYS])]))]), "orWhere", [(($q: any): any => R.call(R.call(R.call($q, "where", ["state", WhatsAppSenderAdoption.CHECKING]), "whereNotNull", ["code"]), "where", ["created_at", "<=", R.call(F.now(), "subMinutes", [WhatsAppSender.TELL_AFTER_MINUTES])]))]))]), "orderByDesc", ["id"]), "get", []));
return R.m(["adopted", R.call(R.call(R.call($rows, "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "take", [$limit]), "values", [])], ["waiting", R.call(R.call(R.call(R.call($rows, "where", ["state", WhatsAppSenderAdoption.CHECKING]), "filter", [(($r: any): any => F.in_array(R.at(WhatsAppSender.waitingFor($r), "who"), $who, true))]), "take", [$limit]), "values", [])], ["broken", R.call(R.call((await R.call(R.call(R.call($numbers, "filter", [(($c: any): any => (R.at($problems, R.prop($c, "id")) != null))]), "take", [$limit]), "map", [(async ($c: any) => R.m(["business", (await R.prop($c, "business"))], ["connection", $c], ["problem", R.at($problems, R.prop($c, "id"))]))])), "values", []), "all", [])]);
  }

  static async note($row: any, $what: any): Promise<any> {
$what = R.s($what); 
(await Activity.log("settings", $what, R.m(["business_id", R.prop($row, "business_id")], ["subject_type", "App\\Models\\WhatsAppSenderAdoption"], ["subject_id", R.prop($row, "id")], ["by", "النظام"])));
  }

  static async open($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.CHECKING]), "orderByDesc", ["id"]), "first", []));
  }

  static pace($attempts: any): any {
let $until: any, $minutes: any; $attempts = R.int($attempts); 
L1: for (const [k1, v1] of R.each(WhatsAppSender.PACE)) {
$until = k1;
$minutes = v1;
if ((R.cmp($attempts, $until) < 0)) {
return $minutes;
}
}
return WhatsAppSender.PACE_LAST;
  }

  static paramsOf($row: any): any {

return R.arr((R.at(R.call(F.collect(R.arr(R.prop($row, "checks"))), "firstWhere", ["code", R.prop($row, "code")]), "params") ?? R.l()));
  }

  static async problem($business: any, $c: any = null): Promise<any> {

$c ??= (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
if (($c == null)) {
return null;
}
return (R.at((await WhatsAppSender.problems(F.collect(R.l(R.call($c, "setRelation", ["business", $business]))))), R.prop($c, "id")) ?? null);
  }

  static async problems($connections: any): Promise<any> {
let $own: any, $rows: any, $sends: any, $failed: any, $after: any, $out: any, $c: any, $row: any, $miss: any, $stop: any, $found: any; 
(await R.call((await R.call($connections, "filter", [(async ($c: any) => (R.t((await WhatsAppBillingLock.applies($c))) && !R.t(R.call($c, "relationLoaded", ["billings"]))))])), "whenNotEmpty", [(async ($list: any) => (await R.call(new EloquentCollection(R.call($list, "all", [])), "load", ["billings"])))]));
$own = (await R.call($connections, "filter", [(async ($c: any) => ((((await R.prop($c, "business")) != null) && !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)) && R.same((await WhatsAppFeature.effectiveMode((await R.prop($c, "business")))), WhatsAppMode.BUSINESS_OWN)))]));
if (R.t(R.call($own, "isEmpty", []))) {
return R.l();
}
$rows = R.call((await R.call(R.call(R.call(WhatsAppSenderAdoption.query().whereIn("whatsapp_connection_id", R.call((await R.call($own, "pluck", ["id"])), "all", [])), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "orderBy", ["id"]), "get", [])), "keyBy", [(($r: any): any => ((R.s(R.prop($r, "whatsapp_connection_id")) + "|") + R.s(R.prop($r, "phone_number_id"))))]);
$sends = (($ids: any): any => R.call(R.call(R.call(WhatsAppMessage.query().whereIn("business_id", $ids), "where", ["direction", "outbound"]), "where", ["source_mode", WhatsAppMode.BUSINESS_OWN]), "where", ["created_at", ">=", R.call(F.now(), "subDay", [])]));
$failed = R.call((await R.call(R.call(R.call(R.call($sends(R.call((await R.call($own, "pluck", ["business_id"])), "all", [])), "where", ["status", WhatsAppStatus.FAILED]), "whereIn", ["error_code", WhatsAppSender.SEND_BROKEN]), "orderBy", ["id"]), "get", [R.l("id", "business_id", "error_code", "failed_at", "created_at")])), "keyBy", ["business_id"]);
$after = (R.t(R.call($failed, "isEmpty", [])) ? F.collect() : (await R.call(R.call(R.call(R.call($sends(R.call(R.call($failed, "keys", []), "all", [])), "whereIn", ["status", R.l(WhatsAppStatus.SENT, WhatsAppStatus.DELIVERED, WhatsAppStatus.READ)]), "selectRaw", ["business_id, max(id) as last"]), "groupBy", ["business_id"]), "pluck", ["last", "business_id"])));
$out = R.l();
L2: for (const [, v2] of R.each($own)) {
$c = v2;
$row = (await R.call($rows, "get", [((R.s(R.prop($c, "id")) + "|") + R.s(R.prop($c, "phone_number_id")))]));
$miss = (await R.call($failed, "get", [R.prop($c, "business_id")]));
$found = ((!R.t(R.call($c, "isConnected", []))) ? R.m(["code", ("link_" + R.s((await WhatsAppLink.state($c))))], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop($c, "last_error_at"))]) : ((($stop = (await WhatsAppBillingLock.stop($c))) != null)) ? R.m(["code", $stop], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop((await WhatsAppBillingLock.row($c)), "stopped_at"))]) : (!R.t((await R.call($c, "isUsable", [])))) ? R.m(["code", ("link_" + R.s((await WhatsAppLink.state($c))))], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop($c, "last_error_at"))]) : ((($row != null) && R.t(WhatsAppSender.told($row)))) ? R.m(["code", R.s(R.prop($row, "health_code"))], ["params", R.arr(R.prop($row, "health_params"))], ["since", WhatsAppSender.stamp(R.prop($row, "health_since"))]) : ((($miss != null) && (R.int((R.at($after, R.prop($c, "business_id")) ?? 0)) < R.int(R.prop($miss, "id"))))) ? R.m(["code", ("send_" + R.s(R.prop($miss, "error_code")))], ["params", R.l()], ["since", WhatsAppSender.stamp((R.prop($miss, "failed_at") ?? R.prop($miss, "created_at")))]) : null);
if (($found != null)) {
$out = R.put($out, [R.prop($c, "id")], R.cp($found));
}
}
return $out;
  }

  static async proven($c: any): Promise<any> {

return ((R.t(WhatsAppSender.tracks($c)) && R.t((await R.call($c, "isUsable", [])))) && ((await WhatsAppSender.adopted($c)) != null));
  }

  static async run(): Promise<any> {
let $rows: any, $adopted: any, $row: any, $e: any; 
if (!R.t((await WhatsAppSender.enabled()))) {
return R.m(["checked", 0], ["adopted", 0]);
}
$rows = (await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("state", WhatsAppSenderAdoption.CHECKING), "where", ["next_check_at", "<=", F.now()]), "orderBy", ["next_check_at"]), "limit", [WhatsAppSender.BATCH]), "get", []));
$adopted = 0;
L3: for (const [, v3] of R.each($rows)) {
$row = v3;
try {
$adopted = R.add($adopted, (R.t((await WhatsAppSender.attempt($row))) ? 1 : 0));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await R.call(WhatsAppSenderAdoption.query().whereKey(R.prop($row, "id")), "update", [R.m(["attempts", DB.raw("attempts + 1")], ["next_check_at", R.call(F.now(), "addMinutes", [30])])]));
}
}
}
return R.m(["checked", (await R.call($rows, "count", []))], ["adopted", R.cp($adopted)]);
  }

  static async said($business: any): Promise<any> {

return ((((await WhatsAppSender.open(R.int(R.prop($business, "id")))) != null) && R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.ABAAD_SHARED)) ? F.__("نتحقّق الآن من جاهزيّة رقمك، ثمّ تخرج رسائل متجرك منه تلقائيًّا.") : null);
  }

  static say($code: any, $params: any = R.l()): any {
let _t1: any, $text: any, $who: any; $code = R.s($code); 
(_t1 = ((($code === "auto_off")) ? R.l(F.__("اعتماد الأرقام تلقائيًّا موقوف من إدارة المنصة الآن."), "abaad") : (($code === "shop_suspended")) ? R.l(F.__("حساب المتجر موقوف أو بانتظار السداد."), "merchant") : (($code === "platform_off")) ? R.l(F.__("واتساب موقوف في المنصة الآن — يفتحه فريق أبعاد."), "abaad") : (($code === "account_off")) ? R.l(F.__("واتساب مطفأ لحساب هذا المتجر — يفتحه فريق أبعاد."), "abaad") : (($code === "plan")) ? R.l(F.__("باقة المتجر لا تشمل واتساب."), "merchant") : (($code === "own_not_allowed")) ? R.l(F.__("ربط رقم المتجر غير مفعّل لحسابه."), "abaad") : (R.same($code, ("link_" + R.s(WhatsAppLink.CONNECTING)))) ? R.l(F.__("لم يظهر رقم في الحساب بعد — أعد الربط بعد دقائق."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.NEEDS_REGISTRATION)))) ? R.l(F.__("الرقم ينتظر التفعيل برمز التحقق بخطوتين."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.BILLING_UNPROVEN)))) ? R.l(F.__("الربط بتطبيق المتجر ينتظر إثبات الفوترة."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.EXPIRED)))) ? R.l(F.__("انتهى تفويض واتساب — أعد الربط."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.REAUTH))) || R.same($code, ("link_" + R.s(WhatsAppLink.ERROR)))) ? R.l(F.__("انقطع ربط الرقم — أعد الربط."), "merchant") : (F.str_starts_with($code, "link_")) ? R.l(F.__("الرقم غير مربوط الآن — أعد الربط."), "merchant") : (R.t(WhatsAppBillingLock.owns($code))) ? F.array_values(WhatsAppBillingLock.says($code)) : (($code === "billed_to_abaad")) ? R.l(F.__("حساب واتساب المربوط تملكه أبعاد لا المتجر — يربط التاجر حسابه هو."), "abaad") : (($code === "no_payment_method")) ? R.l(F.__("لا وسيلة دفع على حساب واتساب — أضفها من مدير واتساب (WhatsApp Manager) ‹ Overview."), "merchant") : (($code === "owner_unknown")) ? R.l(F.__("لم نعرف بعد من يملك حساب واتساب — نعيد السؤال تلقائيًّا."), "meta") : (($code === "abaad_account_unknown")) ? R.l(F.__("حساب أعمال أبعاد عند Meta غير معروف للنظام — يُضبط من فريق أبعاد."), "abaad") : (($code === "number_off")) ? R.l(F.__("الرقم غير متصل عند واتساب (:status) — راجع حاله في مدير واتساب (WhatsApp Manager).", R.m(["status", (R.at($params, "status") ?? "—")])), "merchant") : (($code === "number_blocked")) ? R.l((F.filled((R.at($params, "why") ?? null)) ? F.__("واتساب يمنع الإرسال من هذا الرقم الآن: :why", R.m(["why", R.at($params, "why")])) : F.__("واتساب يمنع الإرسال من هذا الرقم الآن — راجع حاله ووسيلة الدفع في مدير واتساب (WhatsApp Manager).")), "merchant") : (($code === "number_payment")) ? R.l(F.__("واتساب يمنع الإرسال لمشكلة في وسيلة الدفع — راجعها في مدير واتساب (WhatsApp Manager)."), "merchant") : (($code === "number_unknown")) ? R.l(F.__("لم يقل واتساب بعد إنّ الرقم يُرسل — نعيد السؤال تلقائيًّا."), "meta") : (($code === "webhook_missing")) ? R.l(F.__("تطبيق أبعاد غير مشترك في إشعارات حساب المتجر — أعد الربط."), "merchant") : (($code === "webhook_elsewhere")) ? R.l(F.__("إشعارات حساب المتجر موجّهة إلى نظام آخر — لا تصل أبعاد رسائل عملائه."), "merchant") : (($code === "routed_away")) ? R.l(F.__("توجيه المحادثات عند Meta يُسلّم رسائل العملاء لمستجيب آخر — اجعل أبعاد المستجيب الأساسي للخدمة."), "merchant") : (($code === "app_deaf")) ? R.l(F.__("إعداد إشعارات تطبيق أبعاد عند Meta ناقص — يُصلحه فريق أبعاد."), "abaad") : (($code === "templates_pending")) ? R.l(F.__("ننتظر اعتماد واتساب لقوالب الإشعارات — بقي :n من :total.", R.m(["n", (R.at($params, "n") ?? "—")], ["total", (R.at($params, "total") ?? "—")])), "meta") : (($code === "template_rejected")) ? R.l(F.__("رفض واتساب قالب «:template» أو أوقفه في حساب المتجر.", R.m(["template", (R.at($params, "template") ?? "—")])), "abaad") : (($code === "template_refused")) ? R.l(F.__("لم يقبل واتساب إنشاء قالب «:template»: :why", R.m(["template", (R.at($params, "template") ?? "—")], ["why", (R.at($params, "why") ?? "—")])), "abaad") : (($code === "template_mismatch")) ? R.l(F.__("قالب «:template» في حساب المتجر لا يطابق ما يُرسله أبعاد — احذفه ليُنشأ من جديد.", R.m(["template", (R.at($params, "template") ?? "—")])), "abaad") : (($code === "queue_busy")) ? R.l(F.__("رسائل في الطريق من رقم أبعاد — يُبدَّل بعد خروجها."), "meta") : (($code === "send_131042")) ? R.l(F.__("واتساب يردّ رسائل المتجر لمشكلة في الدفع — راجع وسيلة الدفع في مدير واتساب (WhatsApp Manager)."), "merchant") : (($code === "send_190")) ? R.l(F.__("تفويض واتساب لم يعد صالحًا — أعد الربط."), "merchant") : (($code === "send_133010")) ? R.l(F.__("الرقم غير مفعّل عند واتساب — أعد الربط وفعّله برمزه."), "merchant") : (($code === "send_131031") || ($code === "send_368")) ? R.l(F.__("حساب واتساب للمتجر موقوف أو مقيّد عند Meta."), "merchant") : (F.str_starts_with($code, "send_")) ? R.l(F.__("واتساب يردّ رسائل المتجر لنقص في الأذونات — أعد الربط واقبل كلّ الأذونات."), "merchant") : (($code === "unreachable")) ? R.l(F.__("تعذّر الوصول إلى Meta — نعيد المحاولة تلقائيًّا."), "meta") : R.l(WhatsAppLinkCheck.say($code), "merchant")), $text = R.at(_t1, 0), $who = R.at(_t1, 1), _t1);
return R.m(["text", $text], ["who", $who]);
  }

  static async setEnabled($on: any): Promise<any> {
$on = R.t($on); 
return (await DB.transaction((async () => { let $row: any; $row = (await R.call(R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WhatsAppSender.KEY]), "orderByDesc", ["id"]), "lockForUpdate", []), "first", []));
if (R.same((R.prop($row, "value") !== "0"), $on)) {
return false;
}
(R.t($row) ? (await R.call($row, "update", [R.m(["value", (R.t($on) ? "1" : "0")])])) : ($row = (await Setting.query().create(R.m(["business_id", null], ["key", WhatsAppSender.KEY], ["value", (R.t($on) ? "1" : "0")])))));
(await Activity.log("settings", (R.t($on) ? "أعاد اعتماد رقم التاجر رقمًا للإرسال تلقائيًّا" : "أوقف اعتماد رقم التاجر رقمًا للإرسال تلقائيًّا"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return true; })));
  }

  static async soon($businessId: any): Promise<any> {
let $latest: any; $businessId = R.int($businessId); 
(await R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.CHECKING]), "update", [R.m(["next_check_at", F.now()])]));
$latest = (await R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "max", ["id"]));
if (($latest != null)) {
(await R.call(WhatsAppSenderAdoption.query().whereKey($latest), "update", [R.m(["health_checked_at", null])]));
}
  }

  static stale($row: any, $c: any): any {

return ((($c == null) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)) ? WhatsAppSender.CLOSED_UNLINKED : (R.t(WhatsAppOwnApp.is($c))) ? WhatsAppSender.CLOSED_OWN_APP : (!R.same(R.int(R.prop($c, "id")), R.int(R.prop($row, "whatsapp_connection_id"))) || !R.same(R.s(R.prop($c, "phone_number_id")), R.prop($row, "phone_number_id"))) ? WhatsAppSender.CLOSED_REPLACED : null);
  }

  static stamp($at: any): any {

return (($at == null) ? null : R.call(R.call(Carbon.instance($at), "timezone", [R.s(F.config("app.timezone"))]), "format", ["Y-m-d H:i"]));
  }

  static async steps($row: any): Promise<any> {
let $checks: any; 
$checks = R.call(F.collect(R.arr(R.prop($row, "checks"))), "keyBy", ["key"]);
return (await F.array_map((async ($key: any) => { let $c: any; $key = R.s($key); $c = R.arr(((await R.call($checks, "get", [$key])) ?? R.m(["state", "unknown"], ["code", null], ["params", R.l()])));
return R.m(["key", $key], ["label", WhatsAppSender.label($key)], ["state", R.s((R.at($c, "state") ?? "unknown"))], ["note", (F.filled((R.at($c, "code") ?? null)) ? R.at(WhatsAppSender.say(R.s(R.at($c, "code")), R.arr((R.at($c, "params") ?? R.l()))), "text") : null)]); }), WhatsAppSenderReadiness.STEPS));
  }

  static told($row: any): any {

return ((R.prop($row, "health_code") != null) && (R.cmp(R.prop($row, "health_seen"), WhatsAppSender.TELL_AFTER_SEEN) >= 0));
  }

  static tracks($c: any): any {

return ((((($c != null) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && F.filled(R.prop($c, "business_id"))) && F.filled(R.prop($c, "phone_number_id"))) && !R.t(WhatsAppOwnApp.is($c)));
  }

  static async unlinked($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
(await WhatsAppSender.close($businessId, WhatsAppSender.CLOSED_UNLINKED));
  }

  static async view($business: any): Promise<any> {
let $c: any, $mode: any, $row: any, $problem: any, $adopted: any, _t1: any; 
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
$mode = (await WhatsAppFeature.effectiveMode($business));
$row = (await WhatsAppSender.open(R.int(R.prop($business, "id"))));
$problem = (await WhatsAppSender.problem($business, $c));
$adopted = (($row == null) ? (await WhatsAppSender.adopted($c)) : null);
return R.m(["sends_from", (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? "own" : "shared")], ["billing", (await WhatsAppBillingLock.merchantView($business))], ["phone", ((($c != null) && !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)) ? (R.t(_t1 = R.prop($c, "display_phone_number")) ? _t1 : null) : null)], ["own_app", WhatsAppOwnApp.holds($c)], ["state", ((($row != null)) ? "checking" : (($problem != null)) ? "problem" : ((($adopted != null) && R.same($mode, WhatsAppMode.BUSINESS_OWN))) ? "adopted" : "none")], ["steps", (($row != null) ? (await WhatsAppSender.steps($row)) : R.l())], ["code", R.prop($row, "code")], ["blocking", ((($row == null)) ? null : (!R.t((await WhatsAppSender.enabled()))) ? WhatsAppSender.say("auto_off") : ((R.prop($row, "code") != null)) ? WhatsAppSender.say(R.prop($row, "code"), WhatsAppSender.paramsOf($row)) : null)], ["checked_at", WhatsAppSender.stamp((R.prop($row, "checked_at") ?? R.prop($adopted, "health_checked_at")))], ["adopted_at", WhatsAppSender.stamp(R.prop($adopted, "adopted_at"))], ["problem", (($problem != null) ? R.add(WhatsAppSender.say(R.at($problem, "code"), R.at($problem, "params")), R.m(["since", R.at($problem, "since")])) : null)], ["shared_possible", ((R.t(WhatsAppFeature.canUseShared($business)) && R.t((await WhatsAppFeature.sharedEnabled()))) && ((await WhatsAppConnections.platform()) != null))], ["history", (await WhatsAppSender.history(R.int(R.prop($business, "id"))))], ["lines", (await WhatsAppSender.lines($business))]);
  }

  static async waiting(): Promise<any> {
let $on: any; 
try {
$on = (await WhatsAppSender.enabled());
return (await R.call(R.call(WhatsAppSenderAdoption.query().where((($q: any): any => R.call(R.call($q, "where", ["state", (R.t($on) ? WhatsAppSenderAdoption.CHECKING : "")]), "where", ["next_check_at", "<=", F.now()]))), "orWhere", [(($q: any): any => R.call(R.call($q, "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "whereNull", ["health_checked_at"]))]), "exists", []));
} catch (err: any) {
R.fatal(err);
{
return false;
}
}
  }

  static waitingFor($row: any): any {

return WhatsAppSender.say(R.s(R.prop($row, "code")), WhatsAppSender.paramsOf($row));
  }

  static async watch($dueOnly: any = false): Promise<any> {
let $broken: any, $checked: any, $latest: any, $rows: any, $row: any, $c: any, $e: any; $dueOnly = R.t($dueOnly); 
$checked = R.cp(($broken = 0));
$latest = (await R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("state", WhatsAppSenderAdoption.ADOPTED), "selectRaw", ["max(id) as id"]), "groupBy", ["business_id"]), "pluck", ["id"]));
$rows = (await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().whereIn("id", $latest), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["health_checked_at"]), "when", [!R.t($dueOnly), (($q: any): any => R.call($q, "orWhere", ["health_checked_at", "<=", R.call(F.now(), "subMinutes", [50])]))]))]), "orderBy", ["health_checked_at"]), "limit", [WhatsAppSender.WATCH_BATCH]), "get", []));
L4: for (const [, v4] of R.each($rows)) {
$row = v4;
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($row, "business_id"))));
if ((WhatsAppSender.stale($row, $c) != null)) {
(await R.call($row, "update", [R.m(["health_checked_at", F.now()])]));
continue L4;
}
try {
(($checked = R.num($checked) + 1) - 1);
$broken = R.add($broken, (R.t((await WhatsAppSender.examine($row, $c))) ? 1 : 0));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await R.call(WhatsAppSenderAdoption.query().whereKey(R.prop($row, "id")), "update", [R.m(["health_checked_at", F.now()])]));
}
}
}
return R.m(["checked", $checked], ["broken", R.cp($broken)]);
  }

  static async watching(): Promise<any> {

try {
return (await R.call(WhatsAppSenderAdoption.query().where("state", WhatsAppSenderAdoption.ADOPTED), "exists", []));
} catch (err: any) {
R.fatal(err);
{
return false;
}
}
  }
}
R.register(WhatsAppSender)
