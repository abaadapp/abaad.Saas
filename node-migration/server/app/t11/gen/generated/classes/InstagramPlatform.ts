// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramLink } from './InstagramLink.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class InstagramPlatform {
  static fqcn = "App\\Support\\InstagramPlatform"
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get PILOT(): any { return R.once(this, 'PILOT', () => "pilot") }
  static get CONFIG_KEY(): any { return R.once(this, 'CONFIG_KEY', () => "instagram_config_id") }
  static get MODES(): any { return R.once(this, 'MODES', () => R.l(InstagramPlatform.OFF, InstagramPlatform.PILOT, InstagramPlatform.ALL)) }
  static get PILOT_MAX(): any { return R.once(this, 'PILOT_MAX', () => 50) }
  static get OFF(): any { return R.once(this, 'OFF', () => "off") }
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

  static async mode(): Promise<any> {
let $v: any; 
$v = (await InstagramPlatform.value(InstagramPlatform.MODE_KEY));
return (F.in_array($v, InstagramPlatform.MODES, true) ? $v : InstagramPlatform.OFF);
  }

  static async pilot(): Promise<any> {

return InstagramPlatform.ids(R.s((await InstagramPlatform.value(InstagramPlatform.PILOT_KEY))));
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
}
R.register(InstagramPlatform)
