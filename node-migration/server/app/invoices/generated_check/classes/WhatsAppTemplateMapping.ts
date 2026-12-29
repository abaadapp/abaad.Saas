// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { R, F } from '../../render/runtime.js'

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

  static baseLanguage($language: any): any {
    $language = R.s($language)
    return F.strtolower(R.at(F.explode('-', F.str_replace('_', '-', F.trim($language))), 0))
  }

  business(): any {
    return R.call(this, 'belongsTo', ['App\\Models\\Business'])
  }

  languageFor($wanted: any): any {
    let $own: any, $approved: any, $base: any, $language: any
    if ($wanted != null) $wanted = R.s($wanted)
    $own = R.s(R.prop(this, 'language_code'))
    $wanted = F.trim(R.s($wanted))
    if ($wanted === '' || R.same($wanted, $own)) {
      return $own
    }
    $approved = F.array_map('strval', R.arr(R.prop(this, 'approved_languages') ?? R.l()))
    if (F.in_array($wanted, $approved, true)) {
      return $wanted
    }
    $base = WhatsAppTemplateMapping.baseLanguage($wanted)
    L1: for (const [, v1] of R.each(R.m([R.NEXT, $own], R.spread($approved)))) {
      $language = v1
      if (R.same(WhatsAppTemplateMapping.baseLanguage($language), $base)) {
        return $language
      }
    }
    return $own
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
