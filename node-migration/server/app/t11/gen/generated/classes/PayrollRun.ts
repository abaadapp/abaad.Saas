// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PayrollRun extends R.Model {
  static fqcn = "App\\Models\\PayrollRun"
  static meta = {"table":"payroll_runs","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","period":"date","approved_at":"datetime","paid_at":"datetime","gross":"decimal:3","deductions":"decimal:3","net":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PayrollRun","foreign":"payroll_run_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  lines(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\PayrollLine"]), "orderBy", ["id"]);
  }
}
R.register(PayrollRun)
