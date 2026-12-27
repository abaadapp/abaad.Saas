// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { PlanFeatures } from './PlanFeatures.js'
import { MarketingSettings } from './MarketingSettings.js'
import { Activity } from './Activity.js'
import { Business } from './Business.js'
import { Integrations } from './Integrations.js'
import { AddonViews } from './AddonViews.js'
import { WhatsAppController } from './WhatsAppController.js'
import { Catalog } from './Catalog.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class IntegrationsController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\IntegrationsController"
  static sig: Record<string, string[]> = {"index":[],"connect":["*request"],"google":[],"searchPlaces":["*request"],"linkBranch":["*request","#branch"],"unlinkBranch":["#branch"],"refreshBranch":["#branch"],"saveGoogleKey":["*request"],"setGoogleEnabled":["*request"],"testGoogleKey":["*request"],"forgetGoogleKey":[],"refreshGoogle":[],"saveGoogle":["*request"],"whatsapp":[],"paymob":[],"savePaymob":["*request"]}

  async bid(): Promise<any> {

return (R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()));
  }

  async connect($request: any): Promise<any> {
let $tool: any, _t1: any, _t2: any, $key: any, $back: any, $feature: any; 
$tool = R.call($request, "route", ["tool"]);
(_t1 = (_t2 = $tool, (_t2 === "whatsapp") ? R.l("wa_setup_started", "admin.integrations.whatsapp", "whatsapp") : (_t2 === "google") ? R.l("google_setup_started", "admin.integrations.google", "integrations") : F.abort(404)), $key = R.at(_t1, 0), $back = R.at(_t1, 1), $feature = R.at(_t1, 2), _t1);
if (!(($feature === "whatsapp") && R.t((await WhatsAppFeature.openedByAddon((await R.prop(R.call($request, "user", []), "business"))))))) {
(await PlanFeatures.enforce((await R.prop(R.call($request, "user", []), "business")), $feature));
}
(await MarketingSettings.save((await this.bid()), "connect", R.m([$key, "1"])));
(await Activity.log("updated", ("بدأ ربط " + R.s($tool))));
return R.call(F.redirect(), "route", [$back]);
  }

  async index(): Promise<any> {
let $business: any; 
return Inertia.render("Admin/Integrations/Index", R.m(["apps", (await Integrations.cards(($business = (await Business.query().findOrFail((await this.bid()))))))], ["paid", (await AddonViews.missingIntegrations($business))]));
  }

  async whatsapp(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((await this.bid())));
return Inertia.render("Admin/Integrations/Whatsapp", R.m(["automation", (await WhatsAppController.view($business))], ["offer", R.call(F.collect((await AddonViews.missingIntegrations($business))), "firstWhere", ["capability", Catalog.WA_API])]));
  }
}
R.register(IntegrationsController)
