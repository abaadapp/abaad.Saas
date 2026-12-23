// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Storage } from '../../runtime/index.js'

export class Business extends R.Model {
  static fqcn = 'App\\Models\\Business'
  static meta = {
    table: 'businesses',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      starts_at: 'date',
      ends_at: 'date',
      is_demo: 'boolean',
      identity_confirmed_at: 'datetime',
      boutiques_enabled: 'boolean',
      gift_orders_enabled: 'boolean',
      order_notes_and_edits_enabled: 'boolean',
      thermal_delivery_note_enabled: 'boolean',
      customer_invoice_preparation_enabled: 'boolean',
      customer_invoice_preparation_enabled_at: 'datetime',
      whatsapp_conversations_enabled: 'boolean',
      whatsapp_inbox_enabled: 'boolean',
      whatsapp_shared_allowed: 'boolean',
    },
    defaults: { is_demo: false },
    softDeletes: false,
    morph: 'App\\Models\\Business',
    foreign: 'business_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  addons(): any {
    return R.call(this, 'hasMany', ['App\\Models\\BusinessAddon'])
  }

  getLogoAttribute($value: any): any {
    if (!R.t($value)) {
      return null
    }
    if (F.str_starts_with($value, 'http')) {
      return $value
    }
    return Storage.url($value)
  }

  invoices(): any {
    return R.call(this, 'hasMany', ['App\\Models\\Invoice'])
  }

  plan(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Plan'])
  }

  scopeLive($query: any): any {
    return R.call(
      R.call(R.call($query, 'real', []), 'whereNotIn', ['status', R.l('معطل', 'معطّل')]),
      'where',
      [
        ($q: any): any =>
          R.call(R.call($q, 'whereNull', ['ends_at']), 'orWhere', [
            'ends_at',
            '>=',
            R.call(F.now(), 'startOfDay', []),
          ]),
      ]
    )
  }

  scopeReal($query: any): any {
    return R.call($query, 'where', ['is_demo', false])
  }
}
R.register(Business)
