// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class CustomerPayment extends R.Model {
  static fqcn = 'App\\Models\\CustomerPayment'
  static meta = {
    table: 'customer_payments',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', occurred_at: 'date', cancelled_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerPayment',
    foreign: 'customer_payment_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  async allocatedTotal(): Promise<any> {
    return F.round(R.num(await R.call(R.call(this, 'allocations', []), 'sum', ['amount'])), 3)
  }

  allocations(): any {
    return R.call(this, 'hasMany', ['App\\Models\\CustomerPaymentAllocation'])
  }

  bankAccount(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BankAccount'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  scopeLive($query: any): any {
    return R.call($query, 'whereNull', ['cancelled_at'])
  }

  async unallocated(): Promise<any> {
    return F.round(
      R.num(R.prop(this, 'amount')) - R.num(await R.call(this, 'allocatedTotal', [])),
      3
    )
  }
}
R.register(CustomerPayment)
