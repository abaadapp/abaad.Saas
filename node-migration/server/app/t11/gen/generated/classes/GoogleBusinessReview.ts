// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class GoogleBusinessReview extends R.Model {
  static fqcn = "App\\Models\\GoogleBusinessReview"
  static meta = {"table":"google_business_reviews","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","rating":"integer","reviewed_at":"datetime","updated_google_at":"datetime","replied_at":"datetime","first_seen_at":"datetime","gone_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\GoogleBusinessReview","foreign":"google_business_review_id","fillable":[],"with":[],"appends":[],"events":false}

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  scopeLive($q: any): any {

return R.call($q, "whereNull", ["gone_at"]);
  }
}
R.register(GoogleBusinessReview)
