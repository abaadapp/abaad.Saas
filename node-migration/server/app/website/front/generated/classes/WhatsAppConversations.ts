// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { R } from '../../runtime/index.js'

export class WhatsAppConversations {
  static fqcn = "App\\Support\\WhatsAppConversations"
  static get SHOWN(): any { return R.once(this, 'SHOWN', () => R.l(WhatsAppStatus.QUEUED, WhatsAppStatus.SENT, WhatsAppStatus.DELIVERED, WhatsAppStatus.READ, WhatsAppStatus.FAILED)) }
}
R.register(WhatsAppConversations)
