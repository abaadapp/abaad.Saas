// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class DeliveryNoteItem extends R.Model {
  static fqcn = 'App\\Models\\DeliveryNoteItem'
  static meta = {
    table: 'delivery_note_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', quantity: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\DeliveryNoteItem',
    foreign: 'delivery_note_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  note(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\DeliveryNote', 'delivery_note_id'])
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(DeliveryNoteItem)
