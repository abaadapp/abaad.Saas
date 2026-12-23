// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Storefront } from './Storefront.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StoreNav } from './StoreNav.js'
import { StorePage } from './StorePage.js'
import { R, F, Str } from '../../runtime/index.js'

export class StoreSeo {
  static fqcn = "App\\Support\\Store\\StoreSeo"
  static get PRIVATE_PAGES(): any { return R.once(this, 'PRIVATE_PAGES', () => R.l("cart", "checkout", "done", "paying")) }
  static get SAVED_AT(): any { return R.once(this, 'SAVED_AT', () => "store_seo_saved_at") }

  static absolute($url: any): any {
if ($url != null) $url = R.s($url); 
if ((($url == null) || (F.trim($url) === ""))) {
return null;
}
return ((F.str_starts_with($url, "http://") || F.str_starts_with($url, "https://")) ? $url : F.url($url));
  }

  static async canonical($business: any, $base: any, $path: any): Promise<any> {
let $root: any; $base = R.s($base); $path = R.s($path); 
$root = (await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id"))));
return (($root == null) ? null : StoreSeo.join($root, $base, $path));
  }

  static async head($business: any, $page: any, $t: any, $identity: any, $base: any = "", $path: any = "/", $lang: any = "ar"): Promise<any> {
let $bid: any, $site: any, $suffix: any, $name: any, $written: any, $label: any, $brand: any, $desc: any, $canonical: any, _t1: any, _t2: any; $page = R.s($page); $base = R.s($base); $path = R.s($path); $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$site = (await MarketingSettings.group($bid, "website"));
$suffix = (($lang === "en") ? "_en" : "");
$name = R.s(R.prop($business, "name"));
$written = F.trim(R.s((R.at($site, ("store_seo_title" + R.s($suffix))) ?? "")));
$label = (R.same($page, StoreNav.HOME) ? "" : R.s((R.at($t, (R.at(StoreNav.LABELS, $page) ?? "")) ?? "")));
$brand = (($written !== "") ? $written : $name);
$desc = F.trim(R.s((R.at($site, ("store_seo_desc" + R.s($suffix))) ?? "")));
if (($desc === "")) {
$desc = ((R.at($identity, "about") !== "") ? R.at($identity, "about") : $name);
}
return R.m(["brand", $brand], ["title", (($label === "") ? $brand : ((R.s($label) + " — ") + R.s($brand)))], ["description", Str.limit($desc, 155)], ["index", (((R.at($site, "store_seo_index") ?? "1") === "1") && !F.in_array($page, StoreSeo.PRIVATE_PAGES, true))], ["canonical", ((($canonical = (await StoreSeo.canonical($business, $base, $path))) == null) ? null : (($lang === "en") ? (R.s($canonical) + "?lang=en") : $canonical))], ["alternates", (($canonical == null) ? null : R.m(["ar", $canonical], ["en", (R.s($canonical) + "?lang=en")]))], ["image", StoreSeo.absolute((R.t(_t1 = (await StorePage.heroImage($bid))) ? _t1 : (R.t(_t2 = R.s(R.prop($business, "logo"))) ? _t2 : null)))]);
  }

  static join($root: any, $base: any, $path: any): any {
let $relative: any; $root = R.s($root); $base = R.s($base); $path = R.s($path); 
$relative = ((($base !== "") && F.str_starts_with($path, $base)) ? F.substr($path, F.strlen($base)) : $path);
return (F.rtrim($root, "/") + F.rtrim($relative, "/"));
  }

  static async simple($business: any): Promise<any> {
let $site: any, $saved: any, _t1: any, $headline: any, $about: any, _t2: any, $desc: any, _t3: any; 
$site = (await MarketingSettings.group(R.int(R.prop($business, "id")), "website"));
$saved = (R.s((R.at($site, StoreSeo.SAVED_AT) ?? "")) !== "");
$headline = (R.t(_t1 = F.trim(R.s((R.at($site, "store_headline") ?? "")))) ? _t1 : R.s(R.prop($business, "name")));
$about = F.trim(R.s((R.at($site, "store_about") ?? "")));
$desc = (R.t(_t2 = (R.t($saved) ? F.trim(R.s((R.at($site, "store_seo_desc") ?? ""))) : "")) ? _t2 : (($about !== "") ? $about : $headline));
return R.m(["title", (R.t(_t3 = (R.t($saved) ? F.trim(R.s((R.at($site, "store_seo_title") ?? ""))) : "")) ? _t3 : $headline)], ["description", Str.limit($desc, 155)], ["index", (!R.t($saved) || ((R.at($site, "store_seo_index") ?? "1") === "1"))], ["canonical", (await Storefront.canonical(R.prop($business, "site_slug")))]);
  }
}
R.register(StoreSeo)
