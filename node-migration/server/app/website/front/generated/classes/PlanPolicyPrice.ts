// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PlanPolicyPrice extends R.Model {
  static fqcn = "App\\Models\\PlanPolicyPrice"
  static meta = {"table":"plan_policy_prices","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","monthly_price":"decimal:3","semiannual_price":"decimal:3","yearly_price":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PlanPolicyPrice","foreign":"plan_policy_price_id","fillable":[],"with":[],"appends":[],"events":false}

  plan(): any {

return R.call(this, "belongsTo", ["App\\Models\\Plan"]);
  }
}
R.register(PlanPolicyPrice)
