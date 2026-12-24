// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class StoreTermsVersion extends R.Model {
  static fqcn = "App\\Models\\StoreTermsVersion"
  static meta = {"table":"store_terms_versions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","version":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\StoreTermsVersion","foreign":"store_terms_version_id","fillable":[],"with":[],"appends":[],"events":true}

  static boot$() {

R.on(this, 'updating', ((): any => { R.raise(new LogicException("نسخةُ الشروط لا تُعدَّل — احفظ إصدارًا جديدًا.")); }));
R.on(this, 'deleting', ((): any => { R.raise(new LogicException("نسخةُ الشروط لا تُحذف — عليها موافقاتُ طلبات.")); }));
  }

  body($lang: any): any {
$lang = R.s($lang); 
return (($lang === "en") ? R.s(R.prop(this, "body_en")) : R.s(R.prop(this, "body_ar")));
  }

  hashFor($lang: any): any {
$lang = R.s($lang); 
return (($lang === "en") ? R.s(R.prop(this, "hash_en")) : R.s(R.prop(this, "hash_ar")));
  }
}
R.register(StoreTermsVersion)
