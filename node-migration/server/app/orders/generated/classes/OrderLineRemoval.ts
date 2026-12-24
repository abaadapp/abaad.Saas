// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class OrderLineRemoval extends R.Model {
  static fqcn = 'App\\Models\\OrderLineRemoval'
  static meta = {
    table: 'order_line_removals',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', snapshot: 'array' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderLineRemoval',
    foreign: 'order_line_removal_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
  static get REPLACE(): any {
    return R.once(this, 'REPLACE', () => 'replace')
  }
  static get ADDON(): any {
    return R.once(this, 'ADDON', () => 'addon')
  }
  static get LINE(): any {
    return R.once(this, 'LINE', () => 'line')
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(OrderLineRemoval)
