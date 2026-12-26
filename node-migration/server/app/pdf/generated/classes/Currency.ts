// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Currency extends R.Model {
  static fqcn = 'App\\Models\\Currency'
  static meta = {
    table: 'currencies',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', rate: 'decimal:6', is_base: 'boolean', active: 'boolean' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Currency',
    foreign: 'currency_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(Currency)
