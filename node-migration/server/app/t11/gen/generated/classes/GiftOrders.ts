// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { Business } from './Business.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { R, F } from '../../runtime/index.js'

export class GiftOrders {
  static fqcn = "App\\Support\\Store\\GiftOrders"

  static occasionOptions(): any {

return F.array_map((($k: any): any => R.m(["value", $k], ["label", F.__(R.at(FlowerOrder.OCCASION_LABELS, $k))])), FlowerOrder.OCCASIONS);
  }

  static async on($businessId: any): Promise<any> {
let $business: any; $businessId = R.int($businessId); 
$business = (await Business.query().find($businessId));
if (($business == null)) {
return false;
}
if (R.t(PricingPolicy.isAddons($business))) {
return (await Entitlements.has($business, Catalog.GIFT_ORDERS));
}
return (R.t(R.prop($business, "gift_orders_enabled")) || R.t((await Entitlements.has($business, Catalog.GIFT_ORDERS))));
  }
}
R.register(GiftOrders)
