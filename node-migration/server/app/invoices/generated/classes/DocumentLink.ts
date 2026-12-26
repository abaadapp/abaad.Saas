// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class DocumentLink extends R.Model {
  static fqcn = 'App\\Models\\DocumentLink'
  static meta = {
    table: 'document_links',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\DocumentLink',
    foreign: 'document_link_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  linkable(): any {
    return R.call(this, 'morphTo', [])
  }
}
R.register(DocumentLink)
