// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerInvoiceRevision extends R.Model {
  static fqcn = 'App\\Models\\CustomerInvoiceRevision'
  static meta = {
    table: 'customer_invoice_revisions',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', before: 'array', after: 'array', changes: 'array', revision: 'integer' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerInvoiceRevision',
    foreign: 'customer_invoice_revision_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get DRAFT(): any {
    return R.once(this, 'DRAFT', () => 'draft')
  }
  static get ERROR(): any {
    return R.once(this, 'ERROR', () => 'error')
  }
  static get RETURN(): any {
    return R.once(this, 'RETURN', () => 'return')
  }
  static get PAID(): any {
    return R.once(this, 'PAID', () => 'paid')
  }
  static get ISSUED(): any {
    return R.once(this, 'ISSUED', () => 'issued')
  }
  static get BASES(): any {
    return R.once(this, 'BASES', () =>
      R.l(CustomerInvoiceRevision.ERROR, CustomerInvoiceRevision.RETURN)
    )
  }

  author(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\User', 'created_by'])
  }

  creditNote(): any {
    return R.call(this, 'hasOne', ['App\\Models\\CustomerCreditNote', 'revision_id'])
  }

  debitNote(): any {
    return R.call(this, 'hasOne', ['App\\Models\\CustomerDebitNote', 'revision_id'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }
}
R.register(CustomerInvoiceRevision)
