// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppCampaignRecipient extends R.Model {
  static fqcn = "App\\Models\\WhatsAppCampaignRecipient"
  static meta = {"table":"whatsapp_campaign_recipients","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","claimed_at":"datetime","sent_at":"datetime","delivered_at":"datetime","read_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppCampaignRecipient","foreign":"whats_app_campaign_recipient_id","fillable":[],"with":[],"appends":[],"events":false}
  static get SKIPPED(): any { return R.once(this, 'SKIPPED', () => "skipped") }
  static get SENT(): any { return R.once(this, 'SENT', () => "sent") }
  static get DELIVERED(): any { return R.once(this, 'DELIVERED', () => "delivered") }
  static get READ(): any { return R.once(this, 'READ', () => "read") }
  static get FAILED(): any { return R.once(this, 'FAILED', () => "failed") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "pending") }
  static get SENDING(): any { return R.once(this, 'SENDING', () => "sending") }
  static get OUT(): any { return R.once(this, 'OUT', () => R.l(WhatsAppCampaignRecipient.SENT, WhatsAppCampaignRecipient.DELIVERED, WhatsAppCampaignRecipient.READ)) }

  campaign(): any {

return R.call(this, "belongsTo", ["App\\Models\\WhatsAppCampaign", "campaign_id"]);
  }
}
R.register(WhatsAppCampaignRecipient)
