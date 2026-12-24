// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../runtime.js'

export class CustomerPortalSession extends R.Model {
  static fqcn = 'App\\Models\\CustomerPortalSession'
  static meta = {
    table: 'customer_portal_sessions',
    key: 'id',
    incrementing: true,
    timestamps: true,
    stamps: ['created_at', 'updated_at'],
    casts: { id: 'int', last_seen_at: 'datetime', expires_at: 'datetime', revoked_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerPortalSession',
    foreign: 'customer_portal_session_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  link(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\CustomerPortalLink', 'link_id'])
  }
}
R.register(CustomerPortalSession)
