// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Mailer } from './Mailer.js'
import { WebsiteLeadMail } from './WebsiteLeadMail.js'
import { Crm } from './Crm.js'
import { CrmLeads } from './CrmLeads.js'
import { CrmNote } from './CrmNote.js'
import { Activity } from './Activity.js'
import { R, F, Log, Mail, DB } from '../../runtime/index.js'

export class CrmWebsiteInquiries {
  static fqcn = "App\\Support\\CrmWebsiteInquiries"
  static get ACTIVITY_TYPES(): any { return R.once(this, 'ACTIVITY_TYPES', () => R.m(["retail", "التجزئة"], ["ecommerce", "التجارة الإلكترونية"], ["services", "الخدمات والحجوزات"], ["subscriptions", "الاشتراكات"], ["other", "أخرى"])) }
  static get LOCALES(): any { return R.once(this, 'LOCALES', () => R.m(["ar", "العربية"], ["en", "الإنجليزية"])) }
  static get REPEAT_WINDOW_MINUTES(): any { return R.once(this, 'REPEAT_WINDOW_MINUTES', () => 10) }
  static get AUTHOR(): any { return R.once(this, 'AUTHOR', () => "الموقع الإلكتروني") }
  static get HEADER(): any { return R.once(this, 'HEADER', () => "طلب تواصل من الموقع الإلكتروني") }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m(["name", "الاسم"], ["business_name", "اسم النشاط"], ["phone", "الهاتف"], ["email", "البريد"], ["activity", "نوع النشاط"], ["locale", "لغة الصفحة"])) }
  static get MESSAGE_LABEL(): any { return R.once(this, 'MESSAGE_LABEL', () => "الرسالة:") }

  static body($data: any): any {
let $values: any, $lines: any, $field: any, $label: any; 
$values = R.m(["name", R.at($data, "name")], ["business_name", R.at($data, "business_name")], ["phone", R.at($data, "phone")], ["email", R.at($data, "email")], ["activity", R.at(CrmWebsiteInquiries.ACTIVITY_TYPES, R.at($data, "activity_type"))], ["locale", R.at(CrmWebsiteInquiries.LOCALES, R.at($data, "locale"))]);
$lines = R.l(CrmWebsiteInquiries.HEADER);
L1: for (const [k1, v1] of R.each(CrmWebsiteInquiries.LABELS)) {
$field = k1;
$label = v1;
$lines = R.put($lines, [R.NEXT], ((R.s($label) + ": ") + R.s(R.at($values, $field))));
}
return F.implode("\n", R.m(R.spread($lines), [R.NEXT, CrmWebsiteInquiries.MESSAGE_LABEL], [R.NEXT, R.at($data, "message")]));
  }

  static clean($data: any): any {
let $field: any; $data = R.cp($data); 
L2: for (const [, v2] of R.each(R.l("name", "business_name", "phone", "email"))) {
$field = v2;
$data = R.put($data, [$field], R.cp(F.trim(R.s(F.preg_replace("/\\s+/u", " ", R.s(R.at($data, $field)))))));
}
$data = R.put($data, ["message"], R.cp(F.trim(F.str_replace(R.l("\r\n", "\r"), "\n", R.s(R.at($data, "message"))))));
return $data;
  }

  static async notify($lead: any, $note: any, $data: any): Promise<any> {
let $to: any, $e: any; 
$to = F.trim(R.s(F.config("contact.leads_to")));
if ((($to === "") || !R.t(Mailer.configured()))) {
Log.warning("website contact: notification not sent, mail is not configured", R.m(["lead", R.prop($lead, "id")]));
return null;
}
$data = CrmWebsiteInquiries.clean($data);
try {
(await R.call(Mail.to($to), "queue", [new WebsiteLeadMail(R.prop($lead, "id"), R.m(["name", R.at($data, "name")], ["business_name", R.at($data, "business_name")], ["phone", R.at($data, "phone")], ["email", R.at($data, "email")], ["activity", R.at(CrmWebsiteInquiries.ACTIVITY_TYPES, R.at($data, "activity_type"))], ["message", R.at($data, "message")], ["locale", R.at(CrmWebsiteInquiries.LOCALES, R.at($data, "locale"))], ["received_at", R.call(R.prop($note, "created_at"), "format", ["Y-m-d H:i"])], ["source", Crm.sourceLabel(Crm.SOURCE_WEBSITE)], ["lead_url", F.route("super-admin.crm.leads.show", R.prop($lead, "id"))]))]));
} catch (err: any) {
R.fatal(err);
{
$e = err;
Log.error("website contact: notification could not be queued", R.m(["lead", R.prop($lead, "id")], ["error", F.class_basename($e)]));
}
}
  }

  static async receive($data: any): Promise<any> {
let $body: any; 
$data = CrmWebsiteInquiries.clean($data);
$body = CrmWebsiteInquiries.body($data);
return (await DB.transaction((async () => { let $found: any, $lead: any, $repeated: any, $note: any; $found = (await CrmLeads.findOrCreateByPhone(R.at($data, "phone"), Crm.SOURCE_WEBSITE, R.at($data, "name"), R.m(["business_name", R.at($data, "business_name")])));
$lead = R.at($found, "lead");
$repeated = (await R.call(R.call(R.call(R.call(R.call(CrmNote.query().where("lead_id", R.prop($lead, "id")), "whereNull", ["user_id"]), "where", ["user_name", CrmWebsiteInquiries.AUTHOR]), "where", ["created_at", ">=", R.call(F.now(), "subMinutes", [CrmWebsiteInquiries.REPEAT_WINDOW_MINUTES])]), "where", ["body", $body]), "exists", []));
if (R.t($repeated)) {
return R.m(["lead", $lead], ["note", null], ["created", false]);
}
if (!R.t(R.at($found, "created"))) {
(await R.call(R.call($lead, "forceFill", [R.m(["name", (F.filled(R.prop($lead, "name")) ? R.prop($lead, "name") : R.at($data, "name"))], ["business_name", (F.filled(R.prop($lead, "business_name")) ? R.prop($lead, "business_name") : R.at($data, "business_name"))], ["last_contact_at", F.now()])]), "save", []));
}
$note = (await CrmNote.query().create(R.m(["lead_id", R.prop($lead, "id")], ["user_id", null], ["user_name", CrmWebsiteInquiries.AUTHOR], ["body", $body])));
(await R.call(R.call($lead, "forceFill", [R.m(["notes_summary", F.mb_substr(R.at($data, "message"), 0, 300)])]), "save", []));
(await Activity.log("updated", ("وصل طلب تواصل من الموقع الإلكتروني للعميل المحتمل " + R.s((await R.call($lead, "displayName", []))))));
return R.m(["lead", $lead], ["note", $note], ["created", R.at($found, "created")]); })));
  }
}
R.register(CrmWebsiteInquiries)
