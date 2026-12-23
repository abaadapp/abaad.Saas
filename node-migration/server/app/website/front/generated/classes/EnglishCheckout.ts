// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class EnglishCheckout {
  static fqcn = "App\\Support\\Store\\EnglishCheckout"
  static get NAME(): any { return R.once(this, 'NAME', () => "/^[A-Za-z .'’\\-]+$/u") }
  static get ADDRESS(): any { return R.once(this, 'ADDRESS', () => "/^[A-Za-z0-9 ,.'’\\-\\/#()]+$/u") }

  static messages(): any {

return R.m(["name.regex", F.__("اكتب الاسم بالإنجليزية فقط.")], ["recipient_name.regex", F.__("اكتب اسم المستلم بالإنجليزية فقط.")], ["address.regex", F.__("اكتب العنوان بالإنجليزية فقط.")]);
  }

  static on($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_english_checkout_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static rules($businessId: any, $rules: any, $pattern: any): any {
$businessId = R.int($businessId); $pattern = R.s($pattern); 
if ((($rules == null) || !R.t(EnglishCheckout.on($businessId)))) {
return $rules;
}
return F.array_merge($rules, R.l(("regex:" + R.s($pattern))));
  }
}
R.register(EnglishCheckout)
