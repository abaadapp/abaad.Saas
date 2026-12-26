// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class WebsiteSoldOut {
  static fqcn = "App\\Support\\Store\\WebsiteSoldOut"

  static allowed($businessId: any): any {
$businessId = R.int($businessId); 
return F.in_array($businessId, F.array_map("intval", R.arr(F.config("storefront.website_sold_out_businesses", R.l()))), true);
  }
}
R.register(WebsiteSoldOut)
