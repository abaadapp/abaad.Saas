// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class BankAccount extends R.Model {
  static fqcn = 'App\\Models\\BankAccount'
  static meta = {
    table: 'bank_accounts',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      opening_balance: 'decimal:3',
      opening_date: 'date',
      active: 'boolean',
      is_primary: 'boolean',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BankAccount',
    foreign: 'bank_account_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(BankAccount)
