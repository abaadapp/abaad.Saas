// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SaleLines } from './SaleLines.js'
import { ProductAddons } from './ProductAddons.js'
import { Shelf } from './Shelf.js'
import { ProductName } from './ProductName.js'
import { CategoryName } from './CategoryName.js'
import { Category } from './Category.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { ShelfOrder } from './ShelfOrder.js'
import { Product } from './Product.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOrderCatalog {
  static fqcn = "App\\Support\\WhatsAppOrderCatalog"

  static async addons($bid: any, $p: any, $lang: any): Promise<any> {
let $addons: any, $stock: any; $bid = R.int($bid); $lang = R.s($lang); 
$addons = (await ProductAddons.for($p, null, null, SaleLines.WEBSITE));
$stock = (await Shelf.availability($bid, R.call(R.call((await R.call($addons, "pluck", ["inventory_product_id"])), "filter", []), "all", [])));
return R.call(R.call(R.call(R.call($addons, "filter", [(($a: any): any => ((R.prop($a, "inventory_product_id") == null) || R.t((R.at($stock, R.int(R.prop($a, "inventory_product_id"))) ?? false))))]), "map", [(($a: any): any => R.m(["id", R.int(R.prop($a, "id"))], ["name", ProductName.display(R.prop($a, "name"), R.prop($a, "name_en"), $lang)], ["price", R.num(R.prop($a, "price"))]))]), "values", []), "all", []);
  }

  static async categories($bid: any, $lang: any): Promise<any> {
let $counts: any; $bid = R.int($bid); $lang = R.s($lang); 
$counts = (await R.call(R.call((await WhatsAppOrderCatalog.shown($bid)), "groupBy", ["category_id"]), "map", [(async ($it: any) => (await R.call($it, "count", [])))]));
return R.call(R.call(R.call(R.call((await R.call(R.call(Category.query().where("business_id", $bid), "inStoreOrder", []), "get", [])), "filter", [(($c: any): any => (R.int((R.at($counts, R.prop($c, "id")) ?? 0)) > 0))]), "map", [(($c: any): any => R.m(["id", R.int(R.prop($c, "id"))], ["name", CategoryName.display(R.prop($c, "name"), R.prop($c, "name_en"), $lang)], ["count", R.int(R.at($counts, R.prop($c, "id")))]))]), "values", []), "all", []);
  }

  static async categoryName($bid: any, $categoryId: any, $lang: any): Promise<any> {
let $c: any; $bid = R.int($bid); $categoryId = R.int($categoryId); $lang = R.s($lang); 
$c = (await R.call(R.call(Category.query().where("business_id", $bid), "whereKey", [$categoryId]), "first", []));
return (R.t($c) ? CategoryName.display(R.prop($c, "name"), R.prop($c, "name_en"), $lang) : "");
  }

  static async isCard($bid: any, $p: any): Promise<any> {
$bid = R.int($bid); 
return (await GiftCardProduct.is($bid, $p));
  }

  static async product($bid: any, $productId: any): Promise<any> {
$bid = R.int($bid); $productId = R.int($productId); 
return R.call((await WhatsAppOrderCatalog.shown($bid)), "firstWhere", ["id", $productId]);
  }

  static productName($p: any, $lang: any): any {
$lang = R.s($lang); 
return ProductName.display(R.prop($p, "name"), R.prop($p, "name_en"), $lang);
  }

  static async products($bid: any, $categoryId: any, $lang: any): Promise<any> {
let $list: any; $bid = R.int($bid); $categoryId = R.int($categoryId); $lang = R.s($lang); 
$list = R.call(R.call((await WhatsAppOrderCatalog.shown($bid)), "where", ["category_id", $categoryId]), "values", []);
$list = (await ShelfOrder.apply($bid, $list, $categoryId));
return R.call(R.call((await R.call($list, "map", [(async ($p: any) => { let $prices: any; $prices = R.call((await R.call(R.call((await R.prop($p, "variants")), "where", ["active", true]), "pluck", ["price"])), "map", [(($v: any): any => R.num($v))]);
return R.m(["id", R.int(R.prop($p, "id"))], ["name", ProductName.display(R.prop($p, "name"), R.prop($p, "name_en"), $lang)], ["price", (R.t(R.call($prices, "isEmpty", [])) ? R.num(R.call($p, "sellingPrice", [])) : R.num((await R.call($prices, "min", []))))], ["from", ((R.cmp((await R.call($prices, "count", [])), 1) > 0) && !R.same((await R.call($prices, "min", [])), (await R.call($prices, "max", []))))]); })])), "values", []), "all", []);
  }

  static async shown($bid: any): Promise<any> {
let $products: any, $stock: any; $bid = R.int($bid); 
$products = (await R.call(R.call(R.call(R.call(R.call(Product.query().where("business_id", $bid), "where", ["active", true]), "where", ["published", true]), "with", [R.l("variants", "category:id,name,name_en")]), "orderBy", ["name"]), "get", []));
$stock = (await Shelf.availability($bid, R.call((await R.call($products, "pluck", ["id"])), "all", [])));
return R.call(R.call($products, "filter", [(($p: any): any => R.t((R.at($stock, R.int(R.prop($p, "id"))) ?? false)))]), "values", []);
  }

  static async variants($p: any, $lang: any): Promise<any> {
$lang = R.s($lang); 
return R.call(R.call(R.call(R.call((await R.prop($p, "variants")), "where", ["active", true]), "values", []), "map", [(($v: any): any => R.m(["id", R.int(R.prop($v, "id"))], ["name", ((($lang === "en") && F.filled(R.prop($v, "name_en"))) ? R.s(R.prop($v, "name_en")) : R.s(R.prop($v, "name")))], ["price", R.num(R.prop($v, "price"))]))]), "all", []);
  }
}
R.register(WhatsAppOrderCatalog)
