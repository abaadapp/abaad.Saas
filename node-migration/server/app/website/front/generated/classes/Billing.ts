// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { R } from '../../runtime/index.js'

export class Billing {
  static fqcn = "App\\Support\\Billing"
  static get KIND_SUBSCRIPTION(): any { return R.once(this, 'KIND_SUBSCRIPTION', () => "اشتراك") }
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوعة") }

  static async hasPaidSubscription($business: any): Promise<any> {

return (await R.call(R.call(R.call(Invoice.query().where("business_id", R.prop($business, "id")), "where", ["status", Billing.PAID]), "where", ["kind", Billing.KIND_SUBSCRIPTION]), "exists", []));
  }
}
R.register(Billing)
