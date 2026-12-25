// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class StorePaymentIntent extends R.Model {
  static fqcn = 'App\\Models\\StorePaymentIntent'
  static meta = {
    table: 'store_payment_intents',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      payload: 'array',
      amount: 'decimal:3',
      paid_at: 'datetime',
      expires_at: 'datetime',
      refunded_at: 'datetime',
      gateway_returns: 'array',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\StorePaymentIntent',
    foreign: 'store_payment_intent_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'paid')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  expired($at: any = null): any {
    return (
      R.prop(this, 'expires_at') != null &&
      R.t(R.call(R.prop(this, 'expires_at'), 'lt', [$at ?? F.now()]))
    )
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(StorePaymentIntent)
