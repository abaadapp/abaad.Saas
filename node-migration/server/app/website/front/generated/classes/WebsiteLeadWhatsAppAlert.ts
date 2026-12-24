// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SendWebsiteLeadWhatsAppAlert } from './SendWebsiteLeadWhatsAppAlert.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { Setting } from './Setting.js'
import { R, F, Bus, Log } from '../../runtime/index.js'

export class WebsiteLeadWhatsAppAlert {
  static fqcn = "App\\Support\\WebsiteLeadWhatsAppAlert"
  static get SKIP_DISABLED(): any { return R.once(this, 'SKIP_DISABLED', () => "disabled_by_owner_switch") }
  static get SKIP_NO_RECIPIENT(): any { return R.once(this, 'SKIP_NO_RECIPIENT', () => "recipient_not_configured") }
  static get SKIP_BAD_RECIPIENT(): any { return R.once(this, 'SKIP_BAD_RECIPIENT', () => "recipient_invalid") }
  static get SKIP_NO_LINE(): any { return R.once(this, 'SKIP_NO_LINE', () => "sales_line_not_connected") }
  static get SKIP_SELF(): any { return R.once(this, 'SKIP_SELF', () => "recipient_is_sender") }
  static get SKIP_TEMPLATE(): any { return R.once(this, 'SKIP_TEMPLATE', () => "template_not_approved") }
  static get STATUS_SETTING(): any { return R.once(this, 'STATUS_SETTING', () => "website_lead_alert_template") }

  static enabled(): any {

return F.filter_var(F.config("contact.leads_whatsapp_enabled", false), 258);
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

  static async templateStatus(): Promise<any> {
let $saved: any; 
$saved = F.json_decode(R.s((await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", WebsiteLeadWhatsAppAlert.STATUS_SETTING]), "value", ["value"]))), true);
return ((F.is_array($saved) && F.filled((R.at($saved, "status") ?? null))) ? R.s(R.at($saved, "status")) : null);
  }
}
R.register(WebsiteLeadWhatsAppAlert)
