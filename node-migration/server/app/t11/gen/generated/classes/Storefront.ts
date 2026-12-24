// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from './Money.js'
import { Domains } from './Domains.js'
import { Demo } from './Demo.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Published } from './Published.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Tenancy } from './Tenancy.js'
import { R, F } from '../../runtime/index.js'

export class Storefront {
  static fqcn = "App\\Support\\Storefront"
  static get SERVES_THEME(): any { return R.once(this, 'SERVES_THEME', () => "theme") }
  static get SERVES_NONE(): any { return R.once(this, 'SERVES_NONE', () => "none") }
  static get SERVES_BUILT(): any { return R.once(this, 'SERVES_BUILT', () => "built") }
  static get SERVES_SIMPLE(): any { return R.once(this, 'SERVES_SIMPLE', () => "simple") }
  static get MIN(): any { return R.once(this, 'MIN', () => 3) }
  static get MAX(): any { return R.once(this, 'MAX', () => 40) }
  static get RESERVED(): any { return R.once(this, 'RESERVED', () => R.l("www", "app", "admin", "api", "mail", "smtp", "ftp", "ns", "ns1", "ns2", "abaad", "abaadapp", "pos", "super", "super-admin", "platform", "dashboard", "login", "register", "help", "support", "status", "blog", "cdn", "static", "assets", "storage", "webhooks", "test", "demo", "staging", "dev")) }

  static amount($value: any, $currency: any): any {
$value = R.num($value); 
return Money.format($value, $currency);
  }

  static async canonical($slug: any, $businessId: any = null): Promise<any> {
if ($slug != null) $slug = R.s($slug); if ($businessId != null) $businessId = R.int($businessId); 
if (($businessId != null)) {
return (await Domains.canonical($businessId, $slug));
}
if (($slug == null)) {
return null;
}
return (R.t(F.config("storefront.subdomains")) ? Storefront.url($slug) : Storefront.fallbackUrl($slug));
  }

  static async currency($business: any): Promise<any> {

return (await Demo.currencyFor(R.int(R.prop($business, "id"))));
  }

  static domain(): any {

return R.s(F.config("storefront.domain"));
  }

  static fallbackUrl($slug: any): any {
if ($slug != null) $slug = R.s($slug); 
return (R.t($slug) ? F.url(("/s/" + R.s($slug))) : null);
  }

  static async published($business: any): Promise<any> {

return ((R.prop($business, "site_slug") != null) && ((R.at((await MarketingSettings.group(R.int(R.prop($business, "id")), "website")), "store_on") ?? "0") === "1"));
  }

  static async serves($business: any): Promise<any> {

if (!R.t((await Storefront.serving($business)))) {
return Storefront.SERVES_NONE;
}
if ((R.call($business, "storefrontTheme", []) != null)) {
return (R.t((await Storefront.published($business))) ? Storefront.SERVES_THEME : Storefront.SERVES_NONE);
}
if (R.t((await Published.hasPublished(R.int(R.prop($business, "id")))))) {
return Storefront.SERVES_BUILT;
}
return (R.t((await Storefront.published($business))) ? Storefront.SERVES_SIMPLE : Storefront.SERVES_NONE);
  }

  static async serving($business: any): Promise<any> {

if ((R.prop($business, "status") !== "نشط")) {
return false;
}
if (!R.t((await PlanFeatures.allows($business, "website")))) {
return false;
}
return !R.t((await Tenancy.locked($business)));
  }

  static slug($input: any): any {
let $value: any; if ($input != null) $input = R.s($input); 
$value = F.strtolower(F.trim(R.s($input)));
$value = (F.preg_replace("/[\\s_]+/", "-", $value) ?? "");
$value = (F.preg_replace("/[^a-z0-9-]/", "", $value) ?? "");
$value = F.trim((F.preg_replace("/-{2,}/", "-", $value) ?? ""), "-");
if (((R.cmp(F.mb_strlen($value), Storefront.MIN) < 0) || (R.cmp(F.mb_strlen($value), Storefront.MAX) > 0))) {
return null;
}
return (F.in_array($value, Storefront.RESERVED, true) ? null : $value);
  }

  static url($slug: any): any {
if ($slug != null) $slug = R.s($slug); 
return (R.t($slug) ? ((("https://" + R.s($slug)) + ".") + R.s(Storefront.domain())) : null);
  }
}
R.register(Storefront)
