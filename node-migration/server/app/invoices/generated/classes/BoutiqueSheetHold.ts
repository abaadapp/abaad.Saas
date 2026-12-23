// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueSheetHold extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueSheetHold'
  static meta = {
    table: 'boutique_sheet_holds',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      paid_before: 'boolean',
      opened_at: 'datetime',
      withheld_at: 'datetime',
      paid_at: 'datetime',
      closed_at: 'datetime',
      recollected_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueSheetHold',
    foreign: 'boutique_sheet_hold_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  settlement(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BoutiqueSettlement', 'boutique_settlement_id'])
  }
}
R.register(BoutiqueSheetHold)
