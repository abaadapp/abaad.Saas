// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppBillingTrial extends R.Model {
  static fqcn = "App\\Models\\WhatsAppBillingTrial"
  static meta = {"table":"whatsapp_billing_trials","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","message_limit":"integer","messages_used":"integer","proof":"array","allowed_phones":"array","opened_at":"datetime","expires_at":"datetime","closed_at":"datetime","passed_at":"datetime","revoked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppBillingTrial","foreign":"whats_app_billing_trial_id","fillable":[],"with":[],"appends":[],"events":false}
  static get CLOSED(): any { return R.once(this, 'CLOSED', () => "closed") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => "open") }
  static get PASSED(): any { return R.once(this, 'PASSED', () => "passed") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }
}
R.register(WhatsAppBillingTrial)
