// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueKeepsItsHistory } from './BoutiqueKeepsItsHistory.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueClassification extends R.Model {
  static fqcn = "App\\Models\\BoutiqueClassification"
  static meta = {"table":"boutique_classifications","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","answers":"array","effective_from":"date:Y-m-d"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BoutiqueClassification","foreign":"boutique_classification_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => { R.raise(new BoutiqueKeepsItsHistory(F.__("سجلُّ تصنيف البوتيك يُضاف إليه ولا يُعدَّل — صحّح بتصنيفٍ جديد بتاريخ سريانه."))); }));
  }
}
R.register(BoutiqueClassification)
