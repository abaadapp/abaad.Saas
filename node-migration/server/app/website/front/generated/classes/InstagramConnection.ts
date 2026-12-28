// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class InstagramConnection extends R.Model {
  static fqcn = "App\\Models\\InstagramConnection"
  static meta = {"table":"instagram_connections","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","access_token":"encrypted","token_expires_at":"datetime","permissions":"array","subscribed_fields":"array","last_webhook_at":"datetime","connected_at":"datetime","refreshed_at":"datetime","revoked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\InstagramConnection","foreign":"instagram_connection_id","fillable":[],"with":[],"appends":[],"events":false}

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(InstagramConnection)
