// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R } from '../../runtime/index.js'

export class CustomOrderField extends R.Model {
  static fqcn = "App\\Models\\CustomOrderField"
  static meta = {"table":"custom_order_fields","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","required":"boolean","internal":"boolean","active":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomOrderField","foreign":"custom_order_field_id","fillable":[],"with":[],"appends":[],"events":false}
  static get MULTI_SELECT(): any { return R.once(this, 'MULTI_SELECT', () => "multi_select") }
  static get SHORT_TEXT(): any { return R.once(this, 'SHORT_TEXT', () => "short_text") }

  display(): any {

return Demo.ln(R.prop(this, "label"), R.prop(this, "label_en"));
  }

  options(): any {

return R.call(R.call(R.call(this, "hasMany", ["App\\Models\\CustomOrderFieldOption", "field_id"]), "orderBy", ["sort_order"]), "orderBy", ["id"]);
  }

  template(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomOrderTemplate", "template_id"]);
  }
}
R.register(CustomOrderField)
