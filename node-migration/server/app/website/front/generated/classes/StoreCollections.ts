// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { StoreMedia } from './StoreMedia.js'
import { StorePage } from './StorePage.js'
import { ProductList } from './ProductList.js'
import { R, F } from '../../runtime/index.js'

export class StoreCollections {
  static fqcn = "App\\Support\\Store\\StoreCollections"
  static get SLUG(): any { return R.once(this, 'SLUG', () => "/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/") }
  static get QUERY(): any { return R.once(this, 'QUERY', () => "collection") }
  static get KEY(): any { return R.once(this, 'KEY', () => "store_collections") }
  static get MAX(): any { return R.once(this, 'MAX', () => 20) }
  static get MAX_PRODUCTS(): any { return R.once(this, 'MAX_PRODUCTS', () => 60) }

  static async all($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return StoreCollections.fromJson(R.s((R.at((await MarketingSettings.group($businessId, "website")), StoreCollections.KEY) ?? "")));
  }

  static description($c: any, $lang: any): any {
$lang = R.s($lang); 
return (($lang === "en") ? R.at($c, "desc_en") : R.at($c, "desc_ar"));
  }

  static async find($businessId: any, $slug: any): Promise<any> {
let $c: any; $businessId = R.int($businessId); $slug = R.s($slug); 
L1: for (const [, v1] of R.each((await StoreCollections.visible($businessId)))) {
$c = v1;
if (R.same(R.at($c, "slug"), $slug)) {
return $c;
}
}
return null;
  }

  static async findAny($businessId: any, $slug: any): Promise<any> {
let $c: any; $businessId = R.int($businessId); $slug = R.s($slug); 
L2: for (const [, v2] of R.each((await StoreCollections.all($businessId)))) {
$c = v2;
if (R.same(R.at($c, "slug"), $slug)) {
return $c;
}
}
return null;
  }

  static fromJson($raw: any): any {
let $list: any, $out: any, $seen: any, $c: any, $slug: any, $title: any; $raw = R.s($raw); 
if (($raw === "")) {
return R.l();
}
$list = F.json_decode($raw, true);
if ((!F.is_array($list) || !R.t(F.array_is_list($list)))) {
return R.l();
}
$out = R.l();
$seen = R.l();
L3: for (const [, v3] of R.each(F.array_slice($list, 0, StoreCollections.MAX))) {
$c = v3;
if (!F.is_array($c)) {
continue L3;
}
$slug = StoreCollections.text((R.at($c, "slug") ?? ""));
if (((F.preg_match(StoreCollections.SLUG, $slug) !== 1) || (R.at($seen, $slug) != null))) {
continue L3;
}
$seen = R.put($seen, [$slug], true);
$title = R.l(StoreCollections.text((R.at($c, "title_ar") ?? "")), StoreCollections.text((R.at($c, "title_en") ?? "")));
if (R.same($title, R.l("", ""))) {
continue L3;
}
$out = R.put($out, [R.NEXT], R.m(["slug", $slug], ["title_ar", R.at($title, 0)], ["title_en", R.at($title, 1)], ["desc_ar", StoreCollections.text((R.at($c, "desc_ar") ?? ""))], ["desc_en", StoreCollections.text((R.at($c, "desc_en") ?? ""))], ["image", StoreCollections.text((R.at($c, "image") ?? ""))], ["fit", (F.in_array((R.at($c, "fit") ?? null), StoreMedia.FITS, true) ? R.at($c, "fit") : "")], ["visible", R.t((R.at($c, "visible") ?? true))], ["in_row", R.t((R.at($c, "in_row") ?? true))], ["products", StorePage.ids(F.implode(",", F.array_map("strval", F.array_filter(R.arr((R.at($c, "products") ?? R.l())), "is_scalar"))), StoreCollections.MAX_PRODUCTS)]));
}
return $out;
  }

  static async members($c: any, $shown: any): Promise<any> {

return (await ProductList.pick($shown, R.at($c, "products")));
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }

  static title($c: any, $lang: any): any {
let $mine: any; $lang = R.s($lang); 
$mine = (($lang === "en") ? R.at($c, "title_en") : R.at($c, "title_ar"));
return (($mine !== "") ? $mine : (($lang === "en") ? R.at($c, "title_ar") : R.at($c, "title_en")));
  }

  static async visible($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.array_values(F.array_filter((await StoreCollections.all($businessId)), (($c: any): any => R.at($c, "visible"))));
  }
}
R.register(StoreCollections)
