// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class ProductVariant extends R.Model {
  static fqcn = "App\\Models\\ProductVariant"
  static meta = {"table":"product_variants","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","price":"decimal:3","active":"boolean","sort_order":"integer","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\ProductVariant","foreign":"product_variant_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  label(): any {

return (((R.call(F.app(), "getLocale", []) === "en") && F.filled(R.prop(this, "name_en"))) ? R.prop(this, "name_en") : R.prop(this, "name"));
  }

  product(): any {

return R.call(this, "belongsTo", ["App\\Models\\Product"]);
  }

  recipeItems(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\RecipeItem", "variant_id"]), "orderBy", ["id"]);
  }
}
R.register(ProductVariant)
