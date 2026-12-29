// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class AddonOrder extends R.Model {
  static fqcn = 'App\\Models\\AddonOrder'
  static meta = {
    table: 'addon_orders',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', unit_price: 'decimal:3', amount: 'decimal:3', decided_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\AddonOrder',
    foreign: 'addon_order_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  addon(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\SubscriptionAddon', 'subscription_addon_id'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Invoice'])
  }
}
R.register(AddonOrder)
