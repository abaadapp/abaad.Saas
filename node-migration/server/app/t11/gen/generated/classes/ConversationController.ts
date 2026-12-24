// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SupportConversation } from './SupportConversation.js'
import { User } from './User.js'
import { Support } from './Support.js'
import { Activity } from './Activity.js'
import { SupportWhatsApp } from './SupportWhatsApp.js'
import { ConversationHandover } from './ConversationHandover.js'
import { R, F, DB, Inertia } from '../../runtime/index.js'

export class ConversationController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\ConversationController"
  static sig: Record<string, string[]> = {"index":["*request"],"reply":["*request","#id"],"assign":["*request","#id"],"status":["*request","#id"],"toCrm":["*request","#id"],"priority":["*request","#id"]}
  static get PER_PAGE(): any { return R.once(this, 'PER_PAGE', () => 15) }

  async assign($request: any, $id: any): Promise<any> {
let $user: any, $conversation: any, $data: any, $assignee: any; $id = R.int($id); 
$user = R.call($request, "user", []);
$conversation = (await SupportConversation.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["user_id", R.l("nullable", "integer")])]));
$assignee = null;
if (F.filled(R.at($data, "user_id"))) {
$assignee = (await R.call(User.query().where("role", "super_admin"), "find", [R.at($data, "user_id")]));
if (!R.t($assignee)) {
return R.call(F.back(), "withErrors", [R.m(["user_id", F.__("لا يُعيَّن إلا أحد فريق أبعاد.")])]);
}
}
(await DB.transaction((($assignee: any): any => (async () => { (await R.call(R.call($conversation, "forceFill", [R.m(["assigned_to", R.prop($assignee, "id")], ["assigned_by", (R.t($assignee) ? R.prop($user, "id") : null)], ["assigned_at", (R.t($assignee) ? F.now() : null)], ["status", ((R.prop($conversation, "status") === "new") ? "open" : R.prop($conversation, "status"))])]), "save", []));
(await Support.say($conversation, null, "system", null, true, "assigned", R.m(["to", R.prop($assignee, "name")], ["by", R.prop($user, "name")]))); }))($assignee)));
(await Activity.log("support", (R.t($assignee) ? ((("عُيّنت المحادثة " + R.s(R.prop($conversation, "reference"))) + " إلى ") + R.s(R.prop($assignee, "name"))) : ("رُفع التعيين عن المحادثة " + R.s(R.prop($conversation, "reference"))))));
return F.back();
  }

  async counts($user: any): Promise<any> {
let $byStatus: any; 
$byStatus = (await R.call(R.call(SupportConversation.query().selectRaw("status, count(*) as n"), "groupBy", ["status"]), "pluck", ["n", "status"]));
return R.m(["all", R.int((await R.call($byStatus, "sum", [])))], ["unread", (await Support.platformBadge($user))], ["open", (R.int((R.at($byStatus, "open") ?? 0)) + R.int((R.at($byStatus, "new") ?? 0)))], ["waiting_customer", R.int((R.at($byStatus, "waiting_customer") ?? 0))], ["waiting_abaad", R.int((R.at($byStatus, "waiting_abaad") ?? 0))], ["resolved", R.int((R.at($byStatus, "resolved") ?? 0))], ["closed", R.int((R.at($byStatus, "closed") ?? 0))]);
  }

  deliveryToast($message: any): any {
let _t1: any; 
return (_t1 = R.prop($message, "delivery"), (_t1 === "sent") ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُرسل الردّ عبر واتساب")], ["type", "success"])]) : (_t1 === "partial") ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("خرج نصُّ الردّ ولم يخرج المرفق — :why", R.m(["why", R.s(R.prop($message, "delivery_error"))]))], ["type", "warning"])]) : (_t1 === "blocked" || _t1 === "failed") ? R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ الردّ ولم يخرج إلى واتساب — :why", R.m(["why", R.s(R.prop($message, "delivery_error"))]))], ["type", "danger"])]) : F.back());
  }

  async detail($c: any): Promise<any> {
let $b: any; 
$b = (await R.prop($c, "business"));
return R.m(["id", R.prop($c, "id")], ["reference", R.prop($c, "reference")], ["subject", R.prop($c, "subject")], ["category", F.__((await R.prop($c, "category")))], ["status", R.prop($c, "status")], ["statusLabel", Support.statusLabel(R.prop($c, "status"))], ["priority", R.prop($c, "priority")], ["channel", R.prop($c, "channel")], ["channelLabel", Support.channelLabel(R.prop($c, "channel"))], ["whatsappWindowOpen", ((R.prop($c, "channel") === "whatsapp") && R.t(SupportWhatsApp.windowOpen($c)))], ["whatsappWindowEndsAt", ((R.prop($c, "channel") === "whatsapp") ? SupportWhatsApp.windowEndsAt($c) : null)], ["whatsappLine", ((R.prop($c, "channel") === "whatsapp") ? (await SupportWhatsApp.connected()) : null)], ["assigneeId", R.prop($c, "assigned_to")], ["assignee", R.prop((await R.prop($c, "assignee")), "name")], ["lastMessageAt", R.call(F.optional(R.prop($c, "last_message_at")), "toIso8601String", [])], ["business", R.m(["id", R.prop($b, "id")], ["name", (R.prop($b, "name") ?? "—")], ["logo", R.prop($b, "logo")], ["status", R.prop($b, "status")], ["owner", R.prop((await R.prop($c, "opener")), "name")], ["email", R.prop((await R.prop($c, "opener")), "email")], ["phone", R.prop($b, "phone")], ["url", (R.t($b) ? F.route("super-admin.businesses.show", R.prop($b, "id")) : null)])]);
  }

  eventText($event: any, $meta: any): any {
let _t1: any; if ($event != null) $event = R.s($event); 
return (_t1 = $event, (_t1 === "assigned") ? (F.filled((R.at($meta, "to") ?? null)) ? F.__("عُيّنت المحادثة إلى :name", R.m(["name", R.at($meta, "to")])) : F.__("رُفع التعيين عن المحادثة")) : (_t1 === "status") ? F.__("تغيّرت الحالة إلى :to", R.m(["to", Support.statusLabel((R.at($meta, "to") ?? ""))])) : (_t1 === "priority") ? F.__("تغيّرت الأولوية إلى :to", R.m(["to", Support.priorityLabel((R.at($meta, "to") ?? ""))])) : (_t1 === "resolved") ? F.__("تم حل المحادثة") : (_t1 === "closed") ? F.__("أُغلقت المحادثة") : (_t1 === "reopened") ? F.__("أُعيد فتح المحادثة") : null);
  }

  filter($q: any, $f: any, $user: any): any {
let $term: any, _t1: any, _t2: any; 
if ((R.at($f, "q") !== "")) {
$term = (("%" + R.s(R.at($f, "q"))) + "%");
R.call($q, "where", [(($w: any): any => { R.call(R.call(R.call(R.call($w, "where", ["reference", "like", $term]), "orWhere", ["subject", "like", $term]), "orWhereHas", ["business", (($b: any): any => R.call($b, "where", ["name", "like", $term]))]), "orWhereHas", ["messages", (($m: any): any => R.call($m, "where", ["body", "like", $term]))]); })]);
}
(_t1 = R.at($f, "status"), (_t1 === "all") ? null : (_t1 === "unread") ? R.call($q, "whereExists", [(($s: any): any => R.call(R.call(R.call(R.call(R.call($s, "selectRaw", [1]), "from", ["support_messages"]), "whereColumn", ["support_messages.conversation_id", "support_conversations.id"]), "where", ["support_messages.sender_scope", "business"]), "whereRaw", ["support_messages.id > coalesce((select last_read_message_id from support_reads\n                     where support_reads.conversation_id = support_conversations.id\n                       and support_reads.user_id = ?), 0)", R.l(R.prop($user, "id"))]))]) : (F.in_array(R.at($f, "status"), Support.STATUSES, true) ? R.call($q, "where", ["status", R.at($f, "status")]) : null));
(_t2 = R.at($f, "assignment"), (_t2 === "mine") ? R.call($q, "where", ["assigned_to", R.prop($user, "id")]) : (_t2 === "unassigned") ? R.call($q, "whereNull", ["assigned_to"]) : null);
  }

  async index($request: any): Promise<any> {
let $user: any, $filters: any, $q: any, $conversations: any, $digest: any, $selected: any, $open: any; 
$user = R.call($request, "user", []);
$filters = R.m(["q", F.trim(R.s(R.call($request, "query", ["q", ""])))], ["status", R.s(R.call($request, "query", ["status", "all"]))], ["assignment", R.s(R.call($request, "query", ["assignment", "all"]))]);
$q = R.call(SupportConversation.query(), "with", [R.l("business:id,name,logo,status", "assignee:id,name", "opener:id,name")]);
this.filter($q, $filters, $user);
$conversations = R.call((await R.call(R.call($q, "orderByDesc", ["last_message_at"]), "paginate", [ConversationController.PER_PAGE])), "withQueryString", []);
$digest = (await Support.digest(R.call((await R.call(F.collect(R.call($conversations, "items", [])), "pluck", ["id"])), "all", []), $user, true));
(await R.call($conversations, "through", [(async ($c: any) => (await this.row($c, (R.at($digest, R.prop($c, "id")) ?? R.l()))))]));
$selected = R.call($request, "query", ["conversation"]);
$open = (R.t($selected) ? (await R.call(SupportConversation.query().with(R.l("business", "assignee:id,name", "opener:id,name,email")), "find", [$selected])) : null);
if (R.t($open)) {
(await Support.markRead($open, $user));
}
return Inertia.render("Platform/Conversations/Index", R.m(["conversations", $conversations], ["filters", $filters], ["counts", (await this.counts($user))], ["active", (R.t($open) ? (await this.detail($open)) : null)], ["messages", (R.t($open) ? (await this.thread($open)) : R.l())], ["staff", R.call(R.call((await R.call(R.call(User.query().where("role", "super_admin"), "orderBy", ["name"]), "get", [R.l("id", "name")])), "map", [(($s: any): any => R.m(["id", R.prop($s, "id")], ["name", R.prop($s, "name")]))]), "all", [])], ["statuses", F.array_map((($s: any): any => { $s = R.s($s); return R.m(["value", $s], ["label", Support.statusLabel($s)]) }), Support.STATUSES)], ["priorities", F.array_map((($p: any): any => { $p = R.s($p); return R.m(["value", $p], ["label", Support.priorityLabel($p)]) }), Support.PRIORITIES)], ["channels", F.array_map((($c: any): any => { $c = R.s($c); return R.m(["value", $c], ["label", Support.channelLabel($c)]) }), (await Support.workingChannels()))], ["maxFiles", Support.MAX_FILES], ["maxKb", Support.MAX_KB], ["extensions", Support.EXTENSIONS]));
  }

  async priority($request: any, $id: any): Promise<any> {
let $user: any, $conversation: any, $data: any, $was: any; $id = R.int($id); 
$user = R.call($request, "user", []);
$conversation = (await SupportConversation.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["priority", R.l("required", "string", ("in:" + F.implode(",", Support.PRIORITIES)))])]));
$was = R.prop($conversation, "priority");
(await R.call(R.call($conversation, "forceFill", [R.m(["priority", R.at($data, "priority")])]), "save", []));
(await Support.say($conversation, null, "system", null, true, "priority", R.m(["from", $was], ["to", R.at($data, "priority")], ["by", R.prop($user, "name")])));
(await Activity.log("support", ((((("أولوية المحادثة " + R.s(R.prop($conversation, "reference"))) + ": ") + R.s(Support.priorityLabel($was))) + " ← ") + R.s(Support.priorityLabel(R.at($data, "priority"))))));
return F.back();
  }

  async reply($request: any, $id: any): Promise<any> {
let $user: any, $conversation: any, $data: any, $internal: any, $message: any; $id = R.int($id); 
$user = R.call($request, "user", []);
$conversation = (await SupportConversation.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.add(R.m(["body", R.l("required", "string", "max:5000")], ["internal", R.l("boolean")]), Support.fileRules("files"))]));
$internal = R.t((R.at($data, "internal") ?? false));
$message = (await DB.transaction((async () => { let $message: any, $file: any; $message = (await Support.say($conversation, $user, "platform", R.at($data, "body"), $internal));
L1: for (const [, v1] of R.each(R.call($request, "file", ["files", R.l()]))) {
$file = v1;
(await Support.attach($message, $file));
}
if ((!R.t($internal) && F.in_array(R.prop($conversation, "status"), R.l("new", "open", "waiting_abaad"), true))) {
(await R.call(R.call($conversation, "forceFill", [R.m(["status", "waiting_customer"])]), "save", []));
}
return $message; })));
if (R.t($internal)) {
(await Activity.log("support", ("ملاحظة داخلية على المحادثة: " + R.s(R.prop($conversation, "reference")))));
return F.back();
}
(await SupportWhatsApp.deliver($conversation, $message));
return this.deliveryToast($message);
  }

  async row($c: any, $digest: any): Promise<any> {

return R.m(["id", R.prop($c, "id")], ["reference", R.prop($c, "reference")], ["business", (R.prop((await R.prop($c, "business")), "name") ?? "—")], ["businessLogo", R.prop((await R.prop($c, "business")), "logo")], ["opener", R.prop((await R.prop($c, "opener")), "name")], ["subject", R.prop($c, "subject")], ["preview", (R.at($digest, "preview") ?? "")], ["channel", R.prop($c, "channel")], ["channelLabel", Support.channelLabel(R.prop($c, "channel"))], ["status", R.prop($c, "status")], ["statusLabel", Support.statusLabel(R.prop($c, "status"))], ["priority", R.prop($c, "priority")], ["priorityLabel", Support.priorityLabel(R.prop($c, "priority"))], ["assignee", R.prop((await R.prop($c, "assignee")), "name")], ["lastMessageAt", R.call(F.optional(R.prop($c, "last_message_at")), "toIso8601String", [])], ["unread", (R.at($digest, "unread") ?? 0)]);
  }

  async status($request: any, $id: any): Promise<any> {
let $user: any, $conversation: any, $data: any, $was: any; $id = R.int($id); 
$user = R.call($request, "user", []);
$conversation = (await SupportConversation.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["status", R.l("required", "string", ("in:" + F.implode(",", Support.STATUSES)))])]));
$was = R.prop($conversation, "status");
(await DB.transaction((async () => { let $shown: any; (await R.call(R.call($conversation, "forceFill", [R.m(["status", R.at($data, "status")], ["resolved_at", ((R.at($data, "status") === "resolved") ? F.now() : null)], ["closed_at", ((R.at($data, "status") === "closed") ? F.now() : null)])]), "save", []));
$shown = (F.in_array(R.at($data, "status"), R.l("resolved", "closed"), true) || F.in_array($was, R.l("resolved", "closed"), true));
(await Support.say($conversation, null, "system", null, !R.t($shown), (((R.at($data, "status") === "resolved")) ? "resolved" : ((R.at($data, "status") === "closed")) ? "closed" : (F.in_array($was, R.l("resolved", "closed"), true)) ? "reopened" : "status"), R.m(["from", $was], ["to", R.at($data, "status")], ["by", R.prop($user, "name")]))); })));
(await Activity.log("support", ((((("حالة المحادثة " + R.s(R.prop($conversation, "reference"))) + ": ") + R.s(Support.statusLabel($was))) + " ← ") + R.s(Support.statusLabel(R.at($data, "status"))))));
return F.back();
  }

  async thread($c: any): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(R.call($c, "messages", []), "with", [R.l("sender:id,name", "attachments")]), "orderBy", ["id"]), "get", [])), "map", [(async ($m: any) => R.m(["id", R.prop($m, "id")], ["scope", R.prop($m, "sender_scope")], ["internal", R.prop($m, "is_internal")], ["body", R.prop($m, "body")], ["event", R.prop($m, "event")], ["eventText", this.eventText(R.prop($m, "event"), R.prop($m, "event_meta"))], ["sender", (R.prop((await R.prop($m, "sender")), "name") ?? "")], ["at", R.call(F.optional(R.prop($m, "created_at")), "toIso8601String", [])], ["delivery", R.prop($m, "delivery")], ["deliveryLabel", SupportWhatsApp.deliveryLabel(R.prop($m, "delivery"))], ["deliveryError", R.prop($m, "delivery_error")], ["files", R.call(R.call((await R.prop($m, "attachments")), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["size", R.prop($a, "size")], ["isImage", F.str_starts_with(R.prop($a, "mime"), "image/")], ["url", F.route("super-admin.conversations.attachment", R.l(R.prop($c, "id"), R.prop($a, "id")))]))]), "all", [])]))])), "all", []);
  }

  async toCrm($request: any, $id: any): Promise<any> {
let $conversation: any, $result: any; void $request; $id = R.int($id); 
$conversation = (await SupportConversation.query().findOrFail($id));
$result = (await ConversationHandover.toSales($conversation));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "with", ["toast", R.m(["msg", R.at($result, "reason")], ["type", "danger"])]);
}
return R.call(R.call(F.redirect(), "route", ["super-admin.crm.leads.show", R.prop(R.at($result, "lead"), "id")]), "with", ["toast", R.m(["msg", F.__("نُقلت المحادثة إلى المبيعات — :n رسالة.", R.m(["n", R.at($result, "moved")]))], ["type", "success"])]);
  }
}
R.register(ConversationController)
