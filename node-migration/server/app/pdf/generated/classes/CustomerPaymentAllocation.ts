// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class CustomerPaymentAllocation extends R.Model {
  static fqcn = 'App\\Models\\CustomerPaymentAllocation'
  static meta = {
    table: 'customer_payment_allocations',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerPaymentAllocation',
    foreign: 'customer_payment_allocation_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  payment(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerPayment', 'customer_payment_id'])
  }
}
R.register(CustomerPaymentAllocation)
