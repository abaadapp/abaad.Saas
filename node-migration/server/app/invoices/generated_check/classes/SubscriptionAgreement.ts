// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SubscriptionAgreement extends R.Model {
  static fqcn = 'App\\Models\\SubscriptionAgreement'
  static meta = {
    table: 'subscription_agreements',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      features: 'array',
      limits: 'array',
      terms: 'array',
      version: 'integer',
      strict_integrations: 'boolean',
      plan_price: 'decimal:3',
      discount_value: 'decimal:3',
      setup_fee: 'decimal:3',
      agreed_total: 'decimal:3',
      renewal_price: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SubscriptionAgreement',
    foreign: 'subscription_agreement_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(SubscriptionAgreement)
