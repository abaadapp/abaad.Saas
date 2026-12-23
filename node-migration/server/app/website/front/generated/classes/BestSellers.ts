// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { OrderItem } from './OrderItem.js'
import { R, F } from '../../runtime/index.js'

export class BestSellers {
  static fqcn = "App\\Support\\Store\\BestSellers"

  static async quantities($businessId: any, $productIds: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(R.call(OrderItem.query(), "whereIn", ["order_id", R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "select", ["id"])]), "whereIn", ["product_id", R.call(F.collect($productIds), "all", [])]), "groupBy", ["product_id"]), "selectRaw", ["product_id, SUM(quantity) as q"]), "pluck", ["q", "product_id"]));
  }

  static async ranked($businessId: any, $shown: any): Promise<any> {
let $sold: any; $businessId = R.int($businessId); 
$sold = (await BestSellers.quantities($businessId, (await R.call($shown, "pluck", ["id"]))));
return R.call(R.call(R.call($shown, "filter", [(($p: any): any => (R.num((R.at($sold, R.prop($p, "id")) ?? 0)) > 0))]), "sortByDesc", [(($p: any): any => R.l(R.num(R.at($sold, R.prop($p, "id"))), R.prop($p, "id")))]), "values", []);
  }
}
R.register(BestSellers)
