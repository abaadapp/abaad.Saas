// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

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

  account(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Account'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  displayName(): any {
    let _t1: any
    if (R.t(R.prop(this, 'label'))) {
      return R.prop(this, 'label')
    }
    if (R.t(R.prop(this, 'bank_name'))) {
      return R.t(R.prop(this, 'iban'))
        ? R.s(R.prop(this, 'bank_name')) + ' ••' + F.substr(R.prop(this, 'iban'), -4)
        : R.prop(this, 'bank_name')
    }
    return R.t((_t1 = R.prop(this, 'account_name'))) ? _t1 : F.__('حساب بنكي')
  }

  lines(): any {
    return R.call(this, 'hasMany', ['App\\Models\\BankStatementLine'])
  }
}
R.register(BankAccount)
