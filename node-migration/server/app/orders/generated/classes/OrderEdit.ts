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
  static get ADD_LINE(): any {
    return R.once(this, 'ADD_LINE', () => 'صنف مضاف')
  }
  static get CANCEL(): any {
    return R.once(this, 'CANCEL', () => 'إلغاء')
  }
  static get REPLACE_LINE(): any {
    return R.once(this, 'REPLACE_LINE', () => 'صنف مستبدل')
  }
  static get ADDON(): any {
    return R.once(this, 'ADDON', () => 'إضافة')
  }
  static get NOTE(): any {
    return R.once(this, 'NOTE', () => 'ملاحظة منتج')
  }
  static get PAYMENT(): any {
    return R.once(this, 'PAYMENT', () => 'وسيلة دفع')
  }
  static get LINE(): any {
    return R.once(this, 'LINE', () => 'بند')
  }
  static get COLLECT(): any {
    return R.once(this, 'COLLECT', () => 'تحصيل متبقّي')
  }
  static get REFUND(): any {
    return R.once(this, 'REFUND', () => 'ردّ فرق')
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(OrderEdit)
