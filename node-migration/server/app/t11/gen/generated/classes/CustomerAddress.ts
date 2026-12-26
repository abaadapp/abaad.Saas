// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class CustomerAddress extends R.Model {
  static fqcn = "App\\Models\\CustomerAddress"
  static meta = {"table":"customer_addresses","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","is_default":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomerAddress","foreign":"customer_address_id","fillable":[],"with":[],"appends":[],"events":false}

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  getLineAttribute(): any {

return (R.s(R.call(R.call(F.collect(R.l(R.prop(this, "city"), R.prop(this, "area"))), "filter", []), "implode", [" - "])) + R.s((R.t(R.prop(this, "street")) ? ("، " + R.s(R.prop(this, "street"))) : "")));
  }
}
R.register(CustomerAddress)
