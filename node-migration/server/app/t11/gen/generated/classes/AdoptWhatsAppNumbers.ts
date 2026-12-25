// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppSender } from './WhatsAppSender.js'
import { R, Command } from '../../runtime/index.js'

export class AdoptWhatsAppNumbers extends Command {
  static fqcn = "App\\Console\\Commands\\AdoptWhatsAppNumbers"
  signature: any = "whatsapp:adopt-numbers {--watch : Re-check the numbers already adopted instead of the ones waiting}"
  description: any = "Adopt newly linked WhatsApp numbers as their shops' senders once Meta proves them ready"

  async handle(): Promise<any> {
let $r: any, $w: any; 
if (R.t(this.option("watch"))) {
$r = (await WhatsAppSender.watch());
this.info(("" + "checked=" + R.s(R.at($r, "checked")) + " broken=" + R.s(R.at($r, "broken"))));
return AdoptWhatsAppNumbers.SUCCESS;
}
$r = (await WhatsAppSender.run());
$w = (await WhatsAppSender.watch(true));
this.info(("" + "checked=" + R.s(R.at($r, "checked")) + " adopted=" + R.s(R.at($r, "adopted")) + " rechecked=" + R.s(R.at($w, "checked"))));
return AdoptWhatsAppNumbers.SUCCESS;
  }
}
R.register(AdoptWhatsAppNumbers)
