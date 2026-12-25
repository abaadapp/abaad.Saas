// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppCampaignTemplates } from './WhatsAppCampaignTemplates.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { Business } from './Business.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { R, Command } from '../../runtime/index.js'

export class RunWhatsAppCampaigns extends Command {
  static fqcn = "App\\Console\\Commands\\RunWhatsAppCampaigns"
  signature: any = "whatsapp:run-campaigns {--templates : Ask Meta about templates still under review instead of sending}"
  description: any = "Send the next small batch of WhatsApp campaign messages, or refresh templates under review"

  async handle(): Promise<any> {
let $changed: any, $id: any, $business: any, $r: any; 
if (R.t(this.option("templates"))) {
$changed = 0;
L1: for (const [, v1] of R.each((await R.call(R.call(WhatsAppCampaignTemplate.query().whereIn("status", WhatsAppCampaignTemplates.UNDER_REVIEW), "distinct", []), "pluck", ["business_id"])))) {
$id = v1;
$business = (await Business.query().find($id));
$changed = R.add($changed, ((($business != null) && R.t((await WhatsAppCampaigns.available($business)))) ? R.at((await WhatsAppCampaignTemplates.sync($business)), "changed") : 0));
}
this.info(("" + "changed=" + R.s($changed)));
return RunWhatsAppCampaigns.SUCCESS;
}
$r = (await WhatsAppCampaigns.run());
this.info(("" + "campaigns=" + R.s(R.at($r, "campaigns")) + " sent=" + R.s(R.at($r, "sent"))));
return RunWhatsAppCampaigns.SUCCESS;
  }
}
R.register(RunWhatsAppCampaigns)
