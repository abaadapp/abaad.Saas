// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class WhatsAppLinkCheck {
  static fqcn = 'App\\Support\\WhatsAppLinkCheck'
  static get INVALID_TOKEN(): any {
    return R.once(this, 'INVALID_TOKEN', () => 'invalid_token')
  }
  static get WRONG_APP(): any {
    return R.once(this, 'WRONG_APP', () => 'wrong_app')
  }
  static get MISSING_SCOPES(): any {
    return R.once(this, 'MISSING_SCOPES', () => 'missing_scopes')
  }
  static get WABA_NOT_GRANTED(): any {
    return R.once(this, 'WABA_NOT_GRANTED', () => 'waba_not_granted')
  }
}
R.register(WhatsAppLinkCheck)
