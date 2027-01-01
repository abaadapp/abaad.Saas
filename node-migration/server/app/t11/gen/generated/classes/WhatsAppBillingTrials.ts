// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingSelf): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppBillingTrial } from './WhatsAppBillingTrial.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppBillingSelf } from './WhatsAppBillingSelf.js'
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessagePrice } from './WhatsAppMessagePrice.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { Contention } from './Contention.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppBilling } from './WhatsAppBilling.js'
import { R, F, DB, Carbon } from '../../runtime/index.js'

export class WhatsAppBillingTrials {
  static fqcn = "App\\Support\\WhatsAppBillingTrials"
  static get MAX_MESSAGES(): any { return R.once(this, 'MAX_MESSAGES', () => 50) }
  static get MAX_HOURS(): any { return R.once(this, 'MAX_HOURS', () => 168) }
  static get PROOF_KINDS(): any { return R.once(this, 'PROOF_KINDS', () => R.m(["meta_invoice", "فاتورة أو إيصال من Meta على حساب التاجر يشمل الرسالة"], ["billing_charge", "رسمٌ ظهر في «الفوترة والمدفوعات» على حساب التاجر"])) }
  static get NOT_A_TEST_NUMBER(): any { return R.once(this, 'NOT_A_TEST_NUMBER', () => "billing_trial_other_number") }
  static get DEMO_SENDS_NOTHING(): any { return R.once(this, 'DEMO_SENDS_NOTHING', () => "demo_shop_sends_nothing") }
  static get DECISION_KEY(): any { return R.once(this, 'DECISION_KEY', () => "whatsapp_billing_launch_decision") }
  static get MAX_PHONES(): any { return R.once(this, 'MAX_PHONES', () => 5) }
  static get PROOF_DAYS(): any { return R.once(this, 'PROOF_DAYS', () => 120) }
  static get RECIPIENT_CODES(): any { return R.once(this, 'RECIPIENT_CODES', () => R.l(WhatsAppBillingTrials.NOT_A_TEST_NUMBER, WhatsAppBillingTrials.DEMO_SENDS_NOTHING)) }
  static get DEFAULT_MESSAGES(): any { return R.once(this, 'DEFAULT_MESSAGES', () => 15) }
  static get DEFAULT_HOURS(): any { return R.once(this, 'DEFAULT_HOURS', () => 72) }

  static chargeable($trial: any): any {

return R.call(R.call(WhatsAppBillingTrials.messages($trial), "whereNotNull", ["delivered_at"]), "where", [(($q: any): any => R.call(R.call($q, "where", ["pricing_type", WhatsAppPrices.REGULAR]), "orWhere", [(($q: any): any => R.call(R.call($q, "whereNull", ["pricing_type"]), "where", ["billable", true]))]))]);
  }

  static async close($trial: any, $by: any): Promise<any> {
let $done: any; 
$done = (await R.call(R.call(WhatsAppBillingTrial.query().whereKey(R.prop($trial, "id")), "where", ["state", WhatsAppBillingTrial.OPEN]), "update", [R.m(["state", WhatsAppBillingTrial.CLOSED], ["open_slot", null], ["closed_at", F.now()], ["closed_why", "by_platform"], ["updated_at", F.now()])]));
if (($done === 1)) {
(await WhatsAppBillingLock.event((await WhatsAppBillingTrials.row($trial)), "trial_closed", null, $by, undefined, R.prop($trial, "id")));
(await Activity.log("settings", "واتساب — أُغلقت تجربة الفوترة", R.m(["business_id", R.prop($trial, "business_id")], ["subject_type", "App\\Models\\WhatsAppBillingTrial"], ["subject_id", R.prop($trial, "id")])));
}
return ($done === 1);
  }

  static async decision(): Promise<any> {
let $raw: any, $d: any; 
$raw = (await R.call(R.call(Setting.query().where("business_id", null), "where", ["key", WhatsAppBillingTrials.DECISION_KEY]), "value", ["value"]));
$d = (F.is_string($raw) ? F.json_decode($raw, true) : null);
return ((F.is_array($d) && F.filled((R.at($d, "why") ?? null))) ? R.m(["by", R.s((R.at($d, "by") ?? ""))], ["at", R.s((R.at($d, "at") ?? ""))], ["why", R.s(R.at($d, "why"))]) : null);
  }

