// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Plan extends R.Model {
  static fqcn = 'App\\Models\\Plan'
  static meta = {
    table: 'plans',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      features: 'array',
      capabilities: 'array',
      is_popular: 'boolean',
      monthly_price: 'decimal:3',
      semiannual_price: 'decimal:3',
      yearly_price: 'decimal:3',
      for_new_subscriptions: 'boolean',
      for_combined: 'boolean',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Plan',
    foreign: 'plan_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get BASIC_CODES(): any {
    return R.once(this, 'BASIC_CODES', () => R.l(Plan.CODE_BASIC, Plan.CODE_ECOMMERCE))
  }
  static get CODE_BASIC(): any {
    return R.once(this, 'CODE_BASIC', () => 'basic')
  }
  static get CODE_ECOMMERCE(): any {
    return R.once(this, 'CODE_ECOMMERCE', () => 'ecommerce_basic')
  }

  static cyclePrices($monthly: any, $semiannual: any, $yearly: any): any {
    return R.m(
      ['monthly', R.num($monthly)],
      ['semiannual', $semiannual == null ? F.round(R.num($monthly) * 6, 3) : R.num($semiannual)],
      ['yearly', R.num($yearly)]
    )
  }

  isBasic(): any {
    return F.in_array(R.prop(this, 'code'), Plan.BASIC_CODES, true)
  }
}
R.register(Plan)
