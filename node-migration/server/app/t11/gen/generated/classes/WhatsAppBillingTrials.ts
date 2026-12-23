// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { WhatsAppBillingTrial } from './WhatsAppBillingTrial.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppBillingTrials {
  static fqcn = "App\\Support\\WhatsAppBillingTrials"
  static get NOT_A_TEST_NUMBER(): any { return R.once(this, 'NOT_A_TEST_NUMBER', () => "billing_trial_other_number") }
  static get DEMO_SENDS_NOTHING(): any { return R.once(this, 'DEMO_SENDS_NOTHING', () => "demo_shop_sends_nothing") }
  static get RECIPIENT_CODES(): any { return R.once(this, 'RECIPIENT_CODES', () => R.l(WhatsAppBillingTrials.NOT_A_TEST_NUMBER, WhatsAppBillingTrials.DEMO_SENDS_NOTHING)) }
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
}
R.register(WhatsAppBillingTrials)
