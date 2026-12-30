// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PricingPolicy } from './PricingPolicy.js'
import { Business } from './Business.js'
import { R } from '../../runtime/index.js'

export class AdminGrants {
  static fqcn = "App\\Support\\Addons\\AdminGrants"

  static asked($business: any): any {

return (R.t(PricingPolicy.isAddons($business)) || R.same(R.prop($business, "status"), Business.AWAITING_PAYMENT));
  }
}
R.register(AdminGrants)
