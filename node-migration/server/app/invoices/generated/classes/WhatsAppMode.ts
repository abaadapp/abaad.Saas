// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class WhatsAppMode {
  static fqcn = 'App\\Support\\WhatsAppMode'
  static get BUSINESS_OWN(): any {
    return R.once(this, 'BUSINESS_OWN', () => 'business_own')
  }
  static get ABAAD_SHARED(): any {
    return R.once(this, 'ABAAD_SHARED', () => 'abaad_shared')
  }
  static get OWNER_BUSINESS(): any {
    return R.once(this, 'OWNER_BUSINESS', () => 'business')
  }
  static get OWNER_PLATFORM(): any {
    return R.once(this, 'OWNER_PLATFORM', () => 'platform')
  }
  static get PURPOSE_NOTIFICATIONS(): any {
    return R.once(this, 'PURPOSE_NOTIFICATIONS', () => 'notifications')
  }
}
R.register(WhatsAppMode)
