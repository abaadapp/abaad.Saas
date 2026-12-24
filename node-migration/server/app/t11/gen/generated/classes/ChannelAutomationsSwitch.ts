// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class ChannelAutomationsSwitch {
  static fqcn = "App\\Support\\ChannelAutomationsSwitch"
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(ChannelAutomationsSwitch.OFF, ChannelAutomationsSwitch.PILOT, ChannelAutomationsSwitch.ALL)) }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
  static get KEY(): any { return R.once(this, 'KEY', () => "channel_automations") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "channel_automations_pilot") }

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

  static async mode(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await ChannelAutomationsSwitch.row(ChannelAutomationsSwitch.KEY)), "value");
} catch (err: any) {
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

  static async state(): Promise<any> {

return R.m(["mode", (await ChannelAutomationsSwitch.mode())], ["pilot", (await ChannelAutomationsSwitch.pilot())], ["modes", ChannelAutomationsSwitch.MODES], ["pilot_max", ChannelAutomationsSwitch.PILOT_MAX]);
  }
}
R.register(ChannelAutomationsSwitch)
