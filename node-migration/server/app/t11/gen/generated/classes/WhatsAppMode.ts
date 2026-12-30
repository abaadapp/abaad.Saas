// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class WhatsAppMode {
  static fqcn = "App\\Support\\WhatsAppMode"
  static get PURPOSE_NOTIFICATIONS(): any { return R.once(this, 'PURPOSE_NOTIFICATIONS', () => "notifications") }
  static get OWNER_PLATFORM(): any { return R.once(this, 'OWNER_PLATFORM', () => "platform") }
  static get OWNER_BUSINESS(): any { return R.once(this, 'OWNER_BUSINESS', () => "business") }
  static get ALL(): any { return R.once(this, 'ALL', () => R.l(WhatsAppMode.ABAAD_SHARED, WhatsAppMode.BUSINESS_OWN)) }
  static get ABAAD_SHARED(): any { return R.once(this, 'ABAAD_SHARED', () => "abaad_shared") }
  static get BUSINESS_OWN(): any { return R.once(this, 'BUSINESS_OWN', () => "business_own") }
  static get PURPOSE_CRM_SALES(): any { return R.once(this, 'PURPOSE_CRM_SALES', () => "crm_sales") }
  static get DEFAULT(): any { return R.once(this, 'DEFAULT', () => WhatsAppMode.BUSINESS_OWN) }

  static label($mode: any): any {
let _t1: any; $mode = R.s($mode); 
return (_t1 = $mode, (R.same(_t1, WhatsAppMode.BUSINESS_OWN)) ? F.__("رقم المتجر") : F.__("رقم أبعاد"));
  }
}
R.register(WhatsAppMode)
