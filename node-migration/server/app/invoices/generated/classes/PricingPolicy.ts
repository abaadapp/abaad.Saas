// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PricingPolicy {
  static fqcn = 'App\\Support\\Addons\\PricingPolicy'
  static get ADDONS(): any {
    return R.once(this, 'ADDONS', () => 'addons_v1')
  }
  static get POLICIES(): any {
    return R.once(this, 'POLICIES', () => R.l(PricingPolicy.LEGACY, PricingPolicy.ADDONS))
  }
  static get LEGACY(): any {
    return R.once(this, 'LEGACY', () => 'legacy')
  }

  static isAddons($business: any): any {
    return R.same(PricingPolicy.of($business), PricingPolicy.ADDONS)
  }

  static of($business: any): any {
    return F.in_array(R.prop($business, 'pricing_policy'), PricingPolicy.POLICIES, true)
      ? R.prop($business, 'pricing_policy')
      : PricingPolicy.LEGACY
  }
}
R.register(PricingPolicy)
