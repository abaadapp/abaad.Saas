// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppEmbeddedSignup {
  static fqcn = "App\\Support\\WhatsAppEmbeddedSignup"

  static async configured(): Promise<any> {

return ((F.filled(F.config("whatsapp.app_id")) && F.filled(F.config("whatsapp.app_secret"))) && F.filled((await WhatsAppMerchantLink.configId())));
  }
}
R.register(WhatsAppEmbeddedSignup)
