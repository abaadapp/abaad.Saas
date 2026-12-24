// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class PlatformDocumentTemplate extends R.Model {
  static fqcn = "App\\Models\\PlatformDocumentTemplate"
  static meta = {"table":"platform_document_templates","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","terms":"array","terms_en":"array","legal_approved_at":"datetime","legal_approved_version":"integer","section_sort":"integer","form":"array","default_amount":"decimal:3","includes_plan":"boolean","includes_amount":"boolean","active":"boolean","approved_at":"datetime","version":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\PlatformDocumentTemplate","foreign":"platform_document_template_id","fillable":[],"with":[],"appends":[],"events":false}
  static globalScopes: Record<string, any> | null = { "documents": (($q: any): any => { if (R.t(PlatformDocumentTemplate.hasServiceCode(R.call(R.call($q, "getModel", []), "getConnection", [])))) {
R.call($q, "whereNull", [(R.s(R.call(R.call($q, "getModel", []), "getTable", [])) + ".service_code")]);
} }) }

  static boot$() {

void 0;
  }

  static hasServiceCode($connection: any): any {

void $connection; return true
  }
}
R.register(PlatformDocumentTemplate)
