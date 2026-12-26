// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AutomationsController } from './AutomationsController.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { InstagramLink } from './InstagramLink.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { InstagramMessenger } from './InstagramMessenger.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class InstagramAutomationsController extends AutomationsController {
  static fqcn = "App\\Http\\Controllers\\Admin\\InstagramAutomationsController"
  static sig: Record<string, string[]> = {"index":[],"posts":[]}

  channel(): any {

return ChannelAutomations.INSTAGRAM;
  }

  async index(): Promise<any> {
let $business: any; 
$business = (await this.business());
return Inertia.render((await this.page()), R.m(["view", (await ChannelAutomations.view($business, this.mayManage(), this.channel()))], ["link", InstagramLink.view((await InstagramLink.forBusiness(R.int(R.prop($business, "id")))))]));
  }

  async open($business: any): Promise<any> {

return (await InstagramAutomations.available($business));
  }

  page(): any {

return "Admin/Integrations/InstagramAutomations";
  }

  async posts(): Promise<any> {
let $business: any, $connection: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.response(), "json", [R.m(["ok", false], ["posts", R.l()], ["error", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$connection = (await InstagramLink.forBusiness(R.int(R.prop($business, "id"))));
return R.call(F.response(), "json", [(($connection == null) ? R.m(["ok", false], ["posts", R.l()], ["error", F.__("اربط حساب إنستقرام أولًا لتختار من منشوراته.")]) : (await InstagramMessenger.posts($connection)))]);
  }
}
R.register(InstagramAutomationsController)
