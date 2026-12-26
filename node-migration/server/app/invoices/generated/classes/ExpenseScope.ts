// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class ExpenseScope {
  static fqcn = 'App\\Support\\ExpenseScope'

  static journalBranch($expense: any): any {
    return R.prop($expense, 'branch_id') != null ? R.int(R.prop($expense, 'branch_id')) : null
  }
}
R.register(ExpenseScope)
