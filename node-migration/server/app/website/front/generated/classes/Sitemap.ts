// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Published } from './Published.js'
import { Storefront } from './Storefront.js'
import { Business } from './Business.js'
import { StoreSeo } from './StoreSeo.js'
import { Product } from './Product.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StoreNav } from './StoreNav.js'
import { StoreCustomPages } from './StoreCustomPages.js'
import { R, F } from '../../runtime/index.js'

export class Sitemap {
  static fqcn = "App\\Support\\Website\\Sitemap"
  static get PER_FILE(): any { return R.once(this, 'PER_FILE', () => 10000) }
  static get INDEX_MAX(): any { return R.once(this, 'INDEX_MAX', () => 50000) }

  static async built($business: any): Promise<any> {
let $site: any, $doc: any, $root: any, $out: any, $page: any; 
$site = (await Published.forBusiness(R.int(R.prop($business, "id"))));
if (!R.same(R.at($site, "state"), Published.OK)) {
return null;
}
$doc = R.at($site, "site");
$root = (await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id"))));
if ((($root == null) || F.str_starts_with(R.at(Published.head($doc), "robots"), "noindex"))) {
return null;
}
$out = R.l();
L1: for (const [, v1] of R.each(R.arr((R.at($doc, "pages") ?? R.l())))) {
$page = v1;
if ((!F.is_array($page) || F.str_starts_with(R.at(Published.head($doc, $page), "robots"), "noindex"))) {
continue L1;
}
$out = R.put($out, [R.NEXT], R.m(["loc", R.s(Published.canonicalFor($root, $page))], ["alternates", R.l()]));
}
return $out;
  }

  static async files($business: any): Promise<any> {
let $root: any, $parts: any; 
$root = (await Sitemap.root($business));
$parts = (($root == null) ? null : (await Sitemap.parts($business)));
if (($parts == null)) {
return null;
}
return (($parts === 1) ? R.l((R.s($root) + "/sitemap.xml")) : F.array_map((($n: any): any => { $n = R.int($n); return (((R.s($root) + "/sitemap-") + R.s($n)) + ".xml") }), F.range(1, $parts)));
  }

  static index($files: any): any {
let $e: any, $out: any, $file: any; 
$e = (($v: any): any => { $v = R.s($v); return F.htmlspecialchars($v, (R.int(16) | R.int(3)), "UTF-8") });
$out = ((("<?xml version=\"1.0\" encoding=\"UTF-8\"?>" + "\n") + "<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">") + "\n");
L2: for (const [, v2] of R.each($files)) {
$file = v2;
$out = R.s($out) + ((("  <sitemap><loc>" + R.s($e($file))) + "</loc></sitemap>") + "\n");
}
return ((R.s($out) + "</sitemapindex>") + "\n");
  }

  static async parts($business: any, $customHost: any = false): Promise<any> {
let $items: any, $urls: any; $customHost = R.t($customHost); 
if (R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)) {
$items = (await Sitemap.themeItems($business));
return (($items == null) ? null : F.max(1, R.int(F.ceil(R.div(R.num(R.at($items, "total")), R.num(Sitemap.themeItemsPerFile()))))));
}
$urls = (await Sitemap.small($business, $customHost));
return (($urls == null) ? null : F.max(1, R.int(F.ceil(R.div(F.count($urls), R.num(Sitemap.PER_FILE))))));
  }

  static async platform($host: any): Promise<any> {
let $out: any, $business: any, $file: any; $host = R.s($host); 
$out = R.l();
L3: for (const [, v3] of R.each((await R.call(R.call(Business.query().whereNotNull("site_slug"), "orderBy", ["id"]), "lazy", [200])))) {
$business = v3;
L4: for (const [, v4] of R.each(((await Sitemap.files($business)) ?? R.l()))) {
$file = v4;
if (R.same(F.parse_url($file, 1), $host)) {
$out = R.put($out, [R.NEXT], R.cp($file));
}
}
if ((R.cmp(F.count(R.cp($out)), Sitemap.INDEX_MAX) >= 0)) {
return F.array_slice(R.cp($out), 0, Sitemap.INDEX_MAX);
}
}
return $out;
  }

  static async root($business: any): Promise<any> {
let $root: any; 
$root = (R.same((await Storefront.serves($business)), Storefront.SERVES_SIMPLE) ? R.at((await StoreSeo.simple($business)), "canonical") : (await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id")))));
return (($root == null) ? null : F.rtrim($root, "/"));
  }

  static shownProducts($bid: any): any {
$bid = R.int($bid); 
return R.call(R.call(Product.query().where("business_id", $bid), "where", ["active", true]), "where", ["published", true]);
  }

  static async simple($business: any): Promise<any> {
let $head: any; 
$head = (await StoreSeo.simple($business));
return ((R.t(R.at($head, "index")) && (R.at($head, "canonical") != null)) ? R.l(R.m(["loc", R.at($head, "canonical")], ["alternates", R.l()])) : null);
  }

  static async small($business: any, $customHost: any): Promise<any> {
let _t1: any; $customHost = R.t($customHost); 
return (_t1 = (await Storefront.serves($business)), (R.same(_t1, Storefront.SERVES_BUILT)) ? (await Sitemap.built($business)) : (R.same(_t1, Storefront.SERVES_SIMPLE)) ? (R.t($customHost) ? null : (await Sitemap.simple($business))) : null);
  }

  static async theme($business: any, $part: any): Promise<any> {
let $items: any, $per: any, $start: any, $paths: any, $take: any, $ids: any, $id: any, $out: any, $path: any, $english: any, $ar: any, $alternates: any; $part = R.int($part); 
$items = (await Sitemap.themeItems($business));
if (($items == null)) {
return null;
}
$per = Sitemap.themeItemsPerFile();
$start = ((R.num($part) - 1) * R.num($per));
if (((R.cmp($part, 1) > 0) && (R.cmp($start, R.at($items, "total")) >= 0))) {
return null;
}
$paths = R.cp(F.array_slice(R.at($items, "fixed"), $start, $per));
$take = (R.num($per) - F.count(R.cp($paths)));
if ((R.cmp($take, 0) > 0)) {
$ids = (await R.call(R.call(R.call(R.call(Sitemap.shownProducts(R.int(R.prop($business, "id"))), "orderBy", ["id"]), "offset", [F.max(0, (R.num($start) - F.count(R.at($items, "fixed"))))]), "limit", [$take]), "pluck", ["id"]));
L5: for (const [, v5] of R.each($ids)) {
$id = v5;
$paths = R.put($paths, [R.NEXT], R.l(("/p/" + R.s($id)), true));
}
}
$out = R.l();
L6: for (const [, v6] of R.each($paths)) {
$path = R.at(v6, 0); $english = R.at(v6, 1);
$ar = StoreSeo.join(R.at($items, "root"), "", $path);
$alternates = (R.t($english) ? R.m(["ar", $ar], ["en", (R.s($ar) + "?lang=en")], ["x-default", $ar]) : R.l());
$out = R.put($out, [R.NEXT], R.m(["loc", $ar], ["alternates", $alternates]));
if (R.t($english)) {
$out = R.put($out, [R.NEXT], R.m(["loc", (R.s($ar) + "?lang=en")], ["alternates", $alternates]));
}
}
return $out;
  }

  static async themeItems($business: any): Promise<any> {
let $bid: any, $root: any, $fixed: any, $page: any, $products: any; 
$bid = R.int(R.prop($business, "id"));
if (((R.at((await MarketingSettings.group($bid, "website")), "store_seo_index") ?? "1") !== "1")) {
return null;
}
$root = (await Storefront.canonical(R.prop($business, "site_slug"), $bid));
if (($root == null)) {
return null;
}
$fixed = R.l(R.l("/", true));
if (R.t((await StoreNav.has($bid, StoreNav.SHOP)))) {
$fixed = R.put($fixed, [R.NEXT], R.l("/shop", true));
}
L7: for (const [, v7] of R.each(StoreNav.OPTIONAL)) {
$page = v7;
if (R.t((await StoreNav.has($bid, $page, "ar")))) {
$fixed = R.put($fixed, [R.NEXT], R.l(("/" + R.s($page)), (await StoreNav.has($bid, $page, "en"))));
}
}
L8: for (const [, v8] of R.each((await StoreCustomPages.visible($bid)))) {
$page = v8;
$fixed = R.put($fixed, [R.NEXT], R.l(((("/" + R.s(StoreCustomPages.PATH)) + "/") + R.s(R.at($page, "slug"))), true));
}
$products = (await R.call(Sitemap.shownProducts($bid), "count", []));
return R.m(["root", $root], ["fixed", R.cp($fixed)], ["products", $products], ["total", R.add(F.count(R.cp($fixed)), $products)]);
  }

  static themeItemsPerFile(): any {

return F.intdiv(Sitemap.PER_FILE, 2);
  }

  static async urls($business: any, $customHost: any = false, $part: any = 1): Promise<any> {
let $urls: any, $slice: any; $customHost = R.t($customHost); $part = R.int($part); 
if ((R.cmp($part, 1) < 0)) {
return null;
}
if (R.same((await Storefront.serves($business)), Storefront.SERVES_THEME)) {
return (await Sitemap.theme($business, $part));
}
$urls = (await Sitemap.small($business, $customHost));
$slice = (($urls == null) ? R.l() : F.array_slice($urls, ((R.num($part) - 1) * R.num(Sitemap.PER_FILE)), Sitemap.PER_FILE));
return ((($urls == null) || (R.same($slice, R.l()) && (R.cmp($part, 1) > 0))) ? null : $slice);
  }

  static xml($urls: any): any {
let $e: any, $out: any, $url: any, $lang: any, $href: any; 
$e = (($v: any): any => { $v = R.s($v); return F.htmlspecialchars($v, (R.int(16) | R.int(3)), "UTF-8") });
$out = ((("<?xml version=\"1.0\" encoding=\"UTF-8\"?>" + "\n") + "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">") + "\n");
L9: for (const [, v9] of R.each($urls)) {
$url = v9;
$out = R.s($out) + ((((("  <url>" + "\n") + "    <loc>") + R.s($e(R.at($url, "loc")))) + "</loc>") + "\n");
L10: for (const [k10, v10] of R.each(R.at($url, "alternates"))) {
$lang = k10;
$href = v10;
$out = R.s($out) + ((((("    <xhtml:link rel=\"alternate\" hreflang=\"" + R.s($e($lang))) + "\" href=\"") + R.s($e($href))) + "\"/>") + "\n");
}
$out = R.s($out) + ("  </url>" + "\n");
}
return ((R.s($out) + "</urlset>") + "\n");
  }
}
R.register(Sitemap)
