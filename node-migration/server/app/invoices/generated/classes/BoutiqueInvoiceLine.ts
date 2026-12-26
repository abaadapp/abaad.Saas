// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueInvoiceLine extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueInvoiceLine'
  static meta = {
    table: 'boutique_invoice_lines',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      tax_inclusive: 'boolean',
      issued_at: 'datetime',
      accrued_on: 'date',
      collected_at: 'datetime',
      voided_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueInvoiceLine',
    foreign: 'boutique_invoice_line_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get LINE(): any {
    return R.once(this, 'LINE', () => 'line')
  }
  static get PIECE(): any {
    return R.once(this, 'PIECE', () => 'piece')
  }
  static get RULE_PIECE(): any {
    return R.once(this, 'RULE_PIECE', () => 'piece')
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  settlement(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BoutiqueSettlement', 'boutique_settlement_id'])
  }
}
R.register(BoutiqueInvoiceLine)
