// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Quotation extends R.Model {
  static fqcn = 'App\\Models\\Quotation'
  static meta = {
    table: 'quotations',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', issued_at: 'date', valid_until: 'date', decided_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Quotation',
    foreign: 'quotation_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  items(): any {
    return R.call(
      R.call(R.call(this, 'hasMany', ['App\\Models\\QuotationItem']), 'orderBy', ['sort_order']),
      'orderBy',
      ['id']
    )
  }

  project(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Project'])
  }
}
R.register(Quotation)
