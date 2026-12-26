// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class PlatformDocumentTemplate extends R.Model {
  static fqcn = 'App\\Models\\PlatformDocumentTemplate'
  static meta = {
    table: 'platform_document_templates',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: {
      id: 'int',
      terms: 'array',
      terms_en: 'array',
      legal_approved_at: 'datetime',
      legal_approved_version: 'integer',
      section_sort: 'integer',
      form: 'array',
      default_amount: 'decimal:3',
      includes_plan: 'boolean',
      includes_amount: 'boolean',
      active: 'boolean',
      approved_at: 'datetime',
      version: 'integer',
    },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\PlatformDocumentTemplate',
    foreign: 'platform_document_template_id',
    fillable: [],
    with: [],
    appends: [],
    events: false,
  }
  static globalScopes: Record<string, any> | null = {
    documents: ($q: any): any => {
      if (
        R.t(
          PlatformDocumentTemplate.hasServiceCode(
            R.call(R.call($q, 'getModel', []), 'getConnection', [])
          )
        )
      ) {
        R.call($q, 'whereNull', [
          R.s(R.call(R.call($q, 'getModel', []), 'getTable', [])) + '.service_code',
        ])
      }
    },
  }
  static get LEGAL_APPROVED(): any {
    return R.once(this, 'LEGAL_APPROVED', () => 'approved')
  }

  content(): any {
    let $own: any, _t1: any
    $own =
      R.prop(this, 'service_code') == null
        ? R.l()
        : R.m(
            ['service_code', R.prop(this, 'service_code')],
            ['terms_en', F.array_values(R.prop(this, 'terms_en') ?? R.l())]
          )
    return R.add(
      $own,
      R.m(
        ['service', R.prop(this, 'service')],
        ['title', R.prop(this, 'title')],
        ['title_en', R.prop(this, 'title_en')],
        ['terms', F.array_values(R.prop(this, 'terms') ?? R.l())],
        ['form', R.t((_t1 = R.prop(this, 'form'))) ? _t1 : null],
        ['includes_plan', R.t(R.prop(this, 'includes_plan'))],
        ['includes_amount', R.t(R.prop(this, 'includes_amount'))],
        [
          'default_amount',
          R.prop(this, 'default_amount') == null
            ? null
            : F.number_format(R.num(R.prop(this, 'default_amount')), 3, '.', ''),
        ],
        ['default_amount_label', R.prop(this, 'default_amount_label')],
        ['amount_rule', R.prop(this, 'amount_rule')]
      )
    )
  }

  contentHash(): any {
    return F.hash('sha256', F.json_encode(R.call(this, 'content', []), 256))
  }

  static hasServiceCode($connection: any): any {
    void $connection
    return true
  }

  legallyApproved(): any {
    return (
      R.same(R.prop(this, 'legal_status'), PlatformDocumentTemplate.LEGAL_APPROVED) &&
      R.same(R.int(R.prop(this, 'legal_approved_version')), R.int(R.prop(this, 'version'))) &&
      R.prop(this, 'legal_approved_hash') != null &&
      R.t(F.hash_equals(R.prop(this, 'legal_approved_hash'), R.call(this, 'contentHash', [])))
    )
  }

  static serviceTerms(): any {
    return R.call(
      PlatformDocumentTemplate.query().withoutGlobalScope('documents'),
      'whereNotNull',
      ['service_code']
    )
  }
}
R.register(PlatformDocumentTemplate)
