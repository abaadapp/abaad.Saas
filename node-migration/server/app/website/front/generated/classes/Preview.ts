// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Media } from './Media.js'
import { OrderItem } from './OrderItem.js'
import { Product } from './Product.js'
import { MerchantData } from './MerchantData.js'
import { Category } from './Category.js'
import { CategoryName } from './CategoryName.js'
import { ImageVariants } from './ImageVariants.js'
import { Setting } from './Setting.js'
import { SetLocale } from './SetLocale.js'
import { Shelf } from './Shelf.js'
import { PaymentMethods } from './PaymentMethods.js'
import { ProductName } from './ProductName.js'
import { ProductDescription } from './ProductDescription.js'
import { Publication } from './Publication.js'
import { Demo } from './Demo.js'
import { Blueprints } from './Blueprints.js'
import { Review } from './Review.js'
import { Sections } from './Sections.js'
import { Seasons } from './Seasons.js'
import { R, F } from '../../runtime/index.js'

export class Preview {
  static fqcn = "App\\Support\\Website\\Preview"
  static get MAX(): any { return R.once(this, 'MAX', () => 24) }
  static get CATALOG_MAX(): any { return R.once(this, 'CATALOG_MAX', () => 200) }

  static absoluteSeo($seo: any): any {
$seo = R.cp($seo); 
if ((($seo == null) || !(R.at($seo, "image") != null))) {
return $seo;
}
$seo = R.put($seo, ["image"], R.cp((Media.url(R.s(R.at($seo, "image"))) ?? "")));
return $seo;
  }

