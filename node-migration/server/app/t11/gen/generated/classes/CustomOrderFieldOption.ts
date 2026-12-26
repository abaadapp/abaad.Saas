// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R } from '../../runtime/index.js'

export class CustomOrderFieldOption extends R.Model {
  static fqcn = "App\\Models\\CustomOrderFieldOption"
  static meta = {"table":"custom_order_field_options","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","active":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\CustomOrderFieldOption","foreign":"custom_order_field_option_id","fillable":[],"with":[],"appends":[],"events":false}

  display(): any {

return Demo.ln(R.prop(this, "label"), R.prop(this, "label_en"));
  }

  field(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomOrderField", "field_id"]);
  }
}
R.register(CustomOrderFieldOption)
