// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueReturn extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueReturn'
  static meta = {
    table: 'boutique_returns',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      rate: 'decimal:2',
      unit_price: 'decimal:3',
      gross: 'decimal:3',
      amount: 'decimal:3',
      sold_at: 'datetime',
      returned_at: 'datetime',
      condition_at: 'datetime',
      decided_at: 'datetime',
      booked_at: 'date',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueReturn',
    foreign: 'boutique_return_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get SELLABLE(): any {
    return R.once(this, 'SELLABLE', () => 'sellable')
  }
  static get DAMAGED(): any {
    return R.once(this, 'DAMAGED', () => 'damaged')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get CREDIT_NOTE(): any {
    return R.once(this, 'CREDIT_NOTE', () => 'credit_note')
  }
  static get QUANTITY(): any {
    return R.once(this, 'QUANTITY', () => 'quantity')
  }
  static get AWAITING(): any {
    return R.once(this, 'AWAITING', () => 'awaiting')
  }
  static get REDUCED(): any {
    return R.once(this, 'REDUCED', () => 'reduced')
  }
  static get CLAIM(): any {
    return R.once(this, 'CLAIM', () => 'claim')
  }
  static get RECOVERED(): any {
    return R.once(this, 'RECOVERED', () => 'recovered')
  }
  static get SHOP(): any {
    return R.once(this, 'SHOP', () => 'shop')
  }
  static get REVIEW(): any {
    return R.once(this, 'REVIEW', () => 'review')
  }
  static get CANCEL(): any {
    return R.once(this, 'CANCEL', () => 'cancel')
  }

  boutique(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Boutique'])
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  settlement(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BoutiqueSettlement', 'boutique_settlement_id'])
  }
}
R.register(BoutiqueReturn)
