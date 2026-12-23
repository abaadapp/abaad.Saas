// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { WhatsAppOnboarding } from './WhatsAppOnboarding.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppEmbeddedSignup {
  static fqcn = "App\\Support\\WhatsAppEmbeddedSignup"

  static async configured(): Promise<any> {

return ((F.filled(F.config("whatsapp.app_id")) && F.filled(F.config("whatsapp.app_secret"))) && F.filled((await WhatsAppMerchantLink.configId())));
  }

  static async publicConfig(): Promise<any> {

return R.m(["configured", (await WhatsAppEmbeddedSignup.configured())], ["app_id", R.s(F.config("whatsapp.app_id"))], ["config_id", (await WhatsAppMerchantLink.configId())], ["graph_version", R.s(F.config("whatsapp.api_version"))], ["feature_type", R.s(F.config("whatsapp.feature_type"))], ["session_info_version", R.s(F.config("whatsapp.session_info_version"))], ["version", F.config("whatsapp.es_version")], ["coexistence_open", (await WhatsAppOnboarding.coexistenceOpen())]);
  }
}
R.register(WhatsAppEmbeddedSignup)
