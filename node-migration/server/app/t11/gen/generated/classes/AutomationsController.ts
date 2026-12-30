// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (30 ديسمبر 2026: الأزرارُ والردُّ العلنيُّ بلغتين) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { ChannelAutomations } from './ChannelAutomations.js'
import { AutomationAccounts } from './AutomationAccounts.js'
import { Permissions } from './Permissions.js'
import { ChannelAutomation } from './ChannelAutomation.js'
import { InstagramMessenger } from './InstagramMessenger.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { KeywordMatch } from './KeywordMatch.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { R, F, Inertia, Rule } from '../../runtime/index.js'

export class AutomationsController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\AutomationsController"
  static sig: Record<string, string[]> = {"index":[],"store":["*request"],"update":["*request","#automation"],"status":["*request","#automation"],"destroy":["#automation"]}

  async business(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((await this.open($business)), 404);
return $business;
  }

  channel(): any {


  }

  async destroy($automation: any): Promise<any> {
let $business: any, $row: any; $automation = R.int($automation); 
$business = (await this.business());
$row = (await this.find($business, $automation));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["status", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
(await ChannelAutomations.delete($row));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُذفت الأتمتة.")], ["type", "success"])]);
  }

  extra($business: any): any {
void $business; 
return R.l();
  }

  async find($business: any, $id: any): Promise<any> {
$id = R.int($id); 
return (R.call((await AutomationAccounts.automations(R.int(R.prop($business, "id")), this.channel())), "firstWhere", ["id", $id]) ?? F.abort(404));
  }

  async index(): Promise<any> {
let $business: any; 
$business = (await this.business());
return Inertia.render((await this.page()), R.add(R.m(["view", (await ChannelAutomations.view($business, this.mayManage(), this.channel()))]), (await this.extra($business))));
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  open($business: any): any {
void $business; 

  }

  page(): any {


  }

  said($automation: any): any {

return (R.same(R.prop($automation, "status"), ChannelAutomation.PUBLISHED) ? F.__("نُشرت الأتمتة — يخرج الرد حين يكتب زبون إحدى كلماتها.") : F.__("حُفظت الأتمتة مسوّدة — لا يخرج منها رد حتى تنشرها."));
  }

  async status($request: any, $automation: any): Promise<any> {
let $business: any, $row: any, $data: any, $r: any; $automation = R.int($automation); 
$business = (await this.business());
$row = (await this.find($business, $automation));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["status", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$data = (await R.call($request, "validate", [R.m(["status", R.l("required", Rule.in(R.l(ChannelAutomation.PUBLISHED, ChannelAutomation.PAUSED)))])]));
$r = (await ChannelAutomations.setStatus($row, R.at($data, "status")));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["status", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.same(R.at($data, "status"), ChannelAutomation.PUBLISHED) ? F.__("شُغّلت الأتمتة.") : F.__("أُوقفت الأتمتة — لا يخرج منها رد حتى تشغّلها."))], ["type", "success"])]);
  }

  async store($request: any): Promise<any> {
let $business: any, $r: any; 
$business = (await this.business());
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["name", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$r = (await ChannelAutomations.save($business, (await this.validated($request, $business)), null, R.call($request, "user", []), this.channel()));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["status", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", this.said(R.at($r, "automation"))], ["type", "success"])]);
  }

  async update($request: any, $automation: any): Promise<any> {
let $business: any, $row: any, $r: any; $automation = R.int($automation); 
$business = (await this.business());
$row = (await this.find($business, $automation));
if (!R.t(this.mayManage())) {
return R.call(F.back(), "withErrors", [R.m(["name", F.__("هذا الإعداد لصاحب الحساب.")])]);
}
$r = (await ChannelAutomations.save($business, (await this.validated($request, $business)), $row, R.call($request, "user", []), this.channel()));
if (!R.t(R.at($r, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["status", R.at($r, "message")])]);
}
return R.call(F.back(), "with", ["toast", R.m(["msg", this.said(R.at($r, "automation"))], ["type", "success"])]);
  }

  async validated($request: any, $business: any): Promise<any> {

return R.add((await R.call($request, "validate", [R.m(["name", R.l("required", "string", ("max:" + R.s(ChannelAutomations.MAX_NAME)))], ["template", R.l("nullable", "string", "max:40")], ["trigger", R.l("nullable", Rule.in(R.at(ChannelAutomations.TRIGGERS, this.channel())))], ["posts", R.l("nullable", "array", ("max:" + R.s(ChannelAutomations.MAX_POSTS)))], ["posts.*.id", R.l("required", "string", ("regex:" + R.s(ChannelAutomations.POST_ID)))], ["posts.*.caption", R.l("nullable", "string", "max:120")], ["public_replies", R.l("nullable", "array", ("max:" + R.s(ChannelAutomations.MAX_PUBLIC)))], ["public_replies.*", R.l("nullable", "string", ("max:" + R.s(InstagramMessenger.COMMENT_TEXT)))], ["match", R.l("required", Rule.in((R.same((await R.call($request, "input", ["trigger"])), InstagramAutomations.COMMENT) ? R.m(R.spread(KeywordMatch.MODES), [R.NEXT, KeywordMatch.ANY]) : KeywordMatch.MODES)))], ["keywords", R.l("array", ("max:" + R.s(ChannelAutomations.MAX_KEYWORDS)))], ["keywords.*", R.l("string", ("max:" + R.s(ChannelAutomations.MAX_KEYWORD)))], ["excluded", R.l("nullable", "array", ("max:" + R.s(ChannelAutomations.MAX_KEYWORDS)))], ["excluded.*", R.l("string", ("max:" + R.s(ChannelAutomations.MAX_KEYWORD)))], ["reply_ar", R.l("nullable", "string", ("max:" + R.s(ChannelAutomations.MAX_TEXT)))], ["reply_en", R.l("nullable", "string", ("max:" + R.s(ChannelAutomations.MAX_TEXT)))], ["buttons", R.l("nullable", "array", ("max:" + R.s(ChannelAutomations.maxButtons(this.channel()))))], ["buttons.*.type", R.l("required", Rule.in(R.l(ChannelAutomations.BUTTON_REPLY, ChannelAutomations.BUTTON_LINK)))], ["buttons.*.title", R.l("required", "string", ("max:" + R.s(ChannelAutomations.BUTTON_TITLE_MAX)))], ["buttons.*.title_en", R.l("nullable", "string", ("max:" + R.s(ChannelAutomations.BUTTON_TITLE_MAX)))], ["buttons.*.url", R.l("nullable", "string", "max:500", (($attribute: any, $value: any, $fail: any): any => { let $v: any; void $attribute; $v = F.trim(R.s($value));
if (((($v !== "") && !F.in_array($v, R.m(R.spread(R.at(ChannelAutomations.VARIABLES, "store_link")), R.spread(R.at(ChannelAutomations.VARIABLES, "product_link"))), true)) && !R.t(F.preg_match("~^https://[^\\s]+$~i", $v)))) {
$fail(F.__("رابط الزر يبدأ بـ https:// أو يكون {رابط_المتجر} أو {رابط_المنتج}."));
} }))], ["attachment", (R.same(this.channel(), ChannelAutomations.WHATSAPP) ? R.l("nullable", "file", "mimes:jpg,jpeg,png,pdf", ("max:" + R.s(WhatsAppMedia.MAX_KB)), (($attribute: any, $value: any, $fail: any): any => { void $attribute; if (((R.isA($value, "Illuminate\\Http\\UploadedFile") && F.str_starts_with(R.s(R.call($value, "getMimeType", [])), "image/")) && (R.cmp(R.call($value, "getSize", []), (R.num(WhatsAppMedia.IMAGE_MAX_KB) * 1024)) > 0))) {
$fail(F.__("الصورةُ أكبرُ من :n ميجابايت — وهو حدُّ واتساب للصور.", R.m(["n", R.int(R.div(R.num(WhatsAppMedia.IMAGE_MAX_KB), 1024))])));
} })) : R.l("prohibited"))], ["remove_attachment", R.l("nullable", "boolean")], ["product_id", R.l("nullable", "integer", R.call(Rule.exists("products", "id"), "where", ["business_id", R.prop($business, "id")]))], ["cooldown_minutes", R.l("required", "integer", "min:1", ("max:" + R.s(ChannelAutomations.COOLDOWN_MAX)))], ["status", R.l("required", Rule.in(R.l(ChannelAutomation.DRAFT, ChannelAutomation.PUBLISHED)))]), R.l(), R.m(["name", F.__("اسم الأتمتة")], ["trigger", F.__("ما يشغّل الأتمتة")], ["posts", F.__("المنشورات")], ["posts.*.id", F.__("المنشور")], ["posts.*.caption", F.__("المنشور")], ["public_replies", F.__("الردود العلنية")], ["public_replies.*", F.__("الرد العلني")], ["match", F.__("طريقة المطابقة")], ["keywords", F.__("الكلمات")], ["keywords.*", F.__("الكلمة")], ["excluded", F.__("الكلمات المستثناة")], ["excluded.*", F.__("الكلمة المستثناة")], ["reply_ar", F.__("نص الرد بالعربية")], ["reply_en", F.__("نص الرد بالإنجليزية")], ["buttons", F.__("الأزرار")], ["buttons.*.type", F.__("نوع الزر")], ["buttons.*.title", F.__("عنوان الزر")], ["buttons.*.title_en", F.__("عنوان الزر بالإنجليزية")], ["buttons.*.url", F.__("رابط الزر")], ["attachment", F.__("المرفق")], ["remove_attachment", F.__("إزالة المرفق")], ["product_id", F.__("المنتج")], ["cooldown_minutes", F.__("مدة الانتظار")])])), R.m(["buttons", R.l()]));
  }
}
R.register(AutomationsController)
