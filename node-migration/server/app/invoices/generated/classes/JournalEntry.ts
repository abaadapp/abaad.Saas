// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class JournalEntry extends R.Model {
  static fqcn = 'App\\Models\\JournalEntry'
  static meta = {
    table: 'journal_entries',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      entry_date: 'date',
      posted: 'boolean',
      posted_at: 'datetime',
      reversed_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\JournalEntry',
    foreign: 'journal_entry_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  lines(): any {
    return R.call(R.call(this, 'hasMany', ['App\\Models\\JournalLine']), 'orderBy', ['id'])
  }
}
R.register(JournalEntry)
