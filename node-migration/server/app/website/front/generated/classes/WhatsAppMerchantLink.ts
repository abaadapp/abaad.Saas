// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppBillingTrials } from './WhatsAppBillingTrials.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppMerchantLink {
  static fqcn = "App\\Support\\WhatsAppMerchantLink"
  static get CONFIG_KEY(): any { return R.once(this, 'CONFIG_KEY', () => "whatsapp_es_config_id") }
  static get CONFIG_ID_PATTERN(): any { return R.once(this, 'CONFIG_ID_PATTERN', () => "/^[0-9]{5,25}$/") }
  static get COEXISTENCE_KEY(): any { return R.once(this, 'COEXISTENCE_KEY', () => "whatsapp_coexistence") }
  static get OWN_APP(): any { return R.once(this, 'OWN_APP', () => "own_app") }
  static get PILOT_KEY(): any { return R.once(this, 'PILOT_KEY', () => "whatsapp_merchant_link_pilot") }
  static get ABAAD_APP(): any { return R.once(this, 'ABAAD_APP', () => "abaad_app") }
  static get KEY(): any { return R.once(this, 'KEY', () => "whatsapp_merchant_link") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(WhatsAppMerchantLink.OWN_APP, WhatsAppMerchantLink.ABAAD_APP)) }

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

  static async row($key: any): Promise<any> {
$key = R.s($key); 
return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "orderByDesc", ["id"]), "first", [R.l("id", "value", "updated_at")]));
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
}
R.register(WhatsAppMerchantLink)
