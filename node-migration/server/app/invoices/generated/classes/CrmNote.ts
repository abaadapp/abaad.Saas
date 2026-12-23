// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class CrmNote extends R.Model {
  static fqcn = 'App\\Models\\CrmNote'
  static meta = {
    table: 'crm_notes',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CrmNote',
    foreign: 'crm_note_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  author(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\User', 'user_id'])
  }
}
R.register(CrmNote)
