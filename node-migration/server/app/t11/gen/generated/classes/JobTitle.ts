// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Roles } from './Roles.js'
import { R, F } from '../../runtime/index.js'

export class JobTitle extends R.Model {
  static fqcn = "App\\Models\\JobTitle"
  static meta = {"table":"job_titles","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\JobTitle","foreign":"job_title_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  static async seedDefaults($businessId: any): Promise<any> {
let $covered: any, $role: any, $label: any; $businessId = R.int($businessId); 
$covered = R.call((await R.call(JobTitle.query().where("business_id", $businessId), "pluck", ["role"])), "all", []);
L1: for (const [k1, v1] of R.each(Roles.staffNames())) {
$role = k1;
$label = v1;
if (F.in_array($role, $covered, true)) {
continue L1;
}
(await JobTitle.query().firstOrCreate(R.m(["business_id", $businessId], ["name", $label]), R.m(["role", $role])));
}
  }
}
R.register(JobTitle)
