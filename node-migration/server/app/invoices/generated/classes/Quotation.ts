// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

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
  static get EXPIRED(): any {
    return R.once(this, 'EXPIRED', () => 'منتهي')
  }
  static get DRAFT(): any {
    return R.once(this, 'DRAFT', () => 'مسودة')
  }
  static get SENT(): any {
    return R.once(this, 'SENT', () => 'مُرسل')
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

  isOpen(): any {
    return F.in_array(R.prop(this, 'status'), R.l(Quotation.DRAFT, Quotation.SENT), true)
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

  state(): any {
    if (
      R.t(R.call(this, 'isOpen', [])) &&
      R.prop(this, 'valid_until') != null &&
      R.t(R.call(R.prop(this, 'valid_until'), 'lt', [F.today()]))
    ) {
      return Quotation.EXPIRED
    }
    return R.s(R.prop(this, 'status'))
  }
}
R.register(Quotation)
