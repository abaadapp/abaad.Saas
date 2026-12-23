// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class JournalLine extends R.Model {
  static fqcn = 'App\\Models\\JournalLine'
  static meta = {
    table: 'journal_lines',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', debit: 'decimal:3', credit: 'decimal:3' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\JournalLine',
    foreign: 'journal_line_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  account(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Account'])
  }
}
R.register(JournalLine)
