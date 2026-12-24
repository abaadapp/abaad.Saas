// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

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
  static get ERROR(): any {
    return R.once(this, 'ERROR', () => 'error')
  }
  static get RETURN(): any {
    return R.once(this, 'RETURN', () => 'return')
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }
}
R.register(CustomerInvoiceRevision)
