// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class BoutiquePriceAgreement extends R.Model {
  static fqcn = "App\\Models\\BoutiquePriceAgreement"
  static meta = {"table":"boutique_price_agreements","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","price":"decimal:3","starts_on":"date","ends_on":"date"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiquePriceAgreement","foreign":"boutique_price_agreement_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => R.raise(new LogicException("السعر المتفق عليه لا يُعدَّل — يُكتب سطرٌ جديد بتاريخه."))));
R.on(this, 'deleting', ((): any => R.raise(new LogicException("السعر المتفق عليه لا يُحذف — يُكتب سطرٌ جديد بتاريخه."))));
  }

  ending(): any {

return R.call(this, "hasOne", ["App\\Models\\BoutiquePriceAgreementEnding", "boutique_price_agreement_id"]);
  }
}
R.register(BoutiquePriceAgreement)
