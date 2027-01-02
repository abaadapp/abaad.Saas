// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (31 ديسمبر 2026: أتمتةُ أحداث واتساب) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppOwnApp } from './WhatsAppOwnApp.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { WhatsAppOptOuts } from './WhatsAppOptOuts.js'
import { SignupQuoteWhatsApp } from './SignupQuoteWhatsApp.js'
import { InvoiceSends } from './InvoiceSends.js'
import { WhatsAppPrices } from './WhatsAppPrices.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { SupportWhatsApp } from './SupportWhatsApp.js'
import { CrmMessage } from './CrmMessage.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppCampaigns } from './WhatsAppCampaigns.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { WhatsAppCampaignTemplates } from './WhatsAppCampaignTemplates.js'
import { R, F, Log, Cache } from '../../runtime/index.js'

import { delivered, templateChanged } from '../../../../flows/hooks.js'
import { toJs } from '../../../../runtime/core.js'

export class WebhookController extends Controller {
  static fqcn = "App\\Http\\Controllers\\WhatsApp\\WebhookController"
  static sig: Record<string, string[]> = {"verify":["*request"],"handle":["*request"],"verifyOwn":["*request","key"],"handleOwn":["*request","key"]}
  static get TEMPLATE_STATUS(): any { return R.once(this, 'TEMPLATE_STATUS', () => "message_template_status_update") }

