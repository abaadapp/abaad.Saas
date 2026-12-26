// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class WhatsAppInbox {
  static fqcn = 'App\\Support\\WhatsAppInbox'
  static get LEVELS(): any {
    return R.once(this, 'LEVELS', () => R.l(WhatsAppInbox.VIEW, WhatsAppInbox.REPLY))
  }
  static get REPLY(): any {
    return R.once(this, 'REPLY', () => 'reply')
  }
  static get VIEW(): any {
    return R.once(this, 'VIEW', () => 'view')
  }
}
R.register(WhatsAppInbox)
