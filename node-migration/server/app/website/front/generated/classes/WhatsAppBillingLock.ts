// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppLinkCheck } from './WhatsAppLinkCheck.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppBilling } from './WhatsAppBilling.js'
import { R, F, Schema, Carbon } from '../../runtime/index.js'

export class WhatsAppBillingLock {
  static fqcn = "App\\Support\\WhatsAppBillingLock"
  static get PROVEN(): any { return R.once(this, 'PROVEN', () => "proven") }
  static get UNPROVEN(): any { return R.once(this, 'UNPROVEN', () => WhatsAppOwnApp.AWAITS_BILLING) }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "billing_requested") }
  static get NO_ACCOUNT(): any { return R.once(this, 'NO_ACCOUNT', () => "billing_no_account") }
  static get LINK_LOST(): any { return R.once(this, 'LINK_LOST', () => "billing_link_lost") }
  static get TRIAL_SPENT(): any { return R.once(this, 'TRIAL_SPENT', () => "billing_trial_spent") }
  static get PAYMENT_REFUSED(): any { return R.once(this, 'PAYMENT_REFUSED', () => "billing_payment_refused") }
  static get OWNER_CHANGED(): any { return R.once(this, 'OWNER_CHANGED', () => "billing_owner_changed") }
  static get PARTNER_ADDED(): any { return R.once(this, 'PARTNER_ADDED', () => "billing_partner_added") }
  static get REVOKED(): any { return R.once(this, 'REVOKED', () => "billing_revoked") }
  static get COST_HIDDEN(): any { return R.once(this, 'COST_HIDDEN', () => "billing_cost_hidden") }
  static get OWNER_UNKNOWN(): any { return R.once(this, 'OWNER_UNKNOWN', () => "owner_unknown") }
  static get ABAAD_UNKNOWN(): any { return R.once(this, 'ABAAD_UNKNOWN', () => "abaad_account_unknown") }
  static get LINK_BROKEN(): any { return R.once(this, 'LINK_BROKEN', () => R.l(WhatsAppLinkCheck.INVALID_TOKEN, WhatsAppLinkCheck.WRONG_APP, WhatsAppLinkCheck.MISSING_SCOPES, WhatsAppLinkCheck.WABA_NOT_GRANTED)) }
  static get PROBLEM(): any { return R.once(this, 'PROBLEM', () => "problem") }
  static get RECHECK(): any { return R.once(this, 'RECHECK', () => "recheck") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }
  static get UNVERIFIED(): any { return R.once(this, 'UNVERIFIED', () => "unverified") }
  static get STOPS(): any { return R.once(this, 'STOPS', () => R.l(WhatsAppBillingLock.LINK_LOST, WhatsAppBillingLock.UNPROVEN, WhatsAppBillingLock.REQUESTED, WhatsAppBillingLock.NO_ACCOUNT, WhatsAppBillingLock.TRIAL_SPENT, WhatsAppBillingLock.PAYMENT_REFUSED, WhatsAppBillingLock.REVOKED, WhatsAppBillingLock.COST_HIDDEN, WhatsAppBillingLock.OWNER_CHANGED, WhatsAppBillingLock.PARTNER_ADDED, WhatsAppOwnApp.FUNDING_CHANGED, WhatsAppOwnApp.BILLED_TO_ABAAD, WhatsAppOwnApp.PARTNER_OWNED, WhatsAppOwnApp.ACCOUNT_TAKEN, WhatsAppOwnApp.NO_PAYMENT_METHOD, WhatsAppOwnApp.ACCOUNT_UNBOUND, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppBillingLock.UNVERIFIED, "لم يتم التحقق"], [WhatsAppBillingLock.PENDING, "بانتظار التحقق"], [WhatsAppBillingLock.PROVEN, "الفوترة المباشرة للتاجر مثبتة"], [WhatsAppBillingLock.PROBLEM, "مشكلة في الفوترة"], [WhatsAppBillingLock.RECHECK, "يلزم إعادة التحقق"])) }
  static get _columnReady(): any { return R.sget(this, 'columnReady', () => false) }
  static set _columnReady(v: any) { R.sset(this, 'columnReady', v) }

  static async applies($c: any): Promise<any> {

return (((($c != null) && R.same(R.prop($c, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) && !R.t(WhatsAppOwnApp.is($c))) && !R.t((await WhatsAppBillingLock.exempt($c))));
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

  static label($state: any): any {
$state = R.s($state); 
return F.__((R.at(WhatsAppBillingLock.LABELS, $state) ?? $state));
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
return R.m(["state", $state], ["label", WhatsAppBillingLock.label($state)], ["account", (F.filled(R.prop($c, "waba_id")) ? R.s(R.prop($c, "waba_id")) : null)], ["owner", R.prop($row, "owner_name")], ["text", (R.at($says, "text") ?? null)], ["who", (R.at($says, "who") ?? null)], ["trial", (!R.same(R.prop($row, "state"), WhatsAppBillingLock.PROVEN) && ((await WhatsAppBillingTrials.of($c)) != null))], ["may_request", (R.t(R.call($c, "isConnected", [])) && F.in_array($state, R.l(WhatsAppBillingLock.UNVERIFIED, WhatsAppBillingLock.RECHECK), true))], ["may_retry", ((R.t(R.call($c, "isConnected", [])) && R.same($state, WhatsAppBillingLock.PROBLEM)) && R.same(R.prop($row, "code"), WhatsAppBillingLock.PAYMENT_REFUSED))], ["requested_at", WhatsAppBillingLock.stamp(R.prop($row, "requested_at"))], ["proven_at", WhatsAppBillingLock.stamp(R.prop($row, "proven_at"))]);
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

  static owns($code: any): any {
$code = R.s($code); 
return F.in_array($code, WhatsAppBillingLock.STOPS, true);
  }

  static async proven($c: any): Promise<any> {

return R.same(R.prop((await WhatsAppBillingLock.row($c)), "state"), WhatsAppBillingLock.PROVEN);
  }

  static async row($c: any): Promise<any> {

if (((($c == null) || F.blank(R.prop($c, "waba_id"))) || F.blank(R.prop($c, "business_id")))) {
return null;
}
return (R.t(R.call($c, "relationLoaded", ["billings"])) ? R.call((await R.prop($c, "billings")), "firstWhere", ["waba_id", R.s(R.prop($c, "waba_id"))]) : (await R.call(R.call(WhatsAppBilling.query().where("business_id", R.prop($c, "business_id")), "where", ["waba_id", R.s(R.prop($c, "waba_id"))]), "first", [])));
  }

  static says($code: any): any {
let _t1: any, _t2: any, $text: any, $who: any; $code = R.s($code); 
(_t1 = (_t2 = $code, (R.same(_t2, WhatsAppBillingLock.UNPROVEN)) ? R.l(F.__("لم تثبت جهة رسوم واتساب بعد — أضف وسيلة دفعك في حسابك عند Meta ثم اطلب التحقق."), "merchant") : (R.same(_t2, WhatsAppBillingLock.REQUESTED)) ? R.l(F.__("وصل طلب التحقق من جهة الرسوم — يراجعه فريق أبعاد."), "abaad") : (R.same(_t2, WhatsAppBillingLock.NO_ACCOUNT)) ? R.l(F.__("لا معرّف حساب واتساب على هذا الربط — أعد الربط."), "merchant") : (R.same(_t2, WhatsAppBillingLock.LINK_LOST)) ? R.l(F.__("سحبت Meta تفويض واتساب أو نقصت صلاحياته — الإرسال متوقف، أعد الربط."), "merchant") : (R.same(_t2, WhatsAppBillingLock.TRIAL_SPENT)) ? R.l(F.__("انتهى عدد رسائل التجربة المسموح به."), "abaad") : (R.same(_t2, WhatsAppBillingTrials.NOT_A_TEST_NUMBER)) ? R.l(F.__("رقم ليس من أرقام الاختبار — رسائل متجر التجربة لا تخرج إلا إليها."), "abaad") : (R.same(_t2, WhatsAppBillingTrials.DEMO_SENDS_NOTHING)) ? R.l(F.__("المتجر التجريبي لا يرسل واتساب إلا أثناء تجربة مفتوحة على رقمه، ولأرقام اختبارها وحدها."), "abaad") : (R.same(_t2, WhatsAppBillingLock.PAYMENT_REFUSED)) ? R.l(F.__("ردّت Meta رسالة بسبب وسيلة الدفع — أصلحها في حسابك عند Meta ثم اضغط «أعد المحاولة»."), "merchant") : (R.same(_t2, WhatsAppBillingLock.OWNER_CHANGED)) ? R.l(F.__("تبدّل مالك حساب واتساب عند Meta بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppBillingLock.PARTNER_ADDED)) ? R.l(F.__("أُضيف شريك إلى حساب واتساب عند Meta بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppOwnApp.FUNDING_CHANGED)) ? R.l(F.__("تبدّلت وسيلة الدفع على حساب واتساب بعد التحقق — الإرسال متوقف حتى يُعاد التحقق."), "abaad") : (R.same(_t2, WhatsAppBillingLock.REVOKED)) ? R.l(F.__("أعاد فريق أبعاد فتح التحقق من جهة الرسوم — الإرسال متوقف حتى يُراجع."), "abaad") : (R.same(_t2, WhatsAppBillingLock.COST_HIDDEN)) ? R.l(F.__("Meta لا تعرض كلفة هذا الحساب مع أنّ له رسائل محتسبة — وهذا ما تفعله مع حساب يدفع عنه شريك. لا يُعتمد حتى يتّضح."), "abaad") : (R.same(_t2, WhatsAppOwnApp.BILLED_TO_ABAAD)) ? R.l(F.__("حساب واتساب المربوط تملكه أبعاد لا المتجر — يربط التاجر حسابه هو."), "abaad") : (R.same(_t2, WhatsAppOwnApp.PARTNER_OWNED)) ? R.l(F.__("حساب واتساب المربوط يملكه شريك آخر لا المتجر — اربط حسابًا يملكه نشاطك في Meta."), "merchant") : (R.same(_t2, WhatsAppOwnApp.ACCOUNT_TAKEN)) ? R.l(F.__("حساب واتساب هذا مربوط بمتجر آخر في أبعاد — لكل متجر حسابه ووسيلة دفعه."), "merchant") : (R.same(_t2, WhatsAppOwnApp.NO_PAYMENT_METHOD)) ? R.l(F.__("لا وسيلة دفع على حساب واتساب — أضفها من مدير واتساب (WhatsApp Manager) ‹ Overview."), "merchant") : (R.same(_t2, WhatsAppOwnApp.ACCOUNT_UNBOUND)) ? R.l(F.__("الربط لم يعد يصل حساب واتساب هذا أو رقمه — أعد الربط."), "merchant") : (R.same(_t2, WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)) ? R.l(F.__("لا يُعرف بأمان على أي حساب واتساب تُحتسب الرسالة — أعد الربط بحساب واحد."), "abaad") : (R.same(_t2, WhatsAppBillingLock.OWNER_UNKNOWN)) ? R.l(F.__("لم نعرف بعد من يملك حساب واتساب — لا يُعتمد حتى يُقرأ."), "meta") : (R.same(_t2, WhatsAppBillingLock.ABAAD_UNKNOWN)) ? R.l(F.__("حساب أعمال أبعاد عند Meta غير معروف للنظام — يُضبط من فريق أبعاد."), "abaad") : R.l(F.__("جهة رسوم واتساب لم تثبت."), "abaad")), $text = R.at(_t1, 0), $who = R.at(_t1, 1), _t1);
return R.m(["text", $text], ["who", $who]);
  }

  static async sendAccount($c: any): Promise<any> {
let $stop: any, $reach: any; 
if (!R.t((await WhatsAppBillingLock.applies($c)))) {
return R.m(["account", null], ["problem", null]);
}
if ((($stop = (await WhatsAppBillingLock.stop($c))) != null)) {
return R.m(["account", null], ["problem", $stop]);
}
if (R.t(WhatsAppOwnApp.namesAccount())) {
return R.m(["account", R.s(R.prop($c, "waba_id"))], ["problem", null]);
}
$reach = (R.at(R.arr(R.prop((await WhatsAppBillingLock.row($c)), "facts")), "reach") ?? null);
return R.m(["account", null], ["problem", (($reach === 1) ? null : WhatsAppOwnApp.AMBIGUOUS_ACCOUNT)]);
  }

  static stamp($at: any): any {

return (($at == null) ? null : R.call(R.call(Carbon.instance($at), "timezone", [R.s(F.config("app.timezone"))]), "format", ["Y-m-d H:i"]));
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
