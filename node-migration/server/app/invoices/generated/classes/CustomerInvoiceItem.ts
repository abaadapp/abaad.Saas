// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerInvoiceItem extends R.Model {
  static fqcn = 'App\\Models\\CustomerInvoiceItem'
  static meta = {
    table: 'customer_invoice_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', details: 'array' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerInvoiceItem',
    foreign: 'customer_invoice_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  addon(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Addon'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  parent(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoiceItem', 'parent_item_id'])
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(CustomerInvoiceItem)
