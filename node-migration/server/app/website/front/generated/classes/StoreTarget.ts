// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { Category } from './Category.js'
import { StoreCollections } from './StoreCollections.js'
import { StoreCustomPages } from './StoreCustomPages.js'
import { StoreHeader } from './StoreHeader.js'
import { StoreNav } from './StoreNav.js'
import { R, F } from '../../runtime/index.js'

export class StoreTarget {
  static fqcn = "App\\Support\\Store\\StoreTarget"
  static get URL(): any { return R.once(this, 'URL', () => "url") }
  static get LINKS(): any { return R.once(this, 'LINKS', () => R.m(R.spread(StoreTarget.TYPES), [R.NEXT, StoreTarget.URL])) }
  static get BY_SLUG(): any { return R.once(this, 'BY_SLUG', () => R.l("collection", "page")) }
  static get BY_ID(): any { return R.once(this, 'BY_ID', () => R.l("category", "product")) }
  static get TYPES(): any { return R.once(this, 'TYPES', () => R.l("home", "shop", "best", "about", "contact", "collection", "category", "product", "page")) }
  static get URL_MAX(): any { return R.once(this, 'URL_MAX', () => 300) }

  static external($url: any): any {
$url = R.s($url); 
return (F.str_starts_with($url, "https://") || F.str_starts_with($url, "http://"));
  }

  static async hrefs($businessId: any, $base: any, $lang: any, $targets: any): Promise<any> {
let $ids: any, $shown: any, $products: any, $categories: any, $asks: any, $collections: any, $pages: any; $businessId = R.int($businessId); $base = R.s($base); $lang = R.s($lang); 
$ids = (($type: any): any => { $type = R.s($type); return F.array_values(F.array_unique(F.array_map((($t: any): any => R.int(R.at($t, "value"))), F.array_filter($targets, (($t: any): any => ((($t != null) && R.same(R.at($t, "type"), $type)) && (R.int(R.at($t, "value")) > 0))))))) });
$shown = R.call(R.call(Product.query().where("business_id", $businessId), "where", ["active", true]), "where", ["published", true]);
$products = (R.same($ids("product"), R.l()) ? R.l() : R.call(R.call((await R.call(R.call(R.clone($shown), "whereIn", ["id", $ids("product")]), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "all", []));
$categories = (R.same($ids("category"), R.l()) ? R.l() : R.call(R.call((await R.call(R.call(R.call(Category.query().where("business_id", $businessId), "whereIn", ["id", $ids("category")]), "whereIn", ["id", R.call(R.clone($shown), "select", ["category_id"])]), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "all", []));
$asks = (($type: any): any => { $type = R.s($type); return !R.same(F.array_filter($targets, (($t: any): any => (($t != null) && R.same(R.at($t, "type"), $type)))), R.l()) });
$collections = (R.t($asks("collection")) ? F.array_column((await StoreCollections.visible($businessId)), "slug") : R.l());
$pages = (R.t($asks("page")) ? F.array_column((await StoreCustomPages.visible($businessId)), "slug") : R.l());
return (await F.array_map((async ($t: any) => { let $value: any, _t1c1: any; if (($t == null)) {
return null;
}
$value = R.at($t, "value");
return (_t1c1 = R.at($t, "type"), (_t1c1 === "home") ? (R.s($base) + "/") : (_t1c1 === "shop") ? (R.s($base) + "/shop") : (_t1c1 === "best") ? ((R.s($base) + "/shop?view=") + R.s(StoreHeader.VIEW_BEST)) : (_t1c1 === "about" || _t1c1 === "contact") ? (R.t((await StoreNav.has($businessId, R.at($t, "type"), $lang))) ? ((R.s($base) + "/") + R.s(R.at($t, "type"))) : null) : (_t1c1 === "collection") ? (F.in_array($value, $collections, true) ? ((((R.s($base) + "/shop?") + R.s(StoreCollections.QUERY)) + "=") + R.s($value)) : null) : (_t1c1 === "page") ? (F.in_array($value, $pages, true) ? ((((R.s($base) + "/") + R.s(StoreCustomPages.PATH)) + "/") + R.s($value)) : null) : (_t1c1 === "category") ? (F.in_array(R.int($value), $categories, true) ? ((R.s($base) + "/shop?cat=") + R.s(R.int($value))) : null) : (_t1c1 === "product") ? (F.in_array(R.int($value), $products, true) ? ((R.s($base) + "/p/") + R.s(R.int($value))) : null) : (R.same(_t1c1, StoreTarget.URL)) ? (R.t(StoreTarget.external(R.s($value))) ? R.s($value) : (R.s($base) + R.s($value))) : null); }), F.array_values($targets)));
  }

  static parse($target: any): any {
let $type: any, $value: any, $url: any; 
if (!F.is_array($target)) {
return null;
}
$type = (F.is_string((R.at($target, "type") ?? null)) ? R.at($target, "type") : "");
if (!F.in_array($type, StoreTarget.LINKS, true)) {
return null;
}
$value = (R.at($target, "value") ?? "");
if (R.same($type, StoreTarget.URL)) {
$url = (F.is_string($value) ? StoreTarget.safeUrl($value) : null);
return (($url == null) ? null : R.m(["type", StoreTarget.URL], ["value", $url]));
}
return R.m(["type", $type], ["value", ((F.in_array($type, StoreTarget.BY_SLUG, true)) ? (R.t(F.is_scalar($value)) ? R.s($value) : "") : (F.in_array($type, StoreTarget.BY_ID, true)) ? (F.is_numeric($value) ? R.int($value) : 0) : "")]);
  }

  static safeUrl($raw: any): any {
let $url: any, $parts: any, $host: any; $raw = R.s($raw); 
$url = F.trim($raw);
if (((($url === "") || (R.cmp(F.strlen($url), StoreTarget.URL_MAX) > 0)) || (F.preg_match("/[\\s\\x00-\\x1F\\x7F\\\\<>\"']/u", $url) === 1))) {
return null;
}
if (F.str_starts_with($url, "/")) {
return (F.str_starts_with($url, "//") ? null : $url);
}
$parts = F.parse_url($url);
if ((!F.is_array($parts) || !F.in_array(F.strtolower(R.s((R.at($parts, "scheme") ?? ""))), R.l("http", "https"), true))) {
return null;
}
$host = R.s((R.at($parts, "host") ?? ""));
return ((((($host !== "") && F.str_contains($host, ".")) && (F.filter_var($url, 273) !== false)) && R.t(StoreTarget.external($url))) ? $url : null);
  }

  static same($a: any, $b: any): any {

return (((($a != null) && ($b != null)) && R.same(R.at($a, "type"), R.at($b, "type"))) && R.same(R.s(R.at($a, "value")), R.s(R.at($b, "value"))));
  }
}
R.register(StoreTarget)
