// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R, F } from '../../runtime/index.js'

export class WebsiteLeadWhatsAppAlert {
  static fqcn = "App\\Support\\WebsiteLeadWhatsAppAlert"

  static isInternalRecipient($phone: any): any {
let $to: any; $phone = R.s($phone); 
$to = WhatsAppPhone.normalize(F.trim(R.s(F.config("contact.leads_whatsapp_to"))));
return (($to != null) && R.same(WhatsAppPhone.normalize($phone), $to));
  }
}
R.register(WebsiteLeadWhatsAppAlert)
