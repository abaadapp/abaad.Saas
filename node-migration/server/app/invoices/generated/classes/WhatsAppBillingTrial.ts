// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class WhatsAppBillingTrial extends R.Model {
  static fqcn = 'App\\Models\\WhatsAppBillingTrial'
  static meta = {
    table: 'whatsapp_billing_trials',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      message_limit: 'integer',
      messages_used: 'integer',
      proof: 'array',
      allowed_phones: 'array',
      opened_at: 'datetime',
      expires_at: 'datetime',
      closed_at: 'datetime',
      passed_at: 'datetime',
      revoked_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\WhatsAppBillingTrial',
    foreign: 'whats_app_billing_trial_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static get OPEN(): any {
    return R.once(this, 'OPEN', () => 'open')
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }
}
R.register(WhatsAppBillingTrial)
