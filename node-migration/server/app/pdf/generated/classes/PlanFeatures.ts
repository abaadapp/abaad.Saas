// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Catalog } from './Catalog.js'
import { Agreement } from './Agreement.js'
import { Entitlements } from './Entitlements.js'
import { PricingPolicy } from './PricingPolicy.js'
import { R, F } from '../../runtime/index.js'

export class PlanFeatures {
  static fqcn = 'App\\Support\\PlanFeatures'
  static get ENTERPRISE(): any {
    return R.once(this, 'ENTERPRISE', () =>
      R.l(
        'enterprise_transfers',
        'enterprise_replenishment',
        'enterprise_branch_analytics',
        'enterprise_weekly_report',
        'enterprise_alerts'
      )
    )
  }

  static allowedBy($plan: any, $key: any): any {
    let $granted: any
    $key = R.s($key)
    $granted = R.prop($plan, 'capabilities')
    if (F.in_array($key, PlanFeatures.ENTERPRISE, true)) {
      return F.is_array($granted) && F.in_array($key, $granted, true)
    }
    if ($plan == null || !F.is_array($granted)) {
      return true
    }
    return F.in_array($key, $granted, true)
  }

  static async allows($business: any, $key: any): Promise<any> {
    let $sold: any, $agreed: any
    $key = R.s($key)
    $sold = F.in_array($key, Catalog.FEATURE_KEYS, true)
    if ($business != null && ($agreed = await Agreement.feature($business, $key)) != null) {
      return R.t($agreed) || (R.t($sold) && R.t(await Entitlements.active($business, $key)))
    }
    if (R.t($sold) && $business != null && R.t(PricingPolicy.isAddons($business))) {
      return await Entitlements.has($business, $key)
    }
    if (R.same($key, Catalog.POS)) {
      return true
    }
    return (
      R.t(PlanFeatures.allowedBy(await R.prop($business, 'plan'), $key)) ||
      (R.t($sold) && $business != null && R.t(await Entitlements.active($business, $key)))
    )
  }
}
R.register(PlanFeatures)
