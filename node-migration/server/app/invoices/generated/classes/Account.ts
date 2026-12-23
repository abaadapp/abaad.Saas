// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Account extends R.Model {
  static fqcn = 'App\\Models\\Account'
  static meta = {
    table: 'accounts',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', active: 'boolean' },
    defaults: { active: true },
    softDeletes: false,
    morph: 'App\\Models\\Account',
    foreign: 'account_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  lines(): any {
    return R.call(this, 'hasMany', ['App\\Models\\JournalLine'])
  }

  parent(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Account', 'parent_id'])
  }
}
R.register(Account)
