// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class PurchaseOrder extends R.Model {
  static fqcn = 'App\\Models\\PurchaseOrder'
  static meta = {
    table: 'purchase_orders',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      total: 'decimal:3',
      items_subtotal: 'decimal:3',
      supplier_discount: 'decimal:3',
      shipping_cost: 'decimal:3',
      tax: 'decimal:3',
      tax_rate: 'decimal:2',
      ordered_at: 'datetime',
      expected_delivery_at: 'date',
      received_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PurchaseOrder',
    foreign: 'purchase_order_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\SupplierInvoice'])
  }

  items(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\PurchaseOrderItem']), 'orderBy', ['id'])
  }

  supplier(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Supplier'])
  }
}
R.register(PurchaseOrder)
