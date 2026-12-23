// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class WhatsAppBilling extends R.Model {
  static fqcn = 'App\\Models\\WhatsAppBilling'
  static meta = {
    table: 'whatsapp_billings',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      facts: 'array',
      evidence: 'array',
      requested_at: 'datetime',
      proven_at: 'datetime',
      stopped_at: 'datetime',
      checked_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\WhatsAppBilling',
    foreign: 'whats_app_billing_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(WhatsAppBilling)
