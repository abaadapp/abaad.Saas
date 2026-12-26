// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Review extends R.Model {
  static fqcn = "App\\Models\\Review"
  static meta = {"table":"reviews","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","rating":"integer","replied_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Review","foreign":"review_id","fillable":[],"with":[],"appends":[],"events":false}
  static get TYPE_ORDER(): any { return R.once(this, 'TYPE_ORDER', () => "order") }
  static get PUBLISHED(): any { return R.once(this, 'PUBLISHED', () => "منشور") }
  static get TYPE_PRODUCT(): any { return R.once(this, 'TYPE_PRODUCT', () => "product") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  async displayName(): Promise<any> {
let _t1: any, _t2: any; 
return (R.t(_t1 = R.prop((await R.prop(this, "customer")), "name")) ? _t1 : (R.t(_t2 = R.prop(this, "author_name")) ? _t2 : F.__("زائر")));
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }

  product(): any {

return R.call(this, "belongsTo", ["App\\Models\\Product"]);
  }

  scopeForProductPage($query: any, $businessId: any, $productId: any): any {
$businessId = R.int($businessId); $productId = R.int($productId); 
return R.call(R.call(R.call(R.call($query, "where", ["business_id", $businessId]), "where", ["product_id", $productId]), "where", ["type", Review.TYPE_PRODUCT]), "where", ["status", Review.PUBLISHED]);
  }

  scopeShowable($query: any): any {

return R.call(R.call(R.call($query, "where", ["status", "منشور"]), "whereNotNull", ["comment"]), "where", ["comment", "!=", ""]);
  }

  scopeTestimonial($query: any): any {

return R.call(R.call($query, "showable", []), "where", ["type", Review.TYPE_ORDER]);
  }

  verifiedPurchase(): any {

return ((R.same(R.prop(this, "type"), Review.TYPE_PRODUCT) && (R.prop(this, "order_id") != null)) && (R.prop(this, "order_item_id") != null));
  }
}
R.register(Review)
