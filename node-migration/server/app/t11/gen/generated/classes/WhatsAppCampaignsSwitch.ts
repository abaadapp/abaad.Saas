// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Activity } from './Activity.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppCampaignsSwitch {
  static fqcn = "App\\Support\\WhatsAppCampaignsSwitch"
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(WhatsAppCampaignsSwitch.OFF, WhatsAppCampaignsSwitch.PILOT, WhatsAppCampaignsSwitch.ALL)) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get KEY(): any { return R.once(this, 'KEY', () => "whatsapp_campaigns") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "whatsapp_campaigns_pilot") }

  static async allows($businessId: any): Promise<any> {
let _t1: any; if ($businessId != null) $businessId = R.int($businessId); 
if ((($businessId == null) || (R.cmp($businessId, 0) <= 0))) {
return false;
}
return (_t1 = (await WhatsAppCampaignsSwitch.mode()), (R.same(_t1, WhatsAppCampaignsSwitch.ALL)) ? true : (R.same(_t1, WhatsAppCampaignsSwitch.PILOT)) ? F.in_array($businessId, (await WhatsAppCampaignsSwitch.pilot()), true) : false);
  }

  static ids($value: any): any {
let _t1: any, $parts: any; $value = R.s($value); 
$parts = (R.t(_t1 = F.preg_split("/[\\s,،]+/u", F.trim($value), (-1), 1)) ? _t1 : R.l());
return F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $parts), (($i: any): any => (R.cmp($i, 0) > 0)))));
  }

  static label($mode: any): any {
let _t1: any; $mode = R.s($mode); 
return (_t1 = $mode, (R.same(_t1, WhatsAppCampaignsSwitch.ALL)) ? "مفتوحة لكل التجار" : (R.same(_t1, WhatsAppCampaignsSwitch.PILOT)) ? "لمتاجر التجربة" : "مقفلة");
  }

  static async lockedRow($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "lockForUpdate", []), "first", []));
  }

  static async mode(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await WhatsAppCampaignsSwitch.row(WhatsAppCampaignsSwitch.KEY)), "value");
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = null;
}
}
return (F.in_array($value, WhatsAppCampaignsSwitch.MODES, true) ? $value : WhatsAppCampaignsSwitch.OFF);
  }

  static async pilot(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.s(R.prop((await WhatsAppCampaignsSwitch.row(WhatsAppCampaignsSwitch.PILOT_KEY)), "value"));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = "";
}
}
return WhatsAppCampaignsSwitch.ids($value);
  }

  static async row($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "first", [R.l("id", "value")]));
  }

  static async set($mode: any, $pilot: any = R.l()): Promise<any> {
let $ids: any; $mode = R.s($mode); 
if (!F.in_array($mode, WhatsAppCampaignsSwitch.MODES, true)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("حال غير معروفة.")]);
}
$ids = (F.is_string($pilot) ? WhatsAppCampaignsSwitch.ids($pilot) : F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $pilot), (($i: any): any => (R.cmp($i, 0) > 0))))));
if ((R.cmp(F.count($ids), WhatsAppCampaignsSwitch.PILOT_MAX) > 0)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("متاجر التجربة :max على الأكثر.", R.m(["max", WhatsAppCampaignsSwitch.PILOT_MAX]))]);
}
if ((R.same($mode, WhatsAppCampaignsSwitch.PILOT) && R.same($ids, R.l()))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("اكتب رقم متجر واحد على الأقل للتجربة.")]);
}
return (await DB.transaction((async () => { let $modeRow: any, $pilotRow: any, $was: any, $now: any, $row: any; $modeRow = (await WhatsAppCampaignsSwitch.lockedRow(WhatsAppCampaignsSwitch.KEY));
$pilotRow = (await WhatsAppCampaignsSwitch.lockedRow(WhatsAppCampaignsSwitch.PILOT_KEY));
$was = R.m(["mode", (await WhatsAppCampaignsSwitch.mode())], ["pilot", (await WhatsAppCampaignsSwitch.pilot())]);
$now = R.m(["mode", $mode], ["pilot", $ids]);
if (R.same($was, $now)) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
$row = (await WhatsAppCampaignsSwitch.write($modeRow, WhatsAppCampaignsSwitch.KEY, $mode));
(await WhatsAppCampaignsSwitch.write($pilotRow, WhatsAppCampaignsSwitch.PILOT_KEY, F.implode(",", $ids)));
(await Activity.log("settings", (((("حملات واتساب: " + R.s(WhatsAppCampaignsSwitch.label(R.at($was, "mode")))) + " ← ") + R.s(WhatsAppCampaignsSwitch.label($mode))) + R.s((!R.same($ids, R.l()) ? (" · متاجر التجربة: " + F.implode("، ", $ids)) : ""))), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static async state(): Promise<any> {

return R.m(["mode", (await WhatsAppCampaignsSwitch.mode())], ["pilot", (await WhatsAppCampaignsSwitch.pilot())], ["modes", WhatsAppCampaignsSwitch.MODES], ["pilot_max", WhatsAppCampaignsSwitch.PILOT_MAX]);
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
R.register(WhatsAppCampaignsSwitch)