  static async bestSellers($businessId: any, $limit: any, $days: any, $locale: any): Promise<any> {
let $ids: any, $products: any; $businessId = R.int($businessId); $limit = R.int($limit); $days = R.int($days); $locale = R.s($locale); 
$ids = (await R.call(R.call(R.call(R.call(R.call(R.call(OrderItem.query().whereHas("order", (($q: any): any => R.call(R.call(R.call($q, "where", ["business_id", $businessId]), "sold", []), "where", ["ordered_at", ">=", R.call(F.now(), "subDays", [F.max(7, $days)])]))), "whereNotNull", ["product_id"]), "groupBy", ["product_id"]), "orderByRaw", ["SUM(quantity) DESC"]), "orderBy", ["product_id"]), "limit", [$limit]), "pluck", ["product_id"]));
if (R.t(R.call($ids, "isEmpty", []))) {
return R.l();
}
$products = R.call(F.collect((await Preview.onShelf($businessId, (await R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["active", true]), "where", ["published", true]), "whereIn", ["id", $ids]), "get", [R.l("id", "name", "name_en", "description", "description_en", "description_web_enabled", "price", "discount", "image", "category_id")])), $locale))), "keyBy", ["id"]);
return R.call(R.call(R.call(R.call($ids, "map", [(($id: any): any => (R.at($products, $id) ?? null))]), "filter", []), "values", []), "all", []);
  }

  static async brand($businessId: any, $snapshot: any, $locale: any = null): Promise<any> {
let $identity: any; $businessId = R.int($businessId); if ($locale != null) $locale = R.s($locale); 
$locale ??= (await Preview.locale($businessId));
$identity = (await MerchantData.identity($businessId));
return R.m(["name", (R.at($snapshot, "name") ?? R.at($identity, "name"))], ["logo", Media.url(R.at($identity, "logo"))], ["tagline", R.at($identity, "tagline")], ["phone", R.at($identity, "phone")], ["email", R.at($identity, "email")], ["address", R.at($identity, "address")], ["whatsapp", R.at($identity, "whatsapp")], ["social", Preview.social($snapshot, $identity, $locale)], ["payments", (await Preview.payments($businessId, $locale))]);
  }

  static async categories($businessId: any, $limit: any, $locale: any): Promise<any> {
let $rows: any, $covers: any; $businessId = R.int($businessId); $limit = R.int($limit); $locale = R.s($locale); 
$rows = (await R.call(R.call(R.call(Category.query().where("business_id", $businessId), "orderBy", ["name"]), "limit", [F.max($limit, Preview.MAX)]), "get", [R.l("id", "name", "name_en", "icon", "color")]));
$covers = (await Preview.covers($businessId, R.call((await R.call($rows, "pluck", ["id"])), "all", [])));
return R.call(R.call($rows, "map", [(($c: any): any => R.m(["id", R.prop($c, "id")], ["name", CategoryName.display(R.prop($c, "name"), R.prop($c, "name_en"), $locale)], ["icon", R.prop($c, "icon")], ["color", R.prop($c, "color")], ["image", (R.at($covers, R.int(R.prop($c, "id"))) ?? null)]))]), "all", []);
  }

  static async covers($businessId: any, $ids: any): Promise<any> {
let $out: any, $rows: any, $product: any, $key: any, $url: any; $businessId = R.int($businessId); 
if (R.same($ids, R.l())) {
return R.l();
}
$out = R.l();
$rows = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["category_id", $ids]), "where", ["active", true]), "where", ["published", true]), "whereNotNull", ["image"]), "where", ["image", "!=", ""]), "orderByDesc", ["id"]), "limit", [300]), "get", [R.l("id", "category_id", "image")]));
L1: for (const [, v1] of R.each($rows)) {
$product = v1;
$key = R.int(R.prop($product, "category_id"));
if ((R.at($out, $key) != null)) {
continue L1;
}
$url = Preview.image($product, ImageVariants.THUMB);
if (($url != null)) {
$out = R.put($out, [$key], R.cp($url));
}
}
return $out;
  }

  static image($p: any, $side: any = ImageVariants.DISPLAY): any {
let $raw: any; $side = R.int($side); 
$raw = R.s(R.call($p, "getRawOriginal", ["image"]));
return (F.str_contains($raw, "picsum.photos") ? null : Media.url(ImageVariants.url($raw, $side)));
  }

  static items($section: any, $bag: any): any {
let $limit: any, _t1: any; 
$limit = Preview.limitOf($section);
return (_t1 = R.at($section, "type"), (_t1 === "product_catalog") ? F.array_slice(R.at($bag, "products"), 0, $limit) : (_t1 === "featured_products") ? Preview.pick(R.at($bag, "products"), (R.at(R.at($section, "data"), "product_ids") ?? R.l()), $limit) : (_t1 === "latest_products") ? F.array_slice(R.at($bag, "products"), 0, $limit) : (_t1 === "best_sellers") ? F.array_slice(R.at($bag, "best"), 0, $limit) : (_t1 === "categories") ? F.array_slice(R.at($bag, "categories"), 0, $limit) : (_t1 === "testimonials") ? F.array_slice(F.array_values(F.array_filter(R.at($bag, "reviews"), (($r: any): any => (R.cmp(R.at($r, "rating"), R.int((R.at(R.at($section, "data"), "min_rating") ?? 4))) >= 0)))), 0, $limit) : null);
  }

  static limitOf($section: any): any {
let $cap: any; 
$cap = (((R.at($section, "type") ?? "") === "product_catalog") ? Preview.CATALOG_MAX : Preview.MAX);
return F.min($cap, F.max(1, R.int((R.at(R.at($section, "data"), "limit") ?? 8))));
  }

  static async locale($businessId: any): Promise<any> {
let $locale: any; $businessId = R.int($businessId); 
$locale = (await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "locale"]), "value", ["value"]));
return (F.in_array($locale, SetLocale.SUPPORTED, true) ? $locale : "ar");
  }

  static needs($snapshot: any): any {
let $needs: any, $page: any, $section: any, $limit: any, _t1: any, _t2: any, _t3: any, _t4: any, _t5: any, _t6: any, _t7: any; 
$needs = R.m(["products", 0], ["categories", 0], ["reviews", 0], ["best", 0], ["best_days", 90]);
L2: for (const [, v2] of R.each((R.at($snapshot, "pages") ?? R.l()))) {
$page = v2;
L3: for (const [, v3] of R.each((R.at($page, "sections") ?? R.l()))) {
$section = v3;
if (((R.at($section, "visible") ?? true) === false)) {
continue L3;
}
$limit = Preview.limitOf($section);
(_t1 = R.at($section, "type"), (_t1 === "product_catalog") ? (_t2 = R.cp(F.max(R.at($needs, "products"), $limit)), $needs = R.put($needs, ["products"], _t2), _t2) : (_t1 === "featured_products" || _t1 === "latest_products") ? (_t3 = R.cp(F.max(R.at($needs, "products"), R.add($limit, F.count((R.at(R.at($section, "data"), "product_ids") ?? R.l()))))), $needs = R.put($needs, ["products"], _t3), _t3) : (_t1 === "best_sellers") ? R.l((_t4 = R.cp(F.max(R.at($needs, "best"), $limit)), $needs = R.put($needs, ["best"], _t4), _t4), (_t5 = R.cp(F.max(R.at($needs, "best_days"), R.int((R.at(R.at($section, "data"), "days") ?? 90)))), $needs = R.put($needs, ["best_days"], _t5), _t5)) : (_t1 === "categories") ? (_t6 = R.cp(F.max(R.at($needs, "categories"), $limit)), $needs = R.put($needs, ["categories"], _t6), _t6) : (_t1 === "testimonials") ? (_t7 = R.cp(F.max(R.at($needs, "reviews"), $limit)), $needs = R.put($needs, ["reviews"], _t7), _t7) : null);
}
}
return $needs;
  }

  static async onShelf($businessId: any, $rows: any, $locale: any): Promise<any> {
let $have: any; $businessId = R.int($businessId); $locale = R.s($locale); 
$have = (await Shelf.availability($businessId, R.call((await R.call($rows, "pluck", ["id"])), "all", [])));
return R.call(R.call((await R.call(R.call($rows, "filter", [(($p: any): any => (R.at($have, R.int(R.prop($p, "id"))) ?? false))]), "map", [(async ($p: any) => (await Preview.product($p, $locale)))])), "values", []), "all", []);
  }

  static async payments($businessId: any, $locale: any): Promise<any> {
$businessId = R.int($businessId); $locale = R.s($locale); 
return F.array_values(F.array_map((($label: any): any => F.trans($label, R.l(), $locale)), (await PaymentMethods.enabledFor($businessId))));
  }

  static pick($products: any, $ids: any, $limit: any): any {
let $byId: any; $limit = R.int($limit); 
if (R.same($ids, R.l())) {
return F.array_slice($products, 0, $limit);
}
$byId = R.call(F.collect($products), "keyBy", ["id"]);
return R.call(R.call(R.call(R.call(R.call(F.collect($ids), "map", [(($id: any): any => (R.at($byId, $id) ?? null))]), "filter", []), "take", [$limit]), "values", []), "all", []);
  }

  static async product($p: any, $locale: any): Promise<any> {
let $price: any, $discount: any; $locale = R.s($locale); 
$price = F.round(R.num(R.prop($p, "price")), 3);
$discount = F.round(R.num(R.prop($p, "discount")), 2);
return R.m(["id", R.prop($p, "id")], ["name", ProductName.display(R.prop($p, "name"), R.prop($p, "name_en"), $locale)], ["other_name", ProductName.other(R.prop($p, "name"), R.prop($p, "name_en"), $locale)], ["excerpt", F.mb_substr(ProductDescription.online($p, $locale), 0, 120)], ["price", $price], ["was", ((R.cmp($discount, 0) > 0) ? $price : null)], ["final", ((R.cmp($discount, 0) > 0) ? F.round((R.num($price) * (1 - R.div(R.num($discount), 100))), 3) : $price)], ["image", Preview.image($p)], ["thumb", Preview.image($p, ImageVariants.THUMB)], ["srcset", ((Preview.image($p) == null) ? null : (await ImageVariants.srcset(R.call($p, "getRawOriginal", ["image"]), (($u: any): any => Media.url($u)))))], ["category_id", R.prop($p, "category_id")]);
  }

  static async products($businessId: any, $limit: any, $locale: any): Promise<any> {
let $rows: any; $businessId = R.int($businessId); $limit = R.int($limit); $locale = R.s($locale); 
$rows = (await R.call(R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["active", true]), "where", ["published", true]), "orderByDesc", ["id"]), "limit", [F.max($limit, Preview.MAX)]), "get", [R.l("id", "name", "name_en", "description", "description_en", "description_web_enabled", "price", "discount", "image", "category_id")]));
return (await Preview.onShelf($businessId, $rows, $locale));
  }

  static async resolve($snapshot: any, $businessId: any): Promise<any> {
let $needs: any, $locale: any, $bag: any, $page: any, $section: any, $slot: any; $snapshot = R.cp($snapshot); $businessId = R.int($businessId); 
$snapshot = R.cp((await Publication.upgrade(R.cp($snapshot))));
$needs = Preview.needs(R.cp($snapshot));
$locale = (await Preview.locale($businessId));
$bag = R.m(["products", (R.t(R.at($needs, "products")) ? (await Preview.products($businessId, R.at($needs, "products"), $locale)) : R.l())], ["categories", (R.t(R.at($needs, "categories")) ? (await Preview.categories($businessId, R.at($needs, "categories"), $locale)) : R.l())], ["reviews", (R.t(R.at($needs, "reviews")) ? (await Preview.reviews($businessId, R.at($needs, "reviews"))) : R.l())], ["best", (R.t(R.at($needs, "best")) ? (await Preview.bestSellers($businessId, R.at($needs, "best"), R.at($needs, "best_days"), $locale)) : R.l())]);
L4: for (const [k4] of R.each(R.at($snapshot, "pages"))) {
$page = R.cp(R.at(R.at($snapshot, "pages"), k4))
try {
L5: for (const [k5] of R.each(R.at($page, "sections"))) {
$section = R.cp(R.at(R.at($page, "sections"), k5))
try {
$section = R.put($section, ["items"], R.cp(Preview.items(R.cp($section), $bag)));
$section = R.put($section, ["data"], R.cp(Media.absolute(R.at($section, "type"), (R.at($section, "data") ?? R.l()))));
} finally { $page = R.put($page, ["sections", k5], $section) }
}
$section = undefined;
} finally { $snapshot = R.put($snapshot, ["pages", k4], $page) }
}
$page = undefined;
$snapshot = R.cp((await Preview.withSeasons(R.cp($snapshot), $businessId, $locale)));
L6: for (const [k6] of R.each(R.at($snapshot, "globals"))) {
$slot = R.cp(R.at(R.at($snapshot, "globals"), k6))
try {
$slot = R.put($slot, ["data"], R.cp(Media.absolute(R.at($slot, "type"), (R.at($slot, "data") ?? R.l()))));
} finally { $snapshot = R.put($snapshot, ["globals", k6], $slot) }
}
$slot = undefined;
$snapshot = R.put($snapshot, ["seo"], R.cp(Preview.absoluteSeo((R.at($snapshot, "seo") ?? null))));
L7: for (const [k7] of R.each(R.at($snapshot, "pages"))) {
$page = R.cp(R.at(R.at($snapshot, "pages"), k7))
try {
$page = R.put($page, ["seo"], R.cp(Preview.absoluteSeo((R.at($page, "seo") ?? null))));
} finally { $snapshot = R.put($snapshot, ["pages", k7], $page) }
}
$page = undefined;
$snapshot = R.put($snapshot, ["data"], R.cp($bag));
$snapshot = R.put($snapshot, ["brand"], R.cp((await Preview.brand($businessId, R.cp($snapshot), $locale))));
$snapshot = R.put($snapshot, ["currency"], R.cp((await Demo.currencyFor($businessId))));
$snapshot = R.put($snapshot, ["locale"], R.cp($locale));
$snapshot = R.put($snapshot, ["dir"], R.cp((($locale === "en") ? "ltr" : "rtl")));
$snapshot = R.put($snapshot, ["commerce"], R.cp((await Publication.commerceFor(R.s((R.at($snapshot, "goal") ?? Blueprints.STORE)), $businessId))));
return $snapshot;
  }

  static async reviews($businessId: any, $limit: any): Promise<any> {
$businessId = R.int($businessId); $limit = R.int($limit); 
return R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(Review.query().where("business_id", $businessId), "testimonial", []), "with", ["customer:id,name"]), "orderByDesc", ["id"]), "limit", [F.max($limit, Preview.MAX)]), "get", [R.l("id", "customer_id", "author_name", "rating", "comment")])), "map", [(async ($r: any) => R.m(["author", (await R.call($r, "displayName", []))], ["rating", R.int(R.prop($r, "rating"))], ["comment", F.mb_substr(R.s(R.prop($r, "comment")), 0, 300)]))])), "all", []);
  }

  static social($snapshot: any, $identity: any, $locale: any): any {
let $out: any, $page: any, $section: any, $account: any; $locale = R.s($locale); 
$out = R.l();
L8: for (const [, v8] of R.each((R.at($snapshot, "pages") ?? R.l()))) {
$page = v8;
L9: for (const [, v9] of R.each((R.at($page, "sections") ?? R.l()))) {
$section = v9;
if ((((R.at($section, "type") ?? "") !== "social") || ((R.at($section, "visible") ?? true) === false))) {
continue L9;
}
L10: for (const [, v10] of R.each((R.at(R.at($section, "data"), "accounts") ?? R.l()))) {
$account = v10;
$out = R.put($out, [R.s((R.at($account, "network") ?? ""))], R.s((R.at($account, "value") ?? "")));
}
}
}
if (((R.at($identity, "instagram") !== "") && !(R.at($out, "instagram") != null))) {
$out = R.put($out, ["instagram"], R.cp(R.at($identity, "instagram")));
}
return R.call(R.call(R.call(R.call(F.collect(R.cp($out)), "filter", [(($value: any, $network: any): any => (($value !== "") && (R.at(Sections.NETWORKS, $network) != null)))]), "map", [(($value: any, $network: any): any => R.m(["network", $network], ["value", $value], ["url", (R.s(R.at(R.at(Sections.NETWORKS, $network), "base")) + R.s($value))], ["label", F.trans(R.at(R.at(Sections.NETWORKS, $network), "label"), R.l(), $locale)]))]), "values", []), "all", []);
  }

  static async withSeasons($snapshot: any, $businessId: any, $locale: any): Promise<any> {
let $seasons: any, $sections: any, $season: any, $ids: any, $rows: any, $items: any, $home: any, $existing: any; $snapshot = R.cp($snapshot); $businessId = R.int($businessId); $locale = R.s($locale); 
$seasons = (await Seasons.forWebsite($businessId));
if ((R.t(R.call($seasons, "isEmpty", [])) || !R.t(R.at($snapshot, "pages")))) {
return $snapshot;
}
$sections = R.l();
L11: for (const [, v11] of R.each($seasons)) {
$season = v11;
$ids = R.call(R.call((await R.call((await R.prop($season, "products")), "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "all", []);
if (R.same($ids, R.l())) {
continue L11;
}
$rows = (await R.call(R.call(R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["active", true]), "where", ["published", true]), "whereIn", ["id", $ids]), "orderByDesc", ["id"]), "limit", [Preview.CATALOG_MAX]), "get", [R.l("id", "name", "name_en", "description", "description_en", "description_web_enabled", "price", "discount", "image", "category_id")]));
$items = (await Preview.onShelf($businessId, $rows, $locale));
if (R.same($items, R.l())) {
continue L11;
}
$sections = R.put($sections, [R.NEXT], R.m(["id", ("season-" + R.s(R.prop($season, "id")))], ["type", "featured_products"], ["visible", true], ["data", R.m(["title", R.prop($season, "name")], ["eyebrow", F.__("منتجات مختارة لهذا الموسم")], ["layout", "auto"], ["product_ids", F.array_column($items, "id")], ["limit", F.count($items)], ["columns", "4"])], ["items", $items]));
}
if (R.same($sections, R.l())) {
return $snapshot;
}
($home = R.ref(R.ref($snapshot, "pages"), 0));
$existing = R.cp(R.arr((R.at($home, "sections") ?? R.l())));
F.array_splice($existing, F.min(1, F.count(R.cp($existing))), 0, R.cp($sections));
$home = R.put($home, ["sections"], R.cp(F.array_values(R.cp($existing))));
$home = undefined;
return $snapshot;
  }
}
R.register(Preview)
