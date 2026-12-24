// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppCampaignsSwitch {
  static fqcn = "App\\Support\\WhatsAppCampaignsSwitch"
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(WhatsAppCampaignsSwitch.OFF, WhatsAppCampaignsSwitch.PILOT, WhatsAppCampaignsSwitch.ALL)) }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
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

  static async mode(): Promise<any> {
let $value: any, $e: any; 
try {
$value = R.prop((await WhatsAppCampaignsSwitch.row(WhatsAppCampaignsSwitch.KEY)), "value");
} catch (err: any) {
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

  static async state(): Promise<any> {

return R.m(["mode", (await WhatsAppCampaignsSwitch.mode())], ["pilot", (await WhatsAppCampaignsSwitch.pilot())], ["modes", WhatsAppCampaignsSwitch.MODES], ["pilot_max", WhatsAppCampaignsSwitch.PILOT_MAX]);
  }
}
R.register(WhatsAppCampaignsSwitch)
