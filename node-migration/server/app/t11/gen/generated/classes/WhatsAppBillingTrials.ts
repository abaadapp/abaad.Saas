// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { WhatsAppBillingTrial } from './WhatsAppBillingTrial.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessagePrice } from './WhatsAppMessagePrice.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class WhatsAppBillingTrials {
  static fqcn = "App\\Support\\WhatsAppBillingTrials"
  static get NOT_A_TEST_NUMBER(): any { return R.once(this, 'NOT_A_TEST_NUMBER', () => "billing_trial_other_number") }
  static get DEMO_SENDS_NOTHING(): any { return R.once(this, 'DEMO_SENDS_NOTHING', () => "demo_shop_sends_nothing") }
  static get RECIPIENT_CODES(): any { return R.once(this, 'RECIPIENT_CODES', () => R.l(WhatsAppBillingTrials.NOT_A_TEST_NUMBER, WhatsAppBillingTrials.DEMO_SENDS_NOTHING)) }
  static get PROOF_KINDS(): any { return R.once(this, 'PROOF_KINDS', () => R.m(["meta_invoice", "فاتورة أو إيصال من Meta على حساب التاجر يشمل الرسالة"], ["billing_charge", "رسمٌ ظهر في «الفوترة والمدفوعات» على حساب التاجر"])) }
  static get PROOF_DAYS(): any { return R.once(this, 'PROOF_DAYS', () => 120) }
  static get DEFAULT_MESSAGES(): any { return R.once(this, 'DEFAULT_MESSAGES', () => 15) }
  static get DEFAULT_HOURS(): any { return R.once(this, 'DEFAULT_HOURS', () => 72) }
  static get MAX_MESSAGES(): any { return R.once(this, 'MAX_MESSAGES', () => 50) }
  static get MAX_HOURS(): any { return R.once(this, 'MAX_HOURS', () => 168) }
  static get MAX_PHONES(): any { return R.once(this, 'MAX_PHONES', () => 5) }
  static get DECISION_KEY(): any { return R.once(this, 'DECISION_KEY', () => "whatsapp_billing_launch_decision") }

  static async decision(): Promise<any> {
let $raw: any, $d: any; 
$raw = (await R.call(R.call(Setting.query().where("business_id", null), "where", ["key", WhatsAppBillingTrials.DECISION_KEY]), "value", ["value"]));
$d = (F.is_string($raw) ? F.json_decode($raw, true) : null);
return ((F.is_array($d) && F.filled((R.at($d, "why") ?? null))) ? R.m(["by", R.s((R.at($d, "by") ?? ""))], ["at", R.s((R.at($d, "at") ?? ""))], ["why", R.s(R.at($d, "why"))]) : null);
  }

  static async launched(): Promise<any> {
let $e: any; 
try {
return (R.t((await R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.PASSED), "whereNull", ["revoked_at"]), "exists", []))) || ((await WhatsAppBillingTrials.decision()) != null));
} catch (err: any) {
{
$e = err;
F.report($e);
return false;
}
}
  }

  static async matching($businessId: any, $waba: any, $phone: any): Promise<any> {
$businessId = R.int($businessId); $waba = R.s($waba); $phone = R.s($phone); 
return (await R.call(R.call(R.call(R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.OPEN), "where", ["expires_at", ">", F.now()]), "where", ["business_id", $businessId]), "where", ["waba_id", $waba]), "where", ["phone_number_id", $phone]), "first", []));
  }

  static messages($trial: any): any {

return R.call(R.call(R.call(R.call(WhatsAppMessagePrice.query().where("business_id", R.prop($trial, "business_id")), "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "where", ["waba_id", R.prop($trial, "waba_id")]), "where", ["phone_number_id", R.prop($trial, "phone_number_id")]), "where", ["created_at", ">=", R.prop($trial, "opened_at")]);
  }

  static async of($c: any): Promise<any> {

return (((F.blank(R.prop($c, "waba_id")) || F.blank(R.prop($c, "phone_number_id"))) || F.blank(R.prop($c, "business_id"))) ? null : (await WhatsAppBillingTrials.matching(R.int(R.prop($c, "business_id")), R.s(R.prop($c, "waba_id")), R.s(R.prop($c, "phone_number_id")))));
  }

  static async recipient($c: any, $to: any): Promise<any> {
let $trial: any, $phone: any, $demo: any; $to = R.s($to); 
$trial = (await WhatsAppBillingTrials.of($c));
if (($trial != null)) {
$phone = WhatsAppPhone.normalize($to);
return ((($phone != null) && F.in_array($phone, (R.prop($trial, "allowed_phones") ?? R.l()), true)) ? null : WhatsAppBillingTrials.NOT_A_TEST_NUMBER);
}
$demo = (!F.blank(R.prop($c, "business_id")) && R.t((await R.call(R.call(DB.table("businesses"), "where", ["id", R.prop($c, "business_id")]), "value", ["is_demo"]))));
return (R.t($demo) ? WhatsAppBillingTrials.DEMO_SENDS_NOTHING : null);
  }

  static async spend($c: any): Promise<any> {
let $proven: any, $counted: any; 
if (!R.t((await WhatsAppBillingLock.applies($c)))) {
return null;
}
$proven = (await WhatsAppBillingLock.proven($c));
$counted = (await R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.OPEN), "where", ["expires_at", ">", F.now()]), "where", ["business_id", R.prop($c, "business_id")]), "where", ["waba_id", R.s(R.prop($c, "waba_id"))]), "where", ["phone_number_id", R.s(R.prop($c, "phone_number_id"))]), "whereColumn", ["messages_used", "<", "message_limit"]), "update", [R.m(["messages_used", DB.raw("messages_used + 1")], ["updated_at", F.now()])]));
return ((R.t($proven) || ($counted === 1)) ? null : WhatsAppBillingLock.TRIAL_SPENT);
  }

  static async state(): Promise<any> {
let $trial: any, $passed: any, $open: any, $d: any; 
$trial = (await R.call(R.call(WhatsAppBillingTrial.query().with("business:id,name"), "orderByDesc", ["id"]), "first", []));
$passed = (await R.call(R.call(R.call(R.call(WhatsAppBillingTrial.query().with("business:id,name"), "where", ["state", WhatsAppBillingTrial.PASSED]), "whereNull", ["revoked_at"]), "orderByDesc", ["id"]), "first", []));
$open = ((($trial != null) && R.same(R.prop($trial, "state"), WhatsAppBillingTrial.OPEN)) && R.t(R.call(R.prop($trial, "expires_at"), "isFuture", [])));
return R.m(["launched", (($passed != null) || ((await WhatsAppBillingTrials.decision()) != null))], ["decision", ((($d = (await WhatsAppBillingTrials.decision())) == null) ? null : R.m(["by", R.at($d, "by")], ["at", WhatsAppBillingLock.stamp(Carbon.parse(R.at($d, "at")))], ["why", R.at($d, "why")]))], ["passed", (($passed == null) ? null : R.m(["business", R.s(R.prop((await R.prop($passed, "business")), "name"))], ["at", WhatsAppBillingLock.stamp(R.prop($passed, "passed_at"))], ["by", (R.at(R.prop($passed, "proof"), "by") ?? null)], ["kind", F.__((R.at(WhatsAppBillingTrials.PROOF_KINDS, (R.at(R.prop($passed, "proof"), "kind") ?? "")) ?? "—"))], ["reference", (R.at(R.prop($passed, "proof"), "reference") ?? null)], ["amount", ((R.at(R.prop($passed, "proof"), "amount") != null) ? F.trim(((R.s(R.at(R.prop($passed, "proof"), "amount")) + " ") + R.s((R.at(R.prop($passed, "proof"), "currency") ?? "")))) : null)]))], ["trial", ((($trial == null) || R.same(R.prop($trial, "state"), WhatsAppBillingTrial.PASSED)) ? null : R.m(["id", R.int(R.prop($trial, "id"))], ["business_id", R.int(R.prop($trial, "business_id"))], ["business", R.s(R.prop((await R.prop($trial, "business")), "name"))], ["waba_id", R.prop($trial, "waba_id")], ["open", $open], ["used", R.prop($trial, "messages_used")], ["limit", R.prop($trial, "message_limit")], ["until", WhatsAppBillingLock.stamp(R.prop($trial, "expires_at"))], ["opened_by", R.prop($trial, "opened_by_name")], ["phones", F.array_values((R.prop($trial, "allowed_phones") ?? R.l()))], ["may_pass", !R.t(R.call(R.call(R.call(R.prop($trial, "opened_at"), "copy", []), "addDays", [WhatsAppBillingTrials.PROOF_DAYS]), "isPast", []))], ["messages", R.call((await R.call((await R.call(R.call(R.call(WhatsAppBillingTrials.messages($trial), "orderByDesc", ["id"]), "limit", [30]), "get", [])), "map", [(async ($m: any) => (await WhatsAppPrices.line($m)))])), "all", [])]))], ["kinds", R.call(R.call(R.call(F.collect(WhatsAppBillingTrials.PROOF_KINDS), "map", [(($label: any, $key: any): any => { $label = R.s($label); $key = R.s($key); return R.m(["key", $key], ["label", F.__($label)]) })]), "values", []), "all", [])], ["defaults", R.m(["messages", WhatsAppBillingTrials.DEFAULT_MESSAGES], ["hours", WhatsAppBillingTrials.DEFAULT_HOURS], ["max_messages", WhatsAppBillingTrials.MAX_MESSAGES], ["max_hours", WhatsAppBillingTrials.MAX_HOURS], ["max_phones", WhatsAppBillingTrials.MAX_PHONES])]);
  }
}
R.register(WhatsAppBillingTrials)
