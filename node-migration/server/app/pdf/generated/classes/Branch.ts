// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Branch extends R.Model {
  static fqcn = 'App\\Models\\Branch'
  static meta = {
    table: 'branches',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', deleted_at: 'datetime' },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\Branch',
    foreign: 'branch_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  orders(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Order'])
  }
}
R.register(Branch)
