// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class EnglishCheckout {
  static fqcn = "App\\Support\\Store\\EnglishCheckout"
  static get ADDRESS(): any { return R.once(this, 'ADDRESS', () => "/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u") }
  static get NAME(): any { return R.once(this, 'NAME', () => "/^[A-Za-z .'’\\-]+$/u") }

  static on($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_english_checkout_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }
}
R.register(EnglishCheckout)
