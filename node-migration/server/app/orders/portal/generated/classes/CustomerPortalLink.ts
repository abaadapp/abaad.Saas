// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../runtime.js'

export class CustomerPortalLink extends R.Model {
  static fqcn = 'App\\Models\\CustomerPortalLink'
  static meta = {
    table: 'customer_portal_links',
    key: 'id',
    incrementing: true,
    timestamps: true,
    stamps: ['created_at', 'updated_at'],
    casts: { id: 'int', last_used_at: 'datetime', revoked_at: 'datetime' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\CustomerPortalLink',
    foreign: 'customer_portal_link_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  customer(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Customer'])
  }
}
R.register(CustomerPortalLink)
