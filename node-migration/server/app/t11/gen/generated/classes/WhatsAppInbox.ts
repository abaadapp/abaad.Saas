// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { WhatsAppBillingFree } from './WhatsAppBillingFree.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppChatAttachment } from './WhatsAppChatAttachment.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { Business } from './Business.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { Permissions } from './Permissions.js'
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppBillingLock } from './WhatsAppBillingLock.js'
import { Customer } from './Customer.js'
import { Order } from './Order.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Search } from './Search.js'
import { WhatsAppChat } from './WhatsAppChat.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { WhatsAppTemplateMapping } from './WhatsAppTemplateMapping.js'
import { User } from './User.js'
import { WhatsAppChatRead } from './WhatsAppChatRead.js'
import { Contention } from './Contention.js'
import { WhatsAppConversations } from './WhatsAppConversations.js'
import { Digits } from './Digits.js'
import { ConversationChannels } from './ConversationChannels.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { CrmMessage } from './CrmMessage.js'
import { WhatsAppInboundMessage } from './WhatsAppInboundMessage.js'
import { R, F, ValidationException, Str, Storage, DB, Carbon, Cache } from '../../runtime/index.js'

export class WhatsAppInbox {
  static fqcn = "App\\Support\\WhatsAppInbox"
  static get UNREAD(): any { return R.once(this, 'UNREAD', () => "unread") }
  static get MAX_BODY(): any { return R.once(this, 'MAX_BODY', () => 4000) }
  static get LEVELS(): any { return R.once(this, 'LEVELS', () => R.l(WhatsAppInbox.VIEW, WhatsAppInbox.REPLY)) }
  static get REPLY(): any { return R.once(this, 'REPLY', () => "reply") }
  static get VIEW(): any { return R.once(this, 'VIEW', () => "view") }
  static get WINDOW_HOURS(): any { return R.once(this, 'WINDOW_HOURS', () => 24) }
  static get FOLLOW_UP_TEMPLATE(): any { return R.once(this, 'FOLLOW_UP_TEMPLATE', () => "abaad_inbox_followup") }
  static get PER_PAGE(): any { return R.once(this, 'PER_PAGE', () => 30) }
  static get LINK_INACTIVE(): any { return R.once(this, 'LINK_INACTIVE', () => "connection_inactive") }
  static get INBOX_CLOSED(): any { return R.once(this, 'INBOX_CLOSED', () => "inbox_closed") }
  static get NOT_CURRENT(): any { return R.once(this, 'NOT_CURRENT', () => "not_current_connection") }
  static get DUPLICATE(): any { return R.once(this, 'DUPLICATE', () => "duplicate") }
  static get REPLY_LOCK_SECONDS(): any { return R.once(this, 'REPLY_LOCK_SECONDS', () => 300) }
  static get THREAD_PAGE(): any { return R.once(this, 'THREAD_PAGE', () => 50) }
  static get FOLLOW_UP_EVENT(): any { return R.once(this, 'FOLLOW_UP_EVENT', () => "inbox_followup") }
  static get AMBIGUOUS_DAYS(): any { return R.once(this, 'AMBIGUOUS_DAYS', () => 90) }
  static get ATTRIBUTION_DAYS(): any { return R.once(this, 'ATTRIBUTION_DAYS', () => 7) }
  static get NOTICES_PER_PAGE(): any { return R.once(this, 'NOTICES_PER_PAGE', () => 200) }
  static get UNREADABLE(): any { return R.once(this, 'UNREADABLE', () => "unreadable_message") }

