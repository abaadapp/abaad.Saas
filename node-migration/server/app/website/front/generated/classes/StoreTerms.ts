// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { TermsChanged } from './TermsChanged.js'
import { StoreTermsVersion } from './StoreTermsVersion.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F, ValidationException, Carbon } from '../../runtime/index.js'

export class StoreTerms {
  static fqcn = "App\\Support\\Store\\StoreTerms"
  static get STAMP(): any { return R.once(this, 'STAMP', () => "_terms") }
  static get ACCEPT(): any { return R.once(this, 'ACCEPT', () => "terms_accept") }
  static get FIELD(): any { return R.once(this, 'FIELD', () => "terms") }
  static get VERSION(): any { return R.once(this, 'VERSION', () => "terms_version") }
  static get ON(): any { return R.once(this, 'ON', () => "store_terms_on") }

  static async check($bid: any, $payload: any, $lang: any): Promise<any> {
let $accepted: any, $current: any; $bid = R.int($bid); $lang = R.s($lang); 
if (!R.t((await StoreTerms.required($bid)))) {
return null;
}
$accepted = F.in_array((R.at($payload, StoreTerms.ACCEPT) ?? null), R.l(true, 1, "1", "true"), true);
if (!R.t($accepted)) {
R.raise(ValidationException.withMessages(R.m([StoreTerms.FIELD, F.__("يجب الموافقة على الشروط والأحكام قبل إتمام الطلب.")])));
}
$current = (await StoreTerms.current($bid));
if (!R.same(R.s((R.at($payload, StoreTerms.VERSION) ?? "")), R.s(R.prop($current, "id")))) {
R.raise(TermsChanged.with(R.m(["id", R.int(R.prop($current, "id"))], ["version", R.int(R.prop($current, "version"))], ["text", R.call($current, "body", [$lang])])));
}
  }

  static async columns($bid: any, $stamp: any): Promise<any> {
let $none: any, $version: any, $lang: any, $at: any; $bid = R.int($bid); 
$none = R.m(["terms_version_id", null], ["terms_accepted_at", null], ["terms_lang", null], ["terms_hash", null]);
$version = ((F.is_array($stamp) && F.is_numeric((R.at($stamp, "id") ?? null))) ? (await R.call(StoreTermsVersion.query().where("business_id", $bid), "find", [R.int(R.at($stamp, "id"))])) : null);
if (($version == null)) {
return $none;
}
$lang = (((R.at($stamp, "lang") ?? "ar") === "en") ? "en" : "ar");
try {
$at = R.call(Carbon.parse(R.s((R.at($stamp, "at") ?? ""))), "setTimezone", [F.config("app.timezone")]);
} catch (err: any) {
R.fatal(err);
{
$at = F.now();
}
}
return R.m(["terms_version_id", R.int(R.prop($version, "id"))], ["terms_accepted_at", R.call($at, "toDateTimeString", [])], ["terms_lang", $lang], ["terms_hash", R.call($version, "hashFor", [$lang])]);
  }

  static async current($bid: any): Promise<any> {
$bid = R.int($bid); 
return (await R.call(R.call(StoreTermsVersion.query().where("business_id", $bid), "orderByDesc", ["version"]), "first", []));
  }

  static async forPage($bid: any, $lang: any): Promise<any> {
let $v: any; $bid = R.int($bid); $lang = R.s($lang); 
if (!R.t((await StoreTerms.required($bid)))) {
return null;
}
$v = (await StoreTerms.current($bid));
return R.m(["id", R.int(R.prop($v, "id"))], ["version", R.int(R.prop($v, "version"))], ["text", R.call($v, "body", [$lang])]);
  }

  static async required($bid: any): Promise<any> {
let $v: any; $bid = R.int($bid); 
if (((R.at((await MarketingSettings.group($bid, "website")), StoreTerms.ON) ?? "0") !== "1")) {
return false;
}
$v = (await StoreTerms.current($bid));
return ((($v != null) && (F.trim(R.prop($v, "body_ar")) !== "")) && (F.trim(R.prop($v, "body_en")) !== ""));
  }

  static async stamp($bid: any, $lang: any): Promise<any> {
$bid = R.int($bid); $lang = R.s($lang); 
if (!R.t((await StoreTerms.required($bid)))) {
return null;
}
return R.m(["id", R.int(R.prop((await StoreTerms.current($bid)), "id"))], ["at", R.call(F.now(), "toIso8601String", [])], ["lang", (($lang === "en") ? "en" : "ar")]);
  }
}
R.register(StoreTerms)
