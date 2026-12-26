// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class ExpenseBranchAllocation extends R.Model {
  static fqcn = 'App\\Models\\ExpenseBranchAllocation'
  static meta = {
    table: 'expense_branch_allocations',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', amount: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\ExpenseBranchAllocation',
    foreign: 'expense_branch_allocation_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  branch(): any {
    return R.call(R.call(this, 'belongsTo', ['App\\Models\\Branch']), 'withTrashed', [])
  }

  expense(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Expense'])
  }
}
R.register(ExpenseBranchAllocation)
