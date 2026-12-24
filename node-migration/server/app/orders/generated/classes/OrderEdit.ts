// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class OrderEdit extends R.Model {
  static fqcn = 'App\\Models\\OrderEdit'
  static meta = {
    table: 'order_edits',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', order_total_before: 'decimal:3', order_total_after: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderEdit',
    foreign: 'order_edit_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get CANCEL(): any {
    return R.once(this, 'CANCEL', () => 'إلغاء')
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(OrderEdit)
