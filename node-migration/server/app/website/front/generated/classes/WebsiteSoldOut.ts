// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { R, F } from '../../runtime/index.js'

export class WebsiteSoldOut {
  static fqcn = "App\\Support\\Store\\WebsiteSoldOut"

  static allowed($businessId: any): any {
$businessId = R.int($businessId); 
return F.in_array($businessId, F.array_map("intval", R.arr(F.config("storefront.website_sold_out_businesses", R.l()))), true);
  }

  static async inCart($businessId: any, $items: any): Promise<any> {
let $ids: any; $businessId = R.int($businessId); 
$ids = R.call(R.call(R.call(R.call(R.call(F.collect((F.is_array($items) ? $items : R.l())), "map", [(($i: any): any => (F.is_array($i) ? R.int((R.at($i, "id") ?? 0)) : 0))]), "filter", []), "unique", []), "values", []), "all", []);
if ((R.same($ids, R.l()) || !R.t(WebsiteSoldOut.allowed($businessId)))) {
return R.l();
}
return R.call(R.call(R.call((await R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", $ids]), "where", ["published", true]), "where", ["website_sold_out", true]), "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "values", []), "all", []);
  }

  static of($product: any): any {

return (R.t(R.prop($product, "website_sold_out")) && R.t(WebsiteSoldOut.allowed(R.int(R.prop($product, "business_id")))));
  }
}
R.register(WebsiteSoldOut)
