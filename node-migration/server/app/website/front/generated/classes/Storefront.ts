// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Money } from './Money.js'
import { Domains } from './Domains.js'
import { Category } from './Category.js'
import { Demo } from './Demo.js'
import { MarketingSettings } from './MarketingSettings.js'
import { BranchGoogle } from './BranchGoogle.js'
import { GoogleReviews } from './GoogleReviews.js'
import { Business } from './Business.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Seasons } from './Seasons.js'
import { StoreSeo } from './StoreSeo.js'
import { Shelf } from './Shelf.js'
import { ProductDescription } from './ProductDescription.js'
import { ProductImages } from './ProductImages.js'
import { ImageVariants } from './ImageVariants.js'
import { Published } from './Published.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Tenancy } from './Tenancy.js'
import { Product } from './Product.js'
import { R, F } from '../../runtime/index.js'

export class Storefront {
  static fqcn = "App\\Support\\Storefront"
  static get SERVES_THEME(): any { return R.once(this, 'SERVES_THEME', () => "theme") }
  static get SERVES_BUILT(): any { return R.once(this, 'SERVES_BUILT', () => "built") }
  static get THEMES(): any { return R.once(this, 'THEMES', () => R.m(["rose", R.m(["label", "وردي"], ["accent", "#be185d"], ["soft", "#fdf2f8"], ["ink", "#500724"])], ["sand", R.m(["label", "رملي"], ["accent", "#a16207"], ["soft", "#fefce8"], ["ink", "#422006"])], ["olive", R.m(["label", "زيتوني"], ["accent", "#4d7c0f"], ["soft", "#f7fee7"], ["ink", "#1a2e05"])], ["night", R.m(["label", "ليلي"], ["accent", "#111827"], ["soft", "#f3f4f6"], ["ink", "#030712"])], ["sea", R.m(["label", "بحري"], ["accent", "#0e7490"], ["soft", "#ecfeff"], ["ink", "#083344"])])) }
  static get SERVES_NONE(): any { return R.once(this, 'SERVES_NONE', () => "none") }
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

