// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingSelf): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppBilling } from './WhatsAppBilling.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppBillingEvent } from './WhatsAppBillingEvent.js'
import { Activity } from './Activity.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { Contention } from './Contention.js'
import { R, F, Schema, Carbon, DB } from '../../runtime/index.js'

export class WhatsAppBillingLock {
  static fqcn = "App\\Support\\WhatsAppBillingLock"
  static get PROVEN(): any { return R.once(this, 'PROVEN', () => "proven") }
  static get UNPROVEN(): any { return R.once(this, 'UNPROVEN', () => WhatsAppOwnApp.AWAITS_BILLING) }
  static get EVIDENCE(): any { return R.once(this, 'EVIDENCE', () => R.add(WhatsAppOwnApp.EVIDENCE, R.m(["meta_charge", "رسمٌ على رسالة من هذا الحساب ظهر في «الفوترة والمدفوعات» عند التاجر"]))) }
  static get COST_HIDDEN(): any { return R.once(this, 'COST_HIDDEN', () => "billing_cost_hidden") }
  static get OWNER_CHANGED(): any { return R.once(this, 'OWNER_CHANGED', () => "billing_owner_changed") }
  static get PARTNER_ADDED(): any { return R.once(this, 'PARTNER_ADDED', () => "billing_partner_added") }
  static get ABAAD_UNKNOWN(): any { return R.once(this, 'ABAAD_UNKNOWN', () => "abaad_account_unknown") }
  static get OWNER_UNKNOWN(): any { return R.once(this, 'OWNER_UNKNOWN', () => "owner_unknown") }
  static get DAILY_MINUTES(): any { return R.once(this, 'DAILY_MINUTES', () => (60 * 23)) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppBillingLock.UNVERIFIED, "لم يتم التحقق"], [WhatsAppBillingLock.PENDING, "بانتظار التحقق"], [WhatsAppBillingLock.PROVEN, "الفوترة المباشرة للتاجر مثبتة"], [WhatsAppBillingLock.PROBLEM, "مشكلة في الفوترة"], [WhatsAppBillingLock.RECHECK, "يلزم إعادة التحقق"])) }
  static get PAYMENT_CODES(): any { return R.once(this, 'PAYMENT_CODES', () => R.l("131042")) }
  static get PAYMENT_REFUSED(): any { return R.once(this, 'PAYMENT_REFUSED', () => "billing_payment_refused") }
  static get LINK_CODES(): any { return R.once(this, 'LINK_CODES', () => R.l("190", "10", "200", "131005", "131031", "368", "133010")) }
  static get STOPS(): any { return R.once(this, 'STOPS', () => R.l(WhatsAppBillingFree.SPENT, WhatsAppBillingLock.LINK_LOST, WhatsAppBillingLock.UNPROVEN, WhatsAppBillingLock.REQUESTED, WhatsAppBillingLock.NO_ACCOUNT, WhatsAppBillingLock.TRIAL_SPENT, WhatsAppBillingLock.PAYMENT_REFUSED, WhatsAppBillingLock.REVOKED, WhatsAppBillingLock.COST_HIDDEN, WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppOwnApp.FUNDING_CHANGED, WhatsAppOwnApp.BILLED_TO_ABAAD, WhatsAppOwnApp.PARTNER_OWNED, WhatsAppOwnApp.ACCOUNT_TAKEN, WhatsAppOwnApp.NO_PAYMENT_METHOD, WhatsAppOwnApp.ACCOUNT_UNBOUND, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }
  static get PROBLEM(): any { return R.once(this, 'PROBLEM', () => "problem") }
  static get FRESH_MINUTES(): any { return R.once(this, 'FRESH_MINUTES', () => 30) }
  static get RECHECK(): any { return R.once(this, 'RECHECK', () => "recheck") }
  static get REVOKED(): any { return R.once(this, 'REVOKED', () => "billing_revoked") }
  static get UNVERIFIED(): any { return R.once(this, 'UNVERIFIED', () => "unverified") }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "billing_requested") }
  static get NO_ACCOUNT(): any { return R.once(this, 'NO_ACCOUNT', () => "billing_no_account") }
  static get LINK_LOST(): any { return R.once(this, 'LINK_LOST', () => "billing_link_lost") }
  static get TRIAL_SPENT(): any { return R.once(this, 'TRIAL_SPENT', () => "billing_trial_spent") }
  static get LINK_BROKEN(): any { return R.once(this, 'LINK_BROKEN', () => R.l(WhatsAppLinkCheck.INVALID_TOKEN, WhatsAppLinkCheck.WRONG_APP, WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED)) }
  static get NEEDS_REVIEW(): any { return R.once(this, 'NEEDS_REVIEW', () => R.l(WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppOwnApp.FUNDING_CHANGED, WhatsAppBillingLock.REVOKED)) }
  static get FOREIGN(): any { return R.once(this, 'FOREIGN', () => R.l(WhatsAppBillingLock.NO_ACCOUNT, WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppOwnApp.BILLED_TO_ABAAD, WhatsAppOwnApp.PARTNER_OWNED, WhatsAppOwnApp.ACCOUNT_TAKEN, WhatsAppOwnApp.ACCOUNT_UNBOUND)) }
  static get _columnReady(): any { return R.sget(this, 'columnReady', () => false) }
  static set _columnReady(v: any) { R.sset(this, 'columnReady', v) }

  static async accountMaySend($businessId: any, $waba: any, $phone: any): Promise<any> {
$businessId = R.int($businessId); $waba = R.s($waba); $phone = R.s($phone); 
return (R.t((await R.call(R.call(R.call(WhatsAppBilling.query().where("business_id", $businessId), "where", ["waba_id", $waba]), "where", ["state", WhatsAppBillingLock.PROVEN]), "exists", []))) || ((await WhatsAppBillingTrials.matching($businessId, $waba, $phone)) != null));
  }

  static async accountUpdate($waba: any, $value: any): Promise<any> {
let $info: any, $owner: any, $partners: any, $ours: any, $e: any; $waba = R.s($waba); 
if (($waba === "")) {
return null;
}
try {
$info = R.arr((R.at($value, "waba_info") ?? R.l()));
$owner = R.s((R.at($info, "owner_business_id") ?? ""));
$partners = F.array_map("strval", F.array_filter(R.arr((R.at($info, "solution_partner_business_ids") ?? R.l())), "is_scalar"));
$ours = (await WhatsAppOwnApp.abaadBusinessIds());
(await R.call(R.call((await R.call(R.call(R.call(WhatsAppConnection.query().where("waba_id", $waba), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "whereNotNull", ["business_id"]), "get", [])), "filter", [(($c: any): any => WhatsAppBillingLock.reviewable($c))]), "each", [(async ($c: any) => { let $row: any, $known: any, $why: any; $row = (await WhatsAppBillingLock.row($c));
if (($row == null)) {
return null;
}
$known = R.s((R.at(R.arr(R.prop($row, "evidence")), "owner_id") ?? ""));
$why = ((!R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN)) ? null : (((($owner !== "") && ($known !== "")) && !R.same($owner, $known))) ? WhatsAppBillingLock.OWNER_CHANGED : (((((R.at($value, "event") ?? null) === "PARTNER_ADDED") && !R.same($ours, R.l())) && !R.same(F.array_diff($partners, $ours), R.l()))) ? WhatsAppBillingLock.PARTNER_ADDED : null);
if (($why != null)) {
(await WhatsAppBillingLock.halt($row, $why, $c));
}
(await R.call($row, "update", [R.m(["checked_at", null])])); })]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async applies($c: any): Promise<any> {

return (((($c != null) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && !R.t(WhatsAppOwnApp.is($c))) && !R.t((await WhatsAppBillingLock.exempt($c))));
  }

  static arabic($code: any): any {
let $was: any; $code = R.s($code); 
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", ["ar"]);
try {
return R.at(WhatsAppBillingLock.says($code), "text");
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static async ask($c: any): Promise<any> {
let $waba: any, $token: any, $billing: any; 
$waba = R.s(R.prop($c, "waba_id"));
$token = R.s(R.prop($c, "access_token"));
$billing = R.cp((await WhatsAppOwnApp.billing($waba, $token)));
$billing = R.put($billing, ["facts"], R.add(R.at($billing, "facts"), (await WhatsAppOwnApp.relation($waba, $token, R.s(R.prop($c, "phone_number_id")), WhatsAppLinkCheck.appId(), R.s(F.config("whatsapp.app_secret"))))));
$billing = R.put($billing, ["facts", "owner_known"], R.cp(F.filled(R.at($billing, "owner_id"))));
$billing = R.put($billing, ["facts", "abaad_known"], R.cp(!R.same((await WhatsAppOwnApp.abaadBusinessIds()), R.l())));
return (await WhatsAppBillingLock.cardByHealth($c, $billing));
  }

  /**
   * لم تُظهر Meta حقلَ البطاقة؟ — يُقرأ ما تقوله عن صحّة الحساب: شكت من الدفع = لا بطاقة صالحة. **ورُئيت الشكوى ثمّ زالت** = أُضيفت. وصمتُها من
   * البداية ليس دليلًا على شيء. ولا يُسأل لمن يعمل رقمُه: لا يوقفه هذا، وردُّ رسالته بسبب الدفع يوقفه كما كان
   */
  static async cardByHealth($c: any, $billing: any): Promise<any> {
if (F.in_array(R.at(R.at($billing, "facts"), "funding") ?? null, R.l("present", "absent"), true) || F.blank(R.prop($c, "phone_number_id"))) return $billing;
const $row = (await WhatsAppBillingLock.row($c));
if (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN)) return $billing;
const $health = (await WhatsAppEmbeddedSignup.paymentHealth(R.prop($c, "phone_number_id"), R.prop($c, "access_token")));
$billing = R.put($billing, ["facts", "payment_health"], $health);
if ($health === "blocked") return R.put(R.put($billing, ["facts", "funding"], "absent"), ["facts", "payment_seen"], R.call(F.now(), "toIso8601String", []));
return $health === "clear" && F.filled(R.at(R.arr(R.prop($row, "facts")), "payment_seen") ?? null) ? R.put($billing, ["facts", "funding"], "present") : $billing;
  }

  static async brief($c: any): Promise<any> {
let $state: any, $stop: any; 
$state = (await WhatsAppBillingLock.stateOf($c));
if (($state == null)) {
return null;
}
$stop = (await WhatsAppBillingLock.stop($c));
return R.m(["state", $state], ["label", WhatsAppBillingSelf.label((await WhatsAppBillingLock.row($c)), WhatsAppBillingLock.label($state))], ["locked", (await WhatsAppBillingLock.applies($c))], ["own_app", WhatsAppOwnApp.is($c)], ["sends", (await R.call($c, "isUsable", []))], ["text", (($stop != null) ? R.at(WhatsAppBillingLock.says($stop), "text") : null)]);
  }

  static async carry($c: any, $reviewer: any, $billing: any, $record: any): Promise<any> {
$billing = R.cp($billing); 
if ((!R.t(WhatsAppBillingLock.reviewable($c)) || F.blank(R.at($billing, "owner_id")))) {
return null;
}
$billing = R.put($billing, ["facts"], R.add(R.at($billing, "facts"), R.m(["owner_known", true], ["abaad_known", !R.same((await WhatsAppOwnApp.abaadBusinessIds()), R.l())])));
(await WhatsAppBillingLock.prove((await WhatsAppBillingLock.open($c)), $c, R.cp($billing), $reviewer, R.m(["kind", R.at($record, "kind")], ["reference", R.at($record, "reference")])));
  }

  static async confirm($c: any, $reviewer: any, $e: any): Promise<any> {
let $seen: any, $row: any, $billing: any, $why: any; 
if (!R.t(WhatsAppBillingLock.reviewable($c))) {
return WhatsAppBillingLock.no("whatsapp", F.__("لا ربطَ لهذا المتجر ينتظر إثبات الفوترة."));
}
if (!F.array_key_exists(R.at($e, "kind"), WhatsAppBillingLock.EVIDENCE)) {
return WhatsAppBillingLock.no("evidence_kind", F.__("اختر نوع الدليل."));
}
if (R.t(WhatsAppBillingLock.looksLikeCard(R.at($e, "reference")))) {
return WhatsAppBillingLock.no("evidence_reference", F.__("لا يُكتب رقم بطاقة هنا — اكتب رقم الفاتورة أو تاريخ الصورة."));
}
$seen = F.preg_replace("/\\D/", "", R.at($e, "waba_id"));
if ((($seen === "") || !R.t(F.hash_equals(R.s(R.prop($c, "waba_id")), R.s($seen))))) {
return WhatsAppBillingLock.no("evidence_waba_id", WhatsAppOwnApp.sayFor(WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT, R.s(R.prop($c, "waba_id")), R.s($seen)));
}
$row = (await WhatsAppBillingLock.open($c));
$billing = (await WhatsAppBillingLock.ask($c));
$why = ((await WhatsAppBillingLock.refuted($c, $billing, R.l())) ?? ((!R.t(R.at(R.at($billing, "facts"), "abaad_known"))) ? WhatsAppBillingLock.ABAAD_UNKNOWN : (!R.t(R.at(R.at($billing, "facts"), "owner_known"))) ? WhatsAppBillingLock.OWNER_UNKNOWN : (R.same((R.at(R.at(R.arr(R.prop($row, "facts")), "estimate"), "state") ?? null), WhatsAppPrices.COST_HIDDEN)) ? WhatsAppBillingLock.COST_HIDDEN : null));
if (($why != null)) {
(await WhatsAppBillingLock.settle($row, $c, $billing));
(await WhatsAppBillingLock.event($row, "refused", $why, $reviewer, R.m(["kind", R.at($e, "kind")])));
return WhatsAppBillingLock.no("whatsapp", R.at(WhatsAppBillingLock.says($why), "text"));
}
$row = (await WhatsAppBillingLock.prove($row, $c, $billing, $reviewer, R.m(["kind", R.at($e, "kind")], ["reference", F.mb_substr(F.trim(R.at($e, "reference")), 0, 120)])));
return R.m(["ok", true], ["field", ""], ["message", F.__("ثبتت الفوترة المباشرة للتاجر على الحساب :waba.", R.m(["waba", R.prop($row, "waba_id")]))]);
  }

  static async daily($c: any): Promise<any> {

return (await WhatsAppBillingLock.read($c, undefined, WhatsAppBillingLock.DAILY_MINUTES));
  }

  static async event($row: any, $event: any, $code: any = null, $by: any = null, $data: any = R.l(), $trialId: any = null, $byName: any = "النظام"): Promise<any> {
$event = R.s($event); if ($code != null) $code = R.s($code); if ($trialId != null) $trialId = R.int($trialId); $byName = R.s($byName); 
(await WhatsAppBillingEvent.query().create(R.m(["business_id", R.prop($row, "business_id")], ["waba_id", R.prop($row, "waba_id")], ["trial_id", $trialId], ["event", $event], ["code", $code], ["by_id", R.prop($by, "id")], ["by_name", F.mb_substr(R.s((R.prop($by, "name") ?? $byName)), 0, 120)], ["data", (R.same($data, R.l()) ? null : $data)], ["created_at", F.now()])));
  }

  static eventLabel($event: any): any {
let _t1: any; $event = R.s($event); 
return (_t1 = $event, (_t1 === "requested") ? F.__("طُلب التحقق") : (_t1 === "confirmed") ? F.__("ثبتت الفوترة") : (_t1 === "refused") ? F.__("رُدّ الإثبات") : (_t1 === "problem") ? F.__("أُوقف الإرسال") : (_t1 === "recheck") ? F.__("يلزم إعادة التحقق") : (_t1 === "cleared") ? F.__("زالت المشكلة") : (_t1 === "retried") ? F.__("أُعيدت المحاولة") : (_t1 === "trial_opened") ? F.__("فُتحت التجربة") : (_t1 === "trial_closed") ? F.__("أُغلقت التجربة") : (_t1 === "trial_passed") ? F.__("نجحت التجربة") : (_t1 === "relocked") ? F.__("أُعيد القفل") : (_t1 === "launched_by_decision") ? F.__("أُطلق النقل بقرار مدير المنصّة") : $event);
  }

  static async events($businessId: any, $limit: any = 8): Promise<any> {
$businessId = R.int($businessId); $limit = R.int($limit); 
return R.call(R.call((await R.call(R.call(R.call(WhatsAppBillingEvent.query().where("business_id", $businessId), "orderByDesc", ["id"]), "limit", [$limit]), "get", [])), "map", [(($e: any): any => R.m(["at", WhatsAppBillingLock.stamp(R.prop($e, "created_at"))], ["by", R.prop($e, "by_name")], ["what", WhatsAppBillingLock.eventLabel(R.prop($e, "event"))], ["why", ((R.prop($e, "code") != null) ? R.at(WhatsAppBillingLock.says(R.prop($e, "code")), "text") : (R.at(R.prop($e, "data"), "why") ?? null))]))]), "all", []);
  }

  static async exempt($c: any): Promise<any> {

if (F.array_key_exists("billing_exempt", R.call($c, "getAttributes", []))) {
return R.t(R.prop($c, "billing_exempt"));
}
if ((!R.t(WhatsAppBillingLock._columnReady) && !R.t((WhatsAppBillingLock._columnReady = (await Schema.hasColumn("whatsapp_connections", "billing_exempt")))))) {
return true;
}
return R.t((await R.call(WhatsAppConnection.query().whereKey(R.call($c, "getKey", [])), "value", ["billing_exempt"])));
  }

  static async halt($row: any, $code: any, $c: any = null, $by: any = "النظام", $data: any = R.l()): Promise<any> {
let $state: any; $code = R.s($code); $by = R.s($by); 
$state = (F.in_array($code, WhatsAppBillingLock.NEEDS_REVIEW, true) ? WhatsAppBillingLock.RECHECK : WhatsAppBillingLock.PROBLEM);
if ((R.same(R.prop($row, "state"), $state) && R.same(R.prop($row, "code"), $code))) {
return null;
}
(await R.call($row, "update", [R.m(["state", $state], ["code", $code], ["stopped_at", F.now()])]));
(await WhatsAppBillingLock.event($row, (R.same($state, WhatsAppBillingLock.RECHECK) ? "recheck" : "problem"), $code, undefined, $data, undefined, $by));
if ((($c == null) || R.t((await WhatsAppBillingLock.applies($c))))) {
(await Activity.log("settings", ("واتساب — أُوقف الإرسال من رقم المتجر لجهة الرسوم: " + R.s(WhatsAppBillingLock.arabic($code))), R.m(["business_id", R.prop($row, "business_id")], ["subject_type", "App\\Models\\WhatsAppBilling"], ["subject_id", R.prop($row, "id")], ["by", $by])));
}
  }

  static known($row: any): any {
let $facts: any; 
$facts = R.arr(R.prop($row, "facts"));
return (((R.at($facts, "owner_known") ?? false) === true) && ((R.at($facts, "abaad_known") ?? false) === true));
  }

  static label($state: any): any {
$state = R.s($state); 
return F.__((R.at(WhatsAppBillingLock.LABELS, $state) ?? $state));
  }

  static async lift($row: any): Promise<any> {
let $was: any, $keeps: any; 
$was = R.s(R.prop($row, "code"));
// زال السببُ الأخير، وما أوقفه أبعاد قبله باقٍ حتى ينظر فيه
const $held = (await WhatsAppBillingSelf.held($row));
if ($held != null) {
(await R.call($row, "update", [R.m(["state", WhatsAppBillingLock.RECHECK], ["code", $held])]));
(await WhatsAppBillingLock.event($row, "cleared", $was));
return;
}
$keeps = F.in_array($was, R.l(WhatsAppOwnApp.NO_PAYMENT_METHOD, WhatsAppOwnApp.ACCOUNT_UNBOUND), true);
(await R.call($row, "update", [R.m(["state", ((R.same(R.arr(R.prop($row, "evidence")), R.l())) ? ((R.prop($row, "requested_at") != null) ? WhatsAppBillingLock.PENDING : WhatsAppBillingLock.UNVERIFIED) : (R.t($keeps)) ? WhatsAppBillingLock.PROVEN : WhatsAppBillingLock.RECHECK)], ["code", ((R.same(R.arr(R.prop($row, "evidence")), R.l()) || R.t($keeps)) ? null : WhatsAppBillingLock.UNPROVEN)], ["stopped_at", ((R.same(R.arr(R.prop($row, "evidence")), R.l()) || R.t($keeps)) ? null : R.prop($row, "stopped_at"))])]));
(await WhatsAppBillingLock.event($row, "cleared", $was));
  }

  static lifted($code: any, $billing: any): any {
let $facts: any, _t1: any; $code = R.s($code); 
$facts = R.at($billing, "facts");
return (_t1 = $code, (R.same(_t1, WhatsAppOwnApp.NO_PAYMENT_METHOD)) ? ((R.at($facts, "funding") ?? null) === "present") : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_UNBOUND)) ? (((R.at($facts, "token_sends") ?? null) === true) && ((R.at($facts, "phone_in_account") ?? null) === true)) : (R.same(_t1, WhatsAppOwnApp.BILLED_TO_ABAAD) || R.same(_t1, WhatsAppOwnApp.PARTNER_OWNED)) ? (((R.at($facts, "owner_known") ?? false) === true) && ((R.at($facts, "abaad_known") ?? false) === true)) : (R.same(_t1, WhatsAppOwnApp.ACCOUNT_TAKEN)) ? true : false);
  }

  static async linked($c: any): Promise<any> {
let $e: any; 
if (!R.t(WhatsAppBillingLock.reviewable($c))) {
return null;
}
try {
(await WhatsAppBillingLock.open($c));
(await WhatsAppBillingLock.read($c, true));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static looksLikeCard($text: any): any {
let $m: any, $run: any, $digits: any, $sum: any, $i: any, $d: any, $n: any; $text = R.s($text); 
F.preg_match_all("/(?:\\d[ \\-]?){13,19}/u", F.strtr($text, R.m(["٠", "0"], ["١", "1"], ["٢", "2"], ["٣", "3"], ["٤", "4"], ["٥", "5"], ["٦", "6"], ["٧", "7"], ["٨", "8"], ["٩", "9"])), (m: any) => ($m = m));
L1: for (const [, v1] of R.each(R.at($m, 0))) {
$run = v1;
$digits = R.s(F.preg_replace("/\\D/", "", $run));
$sum = 0;
L2: for (const [k2, v2] of R.each(F.array_reverse(F.str_split($digits)))) {
$i = k2;
$d = v2;
$n = (R.int($d) * R.num((((R.int($i) % R.int(2)) === 1) ? 2 : 1)));
$sum = R.add($sum, ((R.cmp($n, 9) > 0) ? (R.num($n) - 9) : $n));
}
if (((R.int($sum) % R.int(10)) === 0)) {
return true;
}
}
return false;
  }

  static async mayAdopt($c: any): Promise<any> {
let $row: any; 
$row = (await WhatsAppBillingLock.row($c));
return (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) || (!F.in_array(R.prop($row, "state"), R.l(WhatsAppBillingLock.PROBLEM, WhatsAppBillingLock.RECHECK), true) && ((await WhatsAppBillingTrials.of($c)) != null)));
  }

  static async merchantLine($c: any): Promise<any> {
let $row: any, $stop: any, $state: any, $says: any; 
if ((!R.t((await WhatsAppBillingLock.applies($c))) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))) {
return null;
}
$row = (await WhatsAppBillingLock.row($c));
$stop = (await WhatsAppBillingLock.stop($c));
$state = R.s((R.prop($row, "state") ?? WhatsAppBillingLock.UNVERIFIED));
$says = (($stop != null) ? WhatsAppBillingLock.says($stop) : null);
const $self = (await WhatsAppBillingSelf.offers($row));
return R.m(["free", (await WhatsAppBillingFree.view($c))], ["self", $self], ["state", $state], ["label", WhatsAppBillingSelf.label($row, WhatsAppBillingLock.label($state))], ["self_confirmed", WhatsAppBillingSelf.confirmedBy($row)], ["card_seen", WhatsAppBillingSelf.seenBy($row)], ["watch", (await WhatsAppBillingSelf.alone($row, $c))], ["account", (F.filled(R.prop($c, "waba_id")) ? R.s(R.prop($c, "waba_id")) : null)], ["owner", R.prop($row, "owner_name")], ["text", (R.at($says, "text") ?? null)], ["who", (R.at($says, "who") ?? null)], ["trial", (!R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) && ((await WhatsAppBillingTrials.of($c)) != null))], ["may_request", (R.t(R.call($c, "isConnected", [])) && (F.in_array($state, R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.RECHECK), true) || $self))], ["may_retry", ((R.t(R.call($c, "isConnected", [])) && R.same($state, WhatsAppBillingLock.PROBLEM)) && R.same(R.prop($row, "code"), WhatsAppBillingLock.PAYMENT_REFUSED))], ["requested_at", WhatsAppBillingLock.stamp(R.prop($row, "requested_at"))], ["proven_at", WhatsAppBillingLock.stamp(R.prop($row, "proven_at"))]);
  }

  static async merchantView($business: any): Promise<any> {
let $c: any, $view: any, $lines: any; 
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
$view = (await WhatsAppBillingLock.merchantLine($c));
if (($view == null)) {
return null;
}
$lines = R.call(R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.int(R.prop($business, "id")))), "map", [(async ($x: any) => (((await WhatsAppBillingLock.merchantLine($x)) == null) ? null : R.add(R.m(["kind", R.call($x, "kind", [])]), (await WhatsAppBillingLock.merchantLine($x)))))])), "filter", []), "values", []), "all", []);
return ((F.count($lines) > 1) ? R.add($view, R.m(["lines", $lines])) : $view);
  }

  static no($field: any, $message: any): any {
$field = R.s($field); $message = R.s($message); 
return R.m(["ok", false], ["field", $field], ["message", $message]);
  }

  static async observe($c: any, $code: any): Promise<any> {
let $e: any; if ($code != null) $code = R.s($code); 
if ((F.blank($code) || !R.t((await WhatsAppBillingLock.applies($c))))) {
return null;
}
try {
if (F.in_array($code, WhatsAppBillingLock.PAYMENT_CODES, true)) {
(await WhatsAppBillingLock.halt((await WhatsAppBillingLock.open($c)), WhatsAppBillingLock.PAYMENT_REFUSED, $c, undefined, R.m(["meta_code", $code])));
} else if (F.in_array($code, WhatsAppBillingLock.LINK_CODES, true)) {
(await WhatsAppSender.soon(R.int(R.prop($c, "business_id"))));
}
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async open($c: any): Promise<any> {

return ((await WhatsAppBillingLock.row($c)) ?? ((await Contention.attempt((async () => (await WhatsAppBilling.query().create(R.m(["business_id", R.prop($c, "business_id")], ["waba_id", R.s(R.prop($c, "waba_id"))], ["state", WhatsAppBillingLock.UNVERIFIED])))))) ?? (await R.call(R.call(WhatsAppBilling.query().where("business_id", R.prop($c, "business_id")), "where", ["waba_id", R.s(R.prop($c, "waba_id"))]), "firstOrFail", []))));
  }

  static owns($code: any): any {
$code = R.s($code); 
return F.in_array($code, WhatsAppBillingLock.STOPS, true);
  }

  static async platformView($c: any): Promise<any> {
let $row: any, $facts: any, $evidence: any, $stop: any; 
if ((((($c == null) || R.t(WhatsAppOwnApp.is($c))) || !R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))) {
return null;
}
$row = (await WhatsAppBillingLock.row($c));
$facts = R.arr(R.prop($row, "facts"));
$evidence = R.arr(R.prop($row, "evidence"));
$stop = (await WhatsAppBillingLock.stop($c));
return R.m(["state", (await WhatsAppBillingLock.stateOf($c))], ["label", WhatsAppBillingSelf.label($row, WhatsAppBillingLock.label(R.s((await WhatsAppBillingLock.stateOf($c)))))], ["locked", (await WhatsAppBillingLock.applies($c))], ["stopped", (($stop != null) ? R.at(WhatsAppBillingLock.says($stop), "text") : null)], ["account", (F.filled(R.prop($c, "waba_id")) ? R.s(R.prop($c, "waba_id")) : null)], ["owner", R.prop($row, "owner_name")], ["owner_id", R.prop($row, "owner_id")], ["may_confirm", WhatsAppBillingLock.reviewable($c)], ["may_reopen", ((($row != null) && R.t(WhatsAppBillingLock.reviewable($c))) && !R.same(R.prop($row, "code"), WhatsAppBillingLock.REVOKED))], ["may_retry", (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) && R.same(R.prop($row, "code"), WhatsAppBillingLock.PAYMENT_REFUSED))], ["requested_at", WhatsAppBillingLock.stamp(R.prop($row, "requested_at"))], ["requested_by", R.prop($row, "requested_by")], ["facts", (R.same($facts, R.l()) ? null : R.m(["owner_known", R.t((R.at($facts, "owner_known") ?? false))], ["abaad_known", R.t((R.at($facts, "abaad_known") ?? false))], ["ownership", (R.at($facts, "ownership") ?? null)], ["partner_owned", R.t((R.at($facts, "partner_owned") ?? false))], ["funding", (R.at($facts, "funding") ?? null)], ["abaad_access", (R.at($facts, "abaad_access") ?? null)], ["read_at", WhatsAppBillingLock.stamp(R.prop($row, "checked_at"))]))], ["evidence", (R.same($evidence, R.l()) ? null : R.m(["kind", F.__((R.at(WhatsAppBillingLock.EVIDENCE, (R.at($evidence, "kind") ?? "")) ?? R.s((R.at($evidence, "kind") ?? ""))))], ["reference", (R.at($evidence, "reference") ?? null)], ["reviewed_by", (R.at($evidence, "reviewed_by") ?? null)], ["reviewed_at", (F.filled((R.at($evidence, "reviewed_at") ?? null)) ? WhatsAppBillingLock.stamp(Carbon.parse(R.at($evidence, "reviewed_at"))) : null)]))], ["estimate", WhatsAppPrices.estimateView((R.at($facts, "estimate") ?? null))], ["classified", (await WhatsAppPrices.summary($c))], ["trial", ((await WhatsAppBillingTrials.of($c)) != null)], ["kinds", R.call(R.call(R.call(F.collect(WhatsAppBillingLock.EVIDENCE), "map", [(($label: any, $key: any): any => { $label = R.s($label); $key = R.s($key); return R.m(["key", $key], ["label", F.__($label)]) })]), "values", []), "all", [])], ["events", (await WhatsAppBillingLock.events(R.int(R.prop($c, "business_id"))))]);
  }

  static async prove($row: any, $c: any, $billing: any, $by: any, $proof: any, $trialId: any = null, $still: any = null): Promise<any> {
if ($trialId != null) $trialId = R.int($trialId); 
$row = (await DB.transaction((($row$0: any): any => (async () => { let _t1c1: any; let $row: any = R.cp($row$0); $row = (await R.call(R.call(WhatsAppBilling.query().whereKey(R.prop($row, "id")), "lockForUpdate", []), "firstOrFail", []));
if ($still != null && !(await $still($row))) return null;
(await R.call($row, "update", [R.m(["state", WhatsAppBillingLock.PROVEN], ["code", null], ["stopped_at", null], ["proven_at", F.now()], ["checked_at", F.now()], ["owner_id", R.at($billing, "owner_id")], ["owner_name", (R.t(_t1c1 = F.mb_substr(R.s(R.at($billing, "owner_name")), 0, 150)) ? _t1c1 : null)], ["facts", R.add(R.at($billing, "facts"), F.array_intersect_key(R.arr(R.prop($row, "facts")), R.m(["estimate", 1], ["payment_seen", 1])))], ["evidence", R.add($proof, R.m(["waba_id", R.prop($row, "waba_id")], ["owner_id", R.at($billing, "owner_id")], ["owner_name", R.at($billing, "owner_name")], ["funding_mark", (R.at(R.at($billing, "facts"), "funding_mark") ?? null)], ["reviewed_by_id", R.prop($by, "id")], ["reviewed_by", R.prop($by, "name")], ["reviewed_at", R.call(F.now(), "toIso8601String", [])]))])]));
(await WhatsAppBillingLock.event($row, "confirmed", null, $by, $proof, $trialId));
return $row; }))(R.cp($row))));
if ($row == null) return null;
(await Activity.log("settings", (((((R.same(R.at($proof, "kind"), WhatsAppBillingSelf.SEEN) ? "واتساب — اشتغل رقم المتجر بعد أن ظهرت بطاقته عند Meta، على حساب الرسائل " : $still != null ? "واتساب — شغّل التاجر رقمه بعد تأكيد بطاقته، على حساب الرسائل " : "واتساب — ثبتت الفوترة المباشرة للتاجر على حساب الرسائل ") + R.s(R.prop($row, "waba_id"))) + " (") + R.s((R.at($proof, "kind") ?? "—"))) + ")"), R.m(["business_id", R.prop($row, "business_id")], ["subject_type", "App\\Models\\WhatsAppBilling"], ["subject_id", R.prop($row, "id")])));
R.call($c, "unsetRelation", ["billings"]);
(await WhatsAppSender.soon(R.int(R.prop($row, "business_id"))));
return $row;
  }

  static async proven($c: any): Promise<any> {

return R.same(R.prop((await WhatsAppBillingLock.row($c)), "state"), WhatsAppBillingLock.PROVEN);
  }

  static async read($c: any, $force: any = false, $fresh: any = WhatsAppBillingLock.FRESH_MINUTES): Promise<any> {
let $row: any; $force = R.t($force); $fresh = R.int($fresh); 
if (!R.t(WhatsAppBillingLock.reviewable($c))) {
return null;
}
$row = (await WhatsAppBillingLock.open($c));
if ((((!R.t($force) && (R.prop($row, "checked_at") != null)) && R.t(R.call(R.prop($row, "checked_at"), "gt", [R.call(F.now(), "subMinutes", [$fresh])]))) && R.t(WhatsAppBillingLock.known($row)))) {
return $row;
}
return (await WhatsAppBillingLock.settle($row, $c, (await WhatsAppBillingLock.ask($c))));
  }

  static async readForProof($c: any): Promise<any> { return (await WhatsAppBillingLock.proofOf($c, (await WhatsAppBillingLock.ask($c)))); }
  /** أينقض ما قرأناه أن يُفتح؟ — على جوابٍ سُئل مرّةً واحدة */
  static async proofOf($c: any, $billing: any): Promise<any> {
return R.m(["billing", $billing], ["refuted", ((await WhatsAppBillingLock.refuted($c, $billing, R.l())) ?? ((!R.t(R.at(R.at($billing, "facts"), "abaad_known"))) ? WhatsAppBillingLock.ABAAD_UNKNOWN : (!R.t(R.at(R.at($billing, "facts"), "owner_known"))) ? WhatsAppBillingLock.OWNER_UNKNOWN : null))]);
  }

  static async refuted($c: any, $billing: any, $evidence: any): Promise<any> {
let $facts: any, $waba: any; 
$facts = R.at($billing, "facts");
$waba = R.s(R.prop($c, "waba_id"));
return ((R.same(R.at($billing, "state"), WhatsAppOwnApp.BILLING_ABAAD) || ((R.at($facts, "abaad_access") ?? null) === "owned") || F.in_array($waba, (await WhatsAppOwnApp.platformWabas()), true)) ? WhatsAppOwnApp.BILLED_TO_ABAAD : (((R.at($facts, "partner_owned") ?? false) === true)) ? WhatsAppOwnApp.PARTNER_OWNED : (R.t((await WhatsAppOwnApp.accountTaken($waba, R.int(R.prop($c, "business_id")))))) ? WhatsAppOwnApp.ACCOUNT_TAKEN : (((R.at($facts, "funding") ?? null) === "absent")) ? WhatsAppOwnApp.NO_PAYMENT_METHOD : (((R.at($facts, "token_sends") ?? null) === false) || ((R.at($facts, "phone_in_account") ?? null) === false)) ? WhatsAppOwnApp.ACCOUNT_UNBOUND : (((F.filled((R.at($evidence, "owner_id") ?? null)) && F.filled(R.at($billing, "owner_id"))) && !R.same(R.at($evidence, "owner_id"), R.at($billing, "owner_id")))) ? WhatsAppBillingLock.OWNER_CHANGED : (((F.filled((R.at($evidence, "funding_mark") ?? null)) && F.filled((R.at($facts, "funding_mark") ?? null))) && !R.same(R.at($evidence, "funding_mark"), R.at($facts, "funding_mark")))) ? WhatsAppOwnApp.FUNDING_CHANGED : null);
  }

  static async reopen($c: any, $by: any, $why: any): Promise<any> {
let $row: any; $why = R.s($why); 
$row = (await WhatsAppBillingLock.row($c));
if (((($row == null) || !R.t(WhatsAppBillingLock.reviewable($c))) || R.same(R.prop($row, "code"), WhatsAppBillingLock.REVOKED))) {
return false;
}
(await WhatsAppBillingLock.halt($row, WhatsAppBillingLock.REVOKED, $c, R.prop($by, "name"), R.m(["why", F.mb_substr(F.trim($why), 0, 200)])));
return true;
  }

  static async request($c: any, $by: any): Promise<any> {
let $row: any; 
if ((!R.t((await WhatsAppBillingLock.applies($c))) || !R.t(R.call($c, "isConnected", [])))) {
return R.m(["ok", false], ["message", F.__("اربط رقم متجرك أولًا ثم اطلب التحقق.")]);
}
$row = (await WhatsAppBillingLock.read($c, true));
if (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN)) {
return R.m(["ok", true], ["message", F.__("جهة الرسوم مثبتة — لا شيء مطلوب.")]);
}
if (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM)) {
return R.m(["ok", false], ["message", R.at(WhatsAppBillingLock.says(R.s(R.prop($row, "code"))), "text")]);
}
const $self = (await WhatsAppBillingSelf.finish($row, $c, $by)); // بيد: التاجرُ يُكمل وحده إن فُتح ذلك
if ($self != null) {
return $self;
}
// ضغطتان معًا، أو إثباتٌ من أبعاد أثناء سؤال Meta: ما صار يعمل لا يُعاد إلى الانتظار، وما أُوقف لا يُمحى وقفُه
const $asked = (await DB.transaction((async () => {
const $now = (await R.call(R.call(WhatsAppBilling.query().whereKey(R.prop($row, "id")), "lockForUpdate", []), "firstOrFail", []));
if (!F.in_array(R.prop($now, "state"), R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.PENDING, WhatsAppBillingLock.RECHECK), true)) return $now;
(await R.call($now, "update", [R.m(["state", WhatsAppBillingLock.PENDING], ["requested_at", F.now()], ["requested_by", F.mb_substr(R.s((R.prop($by, "name") ?? "—")), 0, 120)])]));
return null; })));
if ($asked != null) {
return R.same(R.prop($asked, "state"), WhatsAppBillingLock.PROVEN) ? R.m(["ok", true], ["message", F.__("رقمك يعمل — لا شيء مطلوب.")]) : R.m(["ok", false], ["message", R.at(WhatsAppBillingLock.says(R.s(R.prop($asked, "code"))), "text")]);
}
(await WhatsAppBillingLock.event($row, "requested", null, $by));
(await WhatsAppSender.soon(R.int(R.prop($c, "business_id"))));
return R.m(["ok", true], ["message", F.__("وصل طلب التحقق إلى فريق أبعاد. أرسل لهم صفحة «الفوترة والمدفوعات» من Meta تُظهر وسيلة دفعك على هذا الحساب، وأخفِ رقم البطاقة.")]);
  }

  static async retry($c: any, $by: any): Promise<any> {
let $row: any; 
if ((!R.t((await WhatsAppBillingLock.applies($c))) || !R.t(R.call($c, "isConnected", [])))) {
return R.m(["ok", false], ["message", F.__("اربط رقم متجرك أولًا.")]);
}
$row = (await WhatsAppBillingLock.read($c, true));
if ((!R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) || !R.same(R.prop($row, "code"), WhatsAppBillingLock.PAYMENT_REFUSED))) {
return (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) ? R.m(["ok", false], ["message", R.at(WhatsAppBillingLock.says(R.s(R.prop($row, "code"))), "text")]) : R.m(["ok", true], ["message", F.__("لا مشكلة دفع مسجّلة الآن.")]));
}
const $held = (await WhatsAppBillingSelf.held($row));
if ($held != null) {
(await R.call($row, "update", [R.m(["state", WhatsAppBillingLock.RECHECK], ["code", $held])]));
return R.m(["ok", false], ["message", R.at(WhatsAppBillingLock.says($held), "text")]);
}
(await R.call($row, "update", [R.m(["state", (!R.same(R.arr(R.prop($row, "evidence")), R.l()) ? WhatsAppBillingLock.PROVEN : ((R.prop($row, "requested_at") != null) ? WhatsAppBillingLock.PENDING : WhatsAppBillingLock.UNVERIFIED))], ["code", null], ["stopped_at", null])]));
(await WhatsAppBillingLock.event($row, "retried", WhatsAppBillingLock.PAYMENT_REFUSED, $by));
(await Activity.log("settings", "واتساب — أُعيدت المحاولة بعد إصلاح وسيلة الدفع", R.m(["business_id", R.prop($c, "business_id")], ["subject_type", "App\\Models\\WhatsAppBilling"], ["subject_id", R.prop($row, "id")])));
(await WhatsAppSender.soon(R.int(R.prop($c, "business_id"))));
return R.m(["ok", true], ["message", (((await WhatsAppBillingLock.stop($c)) == null) ? F.__("عاد الإرسال. إن ردّت Meta رسالة أخرى بسبب الدفع يتوقف من جديد.") : F.__("أُزيلت علامة مشكلة الدفع — وبقي إثبات جهة الرسوم قبل الإرسال."))]);
  }

  static reviewable($c: any): any {

return (((((($c != null) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && !R.t(WhatsAppOwnApp.is($c))) && F.filled(R.prop($c, "waba_id"))) && F.filled(R.prop($c, "access_token"))) && !R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE));
  }

  static async row($c: any): Promise<any> {

if (((($c == null) || F.blank(R.prop($c, "waba_id"))) || F.blank(R.prop($c, "business_id")))) {
return null;
}
return (R.t(R.call($c, "relationLoaded", ["billings"])) ? R.call((await R.prop($c, "billings")), "firstWhere", ["waba_id", R.s(R.prop($c, "waba_id"))]) : (await R.call(R.call(WhatsAppBilling.query().where("business_id", R.prop($c, "business_id")), "where", ["waba_id", R.s(R.prop($c, "waba_id"))]), "first", [])));
  }

  static says($code: any): any {
let _t1: any, _t2: any, $text: any, $who: any; $code = R.s($code); 
(_t1 = (_t2 = $code, (R.same(_t2, WhatsAppBillingFree.SPENT)) ? R.l(F.__("انتهت ردودك المجانية لهذا الشهر — أضف بطاقتك عند Meta لتكمل."), "merchant") : (R.same(_t2, WhatsAppBillingLock.UNPROVEN)) ? R.l(F.__("لم تثبت جهة رسوم واتساب بعد — أضف وسيلة دفعك في حسابك عند Meta من صفحة واتساب."), "merchant") : (R.same(_t2, WhatsAppBillingLock.REQUESTED)) ? R.l(F.__("وصل طلب التحقق من جهة الرسوم — يراجعه فريق أبعاد."), "abaad") : (R.same(_t2, WhatsAppBillingLock.NO_ACCOUNT)) ? R.l(F.__("لا معرّف حساب واتساب على هذا الربط — أعد الربط."), "merchant") : (R.same(_t2, WhatsAppBillingLock.LINK_LOST)) ? R.l(F.__("سحبت Meta تفويض واتساب أو نقصت صلاحياته — الإرسال متوقف، أعد الربط."), "merchant") : (R.same(_t2, WhatsAppBillingLock.TRIAL_SPENT)) ? R.l(F.__("انتهى عدد رسائل التجربة المسموح به."), "abaad") : (R.same(_t2, WhatsAppBillingTrials.NOT_A_TEST_NUMBER)) ? R.l(F.__("رقم ليس من أرقام الاختبار — رسائل متجر التجربة لا تخرج إلا إليها."), "abaad") : (R.same(_t2, WhatsAppBillingTrials.DEMO_SENDS_NOTHING)) ? R.l(F.__("المتجر التجريبي لا يرسل واتساب إلا أثناء تجربة مفتوحة على رقمه، ولأرقام اختبارها وحدها."), "abaad") : (R.same(_t2, WhatsAppBillingLock.PAYMENT_REFUSED)) ? R.l(F.__("ردّت Meta رسالة بسبب وسيلة الدفع — أصلحها في حسابك عند Meta ثم اضغط «أعد المحاولة»."), "merchant") : (R.same(_t2, WhatsAppBillingLock.OWNER_CHANGED)) ? R.l(F.__("تبدّل مالك حساب واتساب عند Meta بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppBillingLock.PARTNER_ADDED)) ? R.l(F.__("أُضيف شريك إلى حساب واتساب عند Meta بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppOwnApp.FUNDING_CHANGED)) ? R.l(F.__("تبدّلت وسيلة الدفع على حساب واتساب بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppBillingLock.REVOKED)) ? R.l(F.__("أعاد فريق أبعاد فتح التحقق من جهة الرسوم — الإرسال متوقف حتى يُراجع."), "abaad") : (R.same(_t2, WhatsAppBillingLock.COST_HIDDEN)) ? R.l(F.__("Meta لا تعرض كلفة هذا الحساب مع أنّ له رسائل محتسبة — وهذا ما تفعله مع حساب يدفع عنه شريك. لا يُعتمد حتى يتّضح."), "abaad") : (R.same(_t2, WhatsAppOwnApp.BILLED_TO_ABAAD)) ? R.l(F.__("حساب واتساب المربوط تملكه أبعاد لا المتجر — يربط التاجر حسابه هو."), "abaad") : (R.same(_t2, WhatsAppOwnApp.PARTNER_OWNED)) ? R.l(F.__("حساب واتساب المربوط يملكه شريك آخر لا المتجر — اربط حسابًا يملكه نشاطك في Meta."), "merchant") : (R.same(_t2, WhatsAppOwnApp.ACCOUNT_TAKEN)) ? R.l(F.__("حساب واتساب هذا مربوط بمتجر آخر في أبعاد — لكل متجر حسابه ووسيلة دفعه."), "merchant") : (R.same(_t2, WhatsAppOwnApp.NO_PAYMENT_METHOD)) ? R.l(F.__("لا وسيلة دفع على حساب واتساب — أضفها من مدير واتساب (WhatsApp Manager) ‹ Overview."), "merchant") : (R.same(_t2, WhatsAppOwnApp.ACCOUNT_UNBOUND)) ? R.l(F.__("الربط لم يعد يصل حساب واتساب هذا أو رقمه — أعد الربط."), "merchant") : (R.same(_t2, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) ? R.l(F.__("لا يُعرف بأمان على أي حساب واتساب تُحتسب الرسالة — أعد الربط بحساب واحد."), "abaad") : (R.same(_t2, WhatsAppBillingLock.OWNER_UNKNOWN)) ? R.l(F.__("لم نعرف بعد من يملك حساب واتساب — لا يُعتمد حتى يُقرأ."), "meta") : (R.same(_t2, WhatsAppBillingLock.ABAAD_UNKNOWN)) ? R.l(F.__("حساب أعمال أبعاد عند Meta غير معروف للنظام — يُضبط من فريق أبعاد."), "abaad") : R.l(F.__("جهة رسوم واتساب لم تثبت."), "abaad")), $text = R.at(_t1, 0), $who = R.at(_t1, 1), _t1);
return R.m(["text", $text], ["who", $who]);
  }

  /** ‎$free‎: ردٌّ على البداية المجانيّة — لا يُسأل عن القفل، ويُسأل عن الحساب */
  static async sendAccount($c: any, $free: any = false): Promise<any> {
let $stop: any, $reach: any; 
if (!R.t((await WhatsAppBillingLock.applies($c)))) {
return R.m(["account", null], ["problem", null]);
}
if (!$free && (($stop = (await WhatsAppBillingLock.stop($c))) != null)) {
return R.m(["account", null], ["problem", $stop]);
}
if (R.t(WhatsAppOwnApp.namesAccount())) {
return R.m(["account", R.s(R.prop($c, "waba_id"))], ["problem", null]);
}
$reach = (R.at(R.arr(R.prop((await WhatsAppBillingLock.row($c)), "facts")), "reach") ?? null);
return R.m(["account", null], ["problem", (($reach === 1) ? null : WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)]);
  }

  static async settle($row: any, $c: any, $billing: any): Promise<any> {

return (await DB.transaction((($row$0: any): any => (async () => { let $why: any; let $row: any = R.cp($row$0); $row = (await R.call(R.call(WhatsAppBilling.query().whereKey(R.prop($row, "id")), "lockForUpdate", []), "firstOrFail", []));
$why = (await WhatsAppBillingLock.refuted($c, $billing, R.arr(R.prop($row, "evidence"))));
(await R.call((await R.call($row, "fill", [R.m(["facts", R.add(R.at($billing, "facts"), F.array_intersect_key(R.arr(R.prop($row, "facts")), R.m(["estimate", 1], ["payment_seen", 1])))], ["owner_id", (R.at($billing, "owner_id") ?? R.prop($row, "owner_id"))], ["owner_name", ((R.at($billing, "owner_name") != null) ? F.mb_substr(R.s(R.at($billing, "owner_name")), 0, 150) : R.prop($row, "owner_name"))], ["checked_at", F.now()])])), "save", []));
if (($why != null)) {
(await WhatsAppBillingLock.halt($row, $why, $c));
} else if ((R.same(R.prop($row, "state"), WhatsAppBillingLock.PROBLEM) && R.t(WhatsAppBillingLock.lifted(R.s(R.prop($row, "code")), $billing)))) {
(await WhatsAppBillingLock.lift($row));
}
return $row; }))(R.cp($row))));
  }

  static stamp($at: any): any {

return (($at == null) ? null : R.call(R.call(Carbon.instance($at), "timezone", [R.s(F.config("app.timezone"))]), "format", ["Y-m-d H:i"]));
  }

  static async stateOf($c: any): Promise<any> {
let $row: any, _t1: any; 
if (((($c == null) || !R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) || R.same(R.prop($c, "status"), WhatsAppConnection.INACTIVE))) {
return null;
}
if (!R.t(WhatsAppOwnApp.is($c))) {
$row = (await WhatsAppBillingLock.row($c));
return (($row != null) ? R.s(R.prop($row, "state")) : (_t1 = R.prop($c, "billing_state"), (R.same(_t1, WhatsAppOwnApp.BILLING_CONFIRMED)) ? WhatsAppBillingLock.PROVEN : (R.same(_t1, WhatsAppOwnApp.BILLING_ABAAD)) ? WhatsAppBillingLock.PROBLEM : WhatsAppBillingLock.UNVERIFIED));
}
return ((R.same(R.prop($c, "billing_state"), WhatsAppOwnApp.BILLING_CONFIRMED)) ? ((R.at((await WhatsAppOwnApp.sendAccount($c)), "problem") == null) ? WhatsAppBillingLock.PROVEN : WhatsAppBillingLock.RECHECK) : (R.same(R.prop($c, "billing_state"), WhatsAppOwnApp.BILLING_ABAAD)) ? WhatsAppBillingLock.PROBLEM : ((R.same(R.prop($c, "last_error_code"), WhatsAppOwnApp.AWAITS_BILLING) && F.filled(R.prop($c, "last_error_message")))) ? WhatsAppBillingLock.RECHECK : WhatsAppBillingLock.PENDING);
  }

  static async staysExempt($existing: any, $waba: any, $phone: any): Promise<any> {
$waba = R.s($waba); $phone = R.s($phone); 
return ((((($existing != null) && !R.t(WhatsAppOwnApp.is($existing))) && R.t((await WhatsAppBillingLock.exempt($existing)))) && R.same(R.s(R.prop($existing, "phone_number_id")), $phone)) && (F.blank(R.prop($existing, "waba_id")) || R.same(R.s(R.prop($existing, "waba_id")), $waba)));
  }

  static async step($c: any): Promise<any> {
let $row: any, $s: any, _t1: any; 
$row = (await WhatsAppBillingLock.read($c, true));
$s = (($state: any, $code: any): any => { $state = R.s($state); if ($code != null) $code = R.s($code); return R.m(["state", $state], ["code", $code], ["params", R.l()]) });
return ((($row == null)) ? $s("fail", WhatsAppBillingLock.NO_ACCOUNT) : (F.in_array(R.prop($row, "state"), R.l(WhatsAppBillingLock.PROBLEM, WhatsAppBillingLock.RECHECK), true)) ? $s("fail", R.s((R.t(_t1 = R.prop($row, "code")) ? _t1 : WhatsAppBillingLock.UNPROVEN))) : (!R.t((R.at(R.arr(R.prop($row, "facts")), "abaad_known") ?? false))) ? $s("unknown", WhatsAppBillingLock.ABAAD_UNKNOWN) : (!R.t((R.at(R.arr(R.prop($row, "facts")), "owner_known") ?? false))) ? $s("unknown", WhatsAppBillingLock.OWNER_UNKNOWN) : (R.t((await WhatsAppBillingLock.mayAdopt($c)))) ? $s("ok", null) : (R.same(R.prop($row, "state"), WhatsAppBillingLock.PENDING)) ? $s("wait", WhatsAppBillingLock.REQUESTED) : $s("wait", WhatsAppBillingLock.UNPROVEN));
  }

  static async stop($c: any): Promise<any> {
let $row: any, _t1: any, $trial: any; 
if (!R.t((await WhatsAppBillingLock.applies($c)))) {
return null;
}
if (F.blank(R.prop($c, "waba_id"))) {
return WhatsAppBillingLock.NO_ACCOUNT;
}
if (F.in_array(R.prop($c, "link_problem"), WhatsAppBillingLock.LINK_BROKEN, true)) {
return WhatsAppBillingLock.LINK_LOST;
}
$row = (await WhatsAppBillingLock.row($c));
if (R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN)) {
return null;
}
if (F.in_array(R.prop($row, "state"), R.l(WhatsAppBillingLock.PROBLEM, WhatsAppBillingLock.RECHECK), true)) {
return R.s((R.t(_t1 = R.prop($row, "code")) ? _t1 : WhatsAppBillingLock.UNPROVEN));
}
if ((($trial = (await WhatsAppBillingTrials.of($c))) != null)) {
return ((R.cmp(R.prop($trial, "messages_used"), R.prop($trial, "message_limit")) < 0) ? null : WhatsAppBillingLock.TRIAL_SPENT);
}
return (R.same(R.prop($row, "state"), WhatsAppBillingLock.PENDING) ? WhatsAppBillingLock.REQUESTED : WhatsAppBillingLock.UNPROVEN);
  }
}
R.register(WhatsAppBillingLock)
