// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { InstagramLink } from './InstagramLink.js'
import { Permissions } from './Permissions.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { ChannelAutomation } from './ChannelAutomation.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class InstagramController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\InstagramController"
  static sig: Record<string, string[]> = {"show":[],"connect":["*request"],"callback":["*request"],"disconnect":[]}

  async business(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((await InstagramLink.available($business)), 404);
return $business;
  }

  async callback($request: any): Promise<any> {
let $business: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "withErrors", [R.m(["instagram", F.__("ربط إنستقرام لصاحب الحساب.")])]);
}
$r = (await InstagramLink.connect($business, R.call($request, "user", []), R.call($request, "query", ["state"]), R.call($request, "query", ["code"]), R.call($request, "query", ["error"])));
return (R.t(R.at($r, "ok")) ? R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "with", ["toast", R.m(["msg", R.at($r, "message")], ["type", "success"])]) : R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "withErrors", [R.m(["instagram", R.at($r, "message")])]));
  }

  async connect($request: any): Promise<any> {
let $business: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["instagram", F.__("ربط إنستقرام لصاحب الحساب.")])]);
}
return Inertia.location((await InstagramLink.authorizeUrl($business, R.call($request, "user", []))));
  }

  async disconnect(): Promise<any> {
let $business: any, $connection: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["instagram", F.__("فصل إنستقرام لصاحب الحساب.")])]);
}
$connection = (await InstagramLink.forBusiness(R.int(R.prop($business, "id"))));
if (($connection != null)) {
(await InstagramLink.disconnect($connection, R.call(F.auth(), "user", [])));
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("فُصل حساب إنستقرام — لا يصل منه شيء بعد الآن.")], ["type", "success"])]);
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  async show(): Promise<any> {
let $business: any; 
$business = (await this.business());
return Inertia.render("Admin/Integrations/Instagram", R.m(["instagram", R.m(["link", InstagramLink.view((await InstagramLink.forBusiness(R.int(R.prop($business, "id")))))], ["may_manage", this.mayManage()], ["scopes", InstagramLink.SCOPES], ["automations", (R.t((await InstagramAutomations.available($business))) ? R.m(["published", (await R.call(R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.INSTAGRAM]), "where", ["status", ChannelAutomation.PUBLISHED]), "count", []))], ["total", (await R.call(R.call(ChannelAutomation.query().where("business_id", R.prop($business, "id")), "where", ["channel", ChannelAutomations.INSTAGRAM]), "count", []))]) : null)])]));
  }
}
R.register(InstagramController)
