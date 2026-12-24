// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class InstagramConnection extends R.Model {
  static fqcn = "App\\Models\\InstagramConnection"
  static meta = {"table":"instagram_connections","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","access_token":"encrypted","token_expires_at":"datetime","permissions":"array","subscribed_fields":"array","last_webhook_at":"datetime","connected_at":"datetime","refreshed_at":"datetime","revoked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\InstagramConnection","foreign":"instagram_connection_id","fillable":[],"with":[],"appends":[],"events":false}
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get REVOKED(): any { return R.once(this, 'REVOKED', () => "revoked") }
  static get NEEDS_RELINK(): any { return R.once(this, 'NEEDS_RELINK', () => "needs_relink") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  usable(): any {

return ((R.same(R.prop(this, "status"), InstagramConnection.ACTIVE) && F.filled(R.prop(this, "access_token"))) && ((R.prop(this, "token_expires_at") == null) || R.t(R.call(R.prop(this, "token_expires_at"), "isFuture", []))));
  }
}
R.register(InstagramConnection)
