// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WebsiteLeadWhatsAppAlert } from './WebsiteLeadWhatsAppAlert.js'
import { R, Command } from '../../runtime/index.js'

export class SyncWebsiteLeadAlertTemplate extends Command {
  static fqcn = "App\\Console\\Commands\\SyncWebsiteLeadAlertTemplate"
  signature: any = "crm:sync-website-lead-alert"
  description: any = "قراءة حال قالب تنبيه طلبات الموقع على خطّ مبيعات أبعاد، وطباعة الجاهزيّة"

  async handle(): Promise<any> {
let $result: any, $label: any, $value: any; 
$result = (await WebsiteLeadWhatsAppAlert.syncTemplate());
(R.t(R.at($result, "ok")) ? this.line(((("قالب " + R.s(WebsiteLeadWhatsAppAlert.TEMPLATE)) + ": ") + R.s(R.at($result, "status")))) : this.warn(("لم يُسأل عن القالب: " + R.s(R.at($result, "reason")))));
L1: for (const [k1, v1] of R.each((await WebsiteLeadWhatsAppAlert.readiness()))) {
$label = k1;
$value = v1;
this.line(((R.s($label) + ": ") + R.s($value)));
}
return SyncWebsiteLeadAlertTemplate.SUCCESS;
  }
}
R.register(SyncWebsiteLeadAlertTemplate)
