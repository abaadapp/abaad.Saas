// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { R } from '../../runtime/index.js'

export class WhatsAppOnboarding {
  static fqcn = "App\\Support\\WhatsAppOnboarding"

  static async coexistenceOpen(): Promise<any> {

return (await WhatsAppMerchantLink.coexistence());
  }
}
R.register(WhatsAppOnboarding)
