// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class ExpensePrepaidRelease extends R.Model {
  static fqcn = "App\\Models\\ExpensePrepaidRelease"
  static meta = {"table":"expense_prepaid_releases","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","month":"date","amount":"decimal:3"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\ExpensePrepaidRelease","foreign":"expense_prepaid_release_id","fillable":[],"with":[],"appends":[],"events":false}

  expense(): any {

return R.call(R.call(this, "belongsTo", ["App\\Models\\Expense"]), "withTrashed", []);
  }
}
R.register(ExpensePrepaidRelease)
