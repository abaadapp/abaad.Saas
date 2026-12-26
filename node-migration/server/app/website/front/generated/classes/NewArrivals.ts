// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StorePage } from './StorePage.js'
import { R, F } from '../../runtime/index.js'

export class NewArrivals {
  static fqcn = "App\\Support\\Store\\NewArrivals"

  static allowed($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_curated_new_arrivals_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static automatic($shown: any): any {

return R.call(R.call(R.call($shown, "sortByDesc", ["id"]), "take", [StorePage.NEW_ARRIVALS]), "values", []);
  }

  static async pick($businessId: any, $shown: any): Promise<any> {
let $automatic: any, $byId: any, $chosen: any; $businessId = R.int($businessId); 
$automatic = NewArrivals.automatic($shown);
if ((!R.t(NewArrivals.allowed($businessId)) || !R.same((await StorePage.newArrivalsMode($businessId)), StorePage.NEW_MANUAL))) {
return $automatic;
}
$byId = R.call($shown, "keyBy", ["id"]);
$chosen = R.call(R.call((await R.call(F.collect((await StorePage.newArrivalIds($businessId))), "map", [(async ($id: any) => { $id = R.int($id); return (await R.call($byId, "get", [$id])) })])), "filter", []), "values", []);
return (R.t(R.call($chosen, "isNotEmpty", [])) ? $chosen : $automatic);
  }
}
R.register(NewArrivals)
