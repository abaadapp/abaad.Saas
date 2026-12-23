// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiqueReturnNetting extends R.Model {
  static fqcn = 'App\\Models\\BoutiqueReturnNetting'
  static meta = {
    table: 'boutique_return_nettings',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      quantity: 'integer',
      gross: 'decimal:3',
      rate: 'decimal:2',
      unit_price: 'decimal:3',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiqueReturnNetting',
    foreign: 'boutique_return_netting_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get COUNTED(): any {
    return R.once(this, 'COUNTED', () =>
      R.l(BoutiqueReturnNetting.NETTING, BoutiqueReturnNetting.NETTED)
    )
  }
  static get NETTING(): any {
    return R.once(this, 'NETTING', () => 'netting')
  }
  static get NETTED(): any {
    return R.once(this, 'NETTED', () => 'netted')
  }
}
R.register(BoutiqueReturnNetting)
