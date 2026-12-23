// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppInbox {
  static fqcn = "App\\Support\\WhatsAppInbox"
  static get LEVELS(): any { return R.once(this, 'LEVELS', () => R.l(WhatsAppInbox.VIEW, WhatsAppInbox.REPLY)) }
  static get REPLY(): any { return R.once(this, 'REPLY', () => "reply") }
  static get VIEW(): any { return R.once(this, 'VIEW', () => "view") }
  static get INBOX_CLOSED(): any { return R.once(this, 'INBOX_CLOSED', () => "inbox_closed") }
  static get NOT_CURRENT(): any { return R.once(this, 'NOT_CURRENT', () => "not_current_connection") }
  static get LINK_INACTIVE(): any { return R.once(this, 'LINK_INACTIVE', () => "connection_inactive") }
  static get FOLLOW_UP_EVENT(): any { return R.once(this, 'FOLLOW_UP_EVENT', () => "inbox_followup") }

  static async available($business: any): Promise<any> {

return ((($business != null) && R.t((R.prop($business, "whatsapp_enabled") ?? true))) && R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static async canView($user: any): Promise<any> {

return (((($user != null) && (R.prop($user, "business_id") != null)) && R.t((await R.call($user, "may", [Permissions.INBOX_VIEW])))) && R.t((await WhatsAppInbox.available((await R.prop($user, "business"))))));
  }

  static refusal($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppInbox.INBOX_CLOSED)) ? F.__("صندوق محادثات واتساب غير متاحٍ لهذا المتجر — باقته لا تشمل واتساب أو واتساب مطفأ لحسابه") : (R.same(_t1, WhatsAppInbox.NOT_CURRENT)) ? F.__("وصلت على ربطٍ قديمٍ ليس ربطَ المتجر الحاليّ") : (R.same(_t1, WhatsAppInbox.LINK_INACTIVE)) ? F.__("الرقم مفصولٌ عن المتجر") : F.__("إشعارٌ لم يُقرأ منه معرّفُ الرسالة أو رقمُ المُرسِل"));
  }
}
R.register(WhatsAppInbox)
