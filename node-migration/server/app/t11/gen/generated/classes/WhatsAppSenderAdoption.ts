// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppSenderAdoption extends R.Model {
  static fqcn = "App\\Models\\WhatsAppSenderAdoption"
  static meta = {"table":"whatsapp_sender_adoptions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","checks":"array","health_params":"array","attempts":"integer","health_seen":"integer","checked_at":"datetime","next_check_at":"datetime","adopted_at":"datetime","closed_at":"datetime","health_since":"datetime","health_checked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppSenderAdoption","foreign":"whats_app_sender_adoption_id","fillable":[],"with":[],"appends":[],"events":false}
  static get CHECKING(): any { return R.once(this, 'CHECKING', () => "checking") }
  static get ADOPTED(): any { return R.once(this, 'ADOPTED', () => "adopted") }
  static get CLOSED(): any { return R.once(this, 'CLOSED', () => "closed") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  connection(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppConnection", "whatsapp_connection_id"]);
  }
}
R.register(WhatsAppSenderAdoption)
