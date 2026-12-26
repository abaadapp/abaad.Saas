// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerPhone } from './CustomerPhone.js'
import { R } from '../../runtime/index.js'

export class Customer extends R.Model {
  static fqcn = "App\\Models\\Customer"
  static meta = {"table":"customers","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\Customer","foreign":"customer_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {
let $forget: any; 
$forget = (async ($c: any) => (R.t(R.prop($c, "business_id")) ? (await CustomerPhone.forget(R.int(R.prop($c, "business_id")))) : null));
R.on(this, 'saved', $forget);
R.on(this, 'deleted', $forget);
R.on(this, 'restored', $forget);
  }

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  orders(): any {

return R.call(this, "hasMany", ["App\\Models\\Order"]);
  }
}
R.register(Customer)
