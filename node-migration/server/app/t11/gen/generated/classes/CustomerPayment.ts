// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomerPayment extends R.Model {
  static fqcn = "App\\Models\\CustomerPayment"
  static meta = {"table":"customer_payments","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","occurred_at":"date","cancelled_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomerPayment","foreign":"customer_payment_id","fillable":[],"with":[],"appends":[],"events":false}

  allocations(): any {

return R.call(this, "hasMany", ["App\\Models\\CustomerPaymentAllocation"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  scopeLive($query: any): any {

return R.call($query, "whereNull", ["cancelled_at"]);
  }
}
R.register(CustomerPayment)
