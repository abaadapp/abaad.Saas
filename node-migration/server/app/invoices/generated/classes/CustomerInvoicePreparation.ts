// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CustomerInvoicePreparation extends R.Model {
  static fqcn = 'App\\Models\\CustomerInvoicePreparation'
  static meta = {
    table: 'customer_invoice_preparations',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      scheduled_for: 'datetime',
      is_gift: 'boolean',
      hide_sender: 'boolean',
      card_identity_confirmed_at: 'datetime',
      status_changed_at: 'datetime',
      activated_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerInvoicePreparation',
    foreign: 'customer_invoice_preparation_id',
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

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  isActive(): any {
    return R.prop(this, 'activated_at') != null
  }
}
R.register(CustomerInvoicePreparation)
