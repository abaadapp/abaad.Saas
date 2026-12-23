// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class GoodsReceiptNoteItem extends R.Model {
  static fqcn = 'App\\Models\\GoodsReceiptNoteItem'
  static meta = {
    table: 'goods_receipt_note_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', quantity: 'decimal:3', cost: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\GoodsReceiptNoteItem',
    foreign: 'goods_receipt_note_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  note(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\GoodsReceiptNote', 'goods_receipt_note_id'])
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(GoodsReceiptNoteItem)
