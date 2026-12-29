// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class QuotationItem extends R.Model {
  static fqcn = 'App\\Models\\QuotationItem'
  static meta = {
    table: 'quotation_items',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\QuotationItem',
    foreign: 'quotation_item_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  product(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Product'])
  }
}
R.register(QuotationItem)
