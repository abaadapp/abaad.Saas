// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class StockCount extends R.Model {
  static fqcn = 'App\\Models\\StockCount'
  static meta = {
    table: 'stock_counts',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      started_at: 'datetime',
      approved_at: 'datetime',
      activated_at: 'datetime',
      retired_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\StockCount',
    foreign: 'stock_count_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get APPROVED(): any {
    return R.once(this, 'APPROVED', () => 'approved')
  }
  static get COUNTING(): any {
    return R.once(this, 'COUNTING', () => 'counting')
  }

  lines(): any {
    return R.call(this, 'hasMany', ['App\\Models\\StockCountLine'])
  }
}
R.register(StockCount)
