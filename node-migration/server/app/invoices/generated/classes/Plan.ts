// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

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
      yearly_price: 'decimal:3',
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
  static get CODE_BASIC(): any {
    return R.once(this, 'CODE_BASIC', () => 'basic')
  }
}
R.register(Plan)
