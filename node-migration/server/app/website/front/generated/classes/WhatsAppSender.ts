// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppSenderAdoption } from './WhatsAppSenderAdoption.js'
import { Setting } from './Setting.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppSenderReadiness } from './WhatsAppSenderReadiness.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppLink } from './WhatsAppLink.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { R, F, EloquentCollection, Carbon } from '../../runtime/index.js'

export class WhatsAppSender {
  static fqcn = "App\\Support\\WhatsAppSender"
  static get KEY(): any { return R.once(this, 'KEY', () => "whatsapp_auto_sender") }
  static get SEND_BROKEN(): any { return R.once(this, 'SEND_BROKEN', () => R.l("190", "10", "200", "131005", "131042", "131031", "368", "133010")) }
  static get TELL_AFTER_SEEN(): any { return R.once(this, 'TELL_AFTER_SEEN', () => 2) }

  static async adopted($c: any): Promise<any> {

return (($c == null) ? null : (await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("whatsapp_connection_id", R.prop($c, "id")), "where", ["phone_number_id", R.s(R.prop($c, "phone_number_id"))]), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "orderByDesc", ["id"]), "first", [])));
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

  static async history($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.call(R.call((await R.call(R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.ADOPTED]), "orderByDesc", ["id"]), "limit", [5]), "get", [])), "map", [(($r: any): any => R.m(["at", WhatsAppSender.stamp(R.prop($r, "adopted_at"))], ["from", ((R.prop($r, "from_mode") != null) ? WhatsAppMode.label(R.prop($r, "from_mode")) : null)], ["to", WhatsAppMode.label(WhatsAppMode.BUSINESS_OWN)], ["phone", R.prop($r, "phone")], ["by", F.__("تلقائيًّا")]))]), "all", []);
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

  static async open($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(WhatsAppSenderAdoption.query().where("business_id", $businessId), "where", ["state", WhatsAppSenderAdoption.CHECKING]), "orderByDesc", ["id"]), "first", []));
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
L1: for (const [, v1] of R.each($own)) {
$c = v1;
$row = (await R.call($rows, "get", [((R.s(R.prop($c, "id")) + "|") + R.s(R.prop($c, "phone_number_id")))]));
$miss = (await R.call($failed, "get", [R.prop($c, "business_id")]));
$found = ((!R.t(R.call($c, "isConnected", []))) ? R.m(["code", ("link_" + R.s((await WhatsAppLink.state($c))))], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop($c, "last_error_at"))]) : ((($stop = (await WhatsAppBillingLock.stop($c))) != null)) ? R.m(["code", $stop], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop((await WhatsAppBillingLock.row($c)), "stopped_at"))]) : (!R.t((await R.call($c, "isUsable", [])))) ? R.m(["code", ("link_" + R.s((await WhatsAppLink.state($c))))], ["params", R.l()], ["since", WhatsAppSender.stamp(R.prop($c, "last_error_at"))]) : ((($row != null) && R.t(WhatsAppSender.told($row)))) ? R.m(["code", R.s(R.prop($row, "health_code"))], ["params", R.arr(R.prop($row, "health_params"))], ["since", WhatsAppSender.stamp(R.prop($row, "health_since"))]) : ((($miss != null) && (R.int((R.at($after, R.prop($c, "business_id")) ?? 0)) < R.int(R.prop($miss, "id"))))) ? R.m(["code", ("send_" + R.s(R.prop($miss, "error_code")))], ["params", R.l()], ["since", WhatsAppSender.stamp((R.prop($miss, "failed_at") ?? R.prop($miss, "created_at")))]) : null);
if (($found != null)) {
$out = R.put($out, [R.prop($c, "id")], R.cp($found));
}
}
return $out;
  }

  static say($code: any, $params: any = R.l()): any {
let _t1: any, $text: any, $who: any; $code = R.s($code); 
(_t1 = ((($code === "auto_off")) ? R.l(F.__("اعتماد الأرقام تلقائيًّا موقوف من إدارة المنصة الآن."), "abaad") : (($code === "shop_suspended")) ? R.l(F.__("حساب المتجر موقوف أو بانتظار السداد."), "merchant") : (($code === "platform_off")) ? R.l(F.__("واتساب موقوف في المنصة الآن — يفتحه فريق أبعاد."), "abaad") : (($code === "account_off")) ? R.l(F.__("واتساب مطفأ لحساب هذا المتجر — يفتحه فريق أبعاد."), "abaad") : (($code === "plan")) ? R.l(F.__("باقة المتجر لا تشمل واتساب."), "merchant") : (($code === "own_not_allowed")) ? R.l(F.__("ربط رقم المتجر غير مفعّل لحسابه."), "abaad") : (R.same($code, ("link_" + R.s(WhatsAppLink.CONNECTING)))) ? R.l(F.__("لم يظهر رقم في الحساب بعد — أعد الربط بعد دقائق."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.NEEDS_REGISTRATION)))) ? R.l(F.__("الرقم ينتظر التفعيل برمز التحقق بخطوتين."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.BILLING_UNPROVEN)))) ? R.l(F.__("الربط بتطبيق المتجر ينتظر إثبات الفوترة."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.EXPIRED)))) ? R.l(F.__("انتهى تفويض واتساب — أعد الربط."), "merchant") : (R.same($code, ("link_" + R.s(WhatsAppLink.REAUTH))) || R.same($code, ("link_" + R.s(WhatsAppLink.ERROR)))) ? R.l(F.__("انقطع ربط الرقم — أعد الربط."), "merchant") : (F.str_starts_with($code, "link_")) ? R.l(F.__("الرقم غير مربوط الآن — أعد الربط."), "merchant") : (R.t(WhatsAppBillingLock.owns($code))) ? F.array_values(WhatsAppBillingLock.says($code)) : (($code === "billed_to_abaad")) ? R.l(F.__("حساب واتساب المربوط تملكه أبعاد لا المتجر — يربط التاجر حسابه هو."), "abaad") : (($code === "no_payment_method")) ? R.l(F.__("لا وسيلة دفع على حساب واتساب — أضفها من مدير واتساب (WhatsApp Manager) ‹ Overview."), "merchant") : (($code === "owner_unknown")) ? R.l(F.__("لم نعرف بعد من يملك حساب واتساب — نعيد السؤال تلقائيًّا."), "meta") : (($code === "abaad_account_unknown")) ? R.l(F.__("حساب أعمال أبعاد عند Meta غير معروف للنظام — يُضبط من فريق أبعاد."), "abaad") : (($code === "number_off")) ? R.l(F.__("الرقم غير متصل عند واتساب (:status) — راجع حاله في مدير واتساب (WhatsApp Manager).", R.m(["status", (R.at($params, "status") ?? "—")])), "merchant") : (($code === "number_blocked")) ? R.l((F.filled((R.at($params, "why") ?? null)) ? F.__("واتساب يمنع الإرسال من هذا الرقم الآن: :why", R.m(["why", R.at($params, "why")])) : F.__("واتساب يمنع الإرسال من هذا الرقم الآن — راجع حاله ووسيلة الدفع في مدير واتساب (WhatsApp Manager).")), "merchant") : (($code === "number_payment")) ? R.l(F.__("واتساب يمنع الإرسال لمشكلة في وسيلة الدفع — راجعها في مدير واتساب (WhatsApp Manager)."), "merchant") : (($code === "number_unknown")) ? R.l(F.__("لم يقل واتساب بعد إنّ الرقم يُرسل — نعيد السؤال تلقائيًّا."), "meta") : (($code === "webhook_missing")) ? R.l(F.__("تطبيق أبعاد غير مشترك في إشعارات حساب المتجر — أعد الربط."), "merchant") : (($code === "webhook_elsewhere")) ? R.l(F.__("إشعارات حساب المتجر موجّهة إلى نظام آخر — لا تصل أبعاد رسائل عملائه."), "merchant") : (($code === "routed_away")) ? R.l(F.__("توجيه المحادثات عند Meta يُسلّم رسائل العملاء لمستجيب آخر — اجعل أبعاد المستجيب الأساسي للخدمة."), "merchant") : (($code === "app_deaf")) ? R.l(F.__("إعداد إشعارات تطبيق أبعاد عند Meta ناقص — يُصلحه فريق أبعاد."), "abaad") : (($code === "templates_pending")) ? R.l(F.__("ننتظر اعتماد واتساب لقوالب الإشعارات — بقي :n من :total.", R.m(["n", (R.at($params, "n") ?? "—")], ["total", (R.at($params, "total") ?? "—")])), "meta") : (($code === "template_rejected")) ? R.l(F.__("رفض واتساب قالب «:template» أو أوقفه في حساب المتجر.", R.m(["template", (R.at($params, "template") ?? "—")])), "abaad") : (($code === "template_refused")) ? R.l(F.__("لم يقبل واتساب إنشاء قالب «:template»: :why", R.m(["template", (R.at($params, "template") ?? "—")], ["why", (R.at($params, "why") ?? "—")])), "abaad") : (($code === "template_mismatch")) ? R.l(F.__("قالب «:template» في حساب المتجر لا يطابق ما يُرسله أبعاد — احذفه ليُنشأ من جديد.", R.m(["template", (R.at($params, "template") ?? "—")])), "abaad") : (($code === "queue_busy")) ? R.l(F.__("رسائل في الطريق من رقم أبعاد — يُبدَّل بعد خروجها."), "meta") : (($code === "send_131042")) ? R.l(F.__("واتساب يردّ رسائل المتجر لمشكلة في الدفع — راجع وسيلة الدفع في مدير واتساب (WhatsApp Manager)."), "merchant") : (($code === "send_190")) ? R.l(F.__("تفويض واتساب لم يعد صالحًا — أعد الربط."), "merchant") : (($code === "send_133010")) ? R.l(F.__("الرقم غير مفعّل عند واتساب — أعد الربط وفعّله برمزه."), "merchant") : (($code === "send_131031") || ($code === "send_368")) ? R.l(F.__("حساب واتساب للمتجر موقوف أو مقيّد عند Meta."), "merchant") : (F.str_starts_with($code, "send_")) ? R.l(F.__("واتساب يردّ رسائل المتجر لنقص في الأذونات — أعد الربط واقبل كلّ الأذونات."), "merchant") : (($code === "unreachable")) ? R.l(F.__("تعذّر الوصول إلى Meta — نعيد المحاولة تلقائيًّا."), "meta") : R.l(WhatsAppLinkCheck.say($code), "merchant")), $text = R.at(_t1, 0), $who = R.at(_t1, 1), _t1);
return R.m(["text", $text], ["who", $who]);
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

  static async view($business: any): Promise<any> {
let $c: any, $mode: any, $row: any, $problem: any, $adopted: any, _t1: any; 
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
$mode = (await WhatsAppFeature.effectiveMode($business));
$row = (await WhatsAppSender.open(R.int(R.prop($business, "id"))));
$problem = (await WhatsAppSender.problem($business, $c));
$adopted = (($row == null) ? (await WhatsAppSender.adopted($c)) : null);
return R.m(["sends_from", (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? "own" : "shared")], ["billing", (await WhatsAppBillingLock.merchantView($business))], ["phone", ((($c != null) && !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE)) ? (R.t(_t1 = R.prop($c, "display_phone_number")) ? _t1 : null) : null)], ["own_app", WhatsAppOwnApp.holds($c)], ["state", ((($row != null)) ? "checking" : (($problem != null)) ? "problem" : ((($adopted != null) && R.same($mode, WhatsAppMode.BUSINESS_OWN))) ? "adopted" : "none")], ["steps", (($row != null) ? (await WhatsAppSender.steps($row)) : R.l())], ["code", R.prop($row, "code")], ["blocking", ((($row == null)) ? null : (!R.t((await WhatsAppSender.enabled()))) ? WhatsAppSender.say("auto_off") : ((R.prop($row, "code") != null)) ? WhatsAppSender.say(R.prop($row, "code"), WhatsAppSender.paramsOf($row)) : null)], ["checked_at", WhatsAppSender.stamp((R.prop($row, "checked_at") ?? R.prop($adopted, "health_checked_at")))], ["adopted_at", WhatsAppSender.stamp(R.prop($adopted, "adopted_at"))], ["problem", (($problem != null) ? R.add(WhatsAppSender.say(R.at($problem, "code"), R.at($problem, "params")), R.m(["since", R.at($problem, "since")])) : null)], ["shared_possible", ((R.t(WhatsAppFeature.canUseShared($business)) && R.t((await WhatsAppFeature.sharedEnabled()))) && ((await WhatsAppConnections.platform()) != null))], ["history", (await WhatsAppSender.history(R.int(R.prop($business, "id"))))], ["lines", (await WhatsAppSender.lines($business))]);
  }
}
R.register(WhatsAppSender)
