// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class StoreTermsVersion extends R.Model {
  static fqcn = 'App\\Models\\StoreTermsVersion'
  static meta = {
    table: 'store_terms_versions',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', version: 'integer' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\StoreTermsVersion',
    foreign: 'store_terms_version_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  body($lang: any): any {
    $lang = R.s($lang)
    return $lang === 'en' ? R.s(R.prop(this, 'body_en')) : R.s(R.prop(this, 'body_ar'))
  }
}
R.register(StoreTermsVersion)
