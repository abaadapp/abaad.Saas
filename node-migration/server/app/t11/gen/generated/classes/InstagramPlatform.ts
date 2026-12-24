// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Activity } from './Activity.js'
import { InstagramLink } from './InstagramLink.js'
import { R, F, DB } from '../../runtime/index.js'

export class InstagramPlatform {
  static fqcn = "App\\Support\\InstagramPlatform"
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(InstagramPlatform.OFF, InstagramPlatform.PILOT, InstagramPlatform.ALL)) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get CONFIG_KEY(): any { return R.once(this, 'CONFIG_KEY', () => "instagram_config_id") }
  static get CONFIG_ID_PATTERN(): any { return R.once(this, 'CONFIG_ID_PATTERN', () => "/^[0-9]{5,25}$/") }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get MODE_KEY(): any { return R.once(this, 'MODE_KEY', () => "instagram_link") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "instagram_link_pilot") }

  static async allows($businessId: any): Promise<any> {
let _t1: any; if ($businessId != null) $businessId = R.int($businessId); 
if ((($businessId == null) || (R.cmp($businessId, 0) <= 0))) {
return false;
}
return (_t1 = (await InstagramPlatform.mode()), (R.same(_t1, InstagramPlatform.ALL)) ? true : (R.same(_t1, InstagramPlatform.PILOT)) ? F.in_array($businessId, (await InstagramPlatform.pilot()), true) : false);
  }

  static appId(): any {

return R.s(F.config("whatsapp.app_id"));
  }

  static appSecret(): any {

return R.s(F.config("whatsapp.app_secret"));
  }

  static async configId(): Promise<any> {

return R.s((await InstagramPlatform.value(InstagramPlatform.CONFIG_KEY)));
  }

  static async configured(): Promise<any> {

return (((InstagramPlatform.appId() !== "") && (InstagramPlatform.appSecret() !== "")) && ((await InstagramPlatform.configId()) !== ""));
  }

  static ids($value: any): any {
let _t1: any, $parts: any; $value = R.s($value); 
$parts = (R.t(_t1 = F.preg_split("/[\\s,،]+/u", F.trim($value), (-1), 1)) ? _t1 : R.l());
return F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $parts), (($i: any): any => (R.cmp($i, 0) > 0)))));
  }

  static label($mode: any): any {
let _t1: any; $mode = R.s($mode); 
return (_t1 = $mode, (R.same(_t1, InstagramPlatform.ALL)) ? "مفتوحة لكل التجار" : (R.same(_t1, InstagramPlatform.PILOT)) ? "لمتاجر التجربة" : "مقفلة");
  }

  static async lockedRow($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "lockForUpdate", []), "first", []));
  }

  static async mode(): Promise<any> {
let $v: any; 
$v = (await InstagramPlatform.value(InstagramPlatform.MODE_KEY));
return (F.in_array($v, InstagramPlatform.MODES, true) ? $v : InstagramPlatform.OFF);
  }

  static async pilot(): Promise<any> {

return InstagramPlatform.ids(R.s((await InstagramPlatform.value(InstagramPlatform.PILOT_KEY))));
  }

  static async setConfigId($configId: any): Promise<any> {
$configId = R.s($configId); 
$configId = F.trim($configId);
if ((($configId !== "") && !R.t(F.preg_match(InstagramPlatform.CONFIG_ID_PATTERN, $configId)))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("رقم إعداد الربط أرقام فقط.")]);
}
return (await DB.transaction((async () => { let $was: any, $changed: any, $row: any; $was = (await InstagramPlatform.lockedRow(InstagramPlatform.CONFIG_KEY));
$changed = !R.same(R.s((R.prop($was, "value") ?? "")), $configId);
if (R.t($changed)) {
$row = (await InstagramPlatform.write($was, InstagramPlatform.CONFIG_KEY, $configId));
(await Activity.log("settings", "إنستقرام: حُفظ رقم إعداد الربط", R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
}
return R.m(["ok", true], ["changed", $changed], ["message", null]); })));
  }

  static async setMode($mode: any, $pilot: any = ""): Promise<any> {
let $ids: any; $mode = R.s($mode); $pilot = R.s($pilot); 
if (!F.in_array($mode, InstagramPlatform.MODES, true)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("حال غير معروفة.")]);
}
$ids = InstagramPlatform.ids($pilot);
if ((R.cmp(F.count($ids), InstagramPlatform.PILOT_MAX) > 0)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("متاجر التجربة :max على الأكثر.", R.m(["max", InstagramPlatform.PILOT_MAX]))]);
}
if ((R.same($mode, InstagramPlatform.PILOT) && R.same($ids, R.l()))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("اكتب رقم متجر واحد على الأقل للتجربة.")]);
}
if ((!R.same($mode, InstagramPlatform.OFF) && !R.t((await InstagramPlatform.configured())))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("اكتب رقم إعداد الربط أولًا.")]);
}
return (await DB.transaction((async () => { let $modeRow: any, $pilotRow: any, $was: any, $row: any; $modeRow = (await InstagramPlatform.lockedRow(InstagramPlatform.MODE_KEY));
$pilotRow = (await InstagramPlatform.lockedRow(InstagramPlatform.PILOT_KEY));
$was = R.m(["mode", (await InstagramPlatform.mode())], ["pilot", (await InstagramPlatform.pilot())]);
if (R.same($was, R.m(["mode", $mode], ["pilot", $ids]))) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
$row = (await InstagramPlatform.write($modeRow, InstagramPlatform.MODE_KEY, $mode));
(await InstagramPlatform.write($pilotRow, InstagramPlatform.PILOT_KEY, F.implode(",", $ids)));
(await Activity.log("settings", (((("ربط إنستقرام: " + R.s(InstagramPlatform.label(R.at($was, "mode")))) + " ← ") + R.s(InstagramPlatform.label($mode))) + R.s((!R.same($ids, R.l()) ? (" · متاجر التجربة: " + F.implode("، ", $ids)) : ""))), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static signingSecrets(): any {

return F.array_values(F.array_filter(R.l(InstagramPlatform.appSecret()), (($s: any): any => ($s !== ""))));
  }

  static async state(): Promise<any> {

return R.m(["mode", (await InstagramPlatform.mode())], ["pilot", (await InstagramPlatform.pilot())], ["modes", InstagramPlatform.MODES], ["pilot_max", InstagramPlatform.PILOT_MAX], ["config_id", (await InstagramPlatform.configId())], ["app_ready", ((InstagramPlatform.appId() !== "") && (InstagramPlatform.appSecret() !== ""))], ["configured", (await InstagramPlatform.configured())], ["redirect_uri", InstagramLink.redirectUri()], ["webhook_url", F.route("webhooks.instagram")], ["verify_token", InstagramPlatform.verifyToken()], ["deauthorize_url", F.route("webhooks.instagram.deauthorize")], ["deletion_url", F.route("webhooks.instagram.deletion")], ["scopes", InstagramLink.SCOPES], ["fields", InstagramLink.FIELDS]);
  }

  static async value($key: any): Promise<any> {
let $e: any; $key = R.s($key); 
try {
return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "value", ["value"]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return null;
}
}
  }

  static verifyToken(): any {

return F.substr(F.hash_hmac("sha256", "instagram-webhook-verify", R.s(F.config("app.key"))), 0, 40);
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
R.register(InstagramPlatform)
