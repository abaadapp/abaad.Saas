// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerPaymentLink extends R.Model {
  static fqcn = 'App\\Models\\CustomerPaymentLink'
  static meta = {
    table: 'customer_payment_links',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      amount: 'decimal:3',
      is_live: 'boolean',
      expires_at: 'datetime',
      paid_at: 'datetime',
      cancelled_at: 'datetime',
      meta: 'array',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerPaymentLink',
    foreign: 'customer_payment_link_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get FAILED(): any {
    return R.once(this, 'FAILED', () => 'failed')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'paid')
  }
  static get EXPIRED(): any {
    return R.once(this, 'EXPIRED', () => 'expired')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(R.call(this, 'belongsTo', ['App\\Models\\Customer']), 'withTrashed', [])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  open(): any {
    return (
      R.same(R.prop(this, 'status'), CustomerPaymentLink.PENDING) &&
      (R.prop(this, 'expires_at') == null ||
        R.t(R.call(R.prop(this, 'expires_at'), 'isFuture', [])))
    )
  }

  payment(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerPayment', 'customer_payment_id'])
  }
}
R.register(CustomerPaymentLink)
