// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class GoogleBusinessAccount extends R.Model {
  static fqcn = "App\\Models\\GoogleBusinessAccount"
  static meta = {"table":"google_business_accounts","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","access_token":"encrypted","refresh_token":"encrypted","token_expires_at":"datetime","linked_at":"datetime","revoked_at":"datetime","synced_at":"datetime","api_blocked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\GoogleBusinessAccount","foreign":"google_business_account_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  isLive(): any {

return ((R.prop(this, "revoked_at") == null) && F.filled(R.prop(this, "refresh_token")));
  }
}
R.register(GoogleBusinessAccount)