  static async categories($bid: any): Promise<any> {
let $used: any; $bid = R.int($bid); 
$used = (await R.call(R.call(R.call(Storefront.shown($bid), "whereNotNull", ["category_id"]), "distinct", []), "pluck", ["category_id"]));
return R.call(R.call(R.call((await R.call(R.call(R.call(Category.query().where("business_id", $bid), "whereIn", ["id", $used]), "orderBy", ["name"]), "get", [R.l("id", "name")])), "map", [(($c: any): any => R.m(["id", R.prop($c, "id")], ["name", R.prop($c, "name")]))]), "values", []), "all", []);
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

  static async googleRating($businessId: any): Promise<any> {
let $place: any, _t1: any; $businessId = R.int($businessId); 
if (((R.at((await MarketingSettings.group($businessId, "google")), "google_show_on_site") ?? "0") !== "1")) {
return null;
}
$place = (await BranchGoogle.primaryFor($businessId));
if (((!R.t($place) || (R.prop($place, "rating") == null)) || (R.int(R.prop($place, "review_count")) < 1))) {
return null;
}
return R.m(["rating", R.num(R.prop($place, "rating"))], ["count", R.int(R.prop($place, "review_count"))], ["url", (R.t(_t1 = R.prop($place, "maps_url")) ? _t1 : GoogleReviews.placeUrl(R.prop($place, "place_id")))]);
  }

  static async open($slug: any): Promise<any> {
let $pinned: any, $business: any; $slug = R.s($slug); 
$pinned = (await Domains.pinnedBusiness($slug));
$business = (($pinned != null) ? (await Business.query().find($pinned)) : (await R.call(Business.query().where("site_slug", $slug), "first", [])));
return ((($business != null) && R.t((await Storefront.serving($business)))) ? $business : null);
  }

  static orderLink($whatsapp: any, $product: any, $price: any, $currency: any): any {
let $line: any; if ($whatsapp != null) $whatsapp = R.s($whatsapp); $product = R.s($product); if ($price != null) $price = R.num($price); 
if (($whatsapp == null)) {
return null;
}
$line = (R.s($product) + R.s((($price != null) ? (" — " + R.s(Storefront.amount($price, $currency))) : "")));
return ((("https://wa.me/" + R.s($whatsapp)) + "?text=") + R.s(F.rawurlencode(((R.s(F.__("السلام عليكم، أريد طلب:")) + " ") + R.s($line)))));
  }

  static orderNumber($business: any, $site: any): any {
let _t1: any, $raw: any; 
$raw = (R.t(_t1 = F.trim(R.s((R.at($site, "store_whatsapp") ?? "")))) ? _t1 : R.s(R.prop($business, "phone")));
return WhatsAppPhone.normalize($raw);
  }

  static async page($business: any): Promise<any> {
let $bid: any, $site: any, $theme: any, $showPrices: any, $allowOrders: any, $whatsapp: any, $currency: any, _t1: any, _t2: any, _t3: any; 
$bid = R.int(R.prop($business, "id"));
$site = (await MarketingSettings.group($bid, "website"));
$theme = Storefront.theme((R.at($site, "store_theme") ?? null));
$showPrices = ((R.at($site, "store_show_prices") ?? "1") === "1");
$allowOrders = ((R.at($site, "store_allow_orders") ?? "1") === "1");
$whatsapp = (R.t($allowOrders) ? Storefront.orderNumber($business, $site) : null);
$currency = (await Storefront.currency($business));
return R.m(["business", $business], ["slug", R.prop($business, "site_slug")], ["url", Storefront.url(R.prop($business, "site_slug"))], ["theme", $theme], ["themeKey", (R.t(_t1 = F.array_search($theme, Storefront.THEMES, true)) ? _t1 : "rose")], ["headline", (R.t(_t2 = F.trim(R.s((R.at($site, "store_headline") ?? "")))) ? _t2 : R.prop($business, "name"))], ["about", F.trim(R.s((R.at($site, "store_about") ?? "")))], ["showPrices", $showPrices], ["whatsapp", $whatsapp], ["phone", R.prop($business, "phone")], ["address", R.prop($business, "address")], ["cod", ((R.at($site, "store_pay_cod") ?? "1") === "1")], ["transfer", ((R.at($site, "store_pay_transfer") ?? "0") === "1")], ["bank", F.trim(R.s((R.at($site, "store_bank") ?? "")))], ["categories", (await Storefront.categories($bid))], ["seasons", R.call(R.call(R.call((await R.call((await Seasons.forWebsite($bid)), "map", [(async ($s: any) => R.m(["id", R.prop($s, "id")], ["name", R.prop($s, "name")], ["product_ids", R.call(R.call((await R.call((await R.prop($s, "products")), "pluck", ["id"])), "map", [(($i: any): any => R.int($i))]), "all", [])]))])), "filter", [(($s: any): any => !R.same(R.at($s, "product_ids"), R.l()))]), "values", []), "all", [])], ["currency", $currency], ["products", (await Storefront.products($bid, $showPrices, $whatsapp, $currency))], ["logo", (R.t(_t3 = R.prop($business, "logo")) ? _t3 : null)], ["google", (await Storefront.googleRating($bid))], ["seo", (await StoreSeo.simple($business))]);
  }

  static async price($product: any): Promise<any> {
let $prices: any; 
$prices = R.call(R.call((await R.call((await R.prop($product, "variants")), "pluck", ["price"])), "map", [(($v: any): any => R.num($v))]), "all", []);
if (R.same($prices, R.l())) {
return R.l(R.call($product, "sellingPrice", []), false);
}
return R.l(F.min($prices), !R.same(F.min($prices), F.max($prices)));
  }

  static async products($bid: any, $showPrices: any, $whatsapp: any, $currency: any): Promise<any> {
let $rows: any, $have: any; $bid = R.int($bid); $showPrices = R.t($showPrices); if ($whatsapp != null) $whatsapp = R.s($whatsapp); 
$rows = (await R.call(R.call(R.call(Storefront.shown($bid), "orderBy", ["name"]), "with", [R.m(["variants", (($q: any): any => R.call($q, "where", ["active", true]))])]), "get", []));
$have = (await Shelf.availability($bid, R.call((await R.call($rows, "pluck", ["id"])), "all", [])));
return R.call(R.call((await R.call(R.call($rows, "sortByDesc", [(($p: any): any => (R.t((R.at($have, R.int(R.prop($p, "id"))) ?? false)) ? 1 : 0))]), "map", [(async ($p: any) => { let _t1c1: any, $price: any, $from: any; (_t1c1 = (await Storefront.price($p)), $price = R.at(_t1c1, 0), $from = R.at(_t1c1, 1), _t1c1);
$price = (R.t($showPrices) ? $price : null);
return R.m(["id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["description", ProductDescription.online($p, "ar")], ["category_id", R.prop($p, "category_id")], ["image", (R.t(ProductImages.hasRealMain($p)) ? ImageVariants.url(R.call($p, "getRawOriginal", ["image"]), ImageVariants.THUMB) : null)], ["srcset", (R.t(ProductImages.hasRealMain($p)) ? (await ImageVariants.srcset(R.call($p, "getRawOriginal", ["image"]))) : null)], ["price", $price], ["from", $from], ["available", (R.at($have, R.int(R.prop($p, "id"))) ?? false)], ["order_url", Storefront.orderLink($whatsapp, R.prop($p, "name"), $price, $currency)]); })])), "values", []), "all", []);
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

  static shown($bid: any): any {
$bid = R.int($bid); 
return R.call(R.call(Product.query().where("business_id", $bid), "where", ["active", true]), "where", ["published", true]);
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

  static theme($key: any): any {
if ($key != null) $key = R.s($key); 
return (R.at(Storefront.THEMES, $key) ?? R.at(Storefront.THEMES, "rose"));
  }

  static url($slug: any): any {
if ($slug != null) $slug = R.s($slug); 
return (R.t($slug) ? ((("https://" + R.s($slug)) + ".") + R.s(Storefront.domain())) : null);
  }
}
R.register(Storefront)
