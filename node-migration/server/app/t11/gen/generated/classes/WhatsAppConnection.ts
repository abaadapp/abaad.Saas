// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppConnection extends R.Model {
  static fqcn = "App\\Models\\WhatsAppConnection"
  static meta = {"table":"whatsapp_connections","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","access_token":"encrypted","app_secret":"encrypted","webhook_verify_token":"encrypted","webhook_verified_at":"datetime","billing_checked_at":"datetime","billing_evidence":"array","token_expires_at":"datetime","connected_at":"datetime","disconnected_at":"datetime","last_webhook_at":"datetime","last_error_at":"datetime","token_verified_at":"datetime","webhook_checked_at":"datetime","last_status_at":"datetime","last_inbound_at":"datetime","last_inbound_saved_at":"datetime","inbound_problem_at":"datetime","coexistence":"boolean","billing_exempt":"boolean","metadata":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppConnection","foreign":"whats_app_connection_id","fillable":[],"with":[],"appends":[],"events":false}
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get INACTIVE(): any { return R.once(this, 'INACTIVE', () => "inactive") }
  static get KIND_API(): any { return R.once(this, 'KIND_API', () => "api") }
  static get ERROR(): any { return R.once(this, 'ERROR', () => "error") }
  static get REAUTH(): any { return R.once(this, 'REAUTH', () => "reauthorization_required") }
  static get KIND_BUSINESS_APP(): any { return R.once(this, 'KIND_BUSINESS_APP', () => "business_app") }
  static get EXPIRED(): any { return R.once(this, 'EXPIRED', () => "expired") }
  static get REVOKED(): any { return R.once(this, 'REVOKED', () => "revoked") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }

  billings(): any {

return R.call(this, "hasMany", ["App\\Models\\WhatsAppBilling", "business_id", "business_id"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  connectedBy(): any {

return R.call(this, "belongsTo", ["App\\Models\\User", "connected_by_user_id"]);
  }

  isConnected(): any {

if (((!F.in_array(R.prop(this, "status"), R.l(WhatsAppConnection.ACTIVE, WhatsAppConnection.REAUTH), true) || F.blank(R.prop(this, "phone_number_id"))) || F.blank(R.prop(this, "access_token")))) {
return false;
}
return ((R.prop(this, "token_expires_at") == null) || R.t(R.call(R.prop(this, "token_expires_at"), "isFuture", [])));
  }

  async isUsable(): Promise<any> {

return (R.t(R.call(this, "isConnected", [])) && (R.at((await WhatsAppOwnApp.sendAccount(this)), "problem") == null));
  }

  kind(): any {

return (R.t(R.prop(this, "coexistence")) ? WhatsAppConnection.KIND_BUSINESS_APP : WhatsAppConnection.KIND_API);
  }

  scopeForBusiness($query: any, $businessId: any): any {
$businessId = R.int($businessId); 
return R.call(R.call($query, "where", ["owner_type", WhatsAppMode.OWNER_BUSINESS]), "where", ["business_id", $businessId]);
  }

  scopeOfKind($query: any, $kind: any): any {
$kind = R.s($kind); 
return R.call($query, "where", ["coexistence", R.same($kind, WhatsAppConnection.KIND_BUSINESS_APP)]);
  }

  scopePlatform($query: any): any {

return R.call($query, "where", ["owner_type", WhatsAppMode.OWNER_PLATFORM]);
  }
}
R.register(WhatsAppConnection)
