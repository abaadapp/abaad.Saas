// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SignupRequest extends R.Model {
  static fqcn = 'App\\Models\\SignupRequest'
  static meta = {
    table: 'signup_requests',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      payload: 'array',
      total: 'decimal:3',
      renewal_amount: 'decimal:3',
      paid_amount: 'decimal:3',
      approved_at: 'datetime',
      paid_at: 'datetime',
      completed_at: 'datetime',
      cancelled_at: 'datetime',
      settled_at: 'datetime',
      overpaid_amount: 'decimal:3',
      settlement_amount: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SignupRequest',
    foreign: 'signup_request_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  plan(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Plan'])
  }
}
R.register(SignupRequest)
