// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Shelf {
  static fqcn = "App\\Support\\Website\\Shelf"

  static async availability($businessId: any, $productIds: any): Promise<any> {
let $ids: any, $rows: any, $out: any, $row: any; $businessId = R.int($businessId); 
$ids = F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $productIds))));
if (R.same($ids, R.l())) {
return R.l();
}
if (R.t((await Shelf.sellsBelowZero($businessId)))) {
return F.array_fill_keys($ids, true);
}
$rows = (await R.call(R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", $ids]), "withCount", ["recipeItems"]), "get", [R.l("id", "quantity", "tracks_stock")]));
$out = R.cp(F.array_fill_keys($ids, false));
L1: for (const [, v1] of R.each($rows)) {
$row = v1;
$out = R.put($out, [R.int(R.prop($row, "id"))], R.cp(((!R.t(R.call($row, "tracksStock", [])) || (R.int(R.prop($row, "recipe_items_count")) > 0)) || (R.int(R.prop($row, "quantity")) > 0))));
}
return $out;
  }

  static async sellsBelowZero($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "allow_negative_stock"]), "value", ["value"]))) === "1");
  }
}
R.register(Shelf)
