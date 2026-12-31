// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppCampaign } from './WhatsAppCampaign.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { WhatsAppCampaignTemplate } from './WhatsAppCampaignTemplate.js'
import { WhatsAppCampaignTemplates } from './WhatsAppCampaignTemplates.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Permissions } from './Permissions.js'
import { WhatsAppOptOuts } from './WhatsAppOptOuts.js'
import { WhatsAppCampaignAudience } from './WhatsAppCampaignAudience.js'
import { R, F, Inertia, Rule } from '../../runtime/index.js'

import { flowsOpen } from '../../../../flows/open.js'

export class WhatsAppCampaignsController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppCampaignsController"
  static sig: Record<string, string[]> = {"index":[],"preview":["*request"],"store":["*request"],"pause":["campaign"],"resume":["campaign"],"cancel":["campaign"],"storeTemplate":["*request"],"syncTemplates":[],"destroyTemplate":["template"],"optOut":["*request"]}

  async act($id: any, $do: any, $said: any): Promise<any> {
let $business: any, $campaign: any, $r: any; $id = R.int($id); $said = R.s($said); 
$business = (await this.business());
$campaign = (await R.call(R.call(WhatsAppCampaign.query().where("business_id", R.prop($business, "id")), "whereKey", [$id]), "firstOrFail", []));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["campaign", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$r = (await R.fn($do)($business, $campaign));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", $said], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m(["campaign", R.at($r, "message")])]));
  }

  async audience($request: any): Promise<any> {
let $a: any; 
$a = R.call($request, "input", ["audience"]);
if (!R.t(await F.is_array($a))) return R.l();
const limit = R.at($a, "limit") ?? null;
$a = (await F.array_filter($a, (($v: any): any => (R.t(F.is_scalar($v)) || ($v == null)))));
// A limit that is a list would fall out here and mean everybody
return limit === null || R.t(F.is_scalar(limit)) ? $a : R.put($a, ["limit"], 0);
  }

  async business(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((await WhatsAppCampaigns.available($business)), 404);
return $business;
  }

  async cancel($campaign: any): Promise<any> {
$campaign = R.int($campaign); 
return (await this.act($campaign, (async ($b: any, $c: any) => (void $b, (await WhatsAppCampaigns.cancel($c)))), F.__("أُلغيت الحملة — ما لم يخرج لا يخرج.")));
  }

  async destroyTemplate($template: any): Promise<any> {
let $business: any, $row: any, $r: any; $template = R.int($template); 
$business = (await this.business());
$row = (await R.call(R.call(WhatsAppCampaignTemplate.query().where("business_id", R.prop($business, "id")), "whereKey", [$template]), "firstOrFail", []));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["templates", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$r = (await WhatsAppCampaignTemplates.delete($business, $row));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُذف القالب.")], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m(["templates", R.at($r, "message")])]));
  }

  async index(): Promise<any> {
let $business: any; 
$business = (await this.business());
return Inertia.render("Admin/Marketing/WhatsappCampaigns", R.m(["view", (await WhatsAppCampaigns.view($business, this.mayManage()))], ["automations", (await ChannelAutomations.available($business))], ["flows", (await flowsOpen(Number(R.prop($business, "id"))))], ["home", (await WhatsAppBusinessApp.home($business, R.call(F.request(), "query", ["app"])))]));
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  async optOut($request: any): Promise<any> {
let $business: any, $data: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["phone", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$data = (await R.call($request, "validate", [R.m(["phone", R.l("required", "string", "max:30")]), R.l(), R.m(["phone", F.__("رقم الهاتف")])]));
$r = (await WhatsAppOptOuts.byStaff($business, R.at($data, "phone")));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("لن تصل هذا الرقم حملة بعد الآن.")], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m(["phone", R.at($r, "message")])]));
  }

  async pause($campaign: any): Promise<any> {
$campaign = R.int($campaign); 
return (await this.act($campaign, (async ($b: any, $c: any) => (void $b, (await WhatsAppCampaigns.pause($c)))), F.__("أُوقفت الحملة.")));
  }

  async preview($request: any): Promise<any> {
let $business: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.response(), "json", [R.m(["ok", false], ["error", F.__("هذا الإعداد لصاحب الحساب.")]), 403]);
}
const templateId = R.int(R.call($request, "input", ["template_id"]) ?? 0);
$r = (await WhatsAppCampaignAudience.resolve($business, (await WhatsAppCampaignAudience.clean($business, (await this.audience($request)))), templateId));
return R.call(F.response(), "json", [R.m(["ok", true], ["count", F.count(R.at($r, "people"))], ["matched", R.at($r, "matched")], ["skipped", R.at($r, "skipped")], ["last_campaign", await WhatsAppCampaignAudience.last($business, templateId)], ["forgotten", await WhatsAppCampaignAudience.forgotten($business, templateId)])]);
  }

  async resume($campaign: any): Promise<any> {
$campaign = R.int($campaign); 
return (await this.act($campaign, (async ($b: any, $c: any) => (await WhatsAppCampaigns.resume($b, $c))), F.__("استُؤنفت الحملة.")));
  }

  async store($request: any): Promise<any> {
let $business: any, $data: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["name", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$data = (await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:80")], ["template_id", R.l("required", "integer", R.call(Rule.exists("whatsapp_campaign_templates", "id"), "where", ["business_id", R.prop($business, "id")]))], ["confirm_count", R.l("required", "integer", "min:1")], ["consent", R.l("accepted")], ["scheduled_at", R.l("nullable", "date")]), R.l(), R.m(["name", F.__("اسم الحملة")], ["template_id", F.__("القالب")], ["confirm_count", F.__("عدد الرسائل")], ["consent", F.__("إقرار الموافقة")], ["scheduled_at", F.__("وقت الإرسال")])]));
$r = (await WhatsAppCampaigns.launch($business, R.add($data, R.m(["audience", (await this.audience($request))], ["last_campaign", F.is_numeric(R.call($request, "input", ["last_campaign"])) ? R.int(R.call($request, "input", ["last_campaign"])) : null])), R.call($request, "user", [])));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m([R.at($r, "field"), R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.same(R.prop(R.at($r, "campaign"), "status"), WhatsAppCampaign.SCHEDULED) ? F.__("جُدولت الحملة — تبدأ في وقتها.") : (R.t(WhatsAppCampaigns.quietNow()) ? F.__("حُفظت الحملة — تبدأ في الثامنة صباحًا.") : F.__("بدأت الحملة — تخرج دفعة بعد دفعة.")))], ["type", "success"])]);
  }

  async storeTemplate($request: any): Promise<any> {
let $business: any, $data: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["body", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$data = (await R.call($request, "validate", [R.m(["title", R.l("required", "string", ("max:" + R.s(WhatsAppCampaignTemplates.MAX_TITLE)))], ["language", R.l("required", Rule.in(WhatsAppCampaignTemplates.LANGUAGES))], ["body", R.l("required", "string", ("max:" + R.s(WhatsAppCampaignTemplates.MAX_BODY)))], ["button", R.l("nullable", "array")], ["button.title", R.l("nullable", "string", ("max:" + R.s(WhatsAppCampaignTemplates.MAX_BUTTON)))], ["button.url", R.l("nullable", "string", "max:2000")]), R.l(), R.m(["title", F.__("اسم القالب")], ["language", F.__("لغة القالب")], ["body", F.__("نص الرسالة")], ["button", F.__("الزر")], ["button.title", F.__("عنوان الزر")], ["button.url", F.__("رابط الزر")])]));
$r = (await WhatsAppCampaignTemplates.create($business, $data, R.call($request, "user", [])));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["body", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُرسل القالب إلى واتساب — تظهر موافقته هنا.")], ["type", "success"])]);
  }

  async syncTemplates(): Promise<any> {
let $business: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["body", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$r = (await WhatsAppCampaignTemplates.sync($business));
return (R.t(R.at($r, "ok")) ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُدّثت حال القوالب من واتساب.")], ["type", "success"])]) : R.call(F.back(), "withErrors", [R.m(["templates", R.at($r, "message")])]));
  }
}
R.register(WhatsAppCampaignsController)
