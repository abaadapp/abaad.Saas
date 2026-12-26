// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { Business } from './Business.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { Refusal } from './Refusal.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppInvoicePdf } from './WhatsAppInvoicePdf.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { R, F } from '../../runtime/index.js'

export class SendWhatsAppMessage extends R.Job {
  static own = ["messageId"]
  static fqcn = "App\\Jobs\\SendWhatsAppMessage"
  tries: any = 3
  backoff: any = R.l(60, 300, 900)
  messageId: any
  job: any
  connection: any
  queue: any
  messageGroup: any
  deduplicator: any
  debounceOwner: any
  p$delay: any
  p$afterCommit: any
  middleware: any
  chained: any
  chainConnection: any
  chainQueue: any
  chainCatchCallbacks: any

  constructor($messageId: any) {
super()
void $messageId; $messageId = R.int($messageId); this.messageId = $messageId; 
this.afterCommit();
  }

  async failed($e: any): Promise<any> {
let $message: any, $business: any; 
$message = (await WhatsAppMessage.query().find(this.messageId));
if ((!R.t($message) || !R.same(R.prop($message, "status"), WhatsAppStatus.QUEUED))) {
return null;
}
if ((R.same(R.prop($message, "source_mode"), WhatsAppMode.ABAAD_SHARED) && R.t(R.prop($message, "quota_consumed")))) {
$business = (await Business.query().find(R.prop($message, "business_id")));
if (R.t($business)) {
(await WhatsAppQuota.release($business, R.prop($message, "quota_source")));
}
}
(await R.call(R.call($message, "forceFill", [R.m(["status", WhatsAppStatus.FAILED], ["quota_consumed", false], ["quota_source", null], ["failed_at", F.now()], ["error_code", "job_failed"], ["error_message", F.mb_substr(Refusal.message($e), 0, 500)])]), "save", []));
  }

