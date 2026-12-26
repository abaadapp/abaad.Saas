// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { SendWebsiteLeadWhatsAppAlert } from './SendWebsiteLeadWhatsAppAlert.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { Setting } from './Setting.js'
import { CrmWebsiteInquiries } from './CrmWebsiteInquiries.js'
import { R, F, Bus, Log } from '../../runtime/index.js'

export class WebsiteLeadWhatsAppAlert {
  static fqcn = "App\\Support\\WebsiteLeadWhatsAppAlert"
  static get TEMPLATE(): any { return R.once(this, 'TEMPLATE', () => "abaad_website_lead_alert") }
  static get LANGUAGE(): any { return R.once(this, 'LANGUAGE', () => "ar") }
  static get SKIP_DISABLED(): any { return R.once(this, 'SKIP_DISABLED', () => "disabled_by_owner_switch") }
  static get SKIP_NO_RECIPIENT(): any { return R.once(this, 'SKIP_NO_RECIPIENT', () => "recipient_not_configured") }
  static get SKIP_BAD_RECIPIENT(): any { return R.once(this, 'SKIP_BAD_RECIPIENT', () => "recipient_invalid") }
  static get SKIP_NO_LINE(): any { return R.once(this, 'SKIP_NO_LINE', () => "sales_line_not_connected") }
  static get SKIP_SELF(): any { return R.once(this, 'SKIP_SELF', () => "recipient_is_sender") }
  static get SKIP_TEMPLATE(): any { return R.once(this, 'SKIP_TEMPLATE', () => "template_not_approved") }
  static get STATUS_SETTING(): any { return R.once(this, 'STATUS_SETTING', () => "website_lead_alert_template") }
  static get MESSAGE_LIMIT(): any { return R.once(this, 'MESSAGE_LIMIT', () => 300) }

  static enabled(): any {

return F.filter_var(F.config("contact.leads_whatsapp_enabled", false), 258);
  }

  static flat($value: any, $limit: any): any {
if ($value != null) $value = R.s($value); $limit = R.int($limit); 
$value = F.trim(R.s(F.preg_replace("/\\s+/u", " ", R.s($value))));
if (($value === "")) {
return "—";
}
return ((R.cmp(F.mb_strlen($value), $limit) > 0) ? (F.rtrim(F.mb_substr($value, 0, (R.num($limit) - 1))) + "…") : $value);
  }

  static isInternalRecipient($phone: any): any {
let $to: any; $phone = R.s($phone); 
$to = WhatsAppPhone.normalize(F.trim(R.s(F.config("contact.leads_whatsapp_to"))));
return (($to != null) && R.same(WhatsAppPhone.normalize($phone), $to));
  }

  static async line(): Promise<any> {
let $line: any; 
$line = (await WebsiteLeadWhatsAppAlert.salesConnection());
return ((R.t($line) && R.t((await R.call($line, "isUsable", [])))) ? $line : null);
  }

  static async queue($lead: any, $note: any): Promise<any> {
let $ready: any, $e: any; 
try {
$ready = (await WebsiteLeadWhatsAppAlert.ready());
if ((R.at($ready, "skip") != null)) {
WebsiteLeadWhatsAppAlert.skipped(R.prop($lead, "id"), R.prop($note, "id"), R.at($ready, "skip"));
return null;
}
(await Bus.dispatch(new SendWebsiteLeadWhatsAppAlert(R.prop($lead, "id"), R.prop($note, "id"))));
} catch (err: any) {
R.fatal(err);
{
$e = err;
Log.error("website lead alert: could not be queued", R.m(["lead", R.prop($lead, "id")], ["note", R.prop($note, "id")], ["error", F.class_basename($e)]));
}
}
  }

  static async readiness(): Promise<any> {
let $connection: any, $raw: any, $status: any, $ready: any; 
$connection = (await WebsiteLeadWhatsAppAlert.salesConnection());
$raw = F.trim(R.s(F.config("contact.leads_whatsapp_to")));
$status = (await WebsiteLeadWhatsAppAlert.templateStatus());
$ready = (await WebsiteLeadWhatsAppAlert.ready());
return R.m(["Owner switch enabled", (R.t(WebsiteLeadWhatsAppAlert.enabled()) ? "yes" : "no")], ["CRM sales line connected", (R.t($connection) ? "yes" : "no")], ["CRM sales line usable", (R.t((await R.call($connection, "isUsable", [], true))) ? "yes" : "no")], ["WABA id available", (F.filled(R.prop($connection, "waba_id")) ? "yes" : "no")], ["Internal recipient configured", (($raw === "") ? "no" : ((WhatsAppPhone.normalize($raw) == null) ? "invalid" : "yes"))], ["Template exists at Meta", (($status == null) ? "not-checked" : (R.same($status, WhatsAppTemplates.MISSING) ? "no" : "yes"))], ["Template status", ($status ?? "not-checked")], ["Alert would send", ((R.at($ready, "skip") != null) ? (("no (" + R.s(R.at($ready, "skip"))) + ")") : "yes")]);
  }

