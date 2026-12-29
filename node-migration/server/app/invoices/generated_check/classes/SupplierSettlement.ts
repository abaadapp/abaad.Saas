// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SupplierSettlement extends R.Model {
  static fqcn = 'App\\Models\\SupplierSettlement'
  static meta = {
    table: 'supplier_settlements',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', approved_at: 'datetime', approved_total: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SupplierSettlement',
    foreign: 'supplier_settlement_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\SupplierInvoice', 'settlement_id'])
  }
}
R.register(SupplierSettlement)
