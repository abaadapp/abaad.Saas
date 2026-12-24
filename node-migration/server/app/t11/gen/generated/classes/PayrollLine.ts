// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PayrollLine extends R.Model {
  static fqcn = "App\\Models\\PayrollLine"
  static meta = {"table":"payroll_lines","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","basic":"decimal:3","allowances":"decimal:3","overtime":"decimal:3","deductions":"decimal:3","net":"decimal:3","paid_amount":"decimal:3","paid":"boolean","paid_at":"datetime","eosb_accrued":"decimal:3","sp_employer":"decimal:3","sp_employee":"decimal:3","penalty_held":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PayrollLine","foreign":"payroll_line_id","fillable":[],"with":[],"appends":[],"events":false}

  remaining(): any {

return (R.t(R.prop(this, "paid")) ? 0 : F.round(F.max(0, (R.num(R.prop(this, "net")) - R.num(R.prop(this, "paid_amount")))), 3));
  }

  run(): any {

return R.call(this, "belongsTo", ["App\\Models\\PayrollRun", "payroll_run_id"]);
  }
}
R.register(PayrollLine)
