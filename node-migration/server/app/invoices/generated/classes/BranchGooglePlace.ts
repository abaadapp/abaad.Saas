// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BranchGooglePlace extends R.Model {
  static fqcn = 'App\\Models\\BranchGooglePlace'
  static meta = {
    table: 'branch_google_places',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      rating: 'float',
      review_count: 'integer',
      synced_at: 'datetime',
      linked_at: 'datetime',
      unlinked_at: 'datetime',
      gbp_synced_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BranchGooglePlace',
    foreign: 'branch_google_place_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  branch(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Branch'])
  }

  isLinked(): any {
    return R.prop(this, 'unlinked_at') == null
  }

  scopeLinked($q: any): any {
    return R.call($q, 'whereNull', ['branch_google_places.unlinked_at'])
  }
}
R.register(BranchGooglePlace)