  static async applyStatus($connection: any, $wamid: any, $status: any): Promise<any> {
let $message: any, _t1: any, $next: any, _t2: any, $state: any, $column: any, $stamp: any, $attributes: any, $rank: any, $error: any; $wamid = R.s($wamid); 
$message = (await R.call(R.call(R.call(WhatsAppChatMessage.query().where("wamid", $wamid), "where", ["whatsapp_connection_id", R.prop($connection, "id")]), "where", ["direction", WhatsAppChatMessage.OUT]), "first", []));
if (!R.t($message)) {
return false;
}
$next = (_t1 = (R.at($status, "status") ?? ""), (_t1 === "sent") ? R.l(WhatsAppStatus.SENT, "sent_at") : (_t1 === "delivered") ? R.l(WhatsAppStatus.DELIVERED, "delivered_at") : (_t1 === "read") ? R.l(WhatsAppStatus.READ, "read_at") : (_t1 === "failed") ? R.l(WhatsAppStatus.FAILED, "failed_at") : null);
if (($next == null)) {
return true;
}
(_t2 = $next, $state = R.at(_t2, 0), $column = R.at(_t2, 1), _t2);
$stamp = ((R.at($status, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($status, "timestamp"))]) : F.now());
$attributes = R.m([$column, ((await R.propd($message, $column)) ?? $stamp)]);
$rank = R.m([WhatsAppStatus.QUEUED, 0], [WhatsAppStatus.SENT, 1], [WhatsAppStatus.DELIVERED, 2], [WhatsAppStatus.READ, 3]);
if (R.same($state, WhatsAppStatus.FAILED)) {
$error = (R.at(R.at($status, "errors"), 0) ?? R.l());
$attributes = R.put($attributes, ["status"], R.cp(WhatsAppStatus.FAILED));
$attributes = R.put($attributes, ["error_code"], R.cp(F.mb_substr(R.s((R.at($error, "code") ?? "provider_failed")), 0, 60)));
$attributes = R.put($attributes, ["error_message"], R.cp(F.mb_substr(R.s((R.at($error, "title") ?? (R.at($error, "message") ?? ""))), 0, 500)));
} else if ((R.cmp((R.at($rank, $state) ?? 0), (R.at($rank, R.prop($message, "status")) ?? (-1))) > 0)) {
$attributes = R.put($attributes, ["status"], R.cp($state));
}
(await R.call(R.call($message, "forceFill", [R.cp($attributes)]), "save", []));
return true;
  }

  static async attachment($business: any, $id: any): Promise<any> {
$id = R.int($id); 
return (await R.call(R.call(WhatsAppChatAttachment.query().where("business_id", R.prop($business, "id")), "whereKey", [$id]), "first", []));
  }

  static async attribute($line: any, $phone: any, $quoted: any = null): Promise<any> {
let $owner: any, $recent: any, $known: any; $phone = R.s($phone); if ($quoted != null) $quoted = R.s($quoted); 
if (F.filled($quoted)) {
$owner = ((await R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query(), "where", ["whatsapp_connection_id", R.prop($line, "id")]), "where", ["provider_message_id", R.s($quoted)]), "where", ["recipient_phone", $phone]), "where", ["direction", "outbound"]), "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]), "value", ["business_id"])) ?? (await R.call(R.call(R.call(R.call(WhatsAppChatMessage.query(), "where", ["whatsapp_connection_id", R.prop($line, "id")]), "where", ["wamid", R.s($quoted)]), "whereHas", ["chat", (($q: any): any => R.call(R.call($q, "where", ["customer_phone", $phone]), "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]))]), "value", ["business_id"])));
return (R.t($owner) ? (await Business.query().find($owner)) : null);
}
if (R.t((await WhatsAppInbox.talksToAbaad($phone, R.call(F.now(), "subDays", [WhatsAppInbox.AMBIGUOUS_DAYS]))))) {
return null;
}
$recent = (await WhatsAppInbox.shopsThatWrote($line, $phone, R.call(F.now(), "subDays", [WhatsAppInbox.ATTRIBUTION_DAYS])));
$known = (await WhatsAppInbox.shopsThatWrote($line, $phone, R.call(F.now(), "subDays", [WhatsAppInbox.AMBIGUOUS_DAYS])));
return ((((await R.call($recent, "count", [])) === 1) && ((await R.call($known, "count", [])) === 1)) ? (await Business.query().find((await R.call($recent, "first", [])))) : null);
  }

  static async available($business: any): Promise<any> {

return ((($business != null) && R.t((R.prop($business, "whatsapp_enabled") ?? true))) && R.t((await WhatsAppFeature.servicePurchased($business))));
  }

  static async bubble($m: any, $autoReplied: any = false): Promise<any> {
let $at: any; $autoReplied = R.t($autoReplied); 
$at = (R.prop($m, "received_at") ?? R.prop($m, "created_at"));
return R.m(["kind", (R.same(R.prop($m, "direction"), WhatsAppChatMessage.IN) ? "in" : "out")], ["key", ("m" + R.s(R.prop($m, "id")))], ["id", R.prop($m, "id")], ["ts", R.int(R.call(F.optional(R.prop($m, "created_at")), "getTimestamp", []))], ["order", 1], ["at", R.call(F.optional($at), "format", ["Y-m-d H:i"])], ["time", R.call(F.optional($at), "format", ["H:i"])], ["body", R.prop($m, "body")], ["media_type", R.prop($m, "media_type")], ["sender", (R.same(R.prop($m, "direction"), WhatsAppChatMessage.OUT) ? R.prop($m, "sender_name") : null)], ["status", R.prop($m, "status")], ["status_label", (R.same(R.prop($m, "direction"), WhatsAppChatMessage.OUT) ? WhatsAppStatus.label(R.s(R.prop($m, "status"))) : null)], ["error", (R.same(R.prop($m, "status"), WhatsAppStatus.FAILED) ? R.prop($m, "error_message") : null)], ["auto_replied", $autoReplied], ["attachments", R.call(R.call(R.call((await R.prop($m, "attachments")), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["name", R.s(R.prop($a, "name"))], ["size", R.int(R.prop($a, "size"))], ["image", F.str_starts_with(R.s(R.prop($a, "mime")), "image/")], ["kind", WhatsAppMedia.displayKind(R.prop($m, "media_type"), R.prop($a, "mime"))], ["url", F.route("admin.whatsappInbox.attachment", R.prop($a, "id"))]))]), "values", []), "all", [])]);
  }

  static async canReply($user: any): Promise<any> {

return (R.t((await WhatsAppInbox.canView($user))) && R.t((await R.call($user, "may", [Permissions.INBOX_REPLY]))));
  }

  static async canView($user: any): Promise<any> {

return (((($user != null) && (R.prop($user, "business_id") != null)) && R.t((await R.call($user, "may", [Permissions.INBOX_VIEW])))) && R.t((await WhatsAppInbox.available((await R.prop($user, "business"))))));
  }

  static async check($chat: any): Promise<any> {
let $business: any, $own: any, $mode: any, $chatLine: any, $line: any, $connection: any, $expired: any, $stop: any, $template: any; 
$business = (await Business.query().find(R.prop($chat, "business_id")));
$own = R.same(R.prop($chat, "source_mode"), WhatsAppMode.BUSINESS_OWN);
if (!R.t((await WhatsAppInbox.available($business)))) {
return WhatsAppInbox.no(F.__("صندوق محادثات واتساب غير متاحٍ لهذا المتجر — باقته لا تشمل واتساب أو واتساب مطفأ لحسابه."));
}
if (((await WhatsAppFeature.blockReason($business)) != null)) {
return WhatsAppInbox.no(F.__("واتساب موقوفٌ لهذا المتجر الآن — لا يخرج منه ردّ."));
}
// البداية المجانيّة: الرقمُ يردّ على من كتب إليه قبل أن يصير رقمَ إرسال المتجر
if (R.t($own) && R.t(R.prop($chat, "whatsapp_connection_id"))) {
const $c = (await R.call(R.call(WhatsAppConnection.query(), "forBusiness", [R.int(R.prop($business, "id"))]), "find", [R.prop($chat, "whatsapp_connection_id")]));
if ($c != null && R.same(R.s(R.prop($c, "phone_number_id")), R.s(R.prop($chat, "phone_number_id"))) && (await WhatsAppBillingFree.using($c))) {
if ((await WhatsAppBillingFree.spent($c))) return WhatsAppInbox.no(R.at(WhatsAppBillingLock.says(WhatsAppBillingFree.SPENT), "text"));
return R.t(WhatsAppInbox.windowOpen($chat)) ? R.m(["line", $c], ["reason", null], ["template", null]) : WhatsAppInbox.no(F.__("مرّت 24 ساعة على آخر رسالة من العميل — مراسلته الآن تحتاج بطاقة في حسابك عند Meta."));
}
}
$mode = (await WhatsAppFeature.effectiveMode($business));
if ((R.t($own) && !R.same($mode, WhatsAppMode.BUSINESS_OWN))) {
return WhatsAppInbox.no(F.__("هذه المحادثة على رقم متجرك، والإرسالُ الآن من رقم أبعاد — ولا يُردّ عليها من رقمٍ آخر."));
}
if ((!R.t($own) && !R.same($mode, WhatsAppMode.ABAAD_SHARED))) {
return WhatsAppInbox.no(F.__("هذه المحادثة على رقم أبعاد المشترك، والإرسالُ الآن من رقم متجرك — ولا يُردّ عليها من رقمٍ آخر."));
}
$chatLine = ((R.t($own) && R.t(R.prop($chat, "whatsapp_connection_id"))) ? (await R.call(R.call(WhatsAppConnection.query(), "forBusiness", [R.int(R.prop($business, "id"))]), "find", [R.prop($chat, "whatsapp_connection_id")])) : null);
$line = (($chatLine != null) ? (await WhatsAppConnections.resolveConnection($business, $chatLine)) : (await WhatsAppConnections.resolve($business)));
if (($line == null)) {
$connection = (R.t($own) ? ($chatLine ?? (await WhatsAppConnections.forBusiness(R.prop($business, "id")))) : (await WhatsAppConnections.platform()));
$expired = ((R.prop($connection, "token_expires_at") != null) && R.t(R.call(R.prop($connection, "token_expires_at"), "isPast", [])));
return WhatsAppInbox.no(((((R.t($own) && !R.t($expired)) && (($stop = (await WhatsAppBillingLock.stop($connection))) != null))) ? R.at(WhatsAppBillingLock.says($stop), "text") : ((R.t($own) && R.t($expired))) ? F.__("انتهت صلاحية ربط رقم متجرك لدى ميتا — أعد الربط من «التطبيقات التكاملية ‹ واتساب». ولا يُرسَل الردّ من رقمٍ آخر.") : (R.t($own)) ? F.__("رقم متجرك غير مربوطٍ الآن — ولا يُرسَل الردّ من رقمٍ آخر.") : F.__("رقم أبعاد المشترك متوقّفٌ الآن — ولا يُرسَل الردّ من رقمٍ آخر.")));
}
if (!R.same(R.s(R.prop($line, "phone_number_id")), R.s(R.prop($chat, "phone_number_id")))) {
return WhatsAppInbox.no(F.__("هذه المحادثة على رقمٍ لم يعد مربوطًا — تُقرأ ولا يُردّ عليها من الرقم الجديد."));
}
if (!R.t(WhatsAppInbox.windowOpen($chat))) {
$template = (await WhatsAppInbox.followUpTemplate($chat));
return WhatsAppInbox.no(((($template != null)) ? F.__("نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. لا يخرج نصٌّ حرّ؛ أرسل قالب المتابعة المعتمَد ليردّ العميل فتُفتح النافذة.", R.m(["h", WhatsAppInbox.WINDOW_HOURS])) : (R.t($own)) ? F.__("نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. لا يخرج بعدها إلّا قالبٌ معتمَد، ولا قالبَ متابعةٍ معتمَدٌ لرقم متجرك بعد (:name).", R.m(["h", WhatsAppInbox.WINDOW_HOURS], ["name", WhatsAppInbox.FOLLOW_UP_TEMPLATE])) : F.__("نافذة الردّ مغلقة — مرّت أكثر من :h ساعة على آخر رسالةٍ من العميل. ومن رقم أبعاد المشترك لا يخرج بعدها إلّا إشعاراتُ الطلبات.", R.m(["h", WhatsAppInbox.WINDOW_HOURS]))), (($template != null) ? $line : null), $template);
}
return R.m(["line", $line], ["reason", null], ["template", null]);
  }

  static async contact($chat: any, $viewer: any): Promise<any> {
let $customer: any, $orders: any, $invoices: any, $connection: any; 
$customer = (R.t(R.prop($chat, "customer_id")) ? (await R.call(R.call(Customer.query().where("business_id", R.prop($chat, "business_id")), "whereKey", [R.prop($chat, "customer_id")]), "first", [R.l("id", "name")])) : null);
$orders = ((R.t($customer) && R.t((await R.call($viewer, "allows", ["orders"])))) ? R.call(R.call((await R.call(R.call(R.call(R.call(Order.query().where("business_id", R.prop($chat, "business_id")), "where", ["customer_id", R.prop($customer, "id")]), "orderByDesc", ["id"]), "limit", [3]), "get", [R.l("id", "number", "total", "status")])), "map", [(($o: any): any => R.m(["number", R.s(R.prop($o, "number"))], ["total", R.num(R.prop($o, "total"))], ["status", R.s(R.prop($o, "status"))], ["url", F.route("admin.orders.show", R.prop($o, "number"))]))]), "all", []) : R.l());
$invoices = ((R.t($customer) && R.t((await R.call($viewer, "allows", ["orders"])))) ? R.call(R.call((await R.call(R.call(R.call(R.call(CustomerInvoice.query().where("business_id", R.prop($chat, "business_id")), "where", ["customer_id", R.prop($customer, "id")]), "orderByDesc", ["id"]), "limit", [3]), "get", [R.l("id", "number", "total", "status")])), "map", [(($i: any): any => R.m(["number", R.s(R.prop($i, "number"))], ["total", R.num(R.prop($i, "total"))], ["status", R.s(R.prop($i, "status"))], ["url", F.route("admin.customerInvoices.show", R.prop($i, "id"))]))]), "all", []) : R.l());
$connection = (await WhatsAppConnection.query().find(R.prop($chat, "whatsapp_connection_id")));
return R.m(["id", R.prop($chat, "id")], ["name", (R.prop($customer, "name") ?? R.prop($chat, "profile_name"))], ["phone", R.s(R.prop($chat, "customer_phone"))], ["profile_name", R.prop($chat, "profile_name")], ["customer", (R.t($customer) ? R.m(["name", R.s(R.prop($customer, "name"))], ["url", (R.t((await R.call($viewer, "allows", ["customers"]))) ? F.route("admin.customers.show", R.prop($customer, "id")) : null)]) : null)], ["orders", $orders], ["invoices", $invoices], ["source", R.prop($chat, "source_mode")], ["line_number", ((R.t($connection) && R.same(R.s(R.prop($connection, "phone_number_id")), R.s(R.prop($chat, "phone_number_id")))) ? R.prop($connection, "display_phone_number") : null)], ["window_ends_at", R.call(R.call(R.call(R.prop($chat, "last_inbound_at"), "copy", [], true), "addHours", [WhatsAppInbox.WINDOW_HOURS], true), "format", ["Y-m-d H:i"], true)]);
  }

  static async customerFor($businessId: any, $phone: any): Promise<any> {
let $matches: any; $businessId = R.int($businessId); $phone = R.s($phone); 
$matches = R.call((await R.call(R.call(R.call(Customer.query().where("business_id", $businessId), "whereNotNull", ["phone"]), "where", ["phone", Search.like(), ("%" + F.mb_substr($phone, (-4)))]), "get", [R.l("id", "phone")])), "filter", [(($c: any): any => R.same(WhatsAppPhone.normalize(R.prop($c, "phone")), $phone))]);
return (((await R.call($matches, "count", [])) === 1) ? R.int(R.prop((await R.call($matches, "first", [])), "id")) : null);
  }

  static async draft($chat: any, $line: any, $sender: any, $body: any, $files: any): Promise<any> {
let $parts: any, $file: any; $body = R.s($body); 
$parts = R.cp((($body !== "") ? R.l(R.l($body, null)) : R.l()));
L1: for (const [, v1] of R.each($files)) {
$file = v1;
$parts = R.put($parts, [R.NEXT], R.l(null, $file));
}
return (await F.array_map((async ($part: any) => { let _t1c1: any, $text: any, _t2c1: any, $mime: any, $message: any, $kept: any, $copy: any; (_t1c1 = $part, $text = R.at(_t1c1, 0), $file = R.at(_t1c1, 1), _t1c1);
$mime = (R.t($file) ? R.s((R.t(_t2c1 = R.call($file, "getMimeType", [])) ? _t2c1 : R.call($file, "getClientMimeType", []))) : null);
$message = (await WhatsAppChatMessage.query().create(R.m(["business_id", R.prop($chat, "business_id")], ["chat_id", R.prop($chat, "id")], ["direction", WhatsAppChatMessage.OUT], ["body", $text], ["media_type", (R.t($file) ? WhatsAppMedia.kind($mime) : null)], ["whatsapp_connection_id", R.prop($line, "id")], ["phone_number_id", R.s(R.prop($line, "phone_number_id"))], ["sender_user_id", R.prop($sender, "id")], ["sender_name", F.mb_substr(R.s(R.prop($sender, "name")), 0, 150)], ["status", WhatsAppStatus.QUEUED])));
$kept = R.l();
if (($file != null)) {
$copy = (await WhatsAppInbox.keep($message, R.s(F.file_get_contents(R.call($file, "getRealPath", []))), R.s($mime), R.s(R.call($file, "getClientOriginalName", []))));
$kept = R.put($kept, [R.NEXT], R.m(["disk", R.prop($copy, "disk")], ["path", R.prop($copy, "path")], ["mime", R.prop($copy, "mime")], ["name", R.prop($copy, "name")]));
}
return R.m(["message", $message], ["files", R.cp($kept)], ["preview", ($text ?? (R.t($file) ? (("[" + R.s(R.call($file, "getClientOriginalName", []))) + "]") : ""))]); }), R.cp($parts)));
  }

  static async find($business: any, $chatId: any): Promise<any> {
$chatId = R.int($chatId); 
return (await R.call(R.call(WhatsAppChat.query().where("business_id", R.prop($business, "id")), "whereKey", [$chatId]), "first", []));
  }

  static async followUp($chat: any, $sender: any): Promise<any> {
let _t1: any, $line: any, $reason: any, $template: any, $business: any, _t2: any, $variables: any, $language: any, $text: any, $message: any, $out: any; 
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $reason = R.at(_t1, "reason"), $template = R.at(_t1, "template"), _t1);
if ((($line == null) || ($template == null))) {
R.raise(ValidationException.withMessages(R.m(["body", ($reason ?? F.__("نافذة الردّ مفتوحة — اكتب ردّك نصًّا."))])));
}
$business = (await Business.query().findOrFail(R.prop($chat, "business_id")));
$variables = R.l(R.s((R.t(_t2 = R.prop($business, "name")) ? _t2 : F.__("متجر"))));
$language = R.s(R.prop($template, "language_code"));
$text = (await WhatsAppTemplates.snapshot(WhatsAppMode.OWNER_BUSINESS, R.prop($business, "id"), R.s(R.prop($template, "template_name")), $language, $variables));
if (($text == null)) {
R.raise(ValidationException.withMessages(R.m(["body", F.__("نصّ قالب المتابعة لم يُقرأ من ميتا بعد، أو يطلب ما لا نملؤه — لا يُرسَل.")])));
}
$message = (await WhatsAppChatMessage.query().create(R.m(["business_id", R.prop($chat, "business_id")], ["chat_id", R.prop($chat, "id")], ["direction", WhatsAppChatMessage.OUT], ["body", $text], ["whatsapp_connection_id", R.prop($line, "id")], ["phone_number_id", R.s(R.prop($line, "phone_number_id"))], ["sender_user_id", R.prop($sender, "id")], ["sender_name", F.mb_substr(R.s(R.prop($sender, "name")), 0, 150)], ["status", WhatsAppStatus.QUEUED])));
$out = (await MetaWhatsAppClient.sendTemplate($line, R.s(R.prop($chat, "customer_phone")), R.s(R.prop($template, "template_name")), $language, $variables));
(await R.call(R.call($message, "forceFill", [(R.t(R.at($out, "ok")) ? R.m(["status", WhatsAppStatus.SENT], ["wamid", R.at($out, "id")], ["sent_at", F.now()]) : R.m(["status", WhatsAppStatus.FAILED], ["failed_at", F.now()], ["error_code", F.mb_substr(R.s((R.at($out, "code") ?? "provider_failed")), 0, 60)], ["error_message", F.mb_substr(R.s(R.at($out, "message")), 0, 500)]))]), "save", []));
(await R.call(R.call($chat, "forceFill", [R.m(["last_message_at", F.now()], ["last_preview", WhatsAppInbox.preview($text)], ["last_direction", WhatsAppChatMessage.OUT])]), "save", []));
return $message;
  }

  static async followUpTemplate($chat: any): Promise<any> {

if (!R.same(R.prop($chat, "source_mode"), WhatsAppMode.BUSINESS_OWN)) {
return null;
}
return (await R.call(R.call(R.call(R.call(R.call(WhatsAppTemplateMapping.query().where("scope_type", WhatsAppMode.OWNER_BUSINESS), "where", ["business_id", R.prop($chat, "business_id")]), "where", ["event_type", WhatsAppInbox.FOLLOW_UP_EVENT]), "where", ["enabled", true]), "where", ["meta_status", WhatsAppTemplates.APPROVED]), "first", []));
  }

  static async isMerchantPhone($phone: any): Promise<any> {
$phone = R.s($phone); 
return R.call((await R.call(R.call(R.call(R.call(User.query(), "whereNotNull", ["business_id"]), "whereNotNull", ["phone"]), "where", ["phone", Search.like(), ("%" + F.mb_substr($phone, (-4)))]), "get", [R.l("id", "phone")])), "contains", [(($u: any): any => R.same(WhatsAppPhone.normalize(R.prop($u, "phone")), $phone))]);
  }

  static async keep($message: any, $contents: any, $mime: any, $name: any): Promise<any> {
let $path: any; $contents = R.s($contents); $mime = R.s($mime); $name = R.s($name); 
$path = ((((("whatsapp-inbox/" + R.s(R.prop($message, "business_id"))) + "/") + R.s(Str.random(40))) + ".") + R.s(WhatsAppMedia.suffix($mime)));
R.call(Storage.disk("local"), "put", [$path, $contents]);
return (await WhatsAppChatAttachment.query().create(R.m(["business_id", R.prop($message, "business_id")], ["message_id", R.prop($message, "id")], ["disk", "local"], ["path", $path], ["name", F.mb_substr($name, 0, 240)], ["mime", F.mb_substr($mime, 0, 100)], ["size", F.strlen($contents)])));
  }

  static async markRead($chat: any, $user: any): Promise<any> {
let $last: any; 
$last = R.int((await R.call(WhatsAppChatMessage.query().where("chat_id", R.prop($chat, "id")), "max", ["id"])));
(await Contention.retry((async () => (await WhatsAppChatRead.query().updateOrCreate(R.m(["chat_id", R.prop($chat, "id")], ["user_id", R.prop($user, "id")]), R.m(["business_id", R.prop($chat, "business_id")], ["last_read_message_id", $last]))))));
  }

  static no($reason: any, $line: any = null, $template: any = null): any {
$reason = R.s($reason); 
return R.m(["line", $line], ["reason", $reason], ["template", $template]);
  }

  static async noticePreview($m: any): Promise<any> {
let $bubble: any; 
$bubble = (await WhatsAppConversations.bubble($m));
return WhatsAppInbox.preview((R.at($bubble, "body") ?? R.at($bubble, "summary")));
  }

  static async notices($chat: any, $lower: any, $upper: any): Promise<any> {
let $query: any; 
$query = R.call(R.call(R.call(R.call(WhatsAppMessage.query(), "where", ["business_id", R.prop($chat, "business_id")]), "where", ["direction", "outbound"]), "where", ["recipient_phone", R.prop($chat, "customer_phone")]), "whereIn", ["status", WhatsAppConversations.SHOWN]);
if (R.same(R.prop($chat, "source_mode"), WhatsAppMode.BUSINESS_OWN)) {
R.call(R.call($query, "where", ["source_mode", WhatsAppMode.BUSINESS_OWN]), "where", ["sender_phone_number_id", R.prop($chat, "phone_number_id")]);
} else {
R.call(R.call($query, "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]), "where", ["whatsapp_connection_id", R.prop($chat, "whatsapp_connection_id")]);
}
return (await R.call((await R.call(R.call(R.call(R.call(R.call(R.call($query, "when", [($lower != null), (($q: any): any => R.call($q, "where", ["created_at", ">=", $lower]))]), "when", [($upper != null), (($q: any): any => R.call($q, "where", ["created_at", "<", $upper]))]), "with", [R.l("order:id,number", "customerInvoice:id,number")]), "orderByDesc", ["id"]), "limit", [WhatsAppInbox.NOTICES_PER_PAGE]), "get", [])), "map", [(async ($m: any) => R.add(R.m(["kind", "notice"], ["key", ("n" + R.s(R.prop($m, "id")))], ["ts", R.int(R.call(F.optional(R.prop($m, "created_at")), "getTimestamp", []))], ["order", 0]), (await WhatsAppConversations.bubble($m))))]));
  }

  static async open($business: any, $messageId: any): Promise<any> {
let $m: any, $phone: any; $messageId = R.int($messageId); 
$m = (await R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query().where("business_id", R.prop($business, "id")), "where", ["direction", "outbound"]), "whereNotNull", ["recipient_phone"]), "whereNotNull", ["sender_phone_number_id"]), "whereIn", ["status", WhatsAppConversations.SHOWN]), "whereKey", [$messageId]), "first", []));
if (($m == null)) {
return null;
}
$phone = (WhatsAppPhone.normalize(R.prop($m, "recipient_phone")) ?? R.s(R.prop($m, "recipient_phone")));
return (await Contention.retry((async () => (await WhatsAppChat.query().firstOrCreate(R.m(["business_id", R.prop($business, "id")], ["phone_number_id", R.s(R.prop($m, "sender_phone_number_id"))], ["customer_phone", $phone]), R.m(["whatsapp_connection_id", R.prop($m, "whatsapp_connection_id")], ["source_mode", R.prop($m, "source_mode")], ["last_preview", (await WhatsAppInbox.noticePreview($m))], ["last_direction", WhatsAppChatMessage.OUT], ["customer_id", (R.prop($m, "customer_id") ?? (await WhatsAppInbox.customerFor(R.prop($business, "id"), $phone)))]))))));
  }

  static async page($business: any, $user: any, $q: any, $filter: any = null, $channel: any = null): Promise<any> {
let $unreadOnly: any, $like: any, $digits: any, $customers: any, $chats: any, $quiet: any, $page: any, $rows: any, $chatIds: any, $messageIds: any, $found: any, $notices: any, $names: any, $kinds: any; if ($q != null) $q = R.s($q); if ($filter != null) $filter = R.s($filter); if ($channel != null) $channel = R.s($channel); 
$unreadOnly = R.same($filter, WhatsAppInbox.UNREAD);
$q = F.trim(F.str_replace("%", "", R.s($q)));
$like = Search.like();
$digits = (($q === "") ? "" : R.s(F.preg_replace("/\\D+/", "", Digits.western($q))));
$customers = (($q === "") ? F.collect() : (await R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "where", ["name", $like, (("%" + R.s($q)) + "%")]), "pluck", ["id"])));
// آخرُ ما في المحادثة رسالةً كان أو إشعارًا: الأتمتةُ تفتح محادثةَ من لم يكتب، والإشعارُ بعدها لا يكتب في صفّها — فكان يبقى وقتُها ومعاينتُها كما هما
const $latest = R.call(R.call(R.call(R.call(R.call(DB.table("whatsapp_messages"), "where", ["business_id", R.prop($business, "id")]), "where", ["direction", "outbound"]), "whereIn", ["status", WhatsAppConversations.SHOWN]), "groupBy", ["recipient_phone", "sender_phone_number_id"]), "selectRaw", ["recipient_phone as n_phone, sender_phone_number_id as n_line, max(id) as n_id, max(created_at) as n_at"]);
$chats = R.call(R.call(R.call(R.call(R.call(WhatsAppChat.query(), "leftJoinSub", [$latest, "n", (($j: any): any => R.call(R.call($j, "on", ["n.n_phone", "=", "whatsapp_chats.customer_phone"]), "on", ["n.n_line", "=", "whatsapp_chats.phone_number_id"]))]), "where", ["business_id", R.prop($business, "id")]), "when", [($q !== ""), (($query: any): any => R.call($query, "where", [(($w: any): any => { R.call($w, "where", ["profile_name", $like, (("%" + R.s($q)) + "%")]);
if (($digits !== "")) {
R.call($w, "orWhere", ["customer_phone", $like, (("%" + R.s($digits)) + "%")]);
}
if (R.t(R.call($customers, "isNotEmpty", []))) {
R.call($w, "orWhereIn", ["customer_id", $customers]);
} })]))]), "when", [$unreadOnly, (($query: any): any => R.call($query, "whereExists", [WhatsAppInbox.unreadFor($user, "whatsapp_chats.id")]))]), "selectRaw", ["id as chat_id, case when last_message_at is null or n_at > last_message_at then n_id end as message_id, greatest(last_message_at, n_at) as last_at"]);
$quiet = R.call(R.call(R.call(WhatsAppInbox.quietScope($business), "when", [($q !== ""), (($query: any): any => R.call($query, "where", [(($w: any): any => { R.call($w, "whereRaw", ["1 = 0"]);
if (($digits !== "")) {
R.call($w, "orWhere", ["m.recipient_phone", $like, (("%" + R.s($digits)) + "%")]);
}
if (R.t(R.call($customers, "isNotEmpty", []))) {
R.call($w, "orWhereIn", ["m.customer_id", $customers]);
} })]))]), "groupBy", ["m.recipient_phone", "m.sender_phone_number_id", "m.source_mode"]), "selectRaw", ["null as chat_id, max(m.id) as message_id, max(m.created_at) as last_at"]);
(await ConversationChannels.narrow($business, $chats, $channel, "whatsapp_chats.phone_number_id", "whatsapp_chats.whatsapp_connection_id"));
(await ConversationChannels.narrow($business, $quiet, $channel, "m.sender_phone_number_id", "max(m.whatsapp_connection_id)", true));
$page = R.call((await R.call(R.call(R.call(R.call(R.call(R.call(DB.query(), "fromSub", [(R.t($unreadOnly) ? $chats : R.call($chats, "unionAll", [$quiet])), "inbox"]), "orderByRaw", ["case when last_at is null then 1 else 0 end"]), "orderByDesc", ["last_at"]), "orderByDesc", ["chat_id"]), "orderByDesc", ["message_id"]), "paginate", [WhatsAppInbox.PER_PAGE])), "withQueryString", []);
$rows = F.collect(R.call($page, "items", []));
$chatIds = R.call(R.call((await R.call($rows, "pluck", ["chat_id"])), "filter", []), "map", [(($id: any): any => R.int($id))]);
$messageIds = R.call(R.call((await R.call($rows, "pluck", ["message_id"])), "filter", []), "map", [(($id: any): any => R.int($id))]);
$found = R.call((await R.call(R.call(R.call(R.call(WhatsAppChat.query().where("business_id", R.prop($business, "id")), "whereIn", ["id", $chatIds]), "select", ["whatsapp_chats.*"]), "selectSub", [WhatsAppInbox.unreadSql($user), "unread"]), "get", [])), "keyBy", ["id"]);
$notices = R.call((await R.call(R.call(R.call(WhatsAppMessage.query().where("business_id", R.prop($business, "id")), "whereIn", ["id", $messageIds]), "with", [R.l("order:id,number", "customerInvoice:id,number")]), "get", [])), "keyBy", ["id"]);
$names = (await R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "whereIn", ["id", R.call(R.call(R.call((await R.call($found, "pluck", ["customer_id"])), "merge", [(await R.call($notices, "pluck", ["customer_id"]))]), "filter", []), "unique", [])]), "pluck", ["name", "id"]));
$kinds = R.call((await R.call(WhatsAppConnection.query().whereIn("id", R.call(R.call((await R.call($found, "pluck", ["whatsapp_connection_id"])), "filter", []), "unique", [])), "get", [])), "mapWithKeys", [(($x: any): any => R.m([R.prop($x, "id"), R.call($x, "kind", [])]))]);
R.call($page, "setCollection", [R.call(R.call((await R.call($rows, "map", [(async ($row: any) => { let $c: any, $m: any; if (((R.prop($row, "chat_id") != null) && R.t(($c = (R.at($found, R.int(R.prop($row, "chat_id"))) ?? null))))) {
const $last = (R.prop($row, "message_id") == null) ? null : (R.at($notices, R.int(R.prop($row, "message_id"))) ?? null);
return R.m(["id", R.prop($c, "id")], ["key", ("c" + R.s(R.prop($c, "id")))], ["url", null], ["name", (R.at($names, R.prop($c, "customer_id")) ?? R.prop($c, "profile_name"))], ["phone", R.s(R.prop($c, "customer_phone"))], ["at", (R.t(R.prop($row, "last_at")) ? R.call(Carbon.parse(R.prop($row, "last_at")), "format", ["Y-m-d H:i"]) : null)], ["preview", ($last == null) ? R.s(R.prop($c, "last_preview")) : (await WhatsAppInbox.noticePreview($last))], ["direction", ($last == null) ? R.prop($c, "last_direction") : WhatsAppChatMessage.OUT], ["unread", R.int(R.prop($c, "unread"))], ["source", R.prop($c, "source_mode")], ["line_kind", (R.at($kinds, R.int(R.prop($c, "whatsapp_connection_id"))) ?? null)]);
}
$m = (R.at($notices, R.int(R.prop($row, "message_id"))) ?? null);
return (($m == null) ? null : R.m(["id", null], ["key", ("m" + R.s(R.prop($m, "id")))], ["url", F.route("admin.whatsappInbox.open", R.prop($m, "id"))], ["name", (R.at($names, R.prop($m, "customer_id")) ?? null)], ["phone", R.s(R.prop($m, "recipient_phone"))], ["at", R.call(F.optional(R.prop($m, "created_at")), "format", ["Y-m-d H:i"])], ["preview", (await WhatsAppInbox.noticePreview($m))], ["direction", WhatsAppChatMessage.OUT], ["unread", 0], ["source", R.prop($m, "source_mode")])); })])), "filter", []), "values", [])]);
return $page;
  }

  static async partsOf($chat: any, $ids: any): Promise<any> {

return ((F.is_array($ids) && !R.same($ids, R.l())) ? R.call((await R.call(R.call(R.call(WhatsAppChatMessage.query().where("chat_id", R.prop($chat, "id")), "whereIn", ["id", $ids]), "orderBy", ["id"]), "get", [])), "all", []) : R.l());
  }

  static preview($text: any): any {
if ($text != null) $text = R.s($text); 
return F.mb_strimwidth(F.trim(R.s(F.preg_replace("/\\s+/u", " ", R.s($text)))), 0, 190, "…");
  }

  static quietScope($business: any): any {

return R.call(R.call(R.call(R.call(R.call(R.call(DB.table("whatsapp_messages as m"), "where", ["m.business_id", R.prop($business, "id")]), "where", ["m.direction", "outbound"]), "whereNotNull", ["m.recipient_phone"]), "whereNotNull", ["m.sender_phone_number_id"]), "whereIn", ["m.status", WhatsAppConversations.SHOWN]), "whereNotExists", [(($w: any): any => R.call(R.call(R.call(R.call(R.call($w, "selectRaw", ["1"]), "from", ["whatsapp_chats as c"]), "whereColumn", ["c.business_id", "m.business_id"]), "whereColumn", ["c.customer_phone", "m.recipient_phone"]), "whereColumn", ["c.phone_number_id", "m.sender_phone_number_id"]))]);
  }

  static async receiveOwn($connection: any, $message: any, $profileName: any = null): Promise<any> {
let $business: any, $result: any; if ($profileName != null) $profileName = R.s($profileName); 
if (((!R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_BUSINESS) || F.blank(R.prop($connection, "business_id"))) || F.blank(R.prop($connection, "phone_number_id")))) {
return null;
}
$business = (await Business.query().find(R.prop($connection, "business_id")));
$result = ((R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE)) ? WhatsAppInbox.LINK_INACTIVE : (!R.t((await WhatsAppInbox.available($business)))) ? WhatsAppInbox.INBOX_CLOSED : (!R.same(R.prop((await WhatsAppConnections.forBusinessKind(R.prop($business, "id"), R.call($connection, "kind", []))), "id"), R.prop($connection, "id"))) ? WhatsAppInbox.NOT_CURRENT : (await WhatsAppInbox.store($business, $connection, WhatsAppMode.BUSINESS_OWN, $message, $profileName)));
if (R.same($result, WhatsAppInbox.DUPLICATE)) {
return null;
}
(await R.call(R.call($connection, "forceFill", [(($result == null) ? R.m(["last_inbound_saved_at", F.now()], ["inbound_problem", null], ["inbound_problem_at", null]) : R.m(["inbound_problem", $result], ["inbound_problem_at", F.now()]))]), "save", []));
return $result;
  }

  static async receiveShared($connection: any, $message: any, $profileName: any = null): Promise<any> {
let $from: any, $business: any; if ($profileName != null) $profileName = R.s($profileName); 
if ((!R.same(R.prop($connection, "owner_type"), WhatsAppMode.OWNER_PLATFORM) || !R.same(R.prop((await WhatsAppConnections.platform()), "id"), R.prop($connection, "id")))) {
return null;
}
$from = WhatsAppPhone.normalize((R.at($message, "from") ?? null));
if ((($from == null) || R.t((await WhatsAppInbox.isMerchantPhone($from))))) {
return null;
}
$business = (await WhatsAppInbox.attribute($connection, $from, (R.at(R.at($message, "context"), "id") ?? null)));
if ((!R.t((await WhatsAppInbox.available($business))) || !R.t(WhatsAppFeature.canUseShared($business)))) {
return null;
}
(await WhatsAppInbox.store($business, $connection, WhatsAppMode.ABAAD_SHARED, $message, $profileName));
  }

  static refusal($problem: any): any {
let _t1: any; $problem = R.s($problem); 
return (_t1 = $problem, (R.same(_t1, WhatsAppInbox.INBOX_CLOSED)) ? F.__("صندوق محادثات واتساب غير متاحٍ لهذا المتجر — باقته لا تشمل واتساب أو واتساب مطفأ لحسابه") : (R.same(_t1, WhatsAppInbox.NOT_CURRENT)) ? F.__("وصلت على ربطٍ قديمٍ ليس ربطَ المتجر الحاليّ") : (R.same(_t1, WhatsAppInbox.LINK_INACTIVE)) ? F.__("الرقم مفصولٌ عن المتجر") : F.__("إشعارٌ لم يُقرأ منه معرّفُ الرسالة أو رقمُ المُرسِل"));
  }

  static async reply($chat: any, $sender: any, $body: any, $files: any = R.l(), $key: any = null): Promise<any> {
let _t1: any, $line: any, $reason: any, $done: any, $lock: any, $drafts: any; $body = R.s($body); if ($key != null) $key = R.s($key); 
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $reason = R.at(_t1, "reason"), _t1);
if (($reason != null)) {
R.raise(ValidationException.withMessages(R.m(["body", $reason])));
}
$body = F.mb_substr(F.trim($body), 0, WhatsAppInbox.MAX_BODY);
if (($key == null)) {
return R.m(["parts", (await WhatsAppInbox.send($chat, $line, (await WhatsAppInbox.draft($chat, $line, $sender, $body, $files))))], ["again", false]);
}
$done = WhatsAppInbox.replyKey($chat, $key);
$lock = Cache.lock((R.s($done) + ":lock"), WhatsAppInbox.REPLY_LOCK_SECONDS);
if (!R.t((await R.call($lock, "get", [])))) {
return R.m(["parts", (await WhatsAppInbox.partsOf($chat, (await Cache.get($done))))], ["again", true]);
}
try {
if (R.t((await Cache.has($done)))) {
return R.m(["parts", (await WhatsAppInbox.partsOf($chat, (await Cache.get($done))))], ["again", true]);
}
$drafts = (await WhatsAppInbox.draft($chat, $line, $sender, $body, $files));
(await Cache.put($done, F.array_map((($d: any): any => R.prop(R.at($d, "message"), "id")), $drafts), R.call(F.now(), "addDay", [])));
return R.m(["parts", (await WhatsAppInbox.send($chat, $line, $drafts))], ["again", false]);
} finally {
(await R.call($lock, "release", []));
}
  }

  static replyKey($chat: any, $key: any): any {
$key = R.s($key); 
return ((((("wa-inbox-reply:" + R.s(R.prop($chat, "business_id"))) + ":") + R.s(R.prop($chat, "id"))) + ":") + R.s($key));
  }

  static async send($chat: any, $line: any, $drafts: any): Promise<any> {

return (await F.array_map((async ($d: any) => { let $message: any, $out: any; $message = R.at($d, "message");
$out = (await WhatsAppMedia.deliver($line, R.s(R.prop($chat, "customer_phone")), R.prop($message, "body"), R.at($d, "files")));
(await R.call(R.call($message, "forceFill", [((R.at($out, "state") === "sent") ? R.m(["status", WhatsAppStatus.SENT], ["wamid", R.at($out, "id")], ["sent_at", F.now()]) : R.m(["status", WhatsAppStatus.FAILED], ["failed_at", F.now()], ["error_code", "provider_failed"], ["error_message", F.mb_substr(R.s(R.at($out, "message")), 0, 500)]))]), "save", []));
(await R.call(R.call($chat, "forceFill", [R.m(["last_message_at", F.now()], ["last_preview", WhatsAppInbox.preview(R.at($d, "preview"))], ["last_direction", WhatsAppChatMessage.OUT])]), "save", []));
return $message; }), $drafts));
  }

  static async shopsThatWrote($line: any, $phone: any, $since: any): Promise<any> {
let $notified: any, $talking: any; $phone = R.s($phone); 
$notified = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query(), "where", ["whatsapp_connection_id", R.prop($line, "id")]), "where", ["recipient_phone", $phone]), "where", ["direction", "outbound"]), "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]), "whereIn", ["status", R.l(WhatsAppStatus.SENT, WhatsAppStatus.DELIVERED, WhatsAppStatus.READ)]), "where", ["created_at", ">=", $since]), "distinct", []), "pluck", ["business_id"]));
$talking = (await R.call(R.call(R.call(R.call(R.call(WhatsAppChat.query(), "where", ["phone_number_id", R.s(R.prop($line, "phone_number_id"))]), "where", ["source_mode", WhatsAppMode.ABAAD_SHARED]), "where", ["customer_phone", $phone]), "where", ["last_message_at", ">=", $since]), "pluck", ["business_id"]));
return R.call(R.call(R.call(R.call(R.call($notified, "merge", [$talking]), "filter", []), "map", [(($id: any): any => R.int($id))]), "unique", []), "values", []);
  }

  static async stamp($business: any): Promise<any> {
let $row: any, $notice: any; 
$row = (await R.call(R.call(WhatsAppChatMessage.query().where("business_id", R.prop($business, "id")), "selectRaw", ["max(id) as id, max(updated_at) as at"]), "first", []));
$notice = (await R.call(R.call(WhatsAppMessage.query().where("business_id", R.prop($business, "id")), "selectRaw", ["max(id) as id, max(updated_at) as at"]), "first", []));
return ((((((R.s(R.int((R.prop($row, "id") ?? 0))) + "|") + R.s((R.prop($row, "at") ?? ""))) + "|") + R.s(R.int((R.prop($notice, "id") ?? 0)))) + "|") + R.s((R.prop($notice, "at") ?? "")));
  }

  static async store($business: any, $connection: any, $mode: any, $message: any, $profileName: any): Promise<any> {
let $wamid: any, $from: any, _t1: any, $body: any, $mediaType: any, $file: any, $at: any, $chat: any, $row: any; $mode = R.s($mode); if ($profileName != null) $profileName = R.s($profileName); 
$wamid = R.s((R.at($message, "id") ?? ""));
$from = WhatsAppPhone.normalize((R.at($message, "from") ?? null));
if ((($wamid === "") || ($from == null))) {
return WhatsAppInbox.UNREADABLE;
}
if (R.t((await R.call(WhatsAppChatMessage.query().where("wamid", $wamid), "exists", [])))) {
return WhatsAppInbox.DUPLICATE;
}
(_t1 = (await CrmWhatsApp.inbound($connection, $message, true)), $body = R.at(_t1, 0), $mediaType = R.at(_t1, 1), $file = R.at(_t1, 2), _t1);
$at = ((R.at($message, "timestamp") != null) ? R.call(F.now(), "setTimestamp", [R.int(R.at($message, "timestamp"))]) : F.now());
$at = (R.t(R.call($at, "isFuture", [])) ? F.now() : $at);
$chat = (await Contention.retry((async () => (await WhatsAppChat.query().firstOrCreate(R.m(["business_id", R.prop($business, "id")], ["phone_number_id", R.s(R.prop($connection, "phone_number_id"))], ["customer_phone", $from]), R.m(["whatsapp_connection_id", R.prop($connection, "id")], ["source_mode", $mode]))))));
$row = (await Contention.attempt((($at: any): any => (async () => { let $row: any; $row = (await WhatsAppChatMessage.query().create(R.m(["business_id", R.prop($business, "id")], ["chat_id", R.prop($chat, "id")], ["direction", WhatsAppChatMessage.IN], ["body", $body], ["media_type", $mediaType], ["wamid", $wamid], ["whatsapp_connection_id", R.prop($connection, "id")], ["phone_number_id", R.s(R.prop($connection, "phone_number_id"))], ["status", WhatsAppChatMessage.RECEIVED], ["received_at", $at])));
if (($file != null)) {
(await WhatsAppInbox.keep($row, R.at($file, "contents"), R.at($file, "mime"), R.at($file, "name")));
}
(await R.call(R.call($chat, "forceFill", [F.array_filter(R.m(["whatsapp_connection_id", R.prop($connection, "id")], ["profile_name", (F.filled($profileName) ? F.mb_substr(R.s($profileName), 0, 150) : null)], ["last_inbound_at", ((R.t(R.prop($chat, "last_inbound_at")) && R.t(R.call(R.prop($chat, "last_inbound_at"), "gt", [$at]))) ? null : $at)], ["last_message_at", F.now()], ["last_preview", WhatsAppInbox.preview($body)], ["last_direction", WhatsAppChatMessage.IN], ["customer_id", (R.prop($chat, "customer_id") ?? (await WhatsAppInbox.customerFor(R.prop($business, "id"), R.s(R.prop($chat, "customer_phone")))))]), (($v: any): any => ($v != null)))]), "save", []));
return $row; }))($at)));
return (($row == null) ? WhatsAppInbox.DUPLICATE : null);
  }

  static async talksToAbaad($phone: any, $since: any): Promise<any> {
$phone = R.s($phone); 
return (await R.call(R.call(R.call(CrmMessage.query(), "whereHas", ["lead", (($q: any): any => R.call($q, "where", ["phone", $phone]))]), "where", ["created_at", ">=", $since]), "exists", []));
  }

  static async thread($chat: any, $before: any = null): Promise<any> {
let $cursor: any, $rows: any, $more: any, $upper: any, $lower: any, $autoReplied: any, $items: any; if ($before != null) $before = R.int($before); 
$cursor = (($before != null) ? (await R.call(R.call(WhatsAppChatMessage.query().where("chat_id", R.prop($chat, "id")), "whereKey", [$before]), "value", ["created_at"])) : null);
$rows = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query().where("business_id", R.prop($chat, "business_id")), "where", ["chat_id", R.prop($chat, "id")]), "when", [($before != null), (($q: any): any => (($cursor == null) ? R.call($q, "where", ["id", "<", $before]) : R.call($q, "where", [(($w: any): any => R.call(R.call($w, "where", ["created_at", "<", $cursor]), "orWhere", [(($e: any): any => R.call(R.call($e, "where", ["created_at", $cursor]), "where", ["id", "<", $before]))]))])))]), "with", ["attachments"]), "orderByDesc", ["created_at"]), "orderByDesc", ["id"]), "limit", [R.add(WhatsAppInbox.THREAD_PAGE, 1)]), "get", []));
$more = (R.cmp((await R.call($rows, "count", [])), WhatsAppInbox.THREAD_PAGE) > 0);
$rows = R.call($rows, "take", [WhatsAppInbox.THREAD_PAGE]);
$upper = (($before != null) ? (await R.call(R.call(WhatsAppChatMessage.query().where("chat_id", R.prop($chat, "id")), "whereKey", [$before]), "value", ["created_at"])) : null);
$lower = (R.t($more) ? R.prop(R.call($rows, "last", []), "created_at") : null);
$autoReplied = R.call((await R.call(R.call(R.call(WhatsAppInboundMessage.query().where("business_id", R.prop($chat, "business_id")), "whereIn", ["wamid", R.call(R.call((await R.call(R.call($rows, "where", ["direction", WhatsAppChatMessage.IN]), "pluck", ["wamid"])), "filter", []), "values", [])]), "where", ["reply_status", WhatsAppInboundMessage.SENT]), "pluck", ["wamid"])), "flip", []);
$items = R.call(R.call(R.call((await R.call($rows, "map", [(async ($m: any) => (await WhatsAppInbox.bubble($m, R.call($autoReplied, "has", [R.s(R.prop($m, "wamid"))]))))])), "concat", [(await WhatsAppInbox.notices($chat, $lower, $upper))]), "sortBy", [R.l(R.l("ts", "asc"), R.l("order", "asc"), R.l("id", "asc"))]), "values", []);
return R.m(["messages", R.call($items, "all", [])], ["has_more", $more], ["before", (R.t($more) ? R.int(R.prop(R.call($rows, "last", []), "id")) : null)]);
  }

  static async unreadChats($business: any, $user: any, $channel: any = null): Promise<any> {
let $chats: any; if ($channel != null) $channel = R.s($channel); 
$chats = R.call(WhatsAppChat.query().where("business_id", R.prop($business, "id")), "whereExists", [WhatsAppInbox.unreadFor($user, "whatsapp_chats.id")]);
(await ConversationChannels.narrow($business, $chats, $channel, "whatsapp_chats.phone_number_id", "whatsapp_chats.whatsapp_connection_id"));
return (await R.call($chats, "count", []));
  }

  static unreadFor($user: any, $chatColumn: any): any {
$chatColumn = R.s($chatColumn); 
return (($w: any): any => R.call(R.call(R.call(R.call(R.call(R.call($w, "selectRaw", ["1"]), "from", ["whatsapp_chat_messages as u"]), "whereColumn", ["u.chat_id", $chatColumn]), "where", ["u.direction", WhatsAppChatMessage.IN]), "where", ["u.status", "<>", WhatsAppChatMessage.HISTORY]), "whereRaw", ["u.id > coalesce((select r.last_read_message_id from whatsapp_chat_reads r\n                where r.chat_id = u.chat_id and r.user_id = ?), 0)", R.l(R.prop($user, "id"))]));
  }

  static unreadSql($user: any): any {

return R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query(), "selectRaw", ["count(*)"]), "whereColumn", ["whatsapp_chat_messages.chat_id", "whatsapp_chats.id"]), "where", ["whatsapp_chat_messages.direction", WhatsAppChatMessage.IN]), "where", ["whatsapp_chat_messages.status", "<>", WhatsAppChatMessage.HISTORY]), "whereRaw", ["whatsapp_chat_messages.id > coalesce((select r.last_read_message_id from whatsapp_chat_reads r\n                where r.chat_id = whatsapp_chat_messages.chat_id and r.user_id = ?), 0)", R.l(R.prop($user, "id"))]);
  }

  static async unreadTotal($user: any): Promise<any> {

if ((R.prop($user, "business_id") == null)) {
return 0;
}
return (await R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query(), "where", ["whatsapp_chat_messages.business_id", R.prop($user, "business_id")]), "where", ["whatsapp_chat_messages.direction", WhatsAppChatMessage.IN]), "where", ["whatsapp_chat_messages.status", "<>", WhatsAppChatMessage.HISTORY]), "whereRaw", ["whatsapp_chat_messages.id > coalesce((select r.last_read_message_id from whatsapp_chat_reads r\n                where r.chat_id = whatsapp_chat_messages.chat_id and r.user_id = ?), 0)", R.l(R.prop($user, "id"))]), "count", []));
  }

  static windowOpen($chat: any): any {

return ((R.prop($chat, "last_inbound_at") != null) && R.t(R.call(R.prop($chat, "last_inbound_at"), "gt", [R.call(F.now(), "subHours", [WhatsAppInbox.WINDOW_HOURS])])));
  }
}
R.register(WhatsAppInbox)
