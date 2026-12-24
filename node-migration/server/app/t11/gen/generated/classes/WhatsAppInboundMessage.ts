// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppInboundMessage extends R.Model {
  static fqcn = "App\\Models\\WhatsAppInboundMessage"
  static meta = {"table":"whatsapp_inbound_messages","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","received_at":"datetime","replied_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppInboundMessage","foreign":"whats_app_inbound_message_id","fillable":[],"with":[],"appends":[],"events":false}
  static get SKIPPED(): any { return R.once(this, 'SKIPPED', () => "skipped") }
  static get SENT(): any { return R.once(this, 'SENT', () => "sent") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }

  connection(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppConnection", "whatsapp_connection_id"]);
  }
}
R.register(WhatsAppInboundMessage)
