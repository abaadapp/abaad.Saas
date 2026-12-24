// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiquePriceAgreementEnding extends R.Model {
  static fqcn = 'App\\Models\\BoutiquePriceAgreementEnding'
  static meta = {
    table: 'boutique_price_agreement_endings',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', effective_on: 'date' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiquePriceAgreementEnding',
    foreign: 'boutique_price_agreement_ending_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }
}
R.register(BoutiquePriceAgreementEnding)
