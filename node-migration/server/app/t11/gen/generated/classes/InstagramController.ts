// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (سجلّ الربط من الهاتف): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppPhoneLink } from './WhatsAppPhoneLink.js'
import { InstagramLink } from './InstagramLink.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Permissions } from './Permissions.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { AutomationAccounts } from './AutomationAccounts.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class InstagramController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\InstagramController"
  static sig: Record<string, string[]> = {"show":[],"connect":["*request"],"callback":["*request"],"disconnect":[]}

  async business($held: any = false): Promise<any> {
let $business: any; $held = R.t($held); 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((R.t($held) ? (await InstagramLink.visible($business)) : (await InstagramLink.available($business))), 404);
return $business;
  }

  async callback($request: any): Promise<any> {
let $business: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "withErrors", [R.m(["instagram", F.__("ربط إنستقرام لصاحب الحساب.")])]);
}
$r = (await InstagramLink.connect($business, R.call($request, "user", []), R.call($request, "query", ["state"]), R.call($request, "query", ["code"]), R.call($request, "query", ["error"])));
if (!R.t(R.at($r, "ok"))) (await WhatsAppPhoneLink.trace($business, "عاد من Meta ولم يكتمل الربط: " + R.s(R.at($r, "message")), "إنستقرام"));
return (R.t(R.at($r, "ok")) ? R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "with", ["toast", R.m(["msg", R.at($r, "message")], ["type", (R.t(R.at($r, "complete")) ? "success" : "warning")])]) : R.call(R.call(F.redirect(), "route", ["admin.integrations.instagram"]), "withErrors", [R.m(["instagram", R.at($r, "message")])]));
  }

  async connect($request: any): Promise<any> {
let $business: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["instagram", F.__("ربط إنستقرام لصاحب الحساب.")])]);
}
const $from = (await R.call($request, "input", ["from"]));
const $phone = F.in_array($from, R.l("app", "browser"), true), $url = (await InstagramLink.authorizeUrl($business, R.call($request, "user", [])));
if ($phone) (await WhatsAppPhoneLink.trace($business, "بدأ الربط من الهاتف — " + WhatsAppPhoneLink.device(R.call($request, "userAgent", []), $from), "إنستقرام"));
return Inertia.location(($phone ? WhatsAppPhoneLink.onPhone($url) : $url));
  }

  async disconnect(): Promise<any> {
let $business: any, $connection: any, $to: any; 
$business = (await this.business(true));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["instagram", F.__("فصل إنستقرام لصاحب الحساب.")])]);
}
$connection = (await InstagramLink.forBusiness(R.int(R.prop($business, "id"))));
if (($connection != null)) {
(await InstagramLink.disconnect($connection, R.call(F.auth(), "user", [])));
}
$to = (((R.t((await InstagramLink.available($business))) && R.t((await InstagramLink.licensed($business))))) ? F.back() : (R.t((await PlanFeatures.allows($business, "integrations")))) ? R.call(F.redirect(), "route", ["admin.integrations.index"]) : R.call(F.redirect(), "route", ["admin.dashboard"]));
return R.call($to, "with", ["toast", R.m(["msg", F.__("فُصل حساب إنستقرام — لا يصل منه شيء بعد الآن.")], ["type", "success"])]);
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  async show(): Promise<any> {
let $business: any, $open: any; 
$business = (await this.business(true));
$open = (R.t((await InstagramLink.available($business))) && R.t((await InstagramLink.licensed($business))));
return Inertia.render("Admin/Integrations/Instagram", R.m(["instagram", R.m(["link", InstagramLink.view((await InstagramLink.forBusiness(R.int(R.prop($business, "id")))))], ["may_manage", this.mayManage()], ["scopes", InstagramLink.SCOPES], ["can_link", $open], ["automations", ((R.t($open) && R.t((await InstagramAutomations.available($business)))) ? (await AutomationAccounts.counts(R.int(R.prop($business, "id")), ChannelAutomations.INSTAGRAM)) : null)])]));
  }
}
R.register(InstagramController)
