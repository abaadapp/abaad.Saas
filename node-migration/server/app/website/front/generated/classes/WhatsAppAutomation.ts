// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppRecipient } from './WhatsAppRecipient.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { SendWhatsAppMessage } from './SendWhatsAppMessage.js'
import { MarketingSettings } from './MarketingSettings.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { Contention } from './Contention.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppAutomation {
  static fqcn = "App\\Support\\WhatsAppAutomation"

  static async decide($order: any, $event: any): Promise<any> {
let $business: any, $mode: any, $dedupe: any, $phone: any, $connection: any, $template: any, $base: any, $skip: any, $message: any; $event = R.s($event); 
if (!F.in_array($event, WhatsAppEvent.ALL, true)) {
return null;
}
$business = (await Business.query().find(R.prop($order, "business_id")));
if (!R.t($business)) {
return null;
}
if (!R.t(WhatsAppEvent.allowedForBusiness(R.int(R.prop($business, "id")), $event))) {
return null;
}
if (((await WhatsAppFeature.blockReason($business)) != null)) {
return null;
}
$mode = (await WhatsAppFeature.effectiveMode($business));
$dedupe = WhatsAppAutomation.dedupeKey(R.prop($business, "id"), R.prop($order, "id"), $event);
if (!R.t((await WhatsAppAutomation.eventEnabled(R.prop($business, "id"), $event)))) {
return null;
}
$phone = (await WhatsAppRecipient.forOrder($order));
$connection = (await WhatsAppConnections.resolve($business));
$template = (await WhatsAppTemplates.resolve($business, $event, $mode, R.prop((await R.prop($order, "customer")), "language")));
$base = R.m(["business_id", R.prop($business, "id")], ["order_id", R.prop($order, "id")], ["customer_id", R.prop($order, "customer_id")], ["whatsapp_connection_id", R.prop($connection, "id")], ["sender_phone_number_id", R.prop($connection, "phone_number_id")], ["source_mode", $mode], ["event_type", $event], ["direction", "outbound"], ["recipient_phone", $phone], ["template_name", R.prop($template, "template_name")], ["language_code", R.call($template, "languageFor", [R.prop((await R.prop($order, "customer")), "language")], true)], ["dedupe_key", $dedupe]);
$skip = ((($phone == null)) ? WhatsAppStatus.SKIP_NO_RECIPIENT : (($connection == null)) ? (await WhatsAppConnections.whyNone($business)) : (($template == null)) ? WhatsAppStatus.SKIP_NO_TEMPLATE : null);
if (($skip != null)) {
return (await WhatsAppAutomation.record(R.add($base, R.m(["status", WhatsAppStatus.SKIPPED], ["error_code", $skip], ["quota_consumed", false]))));
}
$message = (await WhatsAppAutomation.record(R.add($base, R.m(["status", WhatsAppStatus.QUEUED], ["quota_consumed", false], ["queued_at", F.now()]))));
if (($message == null)) {
return null;
}
(await R.dispatch(new SendWhatsAppMessage(R.prop($message, "id")), [["onQueue", [R.s(F.config("whatsapp.queue", "whatsapp"))]]]));
return $message;
  }

  static dedupeKey($businessId: any, $orderId: any, $event: any): any {
$businessId = R.int($businessId); $orderId = R.int($orderId); $event = R.s($event); 
return ((((R.s($businessId) + ":") + R.s($orderId)) + ":") + R.s($event));
  }

  static async eventEnabled($businessId: any, $event: any): Promise<any> {
let $key: any; $businessId = R.int($businessId); $event = R.s($event); 
$key = (R.at(WhatsAppEvent.SETTING_KEYS, $event) ?? null);
if (($key == null)) {
return false;
}
return ((R.at((await MarketingSettings.group($businessId, "whatsapp")), $key) ?? "0") !== "0");
  }

  static async handle($order: any, $event: any): Promise<any> {
let $e: any; $event = R.s($event); 
try {
return (await WhatsAppAutomation.decide($order, $event));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return null;
}
}
  }

  static async record($attributes: any): Promise<any> {

return (await Contention.attempt((async () => (await WhatsAppMessage.query().create($attributes)))));
  }
}
R.register(WhatsAppAutomation)
