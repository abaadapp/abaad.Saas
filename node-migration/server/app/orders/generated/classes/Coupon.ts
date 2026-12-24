// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Coupon extends R.Model {
  static fqcn = 'App\\Models\\Coupon'
  static meta = {
    table: 'coupons',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      value: 'decimal:3',
      min_order: 'decimal:3',
      expires_at: 'datetime',
      active: 'boolean',
      per_customer_since: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Coupon',
    foreign: 'coupon_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
}
R.register(Coupon)
