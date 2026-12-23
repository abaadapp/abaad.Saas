// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { Permissions } from './Permissions.js'
import { R } from '../../runtime/index.js'

export class WhatsAppInbox {
  static fqcn = "App\\Support\\WhatsAppInbox"
  static get LEVELS(): any { return R.once(this, 'LEVELS', () => R.l(WhatsAppInbox.VIEW, WhatsAppInbox.REPLY)) }
  static get REPLY(): any { return R.once(this, 'REPLY', () => "reply") }
  static get VIEW(): any { return R.once(this, 'VIEW', () => "view") }
  static get FOLLOW_UP_EVENT(): any { return R.once(this, 'FOLLOW_UP_EVENT', () => "inbox_followup") }

  static async available($business: any): Promise<any> {

return ((($business != null) && R.t((R.prop($business, "whatsapp_enabled") ?? true))) && R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static async canView($user: any): Promise<any> {

return (((($user != null) && (R.prop($user, "business_id") != null)) && R.t((await R.call($user, "may", [Permissions.INBOX_VIEW])))) && R.t((await WhatsAppInbox.available((await R.prop($user, "business"))))));
  }
}
R.register(WhatsAppInbox)
