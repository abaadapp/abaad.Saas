// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueComponentDue extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueComponentDue'
  static meta = {
    table: 'boutique_component_dues',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      unit_price: 'decimal:3',
      quantity: 'decimal:3',
      amount: 'decimal:3',
      occurred_at: 'datetime',
      period_at: 'datetime',
      waits: 'boolean',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueComponentDue',
    foreign: 'boutique_component_due_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get RECIPE(): any {
    return R.once(this, 'RECIPE', () => 'recipe')
  }
  static get ADDON(): any {
    return R.once(this, 'ADDON', () => 'addon')
  }
  static get DUE(): any {
    return R.once(this, 'DUE', () => 'due')
  }
  static get CREDIT(): any {
    return R.once(this, 'CREDIT', () => 'credit')
  }
  static get REVERSAL(): any {
    return R.once(this, 'REVERSAL', () => 'reversal')
  }

  boutique(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Boutique'])
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(BoutiqueComponentDue)
