// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Activity } from './Activity.js'
import { R, F, DB } from '../../runtime/index.js'

export class ChannelAutomationsSwitch {
  static fqcn = "App\\Support\\ChannelAutomationsSwitch"
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(ChannelAutomationsSwitch.OFF, ChannelAutomationsSwitch.PILOT, ChannelAutomationsSwitch.ALL)) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get KEY(): any { return R.once(this, 'KEY', () => "channel_automations") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "channel_automations_pilot") }
  static get NAME(): any { return R.once(this, 'NAME', () => "أتمتة القنوات") }

  static async allows($businessId: any): Promise<any> {
let _t1: any; if ($businessId != null) $businessId = R.int($businessId); 
if ((($businessId == null) || (R.cmp($businessId, 0) <= 0))) {
return false;
}
return (_t1 = (await ChannelAutomationsSwitch.mode()), (R.same(_t1, ChannelAutomationsSwitch.ALL)) ? true : (R.same(_t1, ChannelAutomationsSwitch.PILOT)) ? F.in_array($businessId, (await ChannelAutomationsSwitch.pilot()), true) : false);
  }

  static ids($value: any): any {
let _t1: any, $parts: any; $value = R.s($value); 
$parts = (R.t(_t1 = F.preg_split("/[\\s,،]+/u", F.trim($value), (-1), 1)) ? _t1 : R.l());
return F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $parts), (($i: any): any => (R.cmp($i, 0) > 0)))));
  }

  static label($mode: any): any {
let _t1: any; $mode = R.s($mode); 
return (_t1 = $mode, (R.same(_t1, ChannelAutomationsSwitch.ALL)) ? "مفتوحة لكل التجار" : (R.same(_t1, ChannelAutomationsSwitch.PILOT)) ? "لمتاجر التجربة" : "مقفلة");
  }

  static async lockedRow($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "lockForUpdate", []), "first", []));
  }

  static async mode(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await ChannelAutomationsSwitch.row(ChannelAutomationsSwitch.KEY)), "value");
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = null;
}
}
return (F.in_array($value, ChannelAutomationsSwitch.MODES, true) ? $value : ChannelAutomationsSwitch.OFF);
  }

  static async pilot(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.s(R.prop((await ChannelAutomationsSwitch.row(ChannelAutomationsSwitch.PILOT_KEY)), "value"));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$value = "";
}
}
return ChannelAutomationsSwitch.ids($value);
  }

  static async row($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "first", [R.l("id", "value")]));
  }

  static async set($mode: any, $pilot: any = R.l()): Promise<any> {
let $ids: any; $mode = R.s($mode); 
if (!F.in_array($mode, ChannelAutomationsSwitch.MODES, true)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("حال غير معروفة.")]);
}
$ids = (F.is_string($pilot) ? ChannelAutomationsSwitch.ids($pilot) : F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $pilot), (($i: any): any => (R.cmp($i, 0) > 0))))));
if ((R.cmp(F.count($ids), ChannelAutomationsSwitch.PILOT_MAX) > 0)) {
return R.m(["ok", false], ["changed", false], ["message", F.__("متاجر التجربة :max على الأكثر.", R.m(["max", ChannelAutomationsSwitch.PILOT_MAX]))]);
}
if ((R.same($mode, ChannelAutomationsSwitch.PILOT) && R.same($ids, R.l()))) {
return R.m(["ok", false], ["changed", false], ["message", F.__("اكتب رقم متجر واحد على الأقل للتجربة.")]);
}
return (await DB.transaction((async () => { let $modeRow: any, $pilotRow: any, $was: any, $now: any, $row: any; $modeRow = (await ChannelAutomationsSwitch.lockedRow(ChannelAutomationsSwitch.KEY));
$pilotRow = (await ChannelAutomationsSwitch.lockedRow(ChannelAutomationsSwitch.PILOT_KEY));
$was = R.m(["mode", (await ChannelAutomationsSwitch.mode())], ["pilot", (await ChannelAutomationsSwitch.pilot())]);
$now = R.m(["mode", $mode], ["pilot", $ids]);
if ((R.same($was, $now) && R.t(ChannelAutomationsSwitch.settled()))) {
return R.m(["ok", true], ["changed", false], ["message", null]);
}
$row = (await ChannelAutomationsSwitch.write($modeRow, ChannelAutomationsSwitch.KEY, $mode));
(await ChannelAutomationsSwitch.write($pilotRow, ChannelAutomationsSwitch.PILOT_KEY, F.implode(",", $ids)));
(await Activity.log("settings", (((((R.s(ChannelAutomationsSwitch.NAME) + ": ") + R.s(ChannelAutomationsSwitch.label(R.at($was, "mode")))) + " ← ") + R.s(ChannelAutomationsSwitch.label($mode))) + R.s((!R.same($ids, R.l()) ? (" · متاجر التجربة: " + F.implode("، ", $ids)) : ""))), R.m(["subject_type", "App\\Models\\Setting"], ["subject_id", R.prop($row, "id")])));
return R.m(["ok", true], ["changed", true], ["message", null]); })));
  }

  static settled(): any {

return true;
  }

  static async state(): Promise<any> {

return R.m(["mode", (await ChannelAutomationsSwitch.mode())], ["pilot", (await ChannelAutomationsSwitch.pilot())], ["modes", ChannelAutomationsSwitch.MODES], ["pilot_max", ChannelAutomationsSwitch.PILOT_MAX]);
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
R.register(ChannelAutomationsSwitch)
