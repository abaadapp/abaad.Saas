// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { R, F } from '../../runtime/index.js'

export class ShelfOrder {
  static fqcn = "App\\Support\\Store\\ShelfOrder"
  static get KEY(): any { return R.once(this, 'KEY', () => "store_shelf_order") }
  static get CATEGORIES(): any { return R.once(this, 'CATEGORIES', () => "categories") }
  static get ALL(): any { return R.once(this, 'ALL', () => "all") }
  static get MAX(): any { return R.once(this, 'MAX', () => 1000) }

  static allowed($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_shelf_order_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static async apply($businessId: any, $products: any, $category: any): Promise<any> {
let $order: any, $ids: any; $businessId = R.int($businessId); $category = R.int($category); 
if (!R.t(ShelfOrder.allowed($businessId))) {
return $products;
}
$order = ShelfOrder.fromJson(R.s((R.at((await MarketingSettings.group($businessId, "website")), ShelfOrder.KEY) ?? "")));
$ids = ShelfOrder.listFor($order, $category);
return (($ids == null) ? $products : ShelfOrder.sort($products, $ids));
  }

  static fromJson($raw: any): any {
let $data: any, $categories: any, $id: any, $ids: any, $clean: any; $raw = R.s($raw); 
$data = F.json_decode($raw, true);
$data = (F.is_array($data) ? $data : R.l());
$categories = R.l();
L1: for (const [k1, v1] of R.each((F.is_array((R.at($data, ShelfOrder.CATEGORIES) ?? null)) ? R.at($data, ShelfOrder.CATEGORIES) : R.l()))) {
$id = k1;
$ids = v1;
if (((F.is_numeric($id) && (R.int($id) > 0)) && !R.same(($clean = ShelfOrder.ids($ids)), R.l()))) {
$categories = R.put($categories, [R.int($id)], R.cp($clean));
}
}
return R.m([ShelfOrder.ALL, ShelfOrder.ids((R.at($data, ShelfOrder.ALL) ?? R.l()))], [ShelfOrder.CATEGORIES, R.cp($categories)]);
  }

  static ids($raw: any): any {
let $out: any, $id: any; 
if (!F.is_array($raw)) {
return R.l();
}
$out = R.l();
L2: for (const [, v2] of R.each($raw)) {
$id = v2;
if ((R.t(F.is_int($id)) || (F.is_string($id) && R.t(F.ctype_digit($id))))) {
$id = R.int($id);
if (((R.cmp($id, 0) > 0) && !F.in_array($id, R.cp($out), true))) {
$out = R.put($out, [R.NEXT], R.cp($id));
}
}
}
return F.array_slice(R.cp($out), 0, ShelfOrder.MAX);
  }

  static listFor($order: any, $category: any): any {
let $ids: any; $category = R.int($category); 
$ids = ((R.cmp($category, 0) > 0) ? (R.at(R.at($order, ShelfOrder.CATEGORIES), $category) ?? R.l()) : R.at($order, ShelfOrder.ALL));
return (R.same($ids, R.l()) ? null : $ids);
  }

  static sort($products: any, $ids: any): any {
let $at: any, $after: any; 
$at = F.array_flip($ids);
$after = F.count($ids);
return R.call(R.call($products, "sortBy", [(($p: any): any => (R.at($at, R.int(R.prop($p, "id"))) ?? R.add($after, R.int(R.prop($p, "id")))))]), "values", []);
  }
}
R.register(ShelfOrder)
