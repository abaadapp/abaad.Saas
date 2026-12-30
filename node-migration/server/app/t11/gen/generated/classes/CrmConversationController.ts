// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { CrmLead } from './CrmLead.js'
import { CrmWhatsApp } from './CrmWhatsApp.js'
import { Crm } from './Crm.js'
import { CrmController } from './CrmController.js'
import { CrmMessage } from './CrmMessage.js'
import { CrmAiFeedback } from './CrmAiFeedback.js'
import { Search } from './Search.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Pagination } from './Pagination.js'
import { Roles } from './Roles.js'
import { User } from './User.js'
import { CrmAssistant } from './CrmAssistant.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { Activity } from './Activity.js'
import { CrmSignals } from './CrmSignals.js'
import { CrmLeads } from './CrmLeads.js'
import { R, F, Rule, Inertia, ValidationException } from '../../runtime/index.js'

export class CrmConversationController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\CrmConversationController"
  static sig: Record<string, string[]> = {"index":["*request"],"reply":["*request","#id"],"start":["*request"],"suggest":["*request","#id"],"feedback":["*request","#id"]}
  static get PER_PAGE(): any { return R.once(this, 'PER_PAGE', () => 20) }
  static get THREAD_LIMIT(): any { return R.once(this, 'THREAD_LIMIT', () => 200) }

  async counts($user: any): Promise<any> {
let $base: any; 
$base = ((): any => R.call(CrmLead.query(), "whereHas", ["messages"]));
return R.m(["all", (await R.call($base(), "count", []))], ["mine", (await R.call(R.call($base(), "where", ["assigned_to", R.prop($user, "id")]), "count", []))], ["unassigned", (await R.call(R.call($base(), "whereNull", ["assigned_to"]), "count", []))], ["window", (await R.call(R.call($base(), "where", ["whatsapp_window_at", ">=", R.call(F.now(), "subHours", [CrmWhatsApp.WINDOW_HOURS])]), "count", []))]);
  }

  async detail($lead: any): Promise<any> {
let _t1: any; 
return R.m(["id", R.prop($lead, "id")], ["name", (await R.call($lead, "displayName", []))], ["businessName", R.prop($lead, "business_name")], ["phone", (R.t(_t1 = R.prop($lead, "phone_raw")) ? _t1 : R.prop($lead, "phone"))], ["phoneNormalized", R.prop($lead, "phone")], ["wilayat", R.prop($lead, "wilayat")], ["branchesCount", R.prop($lead, "branches_count")], ["currentSystem", R.prop($lead, "current_system")], ["stage", R.prop($lead, "stage")], ["stageLabel", Crm.stageLabel(R.prop($lead, "stage"))], ["stageTone", Crm.stageTone(R.prop($lead, "stage"))], ["sourceLabel", Crm.sourceLabel(R.prop($lead, "source"))], ["assignee", R.prop((await R.prop($lead, "assignee")), "name")], ["assigneeId", (R.t(R.prop($lead, "assigned_to")) ? R.s(R.prop($lead, "assigned_to")) : null)], ["plan", R.prop((await R.prop($lead, "plan")), "name")], ["firstContactAt", R.call(F.optional(R.prop($lead, "first_contact_at")), "format", ["Y-m-d H:i"])], ["lastContactAt", R.call(F.optional(R.prop($lead, "last_contact_at")), "format", ["Y-m-d H:i"])], ["nextFollowUpAt", R.call(F.optional(R.prop($lead, "next_follow_up_at")), "format", ["Y-m-d H:i"])], ["notesSummary", R.prop($lead, "notes_summary")], ["url", F.route("super-admin.crm.leads.show", R.prop($lead, "id"))], ["business", (R.t((await R.prop($lead, "business"))) ? R.m(["name", R.prop((await R.prop($lead, "business")), "name")], ["url", CrmController.businessUrl(R.prop((await R.prop($lead, "business")), "id"))]) : null)], ["windowOpen", CrmWhatsApp.windowOpen($lead)], ["windowEndsAt", CrmWhatsApp.windowEndsAt($lead)], ["blockedReason", (await CrmWhatsApp.blockedReason($lead, R.call(F.request(), "user", [])))]);
  }

  async digest($ids: any): Promise<any> {
let $previews: any, $out: any, $id: any; 
if (R.same($ids, R.l())) {
return R.l();
}
$previews = (await R.call(R.call((await R.call(R.call(CrmMessage.query().whereIn("lead_id", $ids), "orderByDesc", ["id"]), "get", [R.l("lead_id", "body")])), "groupBy", ["lead_id"]), "map", [(async ($rows: any) => F.mb_substr(R.s((R.prop((await R.call($rows, "first", [])), "body") ?? "")), 0, 80))]));
$out = R.l();
L1: for (const [, v1] of R.each($ids)) {
$id = v1;
$out = R.put($out, [$id], R.m(["preview", (R.at($previews, $id) ?? "")]));
}
return $out;
  }

  async feedback($request: any, $id: any): Promise<any> {
let $lead: any, $data: any; $id = R.int($id); 
$lead = (await CrmLead.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["verdict", R.l("required", Rule.in(R.l("up", "down")))], ["reason", R.l("nullable", Rule.in(R.l("wrong_info", "wrong_tone", "too_long", "too_formal", "wrong_price", "missed_intent", "other")))], ["suggestion", R.l("required", "string", "max:8000")], ["model", R.l("nullable", "string", "max:60")])]));
(await CrmAiFeedback.query().create(R.m(["lead_id", R.prop($lead, "id")], ["user_id", R.prop(R.call($request, "user", []), "id")], ["user_name", R.prop(R.call($request, "user", []), "name")], ["verdict", R.at($data, "verdict")], ["reason", (R.at($data, "reason") ?? null)], ["suggestion", R.at($data, "suggestion")], ["model", (R.at($data, "model") ?? null)])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("سُجّل رأيُك")], ["type", "success"])]);
  }

  filter($q: any, $filters: any, $user: any): any {
let $op: any, $term: any, $digits: any, _t1: any; 
if ((R.at($filters, "q") !== "")) {
$op = Search.like();
$term = (("%" + R.s(R.at($filters, "q"))) + "%");
$digits = WhatsAppPhone.normalize(R.at($filters, "q"));
R.call($q, "where", [(($w: any): any => { R.call(R.call(R.call(R.call($w, "where", ["name", $op, $term]), "orWhere", ["business_name", $op, $term]), "orWhere", ["phone_raw", $op, $term]), "orWhere", ["phone", $op, $term]);
if (($digits != null)) {
R.call($w, "orWhere", ["phone", $digits]);
} })]);
}
if (((R.at($filters, "stage") !== "all") && F.in_array(R.at($filters, "stage"), Crm.STAGES, true))) {
R.call($q, "where", ["stage", R.at($filters, "stage")]);
}
(_t1 = R.at($filters, "assignment"), (_t1 === "mine") ? R.call($q, "where", ["assigned_to", R.prop($user, "id")]) : (_t1 === "unassigned") ? R.call($q, "whereNull", ["assigned_to"]) : (_t1 === "window") ? R.call($q, "where", ["whatsapp_window_at", ">=", R.call(F.now(), "subHours", [CrmWhatsApp.WINDOW_HOURS])]) : null);
  }

  async index($request: any): Promise<any> {
let $filters: any, $q: any, $leads: any, $rows: any, $digest: any, $unread: any, $selected: any, $open: any; 
$filters = R.m(["q", F.trim(R.s(R.call($request, "query", ["q", ""])))], ["stage", R.s(R.call($request, "query", ["stage", "all"]))], ["assignment", R.s(R.call($request, "query", ["assignment", "all"]))]);
$q = R.call(R.call(CrmLead.query(), "whereHas", ["messages"]), "with", [R.l("assignee:id,name")]);
this.filter($q, $filters, R.call($request, "user", []));
$leads = R.call((await R.call(R.call(R.call($q, "orderByDesc", ["last_contact_at"]), "orderByDesc", ["id"]), "paginate", [CrmConversationController.PER_PAGE])), "withQueryString", []);
$rows = F.collect(R.call($leads, "items", []));
$digest = (await this.digest(R.call((await R.call($rows, "pluck", ["id"])), "all", [])));
$unread = (await CrmWhatsApp.unreadMap(R.call((await R.call($rows, "pluck", ["id"])), "all", []), R.call($request, "user", [])));
$selected = R.call($request, "query", ["lead"]);
$open = (R.t($selected) ? (await R.call(CrmLead.query().with(R.l("assignee:id,name", "plan:id,name", "business:id,name")), "find", [$selected])) : null);
if (($open != null)) {
(await CrmWhatsApp.markRead($open, R.call($request, "user", [])));
}
return Inertia.render("Platform/Crm/Conversations", R.m(["conversations", R.call((await R.call($rows, "map", [(async ($l: any) => { let _t1c1: any; return R.m(["id", R.prop($l, "id")], ["name", (await R.call($l, "displayName", []))], ["businessName", R.prop($l, "business_name")], ["phone", (R.t(_t1c1 = R.prop($l, "phone_raw")) ? _t1c1 : R.prop($l, "phone"))], ["stage", R.prop($l, "stage")], ["stageLabel", Crm.stageLabel(R.prop($l, "stage"))], ["stageTone", Crm.stageTone(R.prop($l, "stage"))], ["assignee", R.prop((await R.prop($l, "assignee")), "name")], ["preview", (R.at(R.at($digest, R.prop($l, "id")), "preview") ?? "")], ["at", R.call(F.optional(R.prop($l, "last_contact_at")), "format", ["Y-m-d H:i"])], ["windowOpen", CrmWhatsApp.windowOpen($l)], ["unread", (R.at($unread, R.prop($l, "id")) ?? 0)]) })])), "all", [])], ["pagination", Pagination.meta($leads)], ["filters", $filters], ["counts", (await this.counts(R.call($request, "user", [])))], ["stages", (await Crm.options(Crm.STAGES, (($s: any): any => Crm.stageLabel($s))))], ["staff", R.call(R.call((await R.call(R.call(User.query().whereIn("role", Roles.PLATFORM), "orderBy", ["name"]), "get", [R.l("id", "name")])), "map", [(($u: any): any => R.m(["value", R.s(R.prop($u, "id"))], ["label", R.prop($u, "name")]))]), "all", [])], ["active", (R.t($open) ? (await this.detail($open)) : null)], ["messages", (R.t($open) ? (await this.thread($open)) : R.l())], ["signals", (R.t($open) ? (await this.signals($open)) : null)], ["assistant", R.m(["available", (await CrmAssistant.available())], ["reason", (await CrmAssistant.unavailableReason())])], ["suggestion", (await R.call(R.call($request, "session", []), "get", ["suggestion"]))], ["line", R.m(["connected", (await CrmWhatsApp.connected())], ["number", R.prop(F.optional((await CrmWhatsApp.line())), "display_phone_number")])], ["maxFiles", WhatsAppMedia.MAX_FILES], ["maxKb", WhatsAppMedia.MAX_KB], ["extensions", WhatsAppMedia.EXTENSIONS]));
  }

  async reply($request: any, $id: any): Promise<any> {
let $lead: any, $data: any, $message: any, _t1: any; $id = R.int($id); 
$lead = (await CrmLead.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.add(R.m(["body", R.l("required", "string", "max:4000")], ["ai_model", R.l("nullable", "string", "max:60")], ["ai_edited", R.l("nullable", "boolean")]), WhatsAppMedia.rules("files"))]));
if (!R.t(R.call(R.call($request, "user", []), "isSuperAdmin", []))) {
if ((R.t(R.call($request, "hasFile", ["files"])) || F.filled((await R.call($request, "input", ["files"]))))) {
R.raise(ValidationException.withMessages(R.m(["files", F.__("الردّ من فريق المبيعات نصٌّ فقط — بلا مرفقات.")])));
}
if ((R.t(R.call($request, "filled", ["ai_model"])) || R.t(R.call($request, "has", ["ai_edited"])))) {
R.raise(ValidationException.withMessages(R.m(["body", F.__("مساعد الردود لمدير المنصة وحده.")])));
}
}
$message = (await CrmWhatsApp.send($lead, R.call($request, "user", []), R.at($data, "body"), F.array_values(R.call($request, "file", ["files", R.l()]))));
if (F.filled((R.at($data, "ai_model") ?? null))) {
(await R.call(R.call($message, "forceFill", [R.m(["ai_model", R.at($data, "ai_model")], ["ai_edited", R.t((R.at($data, "ai_edited") ?? false))])]), "save", []));
}
(await Activity.log("updated", (("ردّ على العميل المحتمل " + R.s((await R.call($lead, "displayName", [])))) + " عبر واتساب"), R.m(["subject_type", "crm_lead"], ["subject_id", R.prop($lead, "id")])));
return R.call(F.back(), "with", ["toast", (_t1 = R.prop($message, "delivery"), (_t1 === "sent") ? R.m(["msg", F.__("أُرسلت")], ["type", "success"]) : (_t1 === "partial") ? R.m(["msg", F.__("خرج النصّ ولم يخرج المرفق — :why", R.m(["why", R.s(R.prop($message, "delivery_error"))]))], ["type", "warning"]) : R.m(["msg", R.s(R.prop($message, "delivery_error"))], ["type", "danger"]))]);
  }

  async signals($lead: any): Promise<any> {
let $read: any, $score: any; 
$read = (await CrmSignals.read($lead));
$score = (await CrmSignals.score($lead, $read));
return R.m(R.spread($read), ["score", R.at($score, "score")], ["scoreReasons", R.at($score, "reasons")], ["nextAction", (await CrmSignals.nextAction($lead, $read))]);
  }

  async start($request: any): Promise<any> {
let $data: any, $result: any; 
$data = (await R.call($request, "validate", [R.m(["phone", R.l("required", "string", "max:40")], ["name", R.l("nullable", "string", "max:150")]), R.l(), R.m(["phone", F.__("رقم الجوال")])]));
if ((WhatsAppPhone.normalize(R.at($data, "phone")) == null)) {
R.raise(ValidationException.withMessages(R.m(["phone", F.__("رقمٌ لا يصلح — اكتبه بصيغة 9XXXXXXX أو 968XXXXXXXX.")])));
}
$result = (await CrmLeads.findOrCreateByPhone(R.at($data, "phone"), Crm.SOURCE_MANUAL, (R.at($data, "name") ?? null)));
return R.call(R.call(F.redirect(), "route", ["super-admin.crm.leads.show", R.prop(R.at($result, "lead"), "id")]), "with", ["toast", R.m(["msg", F.__("لا يبدأ واتساب محادثةً بنصٍّ حرّ — سُجّل العميل، وحين يكتب إلينا تُفتح النافذة.")], ["type", "warning"])]);
  }

  async suggest($request: any, $id: any): Promise<any> {
let $lead: any, $data: any, $blocked: any, $reply: any; $id = R.int($id); 
$lead = (await CrmLead.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["steer", R.l("nullable", "string", "max:300")])]));
if ((($blocked = (await CrmWhatsApp.blockedReason($lead))) != null)) {
return R.call(F.back(), "with", ["toast", R.m(["msg", $blocked], ["type", "warning"])]);
}
$reply = (await CrmAssistant.suggest($lead, (R.at($data, "steer") ?? null)));
if (!R.t(R.prop($reply, "ok"))) {
return R.call(F.back(), "with", ["toast", R.m(["msg", R.s(R.prop($reply, "error"))], ["type", "danger"])]);
}
(await Activity.log("updated", ("طلب اقتراح ردٍّ للعميل المحتمل " + R.s((await R.call($lead, "displayName", []))))));
return R.call(F.back(), "with", ["suggestion", R.m(["text", R.prop($reply, "text")], ["model", R.prop($reply, "model")])]);
  }

  async thread($lead: any): Promise<any> {

return R.call((await R.call(R.call(R.call((await R.call(R.call(R.call(R.call(CrmMessage.query().where("lead_id", R.prop($lead, "id")), "with", ["attachments"]), "orderByDesc", ["id"]), "limit", [CrmConversationController.THREAD_LIMIT]), "get", [])), "reverse", []), "values", []), "map", [(async ($m: any) => R.m(["id", R.prop($m, "id")], ["direction", R.prop($m, "direction")], ["body", R.prop($m, "body")], ["sender", R.prop($m, "sender_name")], ["at", R.call(F.optional(R.prop($m, "created_at")), "format", ["Y-m-d H:i"])], ["delivery", R.prop($m, "delivery")], ["deliveryLabel", CrmWhatsApp.deliveryLabel(R.prop($m, "delivery"))], ["deliveryError", R.prop($m, "delivery_error")], ["mediaType", R.prop($m, "media_type")], ["files", R.call(R.call((await R.prop($m, "attachments")), "map", [(($a: any): any => R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["size", R.prop($a, "size")], ["image", (WhatsAppMedia.kind(R.prop($a, "mime")) === "image")], ["url", F.route("super-admin.crm.conversations.attachment", R.l(R.prop($lead, "id"), R.prop($a, "id")))]))]), "all", [])]))])), "all", []);
  }
}
R.register(CrmConversationController)
