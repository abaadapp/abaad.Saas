// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WhatsAppSenderReadiness {
  static fqcn = "App\\Support\\WhatsAppSenderReadiness"
  static get STEPS(): any { return R.once(this, 'STEPS', () => R.l(WhatsAppSenderReadiness.LINK, WhatsAppSenderReadiness.BILLING, WhatsAppSenderReadiness.SEND, WhatsAppSenderReadiness.RECEIVE, WhatsAppSenderReadiness.TEMPLATES, WhatsAppSenderReadiness.QUEUE)) }
  static get LINK(): any { return R.once(this, 'LINK', () => "link") }
  static get BILLING(): any { return R.once(this, 'BILLING', () => "billing") }
  static get SEND(): any { return R.once(this, 'SEND', () => "send") }
  static get RECEIVE(): any { return R.once(this, 'RECEIVE', () => "receive") }
  static get TEMPLATES(): any { return R.once(this, 'TEMPLATES', () => "templates") }
  static get QUEUE(): any { return R.once(this, 'QUEUE', () => "queue") }
}
R.register(WhatsAppSenderReadiness)
