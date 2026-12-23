// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class StockCountLine extends R.Model {
  static fqcn = 'App\\Models\\StockCountLine'
  static meta = {
    table: 'stock_count_lines',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', entered_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\StockCountLine',
    foreign: 'stock_count_line_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
}
R.register(StockCountLine)
