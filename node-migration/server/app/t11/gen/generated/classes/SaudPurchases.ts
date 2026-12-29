// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class SaudPurchases {
  static fqcn = "App\\Support\\SaudPurchases"

  static allowed($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.saud_purchases_expense_link_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }
}
R.register(SaudPurchases)
