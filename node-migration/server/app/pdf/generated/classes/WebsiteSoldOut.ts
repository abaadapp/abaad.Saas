// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class WebsiteSoldOut {
  static fqcn = 'App\\Support\\Store\\WebsiteSoldOut'

  static allowed($businessId: any): any {
    $businessId = R.int($businessId)
    return F.in_array(
      $businessId,
      F.array_map('intval', R.arr(F.config('storefront.website_sold_out_businesses', R.l()))),
      true
    )
  }

  static of($product: any): any {
    return (
      R.t(R.prop($product, 'website_sold_out')) &&
      R.t(WebsiteSoldOut.allowed(R.int(R.prop($product, 'business_id'))))
    )
  }
}
R.register(WebsiteSoldOut)
