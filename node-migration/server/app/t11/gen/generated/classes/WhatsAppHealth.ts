// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { R, F, Str, Carbon } from '../../runtime/index.js'

export class WhatsAppHealth {
  static fqcn = "App\\Support\\WhatsAppHealth"
  static get UNTESTED(): any { return R.once(this, 'UNTESTED', () => "untested") }
  static get OK(): any { return R.once(this, 'OK', () => "ok") }
  static get PARTIAL(): any { return R.once(this, 'PARTIAL', () => "partial") }
  static get UNCONFIRMED(): any { return R.once(this, 'UNCONFIRMED', () => "unconfirmed") }
  static get FAILING(): any { return R.once(this, 'FAILING', () => "failing") }
  static get ARRIVED(): any { return R.once(this, 'ARRIVED', () => R.l(WhatsAppStatus.DELIVERED, WhatsAppStatus.READ)) }
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }
  static get SHOWN_CUSTOMERS(): any { return R.once(this, 'SHOWN_CUSTOMERS', () => 10) }
  static get OURS(): any { return R.once(this, 'OURS', () => R.l("0", "1", "2", "3", "10", "200", "299", "131031", "133010", "131042")) }

  static alertFor($d: any): any {
let $ours: any, $e: any; 
if (!R.same(R.at($d, "state"), WhatsAppHealth.FAILING)) {
return null;
}
$ours = WhatsAppHealth.isOurs(R.at($d, "last_error_code"));
$e = Str.limit(R.s((R.at($d, "last_error") ?? "—")), 90);
return R.m(["level", "danger"], ["ours", $ours], ["count", R.at($d, "failed")], ["text", ((R.t($ours)) ? F.__("لم تصل :n رسالة إلى زبائنك — العطب عند أبعاد لا عندك، ونحن نعالجه. (:e)", R.m(["n", R.at($d, "failed")], ["e", $e])) : ((R.at($d, "delivered") === 0)) ? F.__("لم تصل أيٌّ من :n رسالة إلى زبائنك — قد يكون الربط بواتساب قائمًا والتسليمُ لا ينجح. راجع أرقام الزبائن. (:e)", R.m(["n", R.at($d, "failed")], ["e", $e])) : F.__("لم تصل :n رسالة إلى زبائنك — راجع أرقام الزبائن. (:e)", R.m(["n", R.at($d, "failed")], ["e", $e])))]);
  }

  static at($m: any): any {

return Carbon.parse(((R.same(R.prop($m, "status"), WhatsAppStatus.FAILED)) ? (R.prop($m, "failed_at") ?? R.prop($m, "created_at")) : (F.in_array(R.prop($m, "status"), WhatsAppHealth.ARRIVED, true)) ? (R.prop($m, "delivered_at") ?? (R.prop($m, "read_at") ?? (R.prop($m, "sent_at") ?? R.prop($m, "created_at")))) : (R.prop($m, "sent_at") ?? R.prop($m, "created_at"))));
  }

  static async delivery($businessId: any): Promise<any> {
let $rows: any, $arrived: any, $failed: any, $last: any, $recovered: any, $groups: any, $state: any; $businessId = R.int($businessId); 
$rows = (await R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query().where("business_id", $businessId), "where", ["direction", "outbound"]), "where", ["created_at", ">=", R.call(F.now(), "subHours", [WhatsAppHealth.WINDOW_HOURS])]), "whereIn", ["status", R.m([R.NEXT, WhatsAppStatus.SENT], R.spread(WhatsAppHealth.ARRIVED), [R.NEXT, WhatsAppStatus.FAILED])]), "orderBy", ["id"]), "get", [R.l("id", "event_type", "template_name", "recipient_phone", "status", "error_code", "error_message", "sent_at", "delivered_at", "read_at", "failed_at", "created_at")]));
$arrived = R.call($rows, "filter", [(($r: any): any => F.in_array(R.prop($r, "status"), WhatsAppHealth.ARRIVED, true))]);
$failed = R.call(R.call(R.call($rows, "where", ["status", WhatsAppStatus.FAILED]), "sortBy", [(($r: any): any => R.l(R.call(WhatsAppHealth.at($r), "getTimestamp", []), R.int(R.prop($r, "id"))))]), "values", []);
$last = R.call($failed, "last", []);
$recovered = (($last != null) && R.t(R.call($arrived, "contains", [(($r: any): any => R.call(WhatsAppHealth.at($r), "gt", [WhatsAppHealth.at($last)]))])));
$groups = R.call(R.call(R.call($failed, "groupBy", [(($r: any): any => ("p" + R.s(WhatsAppHealth.digits(R.prop($r, "recipient_phone")))))]), "filter", [(($list: any, $key: any): any => !R.t(R.call($arrived, "contains", [(($r: any): any => (R.same(("p" + R.s(WhatsAppHealth.digits(R.prop($r, "recipient_phone")))), $key) && R.t(R.call(WhatsAppHealth.at($r), "gt", [WhatsAppHealth.at(R.call($list, "last", []))]))))])))]), "sortByDesc", [(($list: any): any => R.l(R.call(WhatsAppHealth.at(R.call($list, "last", [])), "getTimestamp", []), R.int(R.prop(R.call($list, "last", []), "id"))))]);
$state = ((R.t(R.call($rows, "isEmpty", []))) ? WhatsAppHealth.UNTESTED : ((R.t(R.call($failed, "isEmpty", [])) && R.t(R.call($arrived, "isEmpty", [])))) ? WhatsAppHealth.UNCONFIRMED : ((R.t(R.call($failed, "isNotEmpty", [])) && (R.t(R.call($arrived, "isEmpty", [])) || (!R.t($recovered) && R.t(WhatsAppHealth.isOurs(R.prop($last, "error_code"))))))) ? WhatsAppHealth.FAILING : (R.t(R.call($groups, "isNotEmpty", []))) ? WhatsAppHealth.PARTIAL : WhatsAppHealth.OK);
return R.m(["state", $state], ["window_hours", WhatsAppHealth.WINDOW_HOURS], ["attempts", (await R.call($rows, "count", []))], ["delivered", (await R.call($arrived, "count", []))], ["failed", (await R.call($failed, "count", []))], ["pending", (await R.call(R.call($rows, "where", ["status", WhatsAppStatus.SENT]), "count", []))], ["customers", (await R.call($groups, "count", []))], ["last_error", R.prop($last, "error_message")], ["last_error_code", R.prop($last, "error_code")], ["last_failed_at", (R.t($last) ? R.call(WhatsAppHealth.at($last), "toDateTimeString", []) : null)], ["failures", R.call(R.call((await R.call(R.call($groups, "take", [WhatsAppHealth.SHOWN_CUSTOMERS]), "map", [(async ($list: any) => { let $m: any; $m = R.call($list, "last", []);
return R.m(["phone", WhatsAppHealth.mask(R.prop($m, "recipient_phone"))], ["count", (await R.call($list, "count", []))], ["event", WhatsAppEvent.label(R.s(R.prop($m, "event_type")))], ["template", R.prop($m, "template_name")], ["sent_at", (R.t(R.prop($m, "sent_at")) ? R.call(Carbon.parse(R.prop($m, "sent_at")), "format", ["Y-m-d H:i"]) : null)], ["failed_at", R.call(WhatsAppHealth.at($m), "format", ["Y-m-d H:i"])], ["code", R.prop($m, "error_code")], ["error", R.prop($m, "error_message")], ["explain", WhatsAppHealth.explain(R.prop($m, "error_code"))], ["ours", WhatsAppHealth.isOurs(R.prop($m, "error_code"))], ["status_label", WhatsAppStatus.label(WhatsAppStatus.FAILED)]); })])), "values", []), "all", [])]);
  }

  static digits($phone: any): any {
if ($phone != null) $phone = R.s($phone); 
return R.s(F.preg_replace("/\\D/", "", R.s($phone)));
  }

  static explain($code: any): any {
if ($code != null) $code = R.s($code); 
return ((($code == null)) ? null : ((F.trim($code) === "131026")) ? F.__("تعذّر تسليم الرسالة إلى هذا الرقم. قد يكون الرقم لا يستخدم واتساب أو لا يستطيع استقبال الرسائل حاليًا. تحقّق من الرقم أو تواصل مع العميل بطريقة أخرى.") : (R.t(WhatsAppHealth.isOurs($code))) ? F.__("عطبٌ في ربط واتساب لدى أبعاد لا في رقم العميل — ونحن نعالجه.") : null);
  }

  static isOurs($code: any): any {
if ($code != null) $code = R.s($code); 
return (($code != null) && F.in_array(F.trim($code), WhatsAppHealth.OURS, true));
  }

  static mask($phone: any): any {
let $d: any; if ($phone != null) $phone = R.s($phone); 
$d = WhatsAppHealth.digits($phone);
return ((F.strlen($d) < 7) ? "•••" : ((F.substr($d, 0, 3) + R.s(F.str_repeat("•", (F.strlen($d) - 6)))) + F.substr($d, (-3))));
  }

  static async replies($businessId: any): Promise<any> {
let $rows: any; $businessId = R.int($businessId); 
$rows = (await R.call(R.call(R.call(WhatsAppChatMessage.query().where("business_id", $businessId), "where", ["direction", WhatsAppChatMessage.OUT]), "where", ["created_at", ">=", R.call(F.now(), "subHours", [WhatsAppHealth.WINDOW_HOURS])]), "pluck", ["status"]));
return R.m(["attempts", (await R.call($rows, "count", []))], ["delivered", (await R.call(R.call($rows, "filter", [(($s: any): any => F.in_array($s, WhatsAppHealth.ARRIVED, true))]), "count", []))], ["failed", (await R.call(R.call($rows, "filter", [(($s: any): any => R.same($s, WhatsAppStatus.FAILED))]), "count", []))]);
  }

  static async view($businessId: any, $user: any): Promise<any> {
$businessId = R.int($businessId); 
return R.add((await WhatsAppHealth.delivery($businessId)), R.m(["replies", (R.t((await WhatsAppInbox.canView($user))) ? (await WhatsAppHealth.replies($businessId)) : null)], ["log_url", (R.t((await R.call($user, "allows", ["marketing"], true))) ? F.route("admin.marketing.whatsapp.log", R.m(["filter", "failed"])) : null)]));
  }
}
R.register(WhatsAppHealth)
