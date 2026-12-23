// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppMode {
  static fqcn = "App\\Support\\WhatsAppMode"
  static get BUSINESS_OWN(): any { return R.once(this, 'BUSINESS_OWN', () => "business_own") }
  static get OWNER_BUSINESS(): any { return R.once(this, 'OWNER_BUSINESS', () => "business") }
  static get OWNER_PLATFORM(): any { return R.once(this, 'OWNER_PLATFORM', () => "platform") }
  static get ABAAD_SHARED(): any { return R.once(this, 'ABAAD_SHARED', () => "abaad_shared") }
  static get PURPOSE_NOTIFICATIONS(): any { return R.once(this, 'PURPOSE_NOTIFICATIONS', () => "notifications") }
  static get PURPOSE_CRM_SALES(): any { return R.once(this, 'PURPOSE_CRM_SALES', () => "crm_sales") }
}
R.register(WhatsAppMode)
