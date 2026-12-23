// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class PurchaseOrderItem extends R.Model {
  static fqcn = 'App\\Models\\PurchaseOrderItem'
  static meta = {
    table: 'purchase_order_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      cost: 'decimal:3',
      discount: 'decimal:3',
      units_per_purchase_unit: 'decimal:3',
      line_total: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PurchaseOrderItem',
    foreign: 'purchase_order_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  purchaseOrder(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\PurchaseOrder'])
  }
}
R.register(PurchaseOrderItem)
