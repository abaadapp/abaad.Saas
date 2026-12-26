// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { MarketingSettings } from './MarketingSettings.js'
import { WhatsAppController } from './WhatsAppController.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class MarketingController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\Marketing\\MarketingController"
  static sig: Record<string, string[]> = {"saveWebsite":["*request"],"saveDomainPath":["*request"],"publishProducts":["*request"],"saveStore":["*request"],"seo":[],"uploadStoreImage":["*request"],"saveSeo":["*request"],"refreshSeo":[],"loyalty":["*request"],"saveLoyalty":["*request"],"coupons":["*request"],"whatsapp":[],"saveWhatsapp":["*request"]}

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async whatsapp(): Promise<any> {
let $bid: any, $business: any; 
$bid = (await this.bid());
$business = (await Business.query().findOrFail($bid));
return Inertia.render("Admin/Marketing/Whatsapp", R.m(["settings", (await MarketingSettings.group($bid, "whatsapp"))], ["automation", (await WhatsAppController.view($business))]));
  }
}
R.register(MarketingController)