  static async launchByDecision($by: any, $why: any): Promise<any> {
$why = R.s($why); 
return (await DB.transaction((($why$0: any): any => (async () => { let $why: any = R.cp($why$0); if (R.t((await WhatsAppBillingTrials.launched()))) {
return false;
}
$why = F.mb_substr(F.trim($why), 0, 200);
(await Setting.query().updateOrCreate(R.m(["business_id", null], ["key", WhatsAppBillingTrials.DECISION_KEY]), R.m(["value", F.json_encode(R.m(["by", F.mb_substr(R.s(R.prop($by, "name")), 0, 120)], ["at", R.call(F.now(), "toIso8601String", [])], ["why", $why]), 256)])));
(await WhatsAppBillingLock.event(null, "launched_by_decision", null, $by, R.m(["why", $why])));
(await Activity.log("settings", ("واتساب — أُطلق نقل التجّار الجدد إلى تطبيق أبعاد بقرار مدير المنصّة (بلا تجربة): " + R.s($why))));
return true; }))(R.cp($why))));
  }

  static async launched(): Promise<any> {
let $e: any; 
try {
return (R.t((await R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.PASSED), "whereNull", ["revoked_at"]), "exists", []))) || ((await WhatsAppBillingTrials.decision()) != null));
} catch (err: any) {
R.fatal(err);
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

  static no($field: any, $message: any): any {
$field = R.s($field); $message = R.s($message); 
return R.m(["ok", false], ["field", $field], ["message", $message]);
  }

  static async of($c: any): Promise<any> {

return (((F.blank(R.prop($c, "waba_id")) || F.blank(R.prop($c, "phone_number_id"))) || F.blank(R.prop($c, "business_id"))) ? null : (await WhatsAppBillingTrials.matching(R.int(R.prop($c, "business_id")), R.s(R.prop($c, "waba_id")), R.s(R.prop($c, "phone_number_id")))));
  }

  static async open($business: any, $by: any, $limit: any, $hours: any, $phones: any): Promise<any> {
let $c: any, $read: any, $row: any, _t1: any, $trial: any; $limit = R.int($limit); $hours = R.int($hours); 
$phones = F.array_values(F.array_unique(F.array_filter(F.array_map((($p: any): any => WhatsAppPhone.normalize(R.s($p))), $phones))));
if ((R.same($phones, R.l()) || (R.cmp(F.count($phones), WhatsAppBillingTrials.MAX_PHONES) > 0))) {
return WhatsAppBillingTrials.no("phones", F.__("اكتب رقم اختبار واحدًا على الأقل — لا تخرج رسالة التجربة إلا إليه."));
}
if (R.t((await WhatsAppBillingTrials.launched()))) {
return WhatsAppBillingTrials.no("trial", F.__("نجحت التجربة من قبل — لا حاجة إلى أخرى."));
}
if (!F.in_array(R.int(R.prop($business, "id")), (await WhatsAppMerchantLink.pilot()), true)) {
return WhatsAppBillingTrials.no("business_id", F.__("اكتب المتجر في «متاجر التجربة» أولًا."));
}
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($business, "id"))));
if (R.t(WhatsAppOwnApp.holds($c))) {
return WhatsAppBillingTrials.no("business_id", F.__("هذا المتجر على تطبيقه الخاص — لا تُفتح عليه تجربة."));
}
if (((!R.t((await WhatsAppBillingLock.applies($c))) || !R.t(R.call($c, "isConnected", []))) || F.blank(R.prop($c, "waba_id")))) {
return WhatsAppBillingTrials.no("business_id", F.__("اربط رقم المتجر الاختباري عبر تطبيق أبعاد أولًا، ثم افتح التجربة."));
}
$read = (await WhatsAppBillingLock.readForProof($c));
if ((R.at($read, "refuted") != null)) {
(await WhatsAppBillingLock.read($c, true));
return WhatsAppBillingTrials.no("business_id", R.at(WhatsAppBillingLock.says(R.at($read, "refuted")), "text"));
}
$row = (await WhatsAppBillingLock.read($c, true));
if (F.in_array(R.prop($row, "state"), R.l(WhatsAppBillingLock.PROBLEM, WhatsAppBillingLock.RECHECK), true)) {
return WhatsAppBillingTrials.no("business_id", R.at(WhatsAppBillingLock.says(R.s((R.t(_t1 = R.prop($row, "code")) ? _t1 : WhatsAppBillingLock.UNPROVEN))), "text"));
}
$trial = (await DB.transaction((async () => { (await R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.OPEN), "where", ["expires_at", "<=", F.now()]), "update", [R.m(["state", WhatsAppBillingTrial.CLOSED], ["open_slot", null], ["closed_at", F.now()], ["closed_why", "expired"], ["updated_at", F.now()])]));
return (await Contention.attempt((async () => (await WhatsAppBillingTrial.query().create(R.m(["business_id", R.prop($business, "id")], ["waba_id", R.s(R.prop($c, "waba_id"))], ["phone_number_id", R.s(R.prop($c, "phone_number_id"))], ["state", WhatsAppBillingTrial.OPEN], ["open_slot", 1], ["message_limit", F.max(1, F.min(WhatsAppBillingTrials.MAX_MESSAGES, $limit))], ["messages_used", 0], ["opened_at", F.now()], ["expires_at", R.call(F.now(), "addHours", [F.max(1, F.min(WhatsAppBillingTrials.MAX_HOURS, $hours))])], ["opened_by", R.prop($by, "id")], ["opened_by_name", F.mb_substr(R.s(R.prop($by, "name")), 0, 120)], ["allowed_phones", $phones])))))); })));
if (($trial == null)) {
return WhatsAppBillingTrials.no("trial", F.__("تجربة أخرى مفتوحة الآن — أغلقها أولًا."));
}
(await WhatsAppBillingLock.event($row, "trial_opened", null, $by, R.m(["limit", R.prop($trial, "message_limit")], ["until", R.call(R.prop($trial, "expires_at"), "toIso8601String", [])], ["numbers", F.count($phones)]), R.prop($trial, "id")));
(await Activity.log("settings", (((((("واتساب — فُتحت تجربة الفوترة لمتجر «" + R.s(R.prop($business, "name"))) + "»: ") + R.s(R.prop($trial, "message_limit"))) + " رسالة على الأكثر، إلى ") + R.s(F.count($phones))) + " من أرقام الاختبار وحدها"), R.m(["business_id", R.prop($business, "id")], ["subject_type", "App\\Models\\WhatsAppBillingTrial"], ["subject_id", R.prop($trial, "id")])));
(await WhatsAppSender.soon(R.int(R.prop($business, "id"))));
return R.m(["ok", true], ["field", ""], ["message", F.__("فُتحت التجربة. رسائل هذا المتجر وحده تخرج من رقمه حتى حدّها أو موعدها.")]);
  }

  static async pass($trial: any, $by: any, $data: any): Promise<any> {
let $field: any, $seen: any, $message: any, $c: any, $read: any, $proof: any, $passed: any, $row: any; 
if (R.same(R.prop($trial, "state"), WhatsAppBillingTrial.PASSED)) {
return WhatsAppBillingTrials.no("trial", F.__("سُجّل نجاح هذه التجربة من قبل."));
}
if (R.t(R.call(R.call(R.call(R.prop($trial, "opened_at"), "copy", []), "addDays", [WhatsAppBillingTrials.PROOF_DAYS]), "isPast", []))) {
return WhatsAppBillingTrials.no("trial", F.__("مضى على التجربة وقت طويل — افتح تجربة جديدة."));
}
if (!F.array_key_exists(R.at($data, "kind"), WhatsAppBillingTrials.PROOF_KINDS)) {
return WhatsAppBillingTrials.no("kind", F.__("اختر نوع الدليل."));
}
L1: for (const [, v1] of R.each(R.l("reference", "abaad_reference"))) {
$field = v1;
if (R.t(WhatsAppBillingLock.looksLikeCard(R.at($data, $field)))) {
return WhatsAppBillingTrials.no($field, F.__("لا يُكتب رقم بطاقة هنا — اكتب رقم الفاتورة أو تاريخ الصورة."));
}
}
$seen = R.s(F.preg_replace("/\\D/", "", R.at($data, "waba_id")));
if ((($seen === "") || !R.t(F.hash_equals(R.prop($trial, "waba_id"), $seen)))) {
return WhatsAppBillingTrials.no("waba_id", WhatsAppOwnApp.sayFor(WhatsAppOwnApp.EVIDENCE_OTHER_ACCOUNT, R.prop($trial, "waba_id"), $seen));
}
$message = (await R.call(R.call(WhatsAppBillingTrials.chargeable($trial), "whereKey", [R.at($data, "price_id")]), "first", []));
if (($message == null)) {
return WhatsAppBillingTrials.no("price_id", F.__("اختر رسالة خرجت في التجربة ووصلت، وقالت Meta إنها محتسبة."));
}
$c = (await WhatsAppConnections.forBusiness(R.int(R.prop($trial, "business_id"))));
if ((!R.t(WhatsAppBillingLock.reviewable($c)) || !R.same(R.s(R.prop($c, "waba_id")), R.prop($trial, "waba_id")))) {
return WhatsAppBillingTrials.no("trial", F.__("المتجر الاختباري لم يعد مربوطًا بالحساب نفسه — أعد ربطه ثم سجّل النتيجة."));
}
$read = (await WhatsAppBillingLock.readForProof($c));
if ((R.at($read, "refuted") != null)) {
return WhatsAppBillingTrials.no("trial", R.at(WhatsAppBillingLock.says(R.at($read, "refuted")), "text"));
}
$proof = F.array_filter(R.m(["kind", R.at($data, "kind")], ["reference", F.mb_substr(F.trim(R.at($data, "reference")), 0, 120)], ["abaad_reference", F.mb_substr(F.trim(R.at($data, "abaad_reference")), 0, 120)], ["amount", (F.filled((R.at($data, "amount") ?? null)) ? R.s(R.at($data, "amount")) : null)], ["currency", (F.filled((R.at($data, "currency") ?? null)) ? F.mb_strtoupper(R.s(R.at($data, "currency"))) : null)], ["wamid", R.prop($message, "wamid")], ["category", (await R.prop($message, "category"))], ["trial_id", R.prop($trial, "id")]), (($v: any): any => ($v != null)));
$passed = (await DB.transaction((async () => { let $fresh: any; $fresh = (await R.call(R.call(WhatsAppBillingTrial.query().whereKey(R.prop($trial, "id")), "lockForUpdate", []), "first", []));
if ((($fresh == null) || R.same(R.prop($fresh, "state"), WhatsAppBillingTrial.PASSED))) {
return false;
}
(await R.call($fresh, "update", [R.m(["state", WhatsAppBillingTrial.PASSED], ["open_slot", null], ["passed_at", F.now()], ["closed_at", (R.prop($fresh, "closed_at") ?? F.now())], ["closed_why", (R.prop($fresh, "closed_why") ?? "passed")], ["proof", R.add($proof, R.m(["by_id", R.prop($by, "id")], ["by", R.prop($by, "name")]))])]));
return true; })));
if (!R.t($passed)) {
return WhatsAppBillingTrials.no("trial", F.__("سُجّل نجاح هذه التجربة من قبل."));
}
$row = (await WhatsAppBillingLock.prove((await WhatsAppBillingLock.open($c)), $c, R.at($read, "billing"), $by, R.m(["kind", "meta_charge"], ["reference", R.at($proof, "reference")]), R.prop($trial, "id")));
(await WhatsAppBillingLock.event($row, "trial_passed", null, $by, $proof, R.prop($trial, "id")));
(await Activity.log("settings", "واتساب — نجحت تجربة الفوترة: ظهر الرسم على حساب التاجر لا على أبعاد", R.m(["business_id", R.prop($trial, "business_id")], ["subject_type", "App\\Models\\WhatsAppBillingTrial"], ["subject_id", R.prop($trial, "id")])));
return R.m(["ok", true], ["field", ""], ["message", F.__("سُجّل نجاح التجربة، وفُتح زرّ نقل التجّار الجدد. لم يُنقل أحد.")]);
  }

  static phones($raw: any): any {
let _t1: any, $lines: any, $phones: any, $line: any, $phone: any; $raw = R.s($raw); 
$lines = F.array_values(F.array_filter(F.array_map("trim", (R.t(_t1 = F.preg_split("/[\\r\\n,،;]+/u", $raw)) ? _t1 : R.l())), (($l: any): any => ($l !== ""))));
$phones = R.l();
L2: for (const [, v2] of R.each($lines)) {
$line = v2;
$phone = WhatsAppPhone.normalize($line);
if (($phone == null)) {
return R.m(["ok", false], ["phones", R.l()], ["message", F.__("رقم اختبار لا يصلح لواتساب: :phone", R.m(["phone", $line]))]);
}
$phones = R.put($phones, [$phone], R.cp($phone));
}
if (R.same($phones, R.l())) {
return R.m(["ok", false], ["phones", R.l()], ["message", F.__("اكتب رقم اختبار واحدًا على الأقل — لا تخرج رسالة التجربة إلا إليه.")]);
}
if ((R.cmp(F.count(R.cp($phones)), WhatsAppBillingTrials.MAX_PHONES) > 0)) {
return R.m(["ok", false], ["phones", R.l()], ["message", F.__("أرقام الاختبار :max على الأكثر.", R.m(["max", WhatsAppBillingTrials.MAX_PHONES]))]);
}
return R.m(["ok", true], ["phones", F.array_values(R.cp($phones))], ["message", ""]);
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

  static async relock($by: any, $why: any): Promise<any> {
let $done: any; $why = R.s($why); 
$done = R.cp((await R.call(R.call(WhatsAppBillingTrial.query().where("state", WhatsAppBillingTrial.PASSED), "whereNull", ["revoked_at"]), "update", [R.m(["revoked_at", F.now()], ["revoked_by_name", F.mb_substr(R.s(R.prop($by, "name")), 0, 120)], ["revoked_why", F.mb_substr(F.trim($why), 0, 200)], ["updated_at", F.now()])])));
$done = R.add($done, (await R.call(R.call(Setting.query().where("business_id", null), "where", ["key", WhatsAppBillingTrials.DECISION_KEY]), "delete", [])));
if ((R.cmp($done, 0) > 0)) {
(await WhatsAppBillingSelf.set(false)); // وما فُتح للتاجر يُغلق معه: لا يعود وحده مع التجربة التالية
(await WhatsAppBillingLock.event(null, "relocked", null, $by, R.m(["why", F.mb_substr(F.trim($why), 0, 200)])));
(await Activity.log("settings", ("واتساب — أُعيد قفل نقل التجّار الجدد إلى تطبيق أبعاد: " + F.mb_substr(F.trim($why), 0, 200))));
}
return (R.cmp($done, 0) > 0);
  }

  static async row($trial: any): Promise<any> {

return (await R.call(R.call(WhatsAppBilling.query().where("business_id", R.prop($trial, "business_id")), "where", ["waba_id", R.prop($trial, "waba_id")]), "first", []));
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
return R.m(["free_start", (await WhatsAppBillingFree.on())], ["self", (await WhatsAppBillingSelf.state())], ["launched", (($passed != null) || ((await WhatsAppBillingTrials.decision()) != null))], ["decision", ((($d = (await WhatsAppBillingTrials.decision())) == null) ? null : R.m(["by", R.at($d, "by")], ["at", WhatsAppBillingLock.stamp(Carbon.parse(R.at($d, "at")))], ["why", R.at($d, "why")]))], ["passed", (($passed == null) ? null : R.m(["business", R.s(R.prop((await R.prop($passed, "business")), "name"))], ["at", WhatsAppBillingLock.stamp(R.prop($passed, "passed_at"))], ["by", (R.at(R.prop($passed, "proof"), "by") ?? null)], ["kind", F.__((R.at(WhatsAppBillingTrials.PROOF_KINDS, (R.at(R.prop($passed, "proof"), "kind") ?? "")) ?? "—"))], ["reference", (R.at(R.prop($passed, "proof"), "reference") ?? null)], ["amount", ((R.at(R.prop($passed, "proof"), "amount") != null) ? F.trim(((R.s(R.at(R.prop($passed, "proof"), "amount")) + " ") + R.s((R.at(R.prop($passed, "proof"), "currency") ?? "")))) : null)]))], ["trial", ((($trial == null) || R.same(R.prop($trial, "state"), WhatsAppBillingTrial.PASSED)) ? null : R.m(["id", R.int(R.prop($trial, "id"))], ["business_id", R.int(R.prop($trial, "business_id"))], ["business", R.s(R.prop((await R.prop($trial, "business")), "name"))], ["waba_id", R.prop($trial, "waba_id")], ["open", $open], ["used", R.prop($trial, "messages_used")], ["limit", R.prop($trial, "message_limit")], ["until", WhatsAppBillingLock.stamp(R.prop($trial, "expires_at"))], ["opened_by", R.prop($trial, "opened_by_name")], ["phones", F.array_values((R.prop($trial, "allowed_phones") ?? R.l()))], ["may_pass", !R.t(R.call(R.call(R.call(R.prop($trial, "opened_at"), "copy", []), "addDays", [WhatsAppBillingTrials.PROOF_DAYS]), "isPast", []))], ["messages", R.call((await R.call((await R.call(R.call(R.call(WhatsAppBillingTrials.messages($trial), "orderByDesc", ["id"]), "limit", [30]), "get", [])), "map", [(async ($m: any) => (await WhatsAppPrices.line($m)))])), "all", [])]))], ["kinds", R.call(R.call(R.call(F.collect(WhatsAppBillingTrials.PROOF_KINDS), "map", [(($label: any, $key: any): any => { $label = R.s($label); $key = R.s($key); return R.m(["key", $key], ["label", F.__($label)]) })]), "values", []), "all", [])], ["defaults", R.m(["messages", WhatsAppBillingTrials.DEFAULT_MESSAGES], ["hours", WhatsAppBillingTrials.DEFAULT_HOURS], ["max_messages", WhatsAppBillingTrials.MAX_MESSAGES], ["max_hours", WhatsAppBillingTrials.MAX_HOURS], ["max_phones", WhatsAppBillingTrials.MAX_PHONES])]);
  }
}
R.register(WhatsAppBillingTrials)
