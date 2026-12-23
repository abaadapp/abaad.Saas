// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class User extends R.Model {
  static fqcn = 'App\\Models\\User'
  static meta = {
    table: 'users',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      email_verified_at: 'datetime',
      hired_on: 'date',
      left_on: 'date',
      covered_by_art61: 'boolean',
      social_protection_covered: 'boolean',
      recovery_email_verified_at: 'datetime',
      last_login_at: 'datetime',
      password: 'hashed',
      permissions: 'array',
      dashboard_money: 'boolean',
      deleted_at: 'datetime',
    },
    defaults: {},
    softDeletes: true,
    morph: 'App\\Models\\User',
    foreign: 'user_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(User)
