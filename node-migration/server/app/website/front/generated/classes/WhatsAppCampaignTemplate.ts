// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppCampaignTemplate extends R.Model {
  static fqcn = "App\\Models\\WhatsAppCampaignTemplate"
  static meta = {"table":"whatsapp_campaign_templates","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","variables":"array","button":"array","checked_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppCampaignTemplate","foreign":"whats_app_campaign_template_id","fillable":[],"with":[],"appends":[],"events":false}
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "APPROVED") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "PENDING") }
}
R.register(WhatsAppCampaignTemplate)
