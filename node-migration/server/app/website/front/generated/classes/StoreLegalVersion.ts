// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, LogicException } from '../../runtime/index.js'

export class StoreLegalVersion extends R.Model {
  static fqcn = "App\\Models\\StoreLegalVersion"
  static meta = {"table":"store_legal_versions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","version":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\StoreLegalVersion","foreign":"store_legal_version_id","fillable":[],"with":[],"appends":[],"events":true}
  static get DRAFT(): any { return R.once(this, 'DRAFT', () => 0) }

  static boot$() {

R.on(this, 'updating', (($v: any): any => { if (!R.same(R.int(R.call($v, "getOriginal", ["version"])), StoreLegalVersion.DRAFT)) {
R.raise(new LogicException("النسخةُ المنشورة لا تُعدَّل — انشر إصدارًا جديدًا."));
} }));
R.on(this, 'deleting', (($v: any): any => { if (!R.same(R.int(R.prop($v, "version")), StoreLegalVersion.DRAFT)) {
R.raise(new LogicException("النسخةُ المنشورة لا تُحذف."));
} }));
  }

  body($lang: any): any {
$lang = R.s($lang); 
return (($lang === "en") ? R.s(R.prop(this, "body_en")) : R.s(R.prop(this, "body_ar")));
  }
}
R.register(StoreLegalVersion)