  async handle(): Promise<any> {
let $message: any, $business: any, $connection: any, $current: any, $shared: any, _t1: any, $source: any, $order: any, $invoice: any, $paid: any, $variables: any, _t2: any, $document: any, $result: any, $upload: any, _t3: any; 
$message = (await WhatsAppMessage.query().find(this.messageId));
if ((!R.t($message) || !R.same(R.prop($message, "status"), WhatsAppStatus.QUEUED))) {
return null;
}
$business = (await Business.query().find(R.prop($message, "business_id")));
$connection = (R.t(R.prop($message, "whatsapp_connection_id")) ? (await WhatsAppConnection.query().find(R.prop($message, "whatsapp_connection_id"))) : null);
if (!R.t($business)) {
return null;
}
$current = (await WhatsAppConnections.resolve($business));
if ((!R.t($current) || !R.same(R.prop($message, "source_mode"), (await WhatsAppFeature.effectiveMode($business))))) {
(await this.stop($message, WhatsAppStatus.SKIPPED, (R.t($current) ? WhatsAppStatus.SKIP_NO_CONNECTION : (await WhatsAppConnections.whyNone($business)))));
return null;
}
if ((!R.t($connection) || !R.same(R.prop($connection, "id"), R.prop($current, "id")))) {
$connection = $current;
R.setProp($message, "whatsapp_connection_id", R.prop($connection, "id"));
}
R.setProp($message, "sender_phone_number_id", R.prop($connection, "phone_number_id"));
$shared = R.same(R.prop($message, "source_mode"), WhatsAppMode.ABAAD_SHARED);
$source = ((!R.t($shared)) ? null : (R.t(R.prop($message, "quota_consumed"))) ? (R.t(_t1 = R.prop($message, "quota_source")) ? _t1 : WhatsAppQuota.SOURCE_MONTHLY) : (await WhatsAppQuota.reserve($business)));
if ((R.t($shared) && ($source == null))) {
(await this.stop($message, WhatsAppStatus.QUOTA_EXCEEDED, WhatsAppStatus.SKIP_QUOTA));
return null;
}
if (R.t($shared)) {
R.setProp($message, "quota_consumed", true);
R.setProp($message, "quota_source", $source);
(await R.call($message, "save", []));
}
$order = (await R.prop($message, "order"));
$invoice = (await R.prop($message, "customerInvoice"));
$paid = R.same(R.prop($message, "event_type"), WhatsAppEvent.INVOICE_PAID);
$variables = ((F.in_array(R.prop($message, "event_type"), WhatsAppEvent.GUIDED_ORDER, true)) ? SendWhatsAppMessage.written($message) : (($order != null)) ? WhatsAppTemplates.variables($business, $order, R.prop($message, "source_mode")) : ((($invoice != null) && F.in_array(R.prop($message, "event_type"), WhatsAppEvent.ORDER_STATUS_EVENTS, true))) ? WhatsAppTemplates.taskVariables($business, $invoice, R.prop($message, "source_mode")) : ((($invoice != null) && R.t($paid))) ? ((R.at((R.prop($message, "metadata") ?? R.l()), "amount") != null) ? (await WhatsAppTemplates.paidVariables($business, $invoice, R.num(R.at(R.prop($message, "metadata"), "amount")))) : null) : ((($invoice != null) && R.same(R.prop($message, "event_type"), WhatsAppEvent.INVOICE_SEND))) ? (await WhatsAppTemplates.invoiceSendVariables($business, $invoice)) : (($invoice != null)) ? WhatsAppTemplates.invoiceVariables($business, $invoice) : null);
if (($variables == null)) {
(await this.stop($message, WhatsAppStatus.SKIPPED, WhatsAppStatus.SKIP_NO_SUBJECT));
return null;
}
R.setProp($message, "body_snapshot", (R.same(R.prop($message, "event_type"), WhatsAppEvent.INVOICE_SEND) ? null : (await WhatsAppTemplates.snapshot((R.same(R.prop($message, "source_mode"), WhatsAppMode.BUSINESS_OWN) ? WhatsAppMode.OWNER_BUSINESS : WhatsAppMode.OWNER_PLATFORM), (R.same(R.prop($message, "source_mode"), WhatsAppMode.BUSINESS_OWN) ? R.int(R.prop($business, "id")) : null), R.prop($message, "template_name"), R.s((R.t(_t2 = R.prop($message, "language_code")) ? _t2 : F.config("whatsapp.language", "ar"))), $variables))));
$document = null;
$result = null;
if (R.t($paid)) {
$upload = (await WhatsAppInvoicePdf.upload($connection, $invoice));
if (R.t(R.at($upload, "ok"))) {
$document = R.at($upload, "document");
} else {
$result = R.m(["ok", false], ["id", null], ["code", R.at($upload, "code")], ["message", R.at($upload, "message")], ["retryable", R.at($upload, "retryable")]);
}
}
$result ??= (await MetaWhatsAppClient.sendTemplate($connection, R.s(R.prop($message, "recipient_phone")), R.s(R.prop($message, "template_name")), R.s((R.t(_t3 = R.prop($message, "language_code")) ? _t3 : F.config("whatsapp.language", "ar"))), $variables, $document));
if (R.t(R.at($result, "ok"))) {
(await R.call(R.call($message, "forceFill", [R.m(["status", WhatsAppStatus.SENT], ["provider_message_id", R.at($result, "id")], ["sent_at", F.now()], ["error_code", null], ["error_message", null])]), "save", []));
return null;
}
if (R.t($shared)) {
(await WhatsAppQuota.release($business, $source));
R.setProp($message, "quota_consumed", false);
R.setProp($message, "quota_source", null);
}
(await R.call(R.call($message, "forceFill", [R.m(["error_code", R.at($result, "code")], ["error_message", R.at($result, "message")])]), "save", []));
if ((R.t(R.at($result, "retryable")) && (R.cmp(this.attempts(), this.tries) < 0))) {
(await this.release((R.at(this.backoff, (R.num(this.attempts()) - 1)) ?? 900)));
return null;
}
(await this.stop($message, WhatsAppStatus.FAILED, R.at($result, "code"), R.at($result, "message")));
  }

  async stop($message: any, $status: any, $code: any, $reason: any = null): Promise<any> {
let $business: any; $status = R.s($status); if ($code != null) $code = R.s($code); if ($reason != null) $reason = R.s($reason); 
if (R.t(R.prop($message, "quota_consumed"))) {
$business = (await Business.query().find(R.prop($message, "business_id")));
if (R.t($business)) {
(await WhatsAppQuota.release($business, R.prop($message, "quota_source")));
}
}
(await R.call(R.call($message, "forceFill", [R.m(["status", $status], ["quota_consumed", false], ["quota_source", null], ["failed_at", (R.same($status, WhatsAppStatus.FAILED) ? F.now() : null)], ["error_code", $code], ["error_message", $reason])]), "save", []));
  }

  static written($message: any): any {
let $variables: any, $value: any; 
$variables = F.array_values(R.arr((R.at((R.prop($message, "metadata") ?? R.l()), "variables") ?? R.l())));
L1: for (const [, v1] of R.each($variables)) {
$value = v1;
if ((F.trim(R.s($value)) === "")) {
return null;
}
}
return (R.same($variables, R.l()) ? null : F.array_map("strval", $variables));
  }
}
R.register(SendWhatsAppMessage)
