// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerCreditNoteOrder extends R.Model {
  static fqcn = 'App\\Models\\CustomerCreditNoteOrder'
  static meta = {
    table: 'customer_credit_note_orders',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', amount: 'float', tax_amount: 'float' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerCreditNoteOrder',
    foreign: 'customer_credit_note_order_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get LATER(): any {
    return R.once(this, 'LATER', () => 'later')
  }
  static get AT_ISSUE(): any {
    return R.once(this, 'AT_ISSUE', () => 'issue')
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  note(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerCreditNote', 'customer_credit_note_id'])
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(CustomerCreditNoteOrder)