  async applyChange($value: any, $pinned: any = null, $field: any = "messages"): Promise<any> {
let $phoneNumberId: any, $connection: any, _t1: any, $customerWrote: any, $status: any, $message: any; $field = R.s($field); 
$phoneNumberId = (R.at(R.at($value, "metadata"), "phone_number_id") ?? null);
if (F.blank($phoneNumberId)) {
return null;
}
if (($pinned != null)) {
if (!R.same(R.s(R.prop($pinned, "phone_number_id")), R.s($phoneNumberId))) {
Log.warning("whatsapp.own_webhook_foreign_number", R.m(["connection", R.prop($pinned, "id")]));
return null;
}
$connection = $pinned;
} else {
$connection = (await R.call(WhatsAppConnection.query().where("phone_number_id", $phoneNumberId), "first", []));
if (R.t(WhatsAppOwnApp.is($connection))) {
return null;
}
}
if (!R.t($connection)) {
if (R.t((await Cache.add(("whatsapp.webhook_unmatched." + R.s($phoneNumberId)), 1, R.call(F.now(), "addHour", []))))) {
Log.warning("whatsapp.webhook_unmatched", R.m(["phone_number_id", F.mb_substr(R.s($phoneNumberId), 0, 40)], ["messages", F.count(R.arr((R.at($value, "messages") ?? R.l())))], ["statuses", F.count(R.arr((R.at($value, "statuses") ?? R.l())))]));
}
return null;
}
if (($field !== "messages")) {
(await R.call(R.call($connection, "forceFill", [R.m(["last_webhook_at", F.now()])]), "save", []));
(_t1 = $field, (R.same(_t1, WhatsAppCoexistence.ECHOES)) ? (await WhatsAppCoexistence.echoes($connection, $value)) : (R.same(_t1, WhatsAppCoexistence.HISTORY)) ? (await WhatsAppCoexistence.history($connection, $value)) : (R.same(_t1, WhatsAppCoexistence.CONTACTS)) ? (await WhatsAppCoexistence.contacts($connection, $value)) : (_t1 === "user_preferences") ? (await WhatsAppOptOuts.preferences($connection, $value)) : null);
return null;
}
$customerWrote = R.call(F.collect(R.arr((R.at($value, "messages") ?? R.l()))), "contains", [(($m: any): any => F.filled((R.at($m, "from") ?? null)))]);
(await R.call(R.call($connection, "forceFill", [F.array_filter(R.m(["last_webhook_at", F.now()], ["last_status_at", (!!R.t(R.at($value, "statuses")) ? F.now() : null)], ["last_inbound_at", (R.t($customerWrote) ? F.now() : null)]))]), "save", []));
L1: for (const [, v1] of R.each(R.arr((R.at($value, "statuses") ?? R.l())))) {
$status = v1;
$status = R.arr($status);
(await this.applyStatus($connection, $status));
(await delivered(Number(R.prop($connection, "id")), R.s(R.at($status, "id") ?? ""), R.s(R.at($status, "status") ?? ""), R.s(R.at(R.at(R.at($status, "errors"), 0), "code") ?? "")));
(await SignupQuoteWhatsApp.applyStatus($status));
(await InvoiceSends.applyStatus($status));
(await WhatsAppPrices.record($connection, $status));
if (((R.at($status, "status") ?? null) === "failed")) {
(await WhatsAppBillingLock.observe($connection, R.s((R.at(R.arr((R.at(R.at($status, "errors"), 0) ?? R.l())), "code") ?? ""))));
}
}
L2: for (const [, v2] of R.each(R.arr((R.at($value, "messages") ?? R.l())))) {
$message = v2;
if (R.same(R.prop($connection, "purpose"), WhatsAppMode.PURPOSE_CRM_SALES)) {
(await CrmWhatsApp.receive($connection, R.arr($message)));
continue L2;
}
if (R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS)) {
(await WhatsAppInbox.receiveOwn($connection, R.arr($message), this.profileName($value, R.arr($message))));
(await WhatsAppAutoReply.receive($connection, R.arr($message)));
continue L2;
}
(await SupportWhatsApp.receive($connection, R.arr($message)));
(await WhatsAppInbox.receiveShared($connection, R.arr($message), this.profileName($value, R.arr($message))));
(await CrmWhatsApp.receive($connection, R.arr($message)));
}
  }

  async applyCrmStatus($wamid: any, $status: any): Promise<any> {
let $message: any, _t1: any, $state: any, $error: any, $rank: any; $wamid = R.s($wamid); 
$message = (await R.call(R.call(CrmMessage.query().where("external_message_id", $wamid), "where", ["direction", CrmMessage.OUT]), "first", []));
if (!R.t($message)) {
return null;
}
$state = (_t1 = (R.at($status, "status") ?? ""), (_t1 === "sent") ? "sent" : (_t1 === "delivered") ? "delivered" : (_t1 === "read") ? "read" : (_t1 === "failed") ? "failed" : null);
if (($state == null)) {
return null;
}
if (($state === "failed")) {
$error = (R.at(R.at($status, "errors"), 0) ?? R.l());
(await R.call(R.call($message, "forceFill", [R.m(["delivery", "failed"], ["delivery_error", F.mb_substr(R.s((R.at($error, "title") ?? (R.at($error, "message") ?? F.__("ردّتها ميتا")))), 0, 200)])]), "save", []));
return null;
}
$rank = R.m(["blocked", (-1)], ["failed", (-1)], ["sent", 1], ["delivered", 2], ["read", 3]);
if ((R.cmp((R.at($rank, $state) ?? 0), (R.at($rank, R.prop($message, "delivery")) ?? 0)) > 0)) {
(await R.call(R.call($message, "forceFill", [R.m(["delivery", $state])]), "save", []));
}
  }

  async applyStatus($connection: any, $status: any): Promise<any> {
let $id: any, $message: any, $stamp: any, _t1: any, $next: any, _t2: any, $state: any, $column: any, $rank: any, $attributes: any, $error: any; 
$id = (R.at($status, "id") ?? null);
if (F.blank($id)) {
return null;
}
if (R.same(R.prop($connection, "purpose"), WhatsAppMode.PURPOSE_CRM_SALES)) {
(await this.applyCrmStatus(R.s($id), $status));
return null;
}
$message = (await R.call(R.call(WhatsAppMessage.query().where("provider_message_id", $id), "where", ["whatsapp_connection_id", R.prop($connection, "id")]), "first", []));
if (!R.t($message)) {
if (R.t((await WhatsAppCampaigns.applyStatus($connection, R.s($id), $status)))) {
return null;
}
if (R.t((await WhatsAppInbox.applyStatus($connection, R.s($id), $status)))) {
return null;
}
if (R.same(R.prop((await CrmWhatsApp.line()), "id"), R.prop($connection, "id"))) {
(await this.applyCrmStatus(R.s($id), $status));
}
return null;
}
$stamp = ((R.at($status, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($status, "timestamp"))]) : F.now());
$next = (_t1 = (R.at($status, "status") ?? ""), (_t1 === "sent") ? R.l(WhatsAppStatus.SENT, "sent_at") : (_t1 === "delivered") ? R.l(WhatsAppStatus.DELIVERED, "delivered_at") : (_t1 === "read") ? R.l(WhatsAppStatus.READ, "read_at") : (_t1 === "failed") ? R.l(WhatsAppStatus.FAILED, "failed_at") : null);
if (($next == null)) {
return null;
}
(_t2 = $next, $state = R.at(_t2, 0), $column = R.at(_t2, 1), _t2);
$rank = R.m([WhatsAppStatus.QUEUED, 0], [WhatsAppStatus.SENT, 1], [WhatsAppStatus.DELIVERED, 2], [WhatsAppStatus.READ, 3]);
$attributes = R.m([$column, ((await R.propd($message, $column)) ?? $stamp)]);
if (R.same($state, WhatsAppStatus.FAILED)) {
$error = (R.at(R.at($status, "errors"), 0) ?? R.l());
$attributes = R.put($attributes, ["status"], R.cp(WhatsAppStatus.FAILED));
$attributes = R.put($attributes, ["error_code"], R.s((R.at($error, "code") ?? "provider_failed")));
$attributes = R.put($attributes, ["error_message"], R.cp(F.mb_substr(R.s((R.at($error, "title") ?? (R.at($error, "message") ?? ""))), 0, 500)));
} else if ((R.cmp((R.at($rank, $state) ?? 0), (R.at($rank, R.prop($message, "status")) ?? (-1))) > 0)) {
$attributes = R.put($attributes, ["status"], R.cp($state));
}
(await R.call(R.call($message, "forceFill", [R.cp($attributes)]), "save", []));
  }

  async handle($request: any): Promise<any> {
let $entry: any, $change: any, $field: any; 
if (!R.t(MetaWhatsAppClient.verifySignature((await R.call($request, "header", ["X-Hub-Signature-256"])), R.call($request, "getContent", [])))) {
return R.call(F.response(), "json", [R.m(["ok", false]), 403]);
}
L3: for (const [, v3] of R.each(R.arr((await R.call($request, "input", ["entry", R.l()]))))) {
$entry = v3;
L4: for (const [, v4] of R.each(R.arr((R.at($entry, "changes") ?? R.l())))) {
$change = v4;
$field = R.s((R.at($change, "field") ?? "messages"));
if (R.same($field, WhatsAppCoexistence.ACCOUNT_UPDATE)) {
(await WhatsAppCoexistence.account(R.s((R.at($entry, "id") ?? "")), R.arr((R.at($change, "value") ?? R.l()))));
(await WhatsAppBillingLock.accountUpdate(R.s((R.at(R.at(R.at($change, "value"), "waba_info"), "waba_id") ?? (R.at($entry, "id") ?? ""))), R.arr((R.at($change, "value") ?? R.l()))));
(await WhatsAppSender.accountChanged(R.s((R.at(R.at(R.at($change, "value"), "waba_info"), "waba_id") ?? (R.at($entry, "id") ?? "")))));
continue L4;
}
if (R.same($field, WebhookController.TEMPLATE_STATUS)) {
(await WhatsAppCampaignTemplates.statusChanged(R.s((R.at($entry, "id") ?? "")), R.arr((R.at($change, "value") ?? R.l()))));
(await templateChanged(R.s((R.at($entry, "id") ?? "")), toJs(R.arr((R.at($change, "value") ?? R.l()))), null));
(await WhatsAppTemplates.statusChanged(R.s((R.at($entry, "id") ?? "")), R.arr((R.at($change, "value") ?? R.l())), R.at($entry, "time") ?? null));
(await WhatsAppSender.accountChanged(R.s((R.at($entry, "id") ?? ""))));
continue L4;
}
if ($field === "template_category_update") {
(await templateChanged(R.s((R.at($entry, "id") ?? "")), toJs(R.arr((R.at($change, "value") ?? R.l()))), null));
continue L4;
}
(await this.applyChange(R.arr((R.at($change, "value") ?? R.l())), null, $field));
}
}
return R.call(F.response(), "json", [R.m(["ok", true])]);
  }

  async handleOwn($request: any, $key: any): Promise<any> {
let $connection: any, $entry: any, $change: any; $key = R.s($key); 
$connection = (await this.ownConnection($key));
if (($connection == null)) {
return R.call(F.response(), "json", [R.m(["ok", false]), 404]);
}
if ((F.blank(R.prop($connection, "app_secret")) || !R.t(MetaWhatsAppClient.verifySignature((await R.call($request, "header", ["X-Hub-Signature-256"])), R.call($request, "getContent", []), R.s(R.prop($connection, "app_secret")))))) {
return R.call(F.response(), "json", [R.m(["ok", false]), 403]);
}
L5: for (const [, v5] of R.each(R.arr((await R.call($request, "input", ["entry", R.l()]))))) {
$entry = v5;
L6: for (const [, v6] of R.each(R.arr((R.at($entry, "changes") ?? R.l())))) {
$change = v6;
if (R.same((R.at($change, "field") ?? null), WebhookController.TEMPLATE_STATUS)) {
(await WhatsAppCampaignTemplates.statusChanged(R.s((R.at($entry, "id") ?? "")), R.arr((R.at($change, "value") ?? R.l())), $connection));
if (R.s(R.prop($connection, "waba_id")) === R.s((R.at($entry, "id") ?? ""))) (await templateChanged(R.s((R.at($entry, "id") ?? "")), toJs(R.arr((R.at($change, "value") ?? R.l()))), Number(R.prop($connection, "business_id"))));
(await WhatsAppTemplates.statusChanged(R.s((R.at($entry, "id") ?? "")), R.arr((R.at($change, "value") ?? R.l())), R.at($entry, "time") ?? null, $connection));
continue L6;
}
(await this.applyChange(R.arr((R.at($change, "value") ?? R.l())), $connection, R.s((R.at($change, "field") ?? "messages"))));
}
}
return R.call(F.response(), "json", [R.m(["ok", true])]);
  }

  async ownConnection($key: any): Promise<any> {
$key = R.s($key); 
if (((F.strlen($key) < 32) || (F.strlen($key) > 64))) {
return null;
}
return (await R.call(R.call(WhatsAppConnection.query().where("webhook_key", $key), "where", ["link_type", WhatsAppOwnApp.TYPE]), "first", []));
  }

  profileName($value: any, $message: any): any {
let $contact: any, $name: any; 
L7: for (const [, v7] of R.each(R.arr((R.at($value, "contacts") ?? R.l())))) {
$contact = v7;
if (R.same(R.s((R.at($contact, "wa_id") ?? "")), R.s((R.at($message, "from") ?? "")))) {
$name = F.trim(R.s((R.at(R.at($contact, "profile"), "name") ?? "")));
return (($name !== "") ? $name : null);
}
}
return null;
  }

  async verify($request: any): Promise<any> {
let $token: any; 
$token = R.s(F.config("whatsapp.verify_token"));
if (((($token === "") || (R.call($request, "query", ["hub_mode"]) !== "subscribe")) || !R.t(F.hash_equals($token, R.s(R.call($request, "query", ["hub_verify_token"])))))) {
return F.response("", 403);
}
return (await R.call(F.response(R.s(R.call($request, "query", ["hub_challenge"])), 200), "header", ["Content-Type", "text/plain"]));
  }

  async verifyOwn($request: any, $key: any): Promise<any> {
let $connection: any, $token: any; $key = R.s($key); 
$connection = (await this.ownConnection($key));
$token = R.s((R.prop($connection, "webhook_verify_token") ?? ""));
if ((((($connection == null) || ($token === "")) || (R.call($request, "query", ["hub_mode"]) !== "subscribe")) || !R.t(F.hash_equals($token, R.s(R.call($request, "query", ["hub_verify_token"])))))) {
return F.response("", (($connection == null) ? 404 : 403));
}
(await R.call(R.call($connection, "forceFill", [R.m(["webhook_verified_at", F.now()])]), "save", []));
return (await R.call(F.response(R.s(R.call($request, "query", ["hub_challenge"])), 200), "header", ["Content-Type", "text/plain"]));
  }
}
R.register(WebhookController)
