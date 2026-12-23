// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class GoodsReceiptNote extends R.Model {
  static fqcn = 'App\\Models\\GoodsReceiptNote'
  static meta = {
    table: 'goods_receipt_notes',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', received_at: 'date', approved_at: 'datetime', rejected_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\GoodsReceiptNote',
    foreign: 'goods_receipt_note_id',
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

  items(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\GoodsReceiptNoteItem']), 'orderBy', ['id'])
  }

  purchaseOrder(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\PurchaseOrder'])
  }

  supplier(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Supplier'])
  }
}
R.register(GoodsReceiptNote)
