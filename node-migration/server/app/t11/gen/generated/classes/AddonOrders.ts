// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Catalog } from './Catalog.js'
import { Agreement } from './Agreement.js'
import { R, F, DB } from '../../runtime/index.js'

export class AddonOrders {
  static fqcn = "App\\Support\\Addons\\AddonOrders"
  static get KIND_NEW(): any { return R.once(this, 'KIND_NEW', () => "new") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(AddonOrders.REQUESTED, AddonOrders.INVOICED)) }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "requested") }
  static get INVOICED(): any { return R.once(this, 'INVOICED', () => "invoiced") }

  static async modeFor($business: any, $addon: any): Promise<any> {

if (!R.t(R.prop($business, "plan_id"))) {
return null;
}
return (await R.call(R.call(R.call(DB.table("subscription_addon_plans"), "where", ["subscription_addon_id", R.prop($addon, "id")]), "where", ["plan_id", R.prop($business, "plan_id")]), "value", ["mode"]));
  }

  static async quoteOnly($business: any, $addon: any): Promise<any> {

return (R.same(R.prop($addon, "pricing"), Catalog.QUOTE) && R.t((await AddonOrders.separateIntegration($business, $addon))));
  }

  static async separateIntegration($business: any, $addon: any): Promise<any> {

return (F.in_array(R.prop($addon, "capability"), Catalog.INTEGRATIONS, true) && R.t((await Agreement.strictIntegrations($business))));
  }
}
R.register(AddonOrders)
