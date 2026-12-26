// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class OrderPrepCheck extends R.Model {
  static fqcn = 'App\\Models\\OrderPrepCheck'
  static meta = {
    table: 'order_prep_checks',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\OrderPrepCheck',
    foreign: 'order_prep_check_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  order(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Order'])
  }
}
R.register(OrderPrepCheck)
