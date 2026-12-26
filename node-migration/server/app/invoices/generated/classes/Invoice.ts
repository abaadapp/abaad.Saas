// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class Invoice extends R.Model {
  static fqcn = 'App\\Models\\Invoice'
  static meta = {
    table: 'invoices',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      issued_at: 'date',
      amount: 'decimal:3',
      paper: 'array',
      share_expires_at: 'datetime',
      share_revoked_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\Invoice',
    foreign: 'invoice_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  plan(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Plan'])
  }
}
R.register(Invoice)
