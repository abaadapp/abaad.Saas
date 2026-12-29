// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class BoutiquePriceAgreement extends R.Model {
  static fqcn = 'App\\Models\\BoutiquePriceAgreement'
  static meta = {
    table: 'boutique_price_agreements',
    key: 'id',
    incrementing: true,
    timestamps: true,
    casts: { id: 'int', price: 'decimal:3', starts_on: 'date', ends_on: 'date' },
    defaults: {},
    softDeletes: false,
    morph: 'App\\Models\\BoutiquePriceAgreement',
    foreign: 'boutique_price_agreement_id',
    fillable: [],
    with: [],
    appends: [],
    events: true,
  }

  ending(): any {
    return R.call(this, 'hasOne', [
      'App\\Models\\BoutiquePriceAgreementEnding',
      'boutique_price_agreement_id',
    ])
  }
}
R.register(BoutiquePriceAgreement)
