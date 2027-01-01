// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppPhoneLink): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { Setting } from './Setting.js'
import { WhatsAppEmbeddedSignup } from './WhatsAppEmbeddedSignup.js'
import { Activity } from './Activity.js'
import { Business } from './Business.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { ActivityLog } from './ActivityLog.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { WhatsAppPhoneLink } from './WhatsAppPhoneLink.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppMerchantLink {
  static fqcn = "App\\Support\\WhatsAppMerchantLink"
  static get CONFIG_ID_PATTERN(): any { return R.once(this, 'CONFIG_ID_PATTERN', () => "/^[0-9]{5,25}$/") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(WhatsAppMerchantLink.OWN_APP, WhatsAppMerchantLink.ABAAD_APP)) }
  static get OWN_APP(): any { return R.once(this, 'OWN_APP', () => "own_app") }
  static get ABAAD_APP(): any { return R.once(this, 'ABAAD_APP', () => "abaad_app") }
  static get COEXISTENCE_KEY(): any { return R.once(this, 'COEXISTENCE_KEY', () => "whatsapp_coexistence") }
  static get CONFIG_KEY(): any { return R.once(this, 'CONFIG_KEY', () => "whatsapp_es_config_id") }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m([WhatsAppMerchantLink.OWN_APP, "تطبيق التاجر على Meta"], [WhatsAppMerchantLink.ABAAD_APP, "تطبيق أبعاد (بضغطة)"])) }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "whatsapp_merchant_link_pilot") }
  static get KEY(): any { return R.once(this, 'KEY', () => "whatsapp_merchant_link") }
  static get MODE_CHANGED(): any { return R.once(this, 'MODE_CHANGED', () => "غيّر طريقة ربط واتساب للتجّار") }
  static get COEXISTENCE_OPENED(): any { return R.once(this, 'COEXISTENCE_OPENED', () => "فتح للتجّار خيار البقاء في تطبيق واتساب للأعمال") }
  static get COEXISTENCE_CLOSED(): any { return R.once(this, 'COEXISTENCE_CLOSED', () => "أقفل على التجّار خيار البقاء في تطبيق واتساب للأعمال") }
  static get CONFIG_CHANGED(): any { return R.once(this, 'CONFIG_CHANGED', () => "غيّر رقم إعداد الربط المدمج") }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 20) }
  static get PILOT_CHANGED(): any { return R.once(this, 'PILOT_CHANGED', () => "غيّر متاجر تجربة الربط عبر تطبيق أبعاد") }

  static async billingState(): Promise<any> {
let $e: any; 
try {
return (await WhatsAppBillingTrials.state());
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return null;
}
}
  }

  static async coexistence(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await WhatsAppMerchantLink.row(WhatsAppMerchantLink.COEXISTENCE_KEY)), "value");
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = null;
}
}
return (F.in_array($value, R.l("0", "1"), true) ? ($value === "1") : R.t(F.config("whatsapp.coexistence_enabled", false)));
  }

  static async configId(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.s(R.prop((await WhatsAppMerchantLink.row(WhatsAppMerchantLink.CONFIG_KEY)), "value"));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = "";
}
}
return (R.t(F.preg_match(WhatsAppMerchantLink.CONFIG_ID_PATTERN, $value)) ? $value : R.s(F.config("whatsapp.config_id")));
  }

  static fallbackMode(): any {

return (R.same(F.config("whatsapp.merchant_link", WhatsAppMerchantLink.OWN_APP), WhatsAppMerchantLink.ABAAD_APP) ? WhatsAppMerchantLink.ABAAD_APP : WhatsAppMerchantLink.OWN_APP);
  }

  static ids($value: any): any {
let _t1: any, $parts: any; $value = R.s($value); 
$parts = (R.t(_t1 = F.preg_split("/[\\s,،]+/u", F.trim($value), (-1), 1)) ? _t1 : R.l());
return F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $parts), (($i: any): any => (R.cmp($i, 0) > 0)))));
  }

  static label($mode: any): any {
$mode = R.s($mode); 
return (R.at(WhatsAppMerchantLink.LABELS, $mode) ?? $mode);
  }

  static async lockedRow($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "lockForUpdate", []), "first", []));
  }

  static async mode(): Promise<any> {
let $wanted: any; 
$wanted = (await WhatsAppMerchantLink.wanted());
return ((R.same($wanted, WhatsAppMerchantLink.ABAAD_APP) && !R.t((await WhatsAppBillingTrials.launched()))) ? WhatsAppMerchantLink.OWN_APP : $wanted);
  }

  static async ownApp(): Promise<any> {

return R.same((await WhatsAppMerchantLink.mode()), WhatsAppMerchantLink.OWN_APP);
  }

  static async ownAppFor($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.t((await WhatsAppMerchantLink.ownApp())) && !F.in_array($businessId, (await WhatsAppMerchantLink.pilot()), true));
  }

  static async pilot(): Promise<any> {
let $e: any; 
try {
return WhatsAppMerchantLink.ids(R.s(R.prop((await WhatsAppMerchantLink.row(WhatsAppMerchantLink.PILOT_KEY)), "value")));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return R.l();
}
}
  }

  static async pilotMax(): Promise<any> {

return (R.t((await WhatsAppBillingTrials.launched())) ? WhatsAppMerchantLink.PILOT_MAX : 1);
  }

  static async row($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "first", [R.l("id", "value", "updated_at")]));
  }

  static async set($mode: any): Promise<any> {
$mode = R.s($mode); 
if ((R.same($mode, WhatsAppMerchantLink.ABAAD_APP) && !R.t((await WhatsAppBillingTrials.launched())))) {
return R.m(["ok", false], ["changed", false], ["was", (await WhatsAppMerchantLink.mode())], ["now", (await WhatsAppMerchantLink.mode())], ["message", F.__("مقفل حتى تنجح تجربة حقيقية يظهر فيها رسم الرسالة على حساب التاجر لا على أبعاد.")]);
}
return (await DB.transaction((async () => { let $row: any, $was: any; $row = (await WhatsAppMerchantLink.lockedRow(WhatsAppMerchantLink.KEY));
$was = (F.in_array(R.prop($row, "value"), WhatsAppMerchantLink.MODES, true) ? R.prop($row, "value") : WhatsAppMerchantLink.fallbackMode());
if (R.same($was, $mode)) {
return R.m(["ok", true], ["changed", false], ["was", $was], ["now", $mode], ["message", null]);
}
if ((R.same($mode, WhatsAppMerchantLink.ABAAD_APP) && !R.t((await WhatsAppEmbeddedSignup.configured())))) {
return R.m(["ok", false], ["changed", false], ["was", $was], ["now", $was], ["message", F.__("الربط بضغطة غير جاهز — اكتب رقم إعداد الربط المدمج، وتأكّد أنّ معرّف تطبيق أبعاد وسرّه على الخادم.")]);
}
$row = (await WhatsAppMerchantLink.write($row, WhatsAppMerchantLink.KEY, $mode));
(await Activity.log("settings", (((((R.s(WhatsAppMerchantLink.MODE_CHANGED) + " — كانت «") + R.s(R.at(WhatsAppMerchantLink.LABELS, $was))) + "» وصارت «") + R.s(R.at(WhatsAppMerchantLink.LABELS, $mode))) + "»"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["was", $was], ["now", $mode], ["message", null]); })));
  }

  static async setCoexistence($on: any): Promise<any> {
$on = R.t($on); 
return (await DB.transaction((async () => { let $row: any, $was: any; $row = (await WhatsAppMerchantLink.lockedRow(WhatsAppMerchantLink.COEXISTENCE_KEY));
$was = (await WhatsAppMerchantLink.coexistence());
if (R.same($was, $on)) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
if ((R.t($on) && ((!R.same((await WhatsAppMerchantLink.mode()), WhatsAppMerchantLink.ABAAD_APP) && R.same((await WhatsAppMerchantLink.pilot()), R.l())) || !R.t((await WhatsAppEmbeddedSignup.configured()))))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("يُفتح هذا الخيار بعد نقل التجّار الجدد إلى تطبيق أبعاد — Meta لا تتيحه إلّا عبر مزوّد تقنيّ.")]);
}
$row = (await WhatsAppMerchantLink.write($row, WhatsAppMerchantLink.COEXISTENCE_KEY, (R.t($on) ? "1" : "0")));
(await Activity.log("settings", (R.t($on) ? WhatsAppMerchantLink.COEXISTENCE_OPENED : WhatsAppMerchantLink.COEXISTENCE_CLOSED), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static async setConfigId($id: any): Promise<any> {
if ($id != null) $id = R.s($id); 
$id = F.trim(R.s($id));
if ((($id !== "") && !R.t(F.preg_match(WhatsAppMerchantLink.CONFIG_ID_PATTERN, $id)))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("رقم إعداد الربط المدمج أرقامٌ فقط، كما يظهر في لوحة Meta.")]);
}
return (await DB.transaction((async () => { let $row: any, $was: any; $row = (await WhatsAppMerchantLink.lockedRow(WhatsAppMerchantLink.CONFIG_KEY));
$was = R.s(R.prop($row, "value"));
if ((R.same($was, $id) || (($row == null) && ($id === "")))) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
if (((($id === "") && (R.same((await WhatsAppMerchantLink.mode()), WhatsAppMerchantLink.ABAAD_APP) || !R.same((await WhatsAppMerchantLink.pilot()), R.l()))) && F.blank(F.config("whatsapp.config_id")))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("لا يُمحى رقم الإعداد والتجّار يربطون عبر تطبيق أبعاد — بدّل طريق الربط أوّلًا.")]);
}
$row = (await WhatsAppMerchantLink.write($row, WhatsAppMerchantLink.CONFIG_KEY, $id));
(await Activity.log("settings", (((((R.s(WhatsAppMerchantLink.CONFIG_CHANGED) + " — كان «") + R.s((($was !== "") ? $was : "—"))) + "» وصار «") + R.s((($id !== "") ? $id : "—"))) + "»"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static async setPilot($list: any): Promise<any> {
let $ids: any, $missing: any; $list = R.s($list); 
$ids = WhatsAppMerchantLink.ids($list);
if ((R.cmp(F.count($ids), (await WhatsAppMerchantLink.pilotMax())) > 0)) {
return R.m(["ok", false], ["changed", false], ["message", (R.t((await WhatsAppBillingTrials.launched())) ? F.__("متاجر التجربة :max على الأكثر.", R.m(["max", WhatsAppMerchantLink.PILOT_MAX])) : F.__("متجر اختباري واحد فقط حتى تثبت الفوترة المباشرة في تجربة حقيقية."))]);
}
$missing = F.array_values(F.array_diff($ids, R.call(R.call((await R.call(Business.query().whereIn("id", $ids), "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "all", [])));
if (!R.same($missing, R.l())) {
return R.m(["ok", false], ["changed", false], ["message", F.__("لا متجر بهذا الرقم: :ids", R.m(["ids", F.implode("، ", $missing)]))]);
}
if ((!R.same($ids, R.l()) && !R.t((await WhatsAppEmbeddedSignup.configured())))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("الربط بضغطة غير جاهز — اكتب رقم إعداد الربط المدمج، وتأكّد أنّ معرّف تطبيق أبعاد وسرّه على الخادم.")]);
}
return (await DB.transaction((async () => { let $row: any, $was: any, _t1c1: any, _t2c1: any; $row = (await WhatsAppMerchantLink.lockedRow(WhatsAppMerchantLink.PILOT_KEY));
$was = WhatsAppMerchantLink.ids(R.s(R.prop($row, "value")));
if (R.same($was, $ids)) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
$row = (await WhatsAppMerchantLink.write($row, WhatsAppMerchantLink.PILOT_KEY, F.implode(",", $ids)));
(await Activity.log("settings", (((((R.s(WhatsAppMerchantLink.PILOT_CHANGED) + " — كانت «") + R.s((R.t(_t1c1 = F.implode("، ", $was)) ? _t1c1 : "—"))) + "» وصارت «") + R.s((R.t(_t2c1 = F.implode("، ", $ids)) ? _t2c1 : "—"))) + "»"), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static async state(): Promise<any> {
let $readable: any, $autoRow: any, $pilotRow: any, $coexistRow: any, $configRow: any, $modeRow: any, $e: any, $fromScreen: any, $ids: any, $history: any, $log: any, $configId: any; 
$readable = true;
$modeRow = R.cp(($configRow = R.cp(($coexistRow = R.cp(($pilotRow = R.cp(($autoRow = null))))))));
try {
$modeRow = (await WhatsAppMerchantLink.row(WhatsAppMerchantLink.KEY));
$configRow = (await WhatsAppMerchantLink.row(WhatsAppMerchantLink.CONFIG_KEY));
$coexistRow = (await WhatsAppMerchantLink.row(WhatsAppMerchantLink.COEXISTENCE_KEY));
$pilotRow = (await WhatsAppMerchantLink.row(WhatsAppMerchantLink.PILOT_KEY));
$autoRow = (await WhatsAppMerchantLink.row(WhatsAppSender.KEY));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$readable = false;
}
}
$fromScreen = (F.preg_match(WhatsAppMerchantLink.CONFIG_ID_PATTERN, R.s(R.prop($configRow, "value"))) === 1);
$ids = F.array_values(F.array_filter(R.l(R.prop($modeRow, "id"), R.prop($configRow, "id"), R.prop($coexistRow, "id"), R.prop($pilotRow, "id"), R.prop($autoRow, "id"))));
$history = R.l();
if (!R.same($ids, R.l())) {
L1: for (const [, v1] of R.each((await R.call(R.call(R.call(R.call(R.call(ActivityLog.query().where("subject_type", "App\\Models\\Setting"), "whereIn", ["subject_id", $ids]), "where", ["action", "settings"]), "orderByDesc", ["id"]), "limit", [6]), "get", [R.l("user_name", "description", "created_at")])))) {
$log = v1;
$history = R.put($history, [R.NEXT], R.m(["at", R.call(R.prop($log, "created_at"), "toIso8601String", [])], ["by", R.s(R.prop($log, "user_name"))], ["what", R.s(R.prop($log, "description"))]));
}
}
$configId = (await WhatsAppMerchantLink.configId());
return R.m(["mode", (await WhatsAppMerchantLink.mode())], ["default", WhatsAppMerchantLink.fallbackMode()], ["platform", (F.in_array(R.prop($modeRow, "value"), WhatsAppMerchantLink.MODES, true) ? R.prop($modeRow, "value") : null)], ["readable", $readable], ["config_id", $configId], ["config_source", (R.t($fromScreen) ? "platform" : (($configId !== "") ? "server" : "none"))], ["app_id_ready", F.filled(F.config("whatsapp.app_id"))], ["app_secret_ready", F.filled(F.config("whatsapp.app_secret"))], ["ready", (await WhatsAppEmbeddedSignup.configured())], ["coexistence", (await WhatsAppMerchantLink.coexistence())], ["pilot", R.call(R.call((await R.call(R.call(Business.query().whereIn("id", (await WhatsAppMerchantLink.pilot())), "orderBy", ["id"]), "get", [R.l("id", "name")])), "map", [(($b: any): any => R.m(["id", R.int(R.prop($b, "id"))], ["name", R.s(R.prop($b, "name"))]))]), "all", [])], ["pilot_max", (await WhatsAppMerchantLink.pilotMax())], ["billing", (await WhatsAppMerchantLink.billingState())], ["held", (R.same((await WhatsAppMerchantLink.wanted()), WhatsAppMerchantLink.ABAAD_APP) && !R.same((await WhatsAppMerchantLink.mode()), WhatsAppMerchantLink.ABAAD_APP))], ["auto_sender", (await WhatsAppSender.enabled())], ["coexistence_fields", WhatsAppCoexistence.FIELDS], ["phone", (await WhatsAppPhoneLink.state())], ["history", R.cp($history)]);
  }

  static async wanted(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await WhatsAppMerchantLink.row(WhatsAppMerchantLink.KEY)), "value");
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return WhatsAppMerchantLink.fallbackMode();
}
}
return (F.in_array($value, WhatsAppMerchantLink.MODES, true) ? $value : WhatsAppMerchantLink.fallbackMode());
  }

  static async write($row: any, $key: any, $value: any): Promise<any> {
$key = R.s($key); $value = R.s($value); 
if (R.t($row)) {
R.setProp($row, "value", $value);
R.setProp($row, "updated_at", F.now());
(await R.call($row, "save", []));
return $row;
}
return (await Setting.query().create(R.m(["business_id", null], ["key", $key], ["value", $value])));
  }
}
R.register(WhatsAppMerchantLink)
