// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { R, F } from '../../render/runtime.js'

export class Expense extends R.Model {
  static fqcn = 'App\\Models\\Expense'
  static meta = {
    table: 'expenses',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      amount: 'decimal:3',
      spent_at: 'date',
      due_date: 'date',
      payroll_period: 'date',
      overlap_ack: 'array',
      deleted_at: 'datetime',
    },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\Expense',
    foreign: 'expense_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'مدفوع')
  }

  allocations(): any {
    return R.call(this, 'hasMany', ['App\\Models\\ExpenseBranchAllocation'])
  }

  branch(): any {
    return R.call(R.call(this, 'belongsTo', ['App\\Models\\Branch']), 'withTrashed', [])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  isPaid(): any {
    return R.prop(this, 'status') == null || R.same(R.prop(this, 'status'), Expense.PAID)
  }

  isPayroll(): any {
    return R.prop(this, 'payroll_key') != null
  }

  scopeNotPayroll($query: any): any {
    return R.call($query, 'whereNull', [
      R.s(R.call(R.call($query, 'getModel', []), 'getTable', [])) + '.payroll_key',
    ])
  }

  scopePaid($query: any): any {
    return R.call($query, 'where', [
      ($w: any): any =>
        R.call(R.call($w, 'whereNull', ['status']), 'orWhere', ['status', Expense.PAID]),
    ])
  }

  async scopePayrollVisible($query: any): Promise<any> {
    return R.t(await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PAYROLL_VIEW], true))
      ? $query
      : R.call($query, 'notPayroll', [])
  }

  scopeUnpaid($query: any): any {
    return R.call(R.call($query, 'whereNotNull', ['status']), 'where', [
      'status',
      '!=',
      Expense.PAID,
    ])
  }
}
R.register(Expense)
