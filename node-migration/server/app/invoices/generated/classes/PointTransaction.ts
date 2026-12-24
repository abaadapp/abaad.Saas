// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class PointTransaction extends R.Model {
  static fqcn = 'App\\Models\\PointTransaction'
  static meta = {
    table: 'point_transactions',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PointTransaction',
    foreign: 'point_transaction_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  payment(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerPayment', 'customer_payment_id'])
  }
}
R.register(PointTransaction)
