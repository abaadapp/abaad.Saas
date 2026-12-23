// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { R } from '../../render/runtime.js'

export class WhatsAppTemplateMapping extends R.Model {
  static fqcn = 'App\\Models\\WhatsAppTemplateMapping'
  static meta = {
    table: 'whatsapp_template_mappings',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      enabled: 'boolean',
      variable_mapping: 'array',
      approved_languages: 'array',
      body_by_language: 'array',
      meta_synced_at: 'datetime',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\WhatsAppTemplateMapping',
    foreign: 'whats_app_template_mapping_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  scopePlatform($query: any): any {
    return R.call(
      R.call($query, 'where', ['scope_type', WhatsAppMode.OWNER_PLATFORM]),
      'whereNull',
      ['business_id']
    )
  }
}
R.register(WhatsAppTemplateMapping)
