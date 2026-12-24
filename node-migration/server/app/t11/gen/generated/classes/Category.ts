// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Category extends R.Model {
  static fqcn = "App\\Models\\Category"
  static meta = {"table":"categories","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","card_hidden":"boolean"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Category","foreign":"category_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  products(): any {

return R.call(this, "hasMany", ["App\\Models\\Product"]);
  }

  scopeInStoreOrder($query: any): any {

return R.call(R.call(R.call($query, "orderByRaw", ["CASE WHEN sort_order IS NULL THEN 1 ELSE 0 END"]), "orderBy", ["sort_order"]), "orderBy", ["name"]);
  }
}
R.register(Category)
