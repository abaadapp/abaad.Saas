// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Billing } from './Billing.js'
import { R } from '../../runtime/index.js'

export class Subscription extends R.Model {
  static fqcn = "App\\Models\\Subscription"
  static meta = {"table":"subscriptions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","starts_at":"date","ends_at":"date","amount":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Subscription","foreign":"subscription_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  invoice(): any {

return R.call(this, "belongsTo", ["App\\Models\\Invoice"]);
  }

  plan(): any {

return R.call(this, "belongsTo", ["App\\Models\\Plan"]);
  }

  scopeGranted($query: any): any {

return R.call(R.call($query, "whereNotIn", ["status", R.l(Billing.SUB_PENDING, Billing.SUB_CANCELLED)]), "whereNotNull", ["ends_at"]);
  }
}
R.register(Subscription)
