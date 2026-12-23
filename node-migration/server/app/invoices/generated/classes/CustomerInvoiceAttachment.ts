// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerInvoiceAttachment extends R.Model {
  static fqcn = 'App\\Models\\CustomerInvoiceAttachment'
  static meta = {
    table: 'customer_invoice_attachments',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', size: 'integer' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerInvoiceAttachment',
    foreign: 'customer_invoice_attachment_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }
}
R.register(CustomerInvoiceAttachment)
