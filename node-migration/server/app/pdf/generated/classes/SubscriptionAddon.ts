// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class SubscriptionAddon extends R.Model {
  static fqcn = 'App\\Models\\SubscriptionAddon'
  static meta = {
    table: 'subscription_addons',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      monthly_price: 'decimal:3',
      semiannual_price: 'decimal:3',
      yearly_price: 'decimal:3',
      setup_fee: 'decimal:3',
      for_sale: 'boolean',
      for_new_merchants: 'boolean',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SubscriptionAddon',
    foreign: 'subscription_addon_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
}
R.register(SubscriptionAddon)
