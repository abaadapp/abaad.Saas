// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueInvoiceReturn extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueInvoiceReturn'
  static meta = {
    table: 'boutique_invoice_returns',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', after_sheet: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueInvoiceReturn',
    foreign: 'boutique_invoice_return_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  creditNote(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerCreditNote', 'customer_credit_note_id'])
  }
}
R.register(BoutiqueInvoiceReturn)
