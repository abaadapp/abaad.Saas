// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class Supplier extends R.Model {
  static fqcn = 'App\\Models\\Supplier'
  static meta = {
    table: 'suppliers',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Supplier',
    foreign: 'supplier_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\SupplierInvoice'])
  }

  async outstanding(): Promise<any> {
    return F.round(
      R.num(await R.call(R.call(R.call(this, 'invoices', []), 'owed', []), 'sum', ['total'])) -
        R.num(await R.call(R.call(R.call(this, 'invoices', []), 'owed', []), 'sum', ['paid'])),
      3
    )
  }

  purchaseOrders(): any {
    return R.call(this, 'hasMany', ['App\\Models\\PurchaseOrder'])
  }
}
R.register(Supplier)
