// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { R, F } from '../../runtime/index.js'

export class SupplierInvoice extends R.Model {
  static fqcn = 'App\\Models\\SupplierInvoice'
  static meta = {
    table: 'supplier_invoices',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      issued_at: 'date',
      due_at: 'date',
      subtotal: 'decimal:3',
      tax: 'decimal:3',
      total: 'decimal:3',
      paid: 'decimal:3',
      approved_at: 'datetime',
      rejected_at: 'datetime',
      override_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\SupplierInvoice',
    foreign: 'supplier_invoice_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  outstanding(): any {
    return F.round(F.max(0, R.num(R.prop(this, 'total')) - R.num(R.prop(this, 'paid'))), 3)
  }

  owed(): any {
    return R.same(R.prop(this, 'approval_status'), SupplierInvoices.APPROVED)
  }

  purchaseOrder(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\PurchaseOrder'])
  }

  scopeOwed($q: any): any {
    return R.call($q, 'where', ['approval_status', SupplierInvoices.APPROVED])
  }

  settlement(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\SupplierSettlement', 'settlement_id'])
  }

  supplier(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Supplier'])
  }
}
R.register(SupplierInvoice)
