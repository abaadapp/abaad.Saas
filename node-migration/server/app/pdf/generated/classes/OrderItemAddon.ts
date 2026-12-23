// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class OrderItemAddon extends R.Model {
  static fqcn = 'App\\Models\\OrderItemAddon'
  static meta = {
    table: 'order_item_addons',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      unit_price: 'decimal:3',
      total: 'decimal:3',
      cost: 'decimal:3',
      quantity: 'integer',
      inventory_quantity: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderItemAddon',
    foreign: 'order_item_addon_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  addon(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Addon'])
  }
}
R.register(OrderItemAddon)
