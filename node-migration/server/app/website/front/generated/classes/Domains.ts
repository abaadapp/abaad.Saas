// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Storefront } from './Storefront.js'
import { WebsiteDomain } from './WebsiteDomain.js'
import { R, F } from '../../runtime/index.js'

export class Domains {
  static fqcn = "App\\Support\\Website\\Domains"
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get CUSTOM(): any { return R.once(this, 'CUSTOM', () => "custom") }
  static get VERIFYING(): any { return R.once(this, 'VERIFYING', () => "verifying") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }

  static async canonical($businessId: any, $slug: any = null): Promise<any> {
let $custom: any, $pinned: any; $businessId = R.int($businessId); if ($slug != null) $slug = R.s($slug); 
$custom = (await Domains.custom($businessId));
if (((R.t($custom) && R.t(R.call($custom, "isActive", []))) && R.t(F.config("storefront.custom_domains")))) {
return R.call($custom, "url", []);
}
if ((($pinned = (await Domains.pinnedLabel($businessId))) != null)) {
return ("https://" + R.s(Domains.platformHost($pinned)));
}
if (($slug == null)) {
$slug = (await R.call(Business.query().whereKey($businessId), "value", ["site_slug"]));
}
$slug = (F.is_string($slug) ? F.trim($slug) : "");
if (($slug === "")) {
return null;
}
return (R.t(F.config("storefront.subdomains")) ? ("https://" + R.s(Domains.platformHost($slug))) : Storefront.fallbackUrl($slug));
  }

  static async custom($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(WebsiteDomain.query().where("business_id", $businessId), "where", ["type", Domains.CUSTOM]), "first", []));
  }

  static movedShops(): any {
let $shops: any, $id: any, $slug: any, $clean: any; 
$shops = R.l();
L1: for (const [k1, v1] of R.each(R.arr(F.config("storefront.subdomain_businesses", R.l())))) {
$id = k1;
$slug = v1;
$clean = (F.is_string($slug) ? Storefront.slug($slug) : null);
if (((R.t(F.is_int($id)) && (R.cmp($id, 0) > 0)) && ($clean != null))) {
$shops = R.put($shops, [$id], R.cp($clean));
}
}
return $shops;
  }

  static async movedToSubdomain($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await Domains.pinnedLabel($businessId)) != null);
  }

  static normalize($raw: any): any {
let $host: any, $ascii: any, $label: any; if ($raw != null) $raw = R.s($raw); 
$host = F.mb_strtolower(F.trim(R.s($raw)));
$host = (F.preg_replace("#^[a-z][a-z0-9+.\\-]*://#", "", $host) ?? $host);
$host = R.at(F.explode("/", $host), 0);
$host = R.at(F.explode("?", $host), 0);
$host = R.at(F.explode("#", $host), 0);
$host = R.at(F.explode(":", $host), 0);
$host = F.trim($host, ".");
if (($host === "")) {
return null;
}
if (R.t(F.function_exists("idn_to_ascii"))) {
$ascii = F.idn_to_ascii($host, 0, 1);
if ((F.is_string($ascii) && ($ascii !== ""))) {
$host = F.mb_strtolower($ascii);
}
}
if ((F.mb_strlen($host) > 253)) {
return null;
}
$label = "[a-z0-9](?:[a-z0-9\\-]{0,61}[a-z0-9])?";
return ((F.preg_match((((("/^" + R.s($label)) + "(?:\\.") + R.s($label)) + ")+$/"), $host) === 1) ? $host : null);
  }

  static async oldCartBridge($businessId: any): Promise<any> {
let $to: any, $from: any; $businessId = R.int($businessId); 
if (!R.t((await Domains.movedToSubdomain($businessId)))) {
return null;
}
$to = Domains.origin(R.s((await Domains.canonical($businessId))));
$from = Domains.origin(R.s(F.config("app.url")));
if ((((($to == null) || ($from == null)) || R.same($to, $from)) || !F.str_starts_with($to, "https://"))) {
return null;
}
return R.m(["from", $from], ["to", $to], ["url", ((R.s($from) + "/storefront/cart-bridge/") + R.s($businessId))]);
  }

  static origin($url: any): any {
let $parts: any; $url = R.s($url); 
$parts = F.parse_url($url);
if (((!F.is_array($parts) || !R.t(R.at($parts, "scheme"))) || !R.t(R.at($parts, "host")))) {
return null;
}
return (((R.s(F.strtolower(R.at($parts, "scheme"))) + "://") + R.s(F.strtolower(R.at($parts, "host")))) + R.s(((R.at($parts, "port") != null) ? (":" + R.s(R.at($parts, "port"))) : "")));
  }

  static async pinHolds($businessId: any, $label: any): Promise<any> {
let $ids: any; $businessId = R.int($businessId); $label = R.s($label); 
$ids = R.call(R.call((await R.call(R.call(R.call(Business.query(), "whereKey", [$businessId]), "orWhere", ["site_slug", $label]), "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "all", []);
return R.same($ids, R.l($businessId));
  }

  static async pinnedBusiness($slug: any): Promise<any> {
let $id: any; if ($slug != null) $slug = R.s($slug); 
$id = Domains.reservedFor($slug);
return ((($id != null) && R.t((await Domains.pinHolds($id, R.s(R.at(Domains.movedShops(), $id)))))) ? $id : null);
  }

  static async pinnedLabel($businessId: any): Promise<any> {
let $label: any; $businessId = R.int($businessId); 
$label = (R.at(Domains.movedShops(), $businessId) ?? null);
return ((($label != null) && R.t((await Domains.pinHolds($businessId, $label)))) ? $label : null);
  }

  static platformHost($slug: any): any {
if ($slug != null) $slug = R.s($slug); 
$slug = F.mb_strtolower(F.trim(R.s($slug)));
return (($slug !== "") ? ((R.s($slug) + ".") + R.s(Storefront.domain())) : null);
  }

  static async platformOwner($host: any): Promise<any> {
let $suffix: any, $label: any, $id: any; $host = R.s($host); 
$suffix = ("." + R.s(F.mb_strtolower(Storefront.domain())));
if (!F.str_ends_with($host, $suffix)) {
return null;
}
$label = F.mb_substr($host, 0, (-F.mb_strlen($suffix)));
if ((($label === "") || F.str_contains($label, "."))) {
return null;
}
$id = (await R.call(Business.query().whereRaw("LOWER(site_slug) = ?", R.l($label)), "value", ["id"]));
return (($id != null) ? R.int($id) : null);
  }

  static reservedFor($slug: any): any {
let $label: any, $id: any; if ($slug != null) $slug = R.s($slug); 
$label = Storefront.slug(R.s($slug));
$id = (($label == null) ? false : F.array_search($label, Domains.movedShops(), true));
return (($id === false) ? null : R.int($id));
  }

  static async resolve($host: any): Promise<any> {
let $id: any; $host = R.s($host); 
$host = Domains.normalize($host);
if (($host == null)) {
return null;
}
$id = (await R.call(WebsiteDomain.query().where("normalized_hostname", $host), "value", ["business_id"]));
return (($id != null) ? R.int($id) : (await Domains.platformOwner($host)));
  }
}
R.register(Domains)
