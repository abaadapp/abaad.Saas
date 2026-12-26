// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Shelf } from './Shelf.js'
import { ProductList } from './ProductList.js'
import { Category } from './Category.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StorePage } from './StorePage.js'
import { R, F } from '../../runtime/index.js'

export class RibbonUpsells {
  static fqcn = "App\\Support\\Store\\RibbonUpsells"
  static get KEY(): any { return R.once(this, 'KEY', () => "store_ribbon_upsells") }

  static async chosen($businessId: any, $current: any, $shown: any, $ids: any, $limit: any): Promise<any> {
let $candidates: any, $available: any; $businessId = R.int($businessId); $limit = R.int($limit); 
if (F.in_array(R.int(R.prop($current, "id")), $ids, true)) {
return F.collect();
}
$candidates = (await R.call(R.call(R.call($shown, "whereIn", ["id", $ids]), "with", [R.m([R.NEXT, "category:id,name,name_en"], ["variants", (($q: any): any => R.call(R.call(R.call($q, "where", ["active", true]), "orderBy", ["sort_order"]), "orderBy", ["id"]))])]), "get", []));
$available = (await Shelf.availability($businessId, R.call((await R.call($candidates, "pluck", ["id"])), "all", [])));
return R.call(R.call((await ProductList.pick(R.call($candidates, "filter", [(($p: any): any => (R.at($available, R.prop($p, "id")) ?? false))]), $ids)), "take", [$limit]), "values", []);
  }

  static async for($businessId: any, $current: any, $shown: any): Promise<any> {
let $settings: any, $manual: any, $categories: any, $candidates: any, $available: any; $businessId = R.int($businessId); 
$settings = RibbonUpsells.settings($businessId);
if (($settings == null)) {
return F.collect();
}
$manual = (await RibbonUpsells.manualIds($businessId));
if (!R.same($manual, R.l())) {
return (await RibbonUpsells.chosen($businessId, $current, $shown, $manual, R.at($settings, "limit")));
}
$categories = R.call((await R.call(R.call(Category.query().where("business_id", $businessId), "where", ["name", R.at($settings, "category")]), "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]);
if ((R.t(R.call($categories, "isEmpty", [])) || R.t(R.call($categories, "contains", [R.int(R.prop($current, "category_id"))])))) {
return F.collect();
}
$candidates = (await R.call(R.call(R.call(R.call(R.call($shown, "whereIn", ["category_id", R.call($categories, "all", [])]), "with", [R.m([R.NEXT, "category:id,name,name_en"], ["variants", (($q: any): any => R.call(R.call(R.call($q, "where", ["active", true]), "orderBy", ["sort_order"]), "orderBy", ["id"]))])]), "orderBy", ["name"]), "orderBy", ["id"]), "get", []));
$available = (await Shelf.availability($businessId, R.call((await R.call($candidates, "pluck", ["id"])), "all", [])));
return R.call(R.call(R.call($candidates, "filter", [(($p: any): any => (R.at($available, R.prop($p, "id")) ?? false))]), "take", [R.at($settings, "limit")]), "values", []);
  }

  static async manualIds($businessId: any): Promise<any> {
let $settings: any; $businessId = R.int($businessId); 
$settings = RibbonUpsells.settings($businessId);
if (($settings == null)) {
return R.l();
}
return StorePage.ids((R.at((await MarketingSettings.group($businessId, "website")), RibbonUpsells.KEY) ?? ""), R.at($settings, "limit"));
  }

  static settings($businessId: any): any {
let $row: any, $category: any, $limit: any; $businessId = R.int($businessId); 
$row = (R.at(R.arr(F.config("storefront.ribbon_product_upsells", R.l())), $businessId) ?? null);
if (!F.is_array($row)) {
return null;
}
$category = R.s((R.at($row, "category") ?? ""));
$limit = R.int((R.at($row, "limit") ?? 0));
return ((($category === "") || (R.cmp($limit, 0) <= 0)) ? null : R.m(["category", $category], ["limit", $limit]));
  }
}
R.register(RibbonUpsells)
