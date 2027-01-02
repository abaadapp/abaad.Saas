// مولَّد من Laravel بـ c15/gen، ثمّ حُرّر بيد (WhatsAppBillingFree): لا يُعاد توليدُه فوقه
/* eslint-disable */
import { Controller } from './Controller.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppMedia } from './WhatsAppMedia.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { ConversationChannels } from './ConversationChannels.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { WhatsAppOrderSession } from './WhatsAppOrderSession.js'
import { R, F, Storage, Inertia } from '../../runtime/index.js'

export class WhatsAppInboxController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\WhatsAppInboxController"
  static sig: Record<string, string[]> = {"index":["*request"],"poll":["*request"],"older":["*request","#chat"],"reply":["*request","#chat"],"open":["*request","#message"],"followUp":["*request","#chat"],"takeOverOrder":["*request","#chat"],"closeOrder":["*request","#chat"],"resendOrderLink":["*request","#chat"],"resendOrderPaid":["*request","#chat"],"attachment":["*request","#attachment"]}

  async attachment($request: any, $attachment: any): Promise<any> {
let $file: any, $mime: any, $headers: any; $attachment = R.int($attachment); 
$file = (await WhatsAppInbox.attachment((await this.business($request)), $attachment));
F.abort_unless((($file != null) && R.t((await R.call(Storage.disk(R.prop($file, "disk")), "exists", [R.prop($file, "path")])))), 404);
$mime = WhatsAppMedia.baseMime(R.prop($file, "mime"));
$headers = R.m(["X-Content-Type-Options", "nosniff"]);
if ((R.at(WhatsAppMedia.INBOUND_KINDS, $mime) != null)) {
$headers = R.put($headers, ["Content-Type"], R.cp($mime));
}
return R.call(Storage.disk(R.prop($file, "disk")), "download", [R.prop($file, "path"), R.prop($file, "name"), R.cp($headers)]);
  }

  async business($request: any): Promise<any> {
let $business: any; 
$business = (await R.prop(R.call($request, "user", []), "business"));
F.abort_unless((await WhatsAppInbox.available($business)), 404);
return $business;
  }

  async closeOrder($request: any, $chat: any): Promise<any> {
let $found: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless((($found != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($found, "business_id"))))), 404);
(await WhatsAppOrders.close($found, R.call($request, "user", [])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("أُنهي الطلب الآلي في هذه المحادثة")], ["type", "success"])]);
  }

  async followUp($request: any, $chat: any): Promise<any> {
let $found: any, $sent: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless(($found != null), 404);
(await R.call($request, "validate", [R.m(["cost_acknowledged", R.l("accepted")])]));
$sent = (await WhatsAppInbox.followUp($found, R.call($request, "user", [])));
return R.call(F.back(), "with", ["toast", ((R.prop($sent, "status") === "failed") ? R.m(["msg", F.__("لم يخرج قالب المتابعة — سببُه مكتوبٌ تحته.")], ["type", "danger"]) : R.m(["msg", F.__("أُرسل قالب المتابعة — يُفتح الردّ حين يكتب العميل.")], ["type", "success"]))]);
  }

  async index($request: any): Promise<any> {
let $business: any, $user: any, $q: any, $filter: any, $chatId: any, $chat: any, $channel: any, $page: any, $thread: any, $check: any; 
$business = (await this.business($request));
$user = R.call($request, "user", []);
$q = R.s(R.call($request, "query", ["q", ""]));
$filter = (R.same(R.call($request, "query", ["f"]), WhatsAppInbox.UNREAD) ? WhatsAppInbox.UNREAD : null);
$chatId = R.s(R.call($request, "query", ["c", ""]));
$chat = (R.t(F.ctype_digit($chatId)) ? (await WhatsAppInbox.find($business, R.int($chatId))) : null);
$channel = (await ConversationChannels.active($business, R.call($request, "query", ["ch"]), $chat));
$page = (await WhatsAppInbox.page($business, $user, $q, $filter, $channel));
$thread = null;
if (($chat != null)) {
(await WhatsAppInbox.markRead($chat, $user));
$check = (await WhatsAppInbox.check($chat));
$thread = R.add(R.add((await WhatsAppInbox.contact($chat, $user)), (await WhatsAppInbox.thread($chat))), R.m(["blocked", R.at($check, "reason")], ["template", (R.t(R.at($check, "template")) ? R.s(R.prop(R.at($check, "template"), "template_name")) : null)], ["log_url", (R.t((await R.call($user, "allows", ["marketing"]))) ? F.route("admin.marketing.whatsapp.log", R.m(["q", R.s(R.prop($chat, "customer_phone"))])) : null)], ["order", (await WhatsAppOrders.forChat($chat))]));
}
return Inertia.render("Admin/WhatsAppInbox/Index", R.m(["chats", R.call($page, "items", [])], ["pagination", R.m(["current_page", R.call($page, "currentPage", [])], ["last_page", R.call($page, "lastPage", [])], ["prev_page_url", R.call($page, "previousPageUrl", [])], ["next_page_url", R.call($page, "nextPageUrl", [])])], ["params", R.m(["q", $q], ["c", (R.t($thread) ? R.s(R.at($thread, "id")) : null)], ["f", ($filter ?? "all")], ["ch", $channel])], ["thread", $thread], ["canReply", (await WhatsAppInbox.canReply($user))], ["line", (await WhatsAppInboxController.line($business))], ["readiness", (await WhatsAppFeature.readiness($business))], ["mayManage", R.t(R.call($user, "isAdmin", []))], ["unread", (await WhatsAppInbox.unreadTotal($user))], ["unreadChats", (await WhatsAppInbox.unreadChats($business, $user, $channel))], ["channels", (await ConversationChannels.of($business, $user))], ["connectUrl", F.route((((await WhatsAppBusinessApp.home($business)) === "business") ? "admin.integrations.whatsapp.business" : "admin.integrations.whatsapp"))], ["stamp", (await WhatsAppInbox.stamp($business))], ["files", R.m(["max", WhatsAppMedia.MAX_FILES], ["max_kb", WhatsAppMedia.MAX_KB], ["accept", ("." + F.implode(",.", WhatsAppMedia.EXTENSIONS))])]));
  }

  static async line($business: any): Promise<any> {
let $mode: any, $connection: any, $view: any, $lines: any; 
$mode = (await WhatsAppFeature.effectiveMode($business));
$connection = (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? (await WhatsAppConnections.forBusiness(R.prop($business, "id"))) : (await WhatsAppConnections.platform()));
$view = (await WhatsAppConnections.publicView($connection));
$lines = (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? R.call(R.call((await R.call((await WhatsAppConnections.allForBusiness(R.prop($business, "id"))), "map", [(async ($c: any) => R.add((await WhatsAppConnections.publicView($c)), R.m(["sends", ((await WhatsAppConnections.resolveConnection($business, $c)) != null)])))])), "values", []), "all", []) : R.l());
// رقمُ التاجر يردّ مجانًا ولو بقيت إشعاراتُه على رقم أبعاد (`WhatsAppInbox.check`)
const $free = (await ConversationChannels.free($business, (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? $connection : (await WhatsAppConnections.forBusiness(R.prop($business, "id"))))));
return R.m(["lines", $lines], ["mode", $mode], ["number", (R.same($mode, WhatsAppMode.BUSINESS_OWN) ? (R.at($view, "display_phone_number") ?? null) : null)], ["usable", ((await WhatsAppConnections.resolve($business)) != null || $free === "open")], ["free", $free], ["status", (R.at($view, "status") ?? null)], ["expires_at", (R.at($view, "expires_at") ?? null)]);
  }

  async older($request: any, $chat: any): Promise<any> {
let $found: any, $before: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless(($found != null), 404);
$before = R.call($request, "query", ["before"]);
return R.call(F.response(), "json", [(await WhatsAppInbox.thread($found, (R.t(F.ctype_digit(R.s($before))) ? R.int($before) : null)))]);
  }

  async open($request: any, $message: any): Promise<any> {
let $chat: any; $message = R.int($message); 
$chat = (await WhatsAppInbox.open((await this.business($request)), $message));
F.abort_unless(($chat != null), 404);
return R.call(F.redirect(), "route", ["admin.whatsappInbox.index", R.m(["c", R.prop($chat, "id")])]);
  }

  async poll($request: any): Promise<any> {
let $business: any; 
$business = (await this.business($request));
return R.call(F.response(), "json", [R.m(["stamp", (await WhatsAppInbox.stamp($business))], ["unread", (await WhatsAppInbox.unreadTotal(R.call($request, "user", [])))], ["can_reply", (await WhatsAppInbox.canReply(R.call($request, "user", [])))])]);
  }

  async reply($request: any, $chat: any): Promise<any> {
let $found: any, $data: any, $files: any, _t1: any, $parts: any, $again: any, $failed: any, $pending: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless(($found != null), 404);
$data = (await R.call($request, "validate", [R.m(["body", R.l("nullable", "string", ("max:" + R.s(WhatsAppInbox.MAX_BODY)))], ["client_key", R.l("nullable", "string", "max:64", "regex:/^[A-Za-z0-9_-]+$/")], R.spread(WhatsAppMedia.rules("files")))]));
$files = F.array_values(R.call($request, "file", ["files", R.l()]));
if (((F.trim(R.s((R.at($data, "body") ?? ""))) === "") && R.same($files, R.l()))) {
return R.call(F.back(), "withErrors", [R.m(["body", F.__("اكتب ردًّا أو أرفق ملفًّا.")])]);
}
(_t1 = (await WhatsAppInbox.reply($found, R.call($request, "user", []), R.s((R.at($data, "body") ?? "")), $files, (R.at($data, "client_key") ?? null))), $parts = R.at(_t1, "parts"), $again = R.at(_t1, "again"), _t1);
$failed = R.call(R.call(F.collect($parts), "where", ["status", WhatsAppStatus.FAILED]), "isNotEmpty", []);
$pending = (R.same($parts, R.l()) || R.t(R.call(F.collect($parts), "contains", ["status", WhatsAppStatus.QUEUED])));
return R.call(F.back(), "with", ["toast", ((R.t($failed)) ? R.m(["msg", F.__("لم يخرج جزءٌ من الردّ — سببُه مكتوبٌ تحته.")], ["type", "danger"]) : ((R.t($again) && R.t($pending))) ? R.m(["msg", F.__("هذا الرد قيد الإرسال — لم يُرسل مرة ثانية.")], ["type", "info"]) : (R.t($again)) ? R.m(["msg", F.__("هذا الرد أُرسل من قبل — لم يُرسل مرة ثانية.")], ["type", "info"]) : R.m(["msg", F.__("أُرسل الردّ")], ["type", "success"]))]);
  }

  async resendOrderLink($request: any, $chat: any): Promise<any> {
let $found: any, $status: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless((($found != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($found, "business_id"))))), 404);
(await R.call($request, "validate", [R.m(["replace_uncertain", R.l("nullable", "boolean")]), R.l(), R.m(["replace_uncertain", F.__("طلب رابط جديد")])]));
$status = (await WhatsAppOrders.resendLink($found, R.call($request, "user", []), R.call($request, "boolean", ["replace_uncertain"])));
return R.call(F.back(), "with", ["toast", WhatsAppInboxController.resent($status, F.__("أُرسل رابط الدفع إلى العميل"))]);
  }

  async resendOrderPaid($request: any, $chat: any): Promise<any> {
let $found: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless((($found != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($found, "business_id"))))), 404);
return R.call(F.back(), "with", ["toast", WhatsAppInboxController.resent((await WhatsAppOrders.resendPaid($found)), F.__("أُرسل تأكيد الدفع إلى العميل"))]);
  }

  static resent($status: any, $sent: any): any {
if ($status != null) $status = R.s($status); $sent = R.s($sent); 
return ((R.same($status, WhatsAppOrderSession.CONFIRMING)) ? R.m(["msg", F.__("تغيّر مبلغ الطلب — أُرسل الملخّص الجديد ليؤكّده العميل.")], ["type", "info"]) : (($status == null) || F.in_array($status, WhatsAppStatus.TERMINAL, true)) ? R.m(["msg", F.__("لم يصل العميلَ شيء — السبب ظاهر في المحادثة وشريط الطلب.")], ["type", "danger"]) : R.m(["msg", $sent], ["type", "success"]));
  }

  async takeOverOrder($request: any, $chat: any): Promise<any> {
let $found: any; $chat = R.int($chat); 
$found = (await WhatsAppInbox.find((await this.business($request)), $chat));
F.abort_unless((($found != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($found, "business_id"))))), 404);
(await WhatsAppOrders.handoff($found, R.call($request, "user", [])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("تسلّمت المحادثة — لن يردّ الطلب الآلي فيها")], ["type", "success"])]);
  }
}
R.register(WhatsAppInboxController)
