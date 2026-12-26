// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { TillTicket } from './TillTicket.js'
import { R, F } from '../../render/runtime.js'

export class ActivityLog extends R.Model {
  static fqcn = 'App\\Models\\ActivityLog'
  static meta = {
    table: 'activity_logs',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\ActivityLog',
    foreign: 'activity_log_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static globalScopes: Record<string, any> | null = {
    till_review_owner_only: ($query: any): any => {
      let $user: any
      $user = R.call(F.auth(), 'user', [])
      if (
        $user == null ||
        R.t(R.call($user, 'isSuperAdmin', [])) ||
        R.t(Permissions.isOwner($user))
      ) {
        return null
      }
      R.call($query, 'where', [
        ($q: any): any =>
          R.call(
            R.call($q, 'whereNull', [R.call($q, 'qualifyColumn', ['subject_type'])]),
            'orWhere',
            [R.call($q, 'qualifyColumn', ['subject_type']), '!=', TillTicket.REVIEW_SUBJECT]
          ),
      ])
    },
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  user(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\User'])
  }
}
R.register(ActivityLog)
