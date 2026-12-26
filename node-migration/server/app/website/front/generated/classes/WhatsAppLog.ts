// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppConversations } from './WhatsAppConversations.js'
import { Search } from './Search.js'
import { Digits } from './Digits.js'
import { Customer } from './Customer.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppHealth } from './WhatsAppHealth.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppLog {
  static fqcn = "App\\Support\\WhatsAppLog"
  static get SOURCES(): any { return R.once(this, 'SOURCES', () => R.m(["own", WhatsAppMode.BUSINESS_OWN], ["shared", WhatsAppMode.ABAAD_SHARED])) }
  static get KINDS(): any { return R.once(this, 'KINDS', () => R.l("notices", "replies")) }
  static get SUMMARY_DAYS(): any { return R.once(this, 'SUMMARY_DAYS', () => 30) }
  static get PER_PAGE(): any { return R.once(this, 'PER_PAGE', () => 30) }

  static describe($m: any, $subject: any): any {
let $event: any; if ($subject != null) $subject = R.s($subject); 
$event = WhatsAppEvent.label(R.s(R.prop($m, "event_type")));
return (R.t($subject) ? ((R.s($event) + " — ") + R.s($subject)) : $event);
  }

  static filters(): any {
let $out: any, $key: any, $label: any; 
$out = R.l(R.m(["key", "all"], ["label", F.__("الكلّ")]));
L1: for (const [k1, v1] of R.each(WhatsAppStatus.BUCKET_LABELS)) {
$key = k1;
$label = v1;
$out = R.put($out, [R.NEXT], R.m(["key", $key], ["label", F.__($label)]));
}
return $out;
  }

  static async hasHistory($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(WhatsAppMessage.query().where("business_id", $businessId), "where", ["direction", "outbound"]), "exists", []));
  }

  static kinds(): any {

return R.l(R.m(["key", "all"], ["label", F.__("كلّ الرسائل")]), R.m(["key", "notices"], ["label", F.__("الإشعارات")]), R.m(["key", "replies"], ["label", F.__("ردود الموظفين")]));
  }

  static opensAChat($m: any): any {

return ((F.filled(R.prop($m, "recipient_phone")) && F.filled(R.prop($m, "sender_phone_number_id"))) && F.in_array(R.prop($m, "status"), WhatsAppConversations.SHOWN, true));
  }

  static async page($businessId: any, $bucket: any, $q: any, $source: any = null, $opens: any = false, $kind: any = null): Promise<any> {
let $statuses: any, $mode: any, $like: any, $digits: any, $named: any, $notices: any, $replies: any, _t1: any, $union: any, $page: any, $keys: any, $noticeRows: any, $replyRows: any, $customers: any; $businessId = R.int($businessId); if ($bucket != null) $bucket = R.s($bucket); if ($q != null) $q = R.s($q); if ($source != null) $source = R.s($source); $opens = R.t($opens); if ($kind != null) $kind = R.s($kind); 
$statuses = (($bucket == null) ? R.l() : WhatsAppStatus.bucket($bucket));
$mode = (R.at(WhatsAppLog.SOURCES, R.s($source)) ?? null);
$q = R.s($q);
$like = Search.like();
$digits = (($q === "") ? "" : R.s(F.preg_replace("/\\D+/", "", Digits.western($q))));
$named = (($q === "") ? F.collect() : (await R.call(R.call(Customer.query().where("business_id", $businessId), "where", ["name", $like, (("%" + R.s($q)) + "%")]), "pluck", ["id"])));
$notices = R.call((await R.call((await R.call((await R.call(R.call(R.call(WhatsAppMessage.query(), "where", ["business_id", $businessId]), "where", ["direction", "outbound"]), "when", [!R.same($statuses, R.l()), (($x: any): any => R.call($x, "whereIn", ["status", $statuses]))])), "when", [($mode != null), (($x: any): any => R.call($x, "where", ["source_mode", $mode]))])), "when", [($q !== ""), (($x: any): any => R.call($x, "where", [(($w: any): any => { R.call(R.call(R.call(R.call($w, "where", ["recipient_phone", $like, (("%" + R.s($q)) + "%")]), "orWhere", ["body_snapshot", $like, (("%" + R.s($q)) + "%")]), "orWhereHas", ["order", (($o: any): any => R.call($o, "where", ["number", $like, (("%" + R.s($q)) + "%")]))]), "orWhereHas", ["customerInvoice", (($i: any): any => R.call($i, "where", ["number", $like, (("%" + R.s($q)) + "%")]))]);
if (R.t(R.call($named, "isNotEmpty", []))) {
R.call($w, "orWhereIn", ["customer_id", $named]);
}
if ((($digits !== "") && !R.same($digits, $q))) {
R.call($w, "orWhere", ["recipient_phone", $like, (("%" + R.s($digits)) + "%")]);
} })]))])), "selectRaw", ["'n' as src, id, created_at"]);
$replies = R.call((await R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query(), "join", ["whatsapp_chats as c", "c.id", "=", "whatsapp_chat_messages.chat_id"]), "where", ["whatsapp_chat_messages.business_id", $businessId]), "where", ["c.business_id", $businessId]), "where", ["whatsapp_chat_messages.direction", WhatsAppChatMessage.OUT]), "when", [!R.same($statuses, R.l()), (($x: any): any => R.call($x, "whereIn", ["whatsapp_chat_messages.status", $statuses]))])), "when", [($mode != null), (($x: any): any => R.call($x, "where", ["c.source_mode", $mode]))])), "when", [($q !== ""), (($x: any): any => R.call($x, "where", [(($w: any): any => { R.call(R.call(R.call($w, "where", ["c.customer_phone", $like, (("%" + R.s($q)) + "%")]), "orWhere", ["whatsapp_chat_messages.body", $like, (("%" + R.s($q)) + "%")]), "orWhere", ["c.profile_name", $like, (("%" + R.s($q)) + "%")]);
if (R.t(R.call($named, "isNotEmpty", []))) {
R.call($w, "orWhereIn", ["c.customer_id", $named]);
}
if ((($digits !== "") && !R.same($digits, $q))) {
R.call($w, "orWhere", ["c.customer_phone", $like, (("%" + R.s($digits)) + "%")]);
} })]))])), "selectRaw", ["'r' as src, whatsapp_chat_messages.id as id, whatsapp_chat_messages.created_at as created_at"]);
$union = (_t1 = $kind, (_t1 === "notices") ? $notices : (_t1 === "replies") ? $replies : R.call($notices, "unionAll", [$replies]));
$page = R.call((await R.call(R.call(R.call(R.call(R.call(DB.query(), "fromSub", [$union, "outgoing"]), "orderByDesc", ["created_at"]), "orderByDesc", ["id"]), "orderBy", ["src"]), "paginate", [WhatsAppLog.PER_PAGE])), "withQueryString", []);
$keys = F.collect(R.call($page, "items", []));
$noticeRows = R.call((await R.call(R.call(R.call(WhatsAppMessage.query().where("business_id", $businessId), "whereIn", ["id", (await R.call(R.call($keys, "where", ["src", "n"]), "pluck", ["id"]))]), "with", [R.l("order:id,number", "customerInvoice:id,number", "customer:id,business_id,name")]), "get", [])), "keyBy", ["id"]);
$replyRows = R.call((await R.call(R.call(R.call(WhatsAppChatMessage.query().where("business_id", $businessId), "whereIn", ["id", (await R.call(R.call($keys, "where", ["src", "r"]), "pluck", ["id"]))]), "with", [R.l("chat", "attachments")]), "get", [])), "keyBy", ["id"]);
$customers = (await R.call(R.call(Customer.query().where("business_id", $businessId), "whereIn", ["id", R.call(R.call((await R.call($replyRows, "pluck", ["chat.customer_id"])), "filter", []), "unique", [])]), "pluck", ["name", "id"]));
R.call($page, "setCollection", [R.call(R.call((await R.call($keys, "map", [(async ($k: any) => { let $m: any, $r: any; if (((R.prop($k, "src") === "n") && R.t(($m = (R.at($noticeRows, R.int(R.prop($k, "id"))) ?? null))))) {
return R.add((await WhatsAppLog.row($m)), R.m(["key", ("n" + R.s(R.prop($m, "id")))], ["kind", "notice"], ["sender", null], ["open", ((R.t($opens) && R.t(WhatsAppLog.opensAChat($m))) ? F.route("admin.whatsappInbox.open", R.prop($m, "id")) : null)]));
}
$r = ((R.prop($k, "src") === "r") ? (R.at($replyRows, R.int(R.prop($k, "id"))) ?? null) : null);
return (($r == null) ? null : R.add((await WhatsAppLog.replyRow($r, (R.at($customers, R.int(R.prop((await R.prop($r, "chat")), "customer_id"))) ?? null))), R.m(["open", (R.t($opens) ? F.route("admin.whatsappInbox.index", R.m(["c", R.prop($r, "chat_id")])) : null)]))); })])), "filter", []), "values", [])]);
return $page;
  }

  static async replyRow($m: any, $customer: any): Promise<any> {
let $failed: any, $files: any, $own: any; if ($customer != null) $customer = R.s($customer); 
$failed = R.same(R.prop($m, "status"), WhatsAppStatus.FAILED);
$files = R.call(R.call((await R.call((await R.prop($m, "attachments")), "pluck", ["name"])), "filter", []), "implode", ["، "]);
$own = R.same(R.prop((await R.prop($m, "chat")), "source_mode"), WhatsAppMode.BUSINESS_OWN);
return R.m(["id", R.prop($m, "id")], ["key", ("r" + R.s(R.prop($m, "id")))], ["kind", "reply"], ["at", R.call(F.optional(R.prop($m, "created_at")), "format", ["Y-m-d H:i"])], ["event", F.__("ردّ من المحادثات")], ["sender", R.prop($m, "sender_name")], ["phone", R.prop((await R.prop($m, "chat")), "customer_phone")], ["customer", $customer], ["body", (F.filled(R.prop($m, "body")) ? R.s(R.prop($m, "body")) : null)], ["summary", (F.filled(R.prop($m, "body")) ? null : (($files !== "") ? F.__("مرفق: :names", R.m(["names", $files])) : null))], ["source", (R.t($own) ? WhatsAppMode.BUSINESS_OWN : WhatsAppMode.ABAAD_SHARED)], ["source_label", (R.t($own) ? F.__("رقم متجرك") : F.__("رقم أبعاد المشترك"))], ["status", R.prop($m, "status")], ["status_label", WhatsAppStatus.label(R.s(R.prop($m, "status")))], ["times", F.array_filter(R.m(["sent", R.call(F.optional(R.prop($m, "sent_at")), "format", ["Y-m-d H:i"])], ["delivered", R.call(F.optional(R.prop($m, "delivered_at")), "format", ["Y-m-d H:i"])], ["read", R.call(F.optional(R.prop($m, "read_at")), "format", ["Y-m-d H:i"])], ["failed", R.call(F.optional(R.prop($m, "failed_at")), "format", ["Y-m-d H:i"])]))], ["reason", ((R.t($failed) && !R.t(WhatsAppHealth.isOurs(R.prop($m, "error_code")))) ? WhatsAppHealth.explain(R.prop($m, "error_code")) : null)], ["error", (R.t($failed) ? R.prop($m, "error_message") : null)], ["ours", (R.t($failed) ? WhatsAppHealth.isOurs(R.prop($m, "error_code")) : null)], ["subject", null]);
  }

  static async row($m: any): Promise<any> {
let $failed: any, $subject: any, $customer: any; 
$failed = R.same(R.prop($m, "status"), WhatsAppStatus.FAILED);
$subject = (await WhatsAppLog.subject($m));
$customer = ((R.t((await R.prop($m, "customer"))) && R.same(R.int(R.prop((await R.prop($m, "customer")), "business_id")), R.int(R.prop($m, "business_id")))) ? (await R.prop($m, "customer")) : null);
return R.m(["id", R.prop($m, "id")], ["at", R.call(F.optional(R.prop($m, "created_at")), "format", ["Y-m-d H:i"])], ["event", WhatsAppEvent.label(R.prop($m, "event_type"))], ["phone", R.prop($m, "recipient_phone")], ["customer", (R.t($customer) ? R.s(R.prop($customer, "name")) : null)], ["body", (F.filled(R.prop($m, "body_snapshot")) ? R.s(R.prop($m, "body_snapshot")) : null)], ["summary", (F.filled(R.prop($m, "body_snapshot")) ? null : WhatsAppLog.describe($m, (R.at($subject, "label") ?? null)))], ["source", R.prop($m, "source_mode")], ["source_label", (R.same(R.prop($m, "source_mode"), WhatsAppMode.BUSINESS_OWN) ? F.__("رقم متجرك") : F.__("رقم أبعاد المشترك"))], ["status", R.prop($m, "status")], ["status_label", WhatsAppStatus.label(R.prop($m, "status"))], ["times", F.array_filter(R.m(["sent", R.call(F.optional(R.prop($m, "sent_at")), "format", ["Y-m-d H:i"])], ["delivered", R.call(F.optional(R.prop($m, "delivered_at")), "format", ["Y-m-d H:i"])], ["read", R.call(F.optional(R.prop($m, "read_at")), "format", ["Y-m-d H:i"])], ["failed", R.call(F.optional(R.prop($m, "failed_at")), "format", ["Y-m-d H:i"])]))], ["reason", (WhatsAppStatus.reason(R.prop($m, "error_code")) ?? ((R.t($failed) && !R.t(WhatsAppHealth.isOurs(R.prop($m, "error_code")))) ? WhatsAppHealth.explain(R.prop($m, "error_code")) : null))], ["error", (R.t($failed) ? R.prop($m, "error_message") : null)], ["ours", (R.t($failed) ? WhatsAppHealth.isOurs(R.prop($m, "error_code")) : null)], ["subject", $subject]);
  }

  static sources(): any {

return R.l(R.m(["key", "all"], ["label", F.__("كلّ الأرقام")]), R.m(["key", "own"], ["label", F.__("رقم متجرك")]), R.m(["key", "shared"], ["label", F.__("رقم أبعاد المشترك")]));
  }

  static async subject($m: any): Promise<any> {

if (((await R.prop($m, "order")) != null)) {
return R.m(["label", ("#" + R.s(R.prop((await R.prop($m, "order")), "number")))], ["url", F.route("admin.orders.show", R.prop((await R.prop($m, "order")), "number"))]);
}
if (((await R.prop($m, "customerInvoice")) != null)) {
return R.m(["label", ((R.s(F.__("فاتورة")) + " ") + R.s(R.prop((await R.prop($m, "customerInvoice")), "number")))], ["url", F.route("admin.customerInvoices.show", R.prop((await R.prop($m, "customerInvoice")), "id"))]);
}
return null;
  }

  static async summary($businessId: any): Promise<any> {
let $counts: any, $out: any, $name: any, $statuses: any; $businessId = R.int($businessId); 
$counts = (await R.call(R.call(R.call(R.call(R.call(R.call(WhatsAppMessage.query(), "where", ["business_id", $businessId]), "where", ["direction", "outbound"]), "where", ["created_at", ">=", R.call(F.now(), "subDays", [WhatsAppLog.SUMMARY_DAYS])]), "selectRaw", ["status, count(*) as c"]), "groupBy", ["status"]), "pluck", ["c", "status"]));
$out = R.l();
L2: for (const [k2, v2] of R.each(WhatsAppStatus.BUCKETS)) {
$name = k2;
$statuses = v2;
$out = R.put($out, [$name], R.cp(F.array_sum(F.array_map((($s: any): any => { $s = R.s($s); return R.int((R.at($counts, $s) ?? 0)) }), $statuses))));
}
return $out;
  }
}
R.register(WhatsAppLog)
