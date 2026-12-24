// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMerchantLink } from './WhatsAppMerchantLink.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOnboarding {
  static fqcn = "App\\Support\\WhatsAppOnboarding"
  static get NEEDS_REGISTRATION(): any { return R.once(this, 'NEEDS_REGISTRATION', () => "needs_registration") }

  static awaitsRegistration($connection: any): any {

return ((((($connection != null) && R.same(R.prop($connection, "status"), WhatsAppConnection.PENDING)) && R.same(R.prop($connection, "last_error_code"), WhatsAppOnboarding.NEEDS_REGISTRATION)) && F.filled(R.prop($connection, "phone_number_id"))) && F.filled(R.prop($connection, "access_token")));
  }

  static async coexistenceOpen(): Promise<any> {

return (await WhatsAppMerchantLink.coexistence());
  }
}
R.register(WhatsAppOnboarding)
