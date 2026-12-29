// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueReturnRecovery extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueReturnRecovery'
  static meta = {
    table: 'boutique_return_recoveries',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', amount: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueReturnRecovery',
    foreign: 'boutique_return_recovery_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get OFFSET(): any {
    return R.once(this, 'OFFSET', () => 'offset')
  }

  note(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BoutiqueReturn', 'boutique_return_id'])
  }

  settlement(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\BoutiqueSettlement', 'boutique_settlement_id'])
  }
}
R.register(BoutiqueReturnRecovery)
