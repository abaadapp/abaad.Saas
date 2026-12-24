// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Review extends R.Model {
  static fqcn = "App\\Models\\Review"
  static meta = {"table":"reviews","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","rating":"integer","replied_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Review","foreign":"review_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  async displayName(): Promise<any> {
let _t1: any, _t2: any; 
return (R.t(_t1 = R.prop((await R.prop(this, "customer")), "name")) ? _t1 : (R.t(_t2 = R.prop(this, "author_name")) ? _t2 : F.__("زائر")));
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }
}
R.register(Review)
