// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ImageVariants } from './ImageVariants.js'
import { R } from '../../runtime/index.js'

export class ProductImage extends R.Model {
  static fqcn = "App\\Models\\ProductImage"
  static meta = {"table":"product_images","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","sort_order":"integer"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\ProductImage","foreign":"product_image_id","fillable":[],"with":[],"appends":[],"events":false}

  getUrlAttribute(): any {

return ImageVariants.url(R.prop(this, "path"), ImageVariants.DISPLAY);
  }

  product(): any {

return R.call(this, "belongsTo", ["App\\Models\\Product"]);
  }
}
R.register(ProductImage)
