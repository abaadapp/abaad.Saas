// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { CrmWebsiteInquiries } from './CrmWebsiteInquiries.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WebsiteLeadWhatsAppAlert } from './WebsiteLeadWhatsAppAlert.js'
import { R, F, RateLimiter, Rule, Validator } from '../../runtime/index.js'

export class WebsiteContactController extends Controller {
  static fqcn = "App\\Http\\Controllers\\WebsiteContactController"
  static sig: Record<string, string[]> = {"store":["*request"]}
  static get MAX_BYTES(): any { return R.once(this, 'MAX_BYTES', () => (16 * 1024)) }
  static get IP_LIMITS(): any { return R.once(this, 'IP_LIMITS', () => R.l(R.l("minute", 5, 60), R.l("day", 30, 86400))) }
  static get PHONE_LIMIT(): any { return R.once(this, 'PHONE_LIMIT', () => 5) }
  static get PHONE_DECAY(): any { return R.once(this, 'PHONE_DECAY', () => 86400) }

  async store($request: any): Promise<any> {
let $bytes: any, $window: any, $max: any, $decay: any, $key: any, $validator: any, $data: any, $phoneKey: any, $inquiry: any; 
if (!F.in_array((await R.call(R.prop($request, "headers"), "get", ["Origin"])), R.arr(F.config("cors.allowed_origins")), true)) {
return R.call(F.response(), "json", [R.m(["ok", false], ["error", "origin_not_allowed"]), 403]);
}
$bytes = F.max(R.int((await R.call(R.prop($request, "headers"), "get", ["Content-Length"]))), F.strlen(R.s(R.call($request, "getContent", []))));
if ((R.cmp($bytes, WebsiteContactController.MAX_BYTES) > 0)) {
return R.call(F.response(), "json", [R.m(["ok", false], ["error", "payload_too_large"]), 413]);
}
L1: for (const [, v1] of R.each(WebsiteContactController.IP_LIMITS)) {
$window = R.at(v1, 0); $max = R.at(v1, 1); $decay = R.at(v1, 2);
$key = ((("website-contact:" + R.s($window)) + ":") + R.s(R.call($request, "ip", [])));
if (R.t((await RateLimiter.tooManyAttempts($key, $max)))) {
return (await this.tooMany((await RateLimiter.availableIn($key))));
}
(await RateLimiter.hit($key, $decay));
}
if (F.filled(R.call($request, "input", ["contact_hp"]))) {
return R.call(F.response(), "json", [R.m(["ok", true])]);
}
$validator = Validator.make(R.call($request, "only", [R.l("name", "business_name", "phone", "email", "activity_type", "message", "locale")]), R.m(["name", R.l("required", "string", "min:2", "max:150")], ["business_name", R.l("required", "string", "min:2", "max:150")], ["phone", R.l("required", "string", "max:40")], ["email", R.l("required", "string", "max:190", "email:rfc")], ["activity_type", R.l("required", "string", Rule.in(F.array_keys(CrmWebsiteInquiries.ACTIVITY_TYPES)))], ["message", R.l("required", "string", "min:5", "max:3000")], ["locale", R.l("required", "string", Rule.in(F.array_keys(CrmWebsiteInquiries.LOCALES)))]), R.l(), R.m(["name", F.__("الاسم")], ["business_name", F.__("اسم النشاط")], ["phone", F.__("رقم الهاتف")], ["email", F.__("البريد الإلكتروني")], ["activity_type", F.__("نوع النشاط")], ["message", F.__("الرسالة")], ["locale", F.__("اللغة")]));
R.call($validator, "after", [(($v: any): any => { if (((F.is_string(R.call($request, "input", ["phone"])) && F.filled(R.call($request, "input", ["phone"]))) && (WhatsAppPhone.normalize(R.call($request, "input", ["phone"])) == null))) {
R.call(R.call($v, "errors", []), "add", ["phone", F.__("رقمٌ لا يصلح — اكتبه بصيغة 9XXXXXXX أو 968XXXXXXXX.")]);
} })]);
if (R.t((await R.call($validator, "fails", [])))) {
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call(R.call($validator, "errors", []), "toArray", [])]), 422]);
}
$data = R.call($validator, "validated", []);
$phoneKey = ("website-contact:phone:" + R.s(WhatsAppPhone.normalize(R.at($data, "phone"))));
if (R.t((await RateLimiter.tooManyAttempts($phoneKey, WebsiteContactController.PHONE_LIMIT)))) {
return (await this.tooMany((await RateLimiter.availableIn($phoneKey))));
}
(await RateLimiter.hit($phoneKey, WebsiteContactController.PHONE_DECAY));
$inquiry = (await CrmWebsiteInquiries.receive($data));
if (R.t(R.at($inquiry, "note"))) {
(await CrmWebsiteInquiries.notify(R.at($inquiry, "lead"), R.at($inquiry, "note"), $data));
(await WebsiteLeadWhatsAppAlert.queue(R.at($inquiry, "lead"), R.at($inquiry, "note")));
}
return R.call(F.response(), "json", [R.m(["ok", true])]);
  }

  async tooMany($seconds: any): Promise<any> {
$seconds = R.int($seconds); 
return (await R.call(R.call(F.response(), "json", [R.m(["ok", false], ["error", "too_many_attempts"], ["retry_after", $seconds]), 429]), "header", ["Retry-After", R.s($seconds)]));
  }
}
R.register(WebsiteContactController)
