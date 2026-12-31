// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { AutomationsController } from './AutomationsController.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { R, F } from '../../runtime/index.js'

import { flowsOpen } from '../../../../flows/open.js'

export class WhatsAppAutomationsController extends AutomationsController {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppAutomationsController"
  static sig: Record<string, string[]> = {}

  channel(): any {

return ChannelAutomations.WHATSAPP;
  }

  async extra($business: any): Promise<any> {

return R.m(["flows", (await flowsOpen(Number(R.prop($business, "id"))))], ["campaigns", (await WhatsAppCampaigns.available($business))], ["home", (await WhatsAppBusinessApp.home($business, R.call(F.request(), "query", ["app"])))], ["lines", (await WhatsAppBusinessApp.lines($business))]);
  }

  async open($business: any): Promise<any> {

return (await ChannelAutomations.available($business));
  }

  page(): any {

return "Admin/Integrations/WhatsappAutomations";
  }
}
R.register(WhatsAppAutomationsController)