  static async ready(): Promise<any> {
let $raw: any, $to: any, $line: any; 
if (!R.t(WebsiteLeadWhatsAppAlert.enabled())) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_DISABLED]);
}
$raw = F.trim(R.s(F.config("contact.leads_whatsapp_to")));
if (($raw === "")) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_NO_RECIPIENT]);
}
$to = WhatsAppPhone.normalize($raw);
if (($to == null)) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_BAD_RECIPIENT]);
}
$line = (await WebsiteLeadWhatsAppAlert.line());
if (($line == null)) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_NO_LINE]);
}
if (R.same(WhatsAppPhone.normalize(R.s(R.prop($line, "display_phone_number"))), $to)) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_SELF]);
}
if (!R.same((await WebsiteLeadWhatsAppAlert.templateStatus()), WhatsAppTemplates.APPROVED)) {
return R.m(["skip", WebsiteLeadWhatsAppAlert.SKIP_TEMPLATE]);
}
return R.m(["line", $line], ["to", $to]);
  }

  static async salesConnection(): Promise<any> {

return (await R.call(R.call(R.call(R.call((await R.call(WhatsAppConnection.query(), "platform", [])), "where", ["purpose", WhatsAppMode.PURPOSE_CRM_SALES]), "whereIn", ["status", R.l(WhatsAppConnection.ACTIVE, WhatsAppConnection.REAUTH)]), "orderByDesc", ["id"]), "first", []));
  }

  static skipped($leadId: any, $noteId: any, $reason: any): any {
$leadId = R.int($leadId); $noteId = R.int($noteId); $reason = R.s($reason); 
Log.warning("website lead alert: not sent", R.m(["lead", $leadId], ["note", $noteId], ["reason", $reason]));
  }

  static async syncTemplate(): Promise<any> {
let $line: any, $result: any, $byLanguage: any, $status: any; 
if (!R.t(WebsiteLeadWhatsAppAlert.enabled())) {
return R.m(["ok", false], ["status", null], ["reason", WebsiteLeadWhatsAppAlert.SKIP_DISABLED]);
}
if (F.blank(F.config("contact.leads_whatsapp_to"))) {
return R.m(["ok", false], ["status", null], ["reason", WebsiteLeadWhatsAppAlert.SKIP_NO_RECIPIENT]);
}
$line = (await WebsiteLeadWhatsAppAlert.line());
if (($line == null)) {
return R.m(["ok", false], ["status", null], ["reason", WebsiteLeadWhatsAppAlert.SKIP_NO_LINE]);
}
if (F.blank(R.prop($line, "waba_id"))) {
return R.m(["ok", false], ["status", null], ["reason", "waba_id_missing"]);
}
$result = (await MetaWhatsAppClient.templates($line));
if (!R.t(R.at($result, "ok"))) {
return R.m(["ok", false], ["status", null], ["reason", "meta_unreachable"]);
}
$byLanguage = R.arr((R.at(R.at($result, "templates"), WebsiteLeadWhatsAppAlert.TEMPLATE) ?? R.l()));
$status = R.s((R.at($byLanguage, WebsiteLeadWhatsAppAlert.LANGUAGE) ?? (R.at($byLanguage, "*") ?? WhatsAppTemplates.MISSING)));
(await Setting.query().updateOrCreate(R.m(["business_id", null], ["key", WebsiteLeadWhatsAppAlert.STATUS_SETTING]), R.m(["value", F.json_encode(R.m(["status", $status], ["connection", R.prop($line, "id")], ["checked_at", R.call(F.now(), "toIso8601String", [])]))])));
return R.m(["ok", true], ["status", $status], ["reason", null]);
  }

  static async templateStatus(): Promise<any> {
let $saved: any; 
$saved = F.json_decode(R.s((await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WebsiteLeadWhatsAppAlert.STATUS_SETTING]), "value", ["value"]))), true);
return ((F.is_array($saved) && F.filled((R.at($saved, "status") ?? null))) ? R.s(R.at($saved, "status")) : null);
  }

  static variables($lead: any, $note: any): any {
let $previous: any, $inquiry: any, $phone: any; 
$previous = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [WebsiteLeadWhatsAppAlert.LANGUAGE]);
try {
$inquiry = CrmWebsiteInquiries.parse(R.s(R.prop($note, "body")));
} finally {
R.call(F.app(), "setLocale", [$previous]);
}
if (($inquiry == null)) {
return null;
}
$phone = (F.filled(R.prop($lead, "phone")) ? ("+" + R.s(R.prop($lead, "phone"))) : R.s(R.at($inquiry, "phone")));
return R.l(WebsiteLeadWhatsAppAlert.flat((R.at($inquiry, "name") ?? R.prop($lead, "name")), 150), WebsiteLeadWhatsAppAlert.flat((R.at($inquiry, "businessName") ?? R.prop($lead, "business_name")), 150), WebsiteLeadWhatsAppAlert.flat($phone, 40), WebsiteLeadWhatsAppAlert.flat(R.at($inquiry, "activity"), 60), WebsiteLeadWhatsAppAlert.flat(R.at($inquiry, "message"), WebsiteLeadWhatsAppAlert.MESSAGE_LIMIT), F.route("super-admin.crm.leads.show", R.prop($lead, "id")));
  }
}
R.register(WebsiteLeadWhatsAppAlert)
