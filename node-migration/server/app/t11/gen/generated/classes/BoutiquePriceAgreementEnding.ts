// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class BoutiquePriceAgreementEnding extends R.Model {
  static fqcn = "App\\Models\\BoutiquePriceAgreementEnding"
  static meta = {"table":"boutique_price_agreement_endings","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","effective_on":"date"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiquePriceAgreementEnding","foreign":"boutique_price_agreement_ending_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => R.raise(new LogicException("إنهاء الاتفاق لا يُعدَّل."))));
  }
}
R.register(BoutiquePriceAgreementEnding)
