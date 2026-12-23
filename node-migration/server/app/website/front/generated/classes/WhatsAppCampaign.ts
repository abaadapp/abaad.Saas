// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppCampaign extends R.Model {
  static fqcn = "App\\Models\\WhatsAppCampaign"
  static meta = {"table":"whatsapp_campaigns","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","message":"array","audience":"array","stats":"array","total":"integer","scheduled_at":"datetime","started_at":"datetime","finished_at":"datetime","last_run_at":"datetime","consent_at":"datetime"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\WhatsAppCampaign","foreign":"whats_app_campaign_id","fillable":[],"with":[],"appends":[],"events":false}
  static get SCHEDULED(): any { return R.once(this, 'SCHEDULED', () => "scheduled") }
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(WhatsAppCampaign.SCHEDULED, WhatsAppCampaign.SENDING, WhatsAppCampaign.PAUSED)) }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "cancelled") }
  static get SENDING(): any { return R.once(this, 'SENDING', () => "sending") }
  static get PAUSED(): any { return R.once(this, 'PAUSED', () => "paused") }
}
R.register(WhatsAppCampaign)
