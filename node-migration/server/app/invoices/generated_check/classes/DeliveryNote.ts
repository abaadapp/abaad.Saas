// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class DeliveryNote extends R.Model {
  static fqcn = 'App\\Models\\DeliveryNote'
  static meta = {
    table: 'delivery_notes',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', delivered_at: 'date' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\DeliveryNote',
    foreign: 'delivery_note_id',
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

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }

  invoice(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerInvoice', 'customer_invoice_id'])
  }

  items(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\DeliveryNoteItem']), 'orderBy', ['id'])
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }

  project(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Project'])
  }
}
R.register(DeliveryNote)
