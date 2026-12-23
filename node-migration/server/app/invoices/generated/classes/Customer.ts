// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Customer extends R.Model {
  static fqcn = 'App\\Models\\Customer'
  static meta = {
    table: 'customers',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', deleted_at: 'datetime' },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\Customer',
    foreign: 'customer_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  orders(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Order'])
  }
}
R.register(Customer)
