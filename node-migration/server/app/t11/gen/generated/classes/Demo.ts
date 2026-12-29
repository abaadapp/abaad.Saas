// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ActivityLog } from './ActivityLog.js'
import { User } from './User.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { Order } from './Order.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { Currency } from './Currency.js'
import { Business } from './Business.js'
import { Branch } from './Branch.js'
import { Notifications } from './Notifications.js'
import { CrmWebsiteInquiries } from './CrmWebsiteInquiries.js'
import { Crm } from './Crm.js'
import { Support } from './Support.js'
import { SupportConversation } from './SupportConversation.js'
import { SupportRead } from './SupportRead.js'
import { SupportMessage } from './SupportMessage.js'
import { SelfSignupsList } from './SelfSignupsList.js'
import { BackupHealth } from './BackupHealth.js'
import { PlatformDocument } from './PlatformDocument.js'
import { WhatsAppSender } from './WhatsAppSender.js'
import { WhatsAppClientLinks } from './WhatsAppClientLinks.js'
import { Subscription } from './Subscription.js'
import { MarketingSettings } from './MarketingSettings.js'
import { CostsAndLosses } from './CostsAndLosses.js'
import { GoogleBusinessReview } from './GoogleBusinessReview.js'
import { WhatsAppHealth } from './WhatsAppHealth.js'
import { WhatsAppBusinessApp } from './WhatsAppBusinessApp.js'
import { Setting } from './Setting.js'
import { Permissions } from './Permissions.js'
import { BusinessArchive } from './BusinessArchive.js'
import { GoodsReceipts } from './GoodsReceipts.js'
import { GoodsReceiptNote } from './GoodsReceiptNote.js'
import { Product } from './Product.js'
import { TillHealth } from './TillHealth.js'
import { BoutiqueReminders } from './BoutiqueReminders.js'
import { PlanFeatures } from './PlanFeatures.js'
import { BranchAlerts } from './BranchAlerts.js'
import { AlertMetrics } from './AlertMetrics.js'
import { CustomAlert } from './CustomAlert.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { OrderStatus } from './OrderStatus.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { PaymobRefunds } from './PaymobRefunds.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderItem } from './OrderItem.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { InvoiceStock } from './InvoiceStock.js'
import { StandaloneInvoiceSales } from './StandaloneInvoiceSales.js'
import { Customer } from './Customer.js'
import { DismissedNotification } from './DismissedNotification.js'
import { Money } from './Money.js'
import { PayrollRun } from './PayrollRun.js'
import { FixedAsset } from './FixedAsset.js'
import { LiveStamp } from './LiveStamp.js'
import { Billing } from './Billing.js'
import { Invoice } from './Invoice.js'
import { AdminGrants } from './AdminGrants.js'
import { Storefront } from './Storefront.js'
import { R, F, DB, Carbon, Cache } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class Demo {
  static fqcn = "App\\Support\\Demo"
  static get TILL_BRANCH(): any { return R.once(this, 'TILL_BRANCH', () => "abaad.till_branch") }
  static get BELL_SECONDS(): any { return R.once(this, 'BELL_SECONDS', () => 20) }
  static get SYMBOLS(): any { return R.once(this, 'SYMBOLS', () => R.m(["OMR", "ر.ع"], ["AED", "د.إ"], ["SAR", "ر.س"], ["KWD", "د.ك"], ["BHD", "د.ب"], ["QAR", "ر.ق"], ["JOD", "د.أ"], ["EGP", "ج.م"], ["USD", "$"], ["EUR", "€"], ["GBP", "£"])) }
  static get BELL_COUNT_CEILING(): any { return R.once(this, 'BELL_COUNT_CEILING', () => 9) }
  static get BELL_ROWS(): any { return R.once(this, 'BELL_ROWS', () => 6) }
  static get DISMISSAL_DAYS(): any { return R.once(this, 'DISMISSAL_DAYS', () => 30) }
  static get PAID_LINK_DAYS(): any { return R.once(this, 'PAID_LINK_DAYS', () => 7) }
  static get AR_MONTHS(): any { return R.once(this, 'AR_MONTHS', () => R.m([1, "يناير"], [2, "فبراير"], [3, "مارس"], [4, "أبريل"], [5, "مايو"], [6, "يونيو"], [7, "يوليو"], [8, "أغسطس"], [9, "سبتمبر"], [10, "أكتوبر"], [11, "نوفمبر"], [12, "ديسمبر"])) }
  static get COSTED_QTY(): any { return R.once(this, 'COSTED_QTY', () => "SUM(CASE WHEN cost > 0 OR boutique_id IS NOT NULL THEN quantity ELSE 0 END) as costed_qty") }
  static get _displayCur(): any { return R.sget(this, 'displayCur', () => null) }
  static set _displayCur(v: any) { R.sset(this, 'displayCur', v) }
  static get _displayBid(): any { return R.sget(this, 'displayBid', () => null) }
  static set _displayBid(v: any) { R.sset(this, 'displayBid', v) }
  static get _baseCur(): any { return R.sget(this, 'baseCur', () => null) }
  static set _baseCur(v: any) { R.sset(this, 'baseCur', v) }
  static get _baseBid(): any { return R.sget(this, 'baseBid', () => null) }
  static set _baseBid(v: any) { R.sset(this, 'baseBid', v) }

  static async activities($limit: any = 8): Promise<any> {
let $u: any, $q: any; $limit = R.int($limit); 
$u = R.call(F.auth(), "user", []);
$q = R.call(ActivityLog.query(), "latest", ["id"]);
if ((R.t($u) && !R.t(R.call($u, "isSuperAdmin", [])))) {
R.call($q, "where", ["business_id", (await Demo.bid())]);
}
R.call($q, "whereNotIn", ["user_id", R.call(User.query().where("role", "super_admin"), "select", ["id"])]);
if ((R.t($u) && !R.t(R.call($u, "isSuperAdmin", [])))) {
R.call(R.call($q, "whereNotIn", ["user_id", R.call(R.call(User.query().where("business_id", (await Demo.bid())), "where", ["role", "admin"]), "select", ["id"])]), "whereNull", ["impersonator_id"]);
}
return R.call((await R.call((await R.call(R.call($q, "limit", [$limit]), "get", [])), "map", [(async ($a: any) => R.m(["text", (((R.s(R.prop($a, "user_name")) + R.s((R.t(R.prop($a, "impersonator_name")) ? ((" (" + R.s(F.__("عبر الدعم"))) + ")") : ""))) + " — ") + R.s((await BoutiqueAccess.activity(R.prop($a, "subject_type"), R.prop($a, "description"), $u))))], ["time", (R.call(F.optional(R.prop($a, "created_at")), "diffForHumans", [], true) ?? "—")], ["icon", R.prop($a, "icon")], ["color", R.prop($a, "color")]))])), "all", []);
  }

  static async addonCostByBucket($bid: any, $start: any, $end: any, $branchId: any, $bucket: any): Promise<any> {
let $orders: any; $bid = R.int($bid); if ($branchId != null) $branchId = R.int($branchId); $bucket = R.s($bucket); 
$orders = R.call(R.call(R.call(R.call(R.call(Order.query().where("business_id", $bid), "sold", []), "when", [$start, (($q: any): any => R.call($q, "where", ["ordered_at", ">=", $start]))]), "when", [$end, (($q: any): any => R.call($q, "where", ["ordered_at", "<", $end]))]), "when", [$branchId, (($q: any): any => R.call($q, "where", ["branch_id", $branchId]))]), "select", ["id"]);
return R.call(R.call((await R.call(R.call(R.call(R.call(R.call(OrderItemAddon.query(), "join", ["order_items", "order_items.id", "=", "order_item_addons.order_item_id"]), "whereIn", ["order_items.order_id", $orders]), "selectRaw", [("" + R.s($bucket) + " as bucket, SUM(COALESCE(order_item_addons.cost, 0) * order_item_addons.quantity) as cost")]), "groupBy", ["bucket"]), "get", [])), "mapWithKeys", [(($r: any): any => R.m([R.s(R.prop($r, "bucket")), R.num(R.prop($r, "cost"))]))]), "all", []);
  }

  static async baseCurrency(): Promise<any> {
let $s: any, $c: any, _t1: any, $cur: any, $code: any; 
if (((Demo._baseCur != null) && R.same(Demo._baseBid, (await Demo.bid())))) {
return Demo._baseCur;
}
Demo._baseBid = (await Demo.bid());
$s = (await Demo.businessSettings());
$c = (await R.call(R.call(Currency.query().where("business_id", (await Demo.bid())), "where", ["is_base", true]), "first", []));
if (R.t($c)) {
$cur = R.m(["code", R.prop($c, "code")], ["symbol", (R.t(_t1 = R.prop($c, "symbol")) ? _t1 : R.prop($c, "code"))], ["rate", R.num(R.prop($c, "rate"))], ["is_base", true]);
} else {
$code = F.strtoupper(F.trim(R.s((R.at($s, "currency") ?? ""))));
$code = (R.t(F.preg_match("/^[A-Z]{3}$/", $code)) ? $code : "OMR");
$cur = R.m(["code", $code], ["symbol", (R.at(Demo.SYMBOLS, $code) ?? $code)], ["rate", 1], ["is_base", true]);
}
return (Demo._baseCur = Demo.withFormat($cur, $s));
  }

  static bellDoor($u: any): any {
let $name: any, $feed: any; 
$name = ((((R.t($u) && !R.t(R.prop($u, "business_id"))) && R.t(R.call($u, "isSuperAdmin", [])))) ? "super-admin.notifications.feed" : (((R.t($u) && !R.t(R.prop($u, "business_id"))) && R.t(R.call($u, "isPlatformSales", [])))) ? "super-admin.crm.notifications.feed" : "admin.notifications.feed");
$feed = F.route($name, undefined, false);
return F.substr($feed, 0, R.int(F.strrpos($feed, "/")));
  }

  static async bid(): Promise<any> {
let $u: any; 
$u = R.call(F.auth(), "user", []);
if ((R.t($u) && R.t(R.prop($u, "business_id")))) {
return R.int(R.prop($u, "business_id"));
}
if ((R.t(R.call(F.app(), "runningInConsole", [])) && !R.t(R.call(F.app(), "runningUnitTests", [])))) {
return R.int(((await Business.query().min("id")) ?? 0));
}
return 0;
  }

  static async branchChoices(): Promise<any> {

return R.call(R.call((await R.call(R.call(Branch.query().where("business_id", (await Demo.bid())), "orderBy", ["id"]), "get", [R.l("id", "name", "phone", "address")])), "map", [(($b: any): any => R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["phone", R.prop($b, "phone")], ["address", R.prop($b, "address")]))]), "all", []);
  }

  static bucketSql($column: any, $unit: any): any {
let $driver: any, _t1: any, _t2: any; $column = R.s($column); $unit = R.s($unit); 
$driver = R.call(DB.connection(), "getDriverName", []);
return (_t1 = R.l((($driver === "mariadb") ? "mysql" : $driver), $unit), (R.same(_t1, R.l("pgsql", "hour"))) ? ("" + "to_char(" + R.s($column) + ", 'HH24')") : (R.same(_t1, R.l("pgsql", "day"))) ? ("" + "to_char(" + R.s($column) + ", 'YYYY-MM-DD')") : (R.same(_t1, R.l("pgsql", "month"))) ? ("" + "to_char(" + R.s($column) + ", 'YYYY-MM')") : (R.same(_t1, R.l("mysql", "hour"))) ? ("" + "DATE_FORMAT(" + R.s($column) + ", '%H')") : (R.same(_t1, R.l("mysql", "day"))) ? ("" + "DATE_FORMAT(" + R.s($column) + ", '%Y-%m-%d')") : (R.same(_t1, R.l("mysql", "month"))) ? ("" + "DATE_FORMAT(" + R.s($column) + ", '%Y-%m')") : (_t2 = $unit, (_t2 === "hour") ? ("" + "strftime('%H', " + R.s($column) + ")") : (_t2 === "day") ? ("" + "strftime('%Y-%m-%d', " + R.s($column) + ")") : ("" + "strftime('%Y-%m', " + R.s($column) + ")")));
  }

  static async buildNotificationFeed($dismissed: any = null, $states: any = null): Promise<any> {
let $all: any, $u: any, $sift: any; 
$all = (await Demo.buildNotifications(R.add(Demo.BELL_COUNT_CEILING, 1), false, $dismissed));
$u = R.call(F.auth(), "user", []);
$sift = (await Notifications.sift($all, (async () => (await Demo.buildNotifications(100, true))), $u, R.prop($u, "business_id"), $states));
return R.m(["items", F.array_slice(R.at($sift, "active"), 0, Demo.BELL_ROWS)], ["count", F.count(R.at($sift, "active"))], ["snoozed", R.at($sift, "snoozed")], ["done", R.at($sift, "done")], ["at", Demo.bellDoor($u)]);
  }

  static async buildNotifications($limit: any, $unfiltered: any = false, $dismissed: any = null): Promise<any> {
let $u: any, $items: any, $add: any, $crmInquiries: any, $waiting: any, $ids: any, $read: any, $said: any, $c: any, $signups: any, $b: any, _t1: any, $backup: any, $docs: any, $signed: any, $d: any, $senders: any, $r: any, _t2: any, $l: any, _t3: any, $subs: any, $s: any, $bid: any, $replies: any, $googleSettings: any, $threshold: any, $fresh: any, $review: any, $low: any, $waDelivery: any, $waAlert: any, $waSender: any, $dailyPref: any, $sum: any, $archives: any, $archive: any, $ready: any, $period: any, $weekly: any, $note: any, $p: any, $key: any, $item: any, $dormantPref: any, $days: any, $since: any, $alert: any, $due: any, _t4: any, $stray: any, $needsRefund: any, $refunded: any, $reviews: any, $o: any, $suspected: any, $paidLinks: any, $link: any, _t5: any, $name: any, $amount: any, $toInvoice: any, _t6: any, _t7: any, $case: any, _t8: any, $pending: any, $web: any; $limit = R.int($limit); $unfiltered = R.t($unfiltered); 
$u = R.call(F.auth(), "user", []);
$dismissed = (R.t($unfiltered) ? R.l() : ($dismissed ?? (await Demo.dismissedNotificationKeys())));
$items = R.l();
$add = (async ($key: any, $item: any) => { let $section: any, $action: any; $key = R.s($key); $item = R.cp($item); if (F.in_array($key, $dismissed, true)) {
return null;
}
$section = (R.at($item, "section") ?? null);
R.unset($item, ["section"]);
if ((((!R.t($unfiltered) && ($section != null)) && R.t($u)) && !R.t((await R.call($u, "allows", [$section]))))) {
return null;
}
$action = (R.at($item, "action") ?? null);
R.unset($item, ["action"]);
if ((((!R.t($unfiltered) && ($action != null)) && R.t($u)) && !R.t((await R.call($u, "may", [$action]))))) {
return null;
}
$items = R.put($items, [R.NEXT], R.cp(F.array_merge(R.m(["key", $key]), R.cp($item)))); });
$crmInquiries = (async () => { let $lead: any; L1: for (const [, v1] of R.each((await CrmWebsiteInquiries.unreadLeads($u, $limit)))) {
$lead = v1;
(await $add(((("crm-inquiry-" + R.s(R.prop($lead, "id"))) + "-") + R.s(R.prop($lead, "latest_inquiry_note"))), R.m(["text", F.implode(" · ", F.array_filter(R.l(F.__("طلب تواصل جديد من الموقع: :name", R.m(["name", (await R.call($lead, "displayName", []))])), F.__("المرحلة: :s", R.m(["s", Crm.stageLabel(R.prop($lead, "stage"))])), (R.t((await R.prop($lead, "assignee"))) ? F.__("المسؤول: :n", R.m(["n", R.prop((await R.prop($lead, "assignee")), "name")])) : F.__("بلا مسؤول")), (R.t(R.prop($lead, "next_task_due")) ? F.__("المهمة التالية: :d", R.m(["d", R.call(Carbon.parse(R.prop($lead, "next_task_due")), "format", ["Y-m-d H:i"])])) : null))))], ["time", F.__("غير مقروء")], ["icon", "globe"], ["color", "info"], ["url", F.route("super-admin.crm.leads.show", R.prop($lead, "id"))])));
} });
if ((R.t($u) && R.t(R.call($u, "isPlatformSales", [])))) {
(await $crmInquiries());
return $items;
}
if ((R.t($u) && R.t(R.call($u, "isSuperAdmin", [])))) {
$waiting = (await R.call(R.call(R.call(R.call(R.call(R.call(SupportConversation.query().with("business"), "whereIn", ["status", Support.LIVE]), "where", [(($q: any): any => R.call(R.call($q, "where", ["assigned_to", R.prop($u, "id")]), "orWhereNull", ["assigned_to"]))]), "orderByRaw", ["case when assigned_to is null then 1 else 0 end"]), "orderByDesc", ["last_message_at"]), "limit", [$limit]), "get", []));
$ids = (await R.call($waiting, "pluck", ["id"]));
$read = (await R.call(R.call(SupportRead.query().whereIn("conversation_id", $ids), "where", ["user_id", R.prop($u, "id")]), "pluck", ["last_read_message_id", "conversation_id"]));
$said = (await R.call(R.call(R.call(R.call(SupportMessage.query().whereIn("conversation_id", $ids), "where", ["sender_scope", "business"]), "groupBy", ["conversation_id"]), "selectRaw", ["conversation_id, max(id) as last_id"]), "pluck", ["last_id", "conversation_id"]));
L2: for (const [, v2] of R.each($waiting)) {
$c = v2;
if ((R.int((R.at($said, R.prop($c, "id")) ?? 0)) <= R.int((R.at($read, R.prop($c, "id")) ?? 0)))) {
continue L2;
}
(await $add(((("support-" + R.s(R.prop($c, "id"))) + "-") + R.s(R.prop(R.prop($c, "last_message_at"), "timestamp"))), R.m(["text", F.__("رسالة جديدة من :name", R.m(["name", (R.prop((await R.prop($c, "business")), "name") ?? "—")]))], ["time", R.call(F.optional(R.prop($c, "last_message_at")), "diffForHumans", [])], ["icon", "message-square"], ["color", "info"], ["url", F.route("super-admin.conversations.index", R.m(["conversation", R.prop($c, "id")]))])));
}
$signups = (await R.call(R.call(R.call(R.call(R.call(R.call(Business.query(), "selfSignup", []), "with", ["plan:id,name"]), "where", ["created_at", ">=", R.call(F.now(), "subDays", [SelfSignupsList.BELL_DAYS])]), "orderByDesc", ["id"]), "limit", [$limit]), "get", []));
L3: for (const [, v3] of R.each($signups)) {
$b = v3;
(await $add(("self-signup-business-" + R.s(R.prop($b, "id"))), R.m(["text", F.__("تسجيل جديد من الموقع: :shop — :owner", R.m(["shop", R.prop($b, "name")], ["owner", (R.t(_t1 = R.prop($b, "owner_name")) ? _t1 : "—")]))], ["time", F.implode(" · ", F.array_filter(R.l(R.call(R.prop($b, "created_at"), "diffForHumans", [], true), (R.t((await R.prop($b, "plan"))) ? F.__(R.prop((await R.prop($b, "plan")), "name")) : null), (R.t(R.prop($b, "ends_at")) ? F.__("تجربة حتى :date", R.m(["date", R.call(R.prop($b, "ends_at"), "format", ["d-m-Y"])])) : null))))], ["icon", "user-plus"], ["color", "success"], ["url", F.route("super-admin.businesses.show", R.prop($b, "id"))])));
}
if (R.t(($backup = BackupHealth.problem()))) {
(await $add(("backup-stale-" + R.s(F.preg_replace("/\\D/", "", R.s(R.at($backup, "last_ok"))))), R.m(["text", ((R.at($backup, "reason") === "failed") ? F.__("لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة، وآخر محاولة فشلت (:step).", R.m(["step", R.at($backup, "detail")])) : F.__("لا نسخة احتياطية ناجحة منذ أكثر من 36 ساعة — لم تُسجَّل محاولة جديدة."))], ["time", (R.t(R.at($backup, "last_ok")) ? F.__("آخر نجاح: :t (UTC)", R.m(["t", R.at($backup, "last_ok")])) : F.__("لم يُسجَّل نجاح"))], ["icon", "alert-triangle"], ["color", "danger"], ["url", F.route("super-admin.businesses.index")])));
}
if (R.t(($docs = BackupHealth.documents()))) {
(await $add(("backup-docs-" + R.s(F.preg_replace("/\\D/", "", R.s(R.at($docs, "at"))))), R.m(["text", ((R.at($docs, "state") === "inconsistent") ? F.__("نسخة مستندات المنصّة ناقصة: ملفٌّ تذكره قاعدة البيانات غير موجود أو تغيّر محتواه.") : F.__("نسخة مستندات المنصّة (الفواتير الأصلية والاتفاقيات الموقّعة) لم تكتمل، ونسخة قاعدة البيانات سليمة."))], ["time", (R.t(R.at($docs, "at")) ? F.__("آخر محاولة: :t (UTC)", R.m(["t", R.at($docs, "at")])) : "")], ["icon", "alert-triangle"], ["color", "danger"], ["url", F.route("super-admin.businesses.index")])));
}
$signed = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("status", PlatformDocument.SIGNED), "where", ["signed_at", ">=", R.call(F.now(), "subDays", [7])]), "orderByDesc", ["signed_at"]), "limit", [$limit]), "get", []));
L4: for (const [, v4] of R.each($signed)) {
$d = v4;
(await $add(("document-signed-" + R.s(R.prop($d, "id"))), R.m(["text", F.__("وقّع :client المستند :number", R.m(["client", (R.at(R.prop($d, "client"), "biz") ?? (R.at(R.prop($d, "client"), "name") ?? "—"))], ["number", R.prop($d, "number")]))], ["time", R.call(F.optional(R.prop($d, "signed_at")), "diffForHumans", [])], ["icon", "badge-check"], ["color", "success"], ["url", F.route("super-admin.documents.show", R.prop($d, "id"))])));
}
(await $crmInquiries());
$senders = (await WhatsAppSender.bell($limit, null, R.l("merchant", "abaad")));
L5: for (const [, v5] of R.each(R.at($senders, "broken"))) {
$b = v5;
(await $add(("wa-sender-down-" + R.s(R.prop(R.at($b, "connection"), "id"))), R.m(["text", F.__("رسائل واتساب «:shop» لا تخرج: :why", R.m(["shop", R.prop(R.at($b, "business"), "name")], ["why", R.at(WhatsAppSender.say(R.at(R.at($b, "problem"), "code"), R.at(R.at($b, "problem"), "params")), "text")]))], ["time", (R.at(R.at($b, "problem"), "since") ?? F.__("الآن"))], ["icon", "message-circle"], ["color", "danger"], ["url", F.route("super-admin.businesses.show", R.prop(R.at($b, "business"), "id"))])));
}
L6: for (const [, v6] of R.each(R.at($senders, "waiting"))) {
$r = v6;
(await $add(("wa-sender-wait-" + R.s(R.prop($r, "id"))), R.m(["text", F.__("رقم واتساب «:shop» مربوط ولم يصر رقم إرساله بعد: :why", R.m(["shop", (R.prop((await R.prop($r, "business")), "name") ?? "—")], ["why", R.at(WhatsAppSender.waitingFor($r), "text")]))], ["time", R.call(F.optional(R.prop($r, "created_at")), "diffForHumans", [])], ["icon", "message-circle"], ["color", "warning"], ["url", F.route("super-admin.businesses.show", R.prop($r, "business_id"))])));
}
L7: for (const [, v7] of R.each(R.at($senders, "adopted"))) {
$r = v7;
(await $add(("wa-sender-on-" + R.s(R.prop($r, "id"))), R.m(["text", F.__("رسائل «:shop» تخرج من رقمه :phone — اعتُمد تلقائيًّا", R.m(["shop", (R.prop((await R.prop($r, "business")), "name") ?? "—")], ["phone", (R.t(_t2 = R.prop($r, "phone")) ? _t2 : "—")]))], ["time", R.call(F.optional(R.prop($r, "adopted_at")), "diffForHumans", [])], ["icon", "message-circle"], ["color", "success"], ["url", F.route("super-admin.businesses.show", R.prop($r, "business_id"))])));
}
L8: for (const [, v8] of R.each((await WhatsAppClientLinks.recent($limit)))) {
$l = v8;
(await $add(("wa-client-link-" + R.s(R.prop($l, "id"))), R.m(["text", F.__("ربط «:shop» رقم واتساب :phone من الرابط الذي أُرسل له", R.m(["shop", (R.prop((await R.prop($l, "business")), "name") ?? "—")], ["phone", (R.t(_t3 = R.prop($l, "connected_phone")) ? _t3 : "—")]))], ["time", R.call(F.optional(R.prop($l, "connected_at")), "diffForHumans", [])], ["icon", "message-circle"], ["color", "success"], ["url", F.route("super-admin.businesses.show", R.prop($l, "business_id"))])));
}
$subs = (await R.call(R.call(R.call(R.call(R.call(R.call(Subscription.query().with("business"), "whereNotNull", ["ends_at"]), "whereDate", ["ends_at", ">=", F.now()]), "whereDate", ["ends_at", "<=", R.call(F.now(), "addDays", [30])]), "orderBy", ["ends_at"]), "limit", [$limit]), "get", []));
L9: for (const [, v9] of R.each($subs)) {
$s = v9;
(await $add(("sub-" + R.s(R.prop($s, "id"))), R.m(["text", F.__("اشتراك «:name» ينتهي قريبًا", R.m(["name", (R.prop((await R.prop($s, "business")), "name") ?? "—")]))], ["time", R.call(F.optional(R.prop($s, "ends_at")), "format", ["Y-m-d"])], ["icon", "badge-x"], ["color", "warning"], ["url", F.route("super-admin.subscriptions.index")])));
}
return $items;
}
$bid = (await Demo.bid());
if (R.t($u)) {
$replies = (await R.call(R.call(R.call(Support.visibleTo($u), "orderByDesc", ["last_message_at"]), "limit", [$limit]), "get", []));
L10: for (const [, v10] of R.each($replies)) {
$c = v10;
if (((await Support.unreadFor($c, $u)) === 0)) {
continue L10;
}
(await $add(((("support-reply-" + R.s(R.prop($c, "id"))) + "-") + R.s(R.prop(R.prop($c, "last_message_at"), "timestamp"))), R.m(["text", F.__("لديك رد جديد من دعم أبعاد")], ["time", R.call(F.optional(R.prop($c, "last_message_at")), "diffForHumans", [])], ["icon", "message-square"], ["color", "info"], ["url", F.route("admin.help.show", R.prop($c, "id"))])));
}
}
$googleSettings = (await MarketingSettings.group($bid, "google"));
if ((((R.at($googleSettings, "gbp_alerts_enabled") ?? "1") === "1") && !R.t(R.call(F.session(), "has", ["impersonator_id"])))) {
$threshold = R.int((R.at($googleSettings, "gbp_low_rating") ?? 2));
$fresh = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(GoogleBusinessReview.query(), "live", []), "whereIn", ["branch_id", ((await CostsAndLosses.allowedBranches($bid, R.call(F.auth(), "user", []))) ?? (await R.call(Branch.query().where("business_id", $bid), "pluck", ["id"])))]), "where", ["first_seen_at", ">=", R.call(F.now(), "subDays", [14])]), "with", ["branch:id,name"]), "orderByDesc", ["reviewed_at"]), "limit", [$limit]), "get", []));
L11: for (const [, v11] of R.each($fresh)) {
$review = v11;
$low = ((R.cmp(R.prop($review, "rating"), 0) > 0) && (R.cmp(R.prop($review, "rating"), $threshold) <= 0));
(await $add(("gbp-review-" + R.s(R.prop($review, "id"))), R.m(["text", (R.t($low) ? F.__("تقييم منخفض ⭐:n على :branch", R.m(["n", R.prop($review, "rating")], ["branch", (R.prop((await R.prop($review, "branch")), "name") ?? "—")])) : F.__("تقييم Google جديد ⭐:n على :branch", R.m(["n", R.prop($review, "rating")], ["branch", (R.prop((await R.prop($review, "branch")), "name") ?? "—")])))], ["time", R.call(F.optional(R.prop($review, "reviewed_at")), "diffForHumans", [])], ["section", "integrations"], ["icon", "star"], ["color", (R.t($low) ? "danger" : "info")], ["url", F.route("admin.integrations.googleBusiness")])));
}
}
$waDelivery = (await WhatsAppHealth.delivery($bid));
$waAlert = WhatsAppHealth.alertFor($waDelivery);
$waSender = (await WhatsAppSender.bell($limit, $bid, R.l("merchant")));
L12: for (const [, v12] of R.each(R.at($waSender, "broken"))) {
$b = v12;
(await $add(("wa-sender-down-" + R.s(R.prop(R.at($b, "connection"), "id"))), R.m(["text", F.__("رسائل واتساب متجرك لا تخرج: :why", R.m(["why", R.at(WhatsAppSender.say(R.at(R.at($b, "problem"), "code"), R.at(R.at($b, "problem"), "params")), "text")]))], ["time", (R.at(R.at($b, "problem"), "since") ?? F.__("الآن"))], ["section", "integrations"], ["icon", "message-circle"], ["color", "danger"], ["url", WhatsAppBusinessApp.urlFor(R.at($b, "connection"))])));
}
L13: for (const [, v13] of R.each(R.at($waSender, "waiting"))) {
$r = v13;
(await $add(("wa-sender-wait-" + R.s(R.prop($r, "id"))), R.m(["text", F.__("رقمك مربوط ولم يصر رقم إرسال متجرك بعد: :why", R.m(["why", R.at(WhatsAppSender.waitingFor($r), "text")]))], ["time", R.call(F.optional(R.prop($r, "created_at")), "format", ["Y-m-d H:i"])], ["section", "integrations"], ["icon", "message-circle"], ["color", "warning"], ["url", WhatsAppBusinessApp.urlFor((await R.prop($r, "connection")))])));
}
if ((R.same(R.at($waSender, "broken"), R.l()) && (($waAlert != null) || R.same(R.at($waDelivery, "state"), WhatsAppHealth.PARTIAL)))) {
(await $add("wa-delivery", R.m(["text", ((($waAlert == null)) ? F.__("لم تصل :n رسالة واتساب إلى :c عميل — واتساب يعمل، فتحقّق من أرقامهم", R.m(["n", R.at($waDelivery, "failed")], ["c", R.at($waDelivery, "customers")])) : (R.t(R.at($waAlert, "ours"))) ? F.__("لم تصل :n رسالة واتساب إلى زبائنك — العطب عندنا ونعالجه", R.m(["n", R.at($waAlert, "count")])) : F.__("لم تصل :n رسالة واتساب إلى زبائنك — راجع أرقامهم", R.m(["n", R.at($waAlert, "count")])))], ["time", F.__("آخر يوم")], ["section", "marketing"], ["icon", "message-circle"], ["color", (($waAlert == null) ? "warning" : "danger")], ["url", F.route("admin.marketing.whatsapp.log", R.m(["filter", "failed"]))])));
}
$dailyPref = (await R.call(R.call(Setting.query().where("business_id", $bid), "where", ["key", "notify_daily_summary"]), "value", ["value"]));
if ((($dailyPref !== "0") && ((R.t($unfiltered) || !R.t($u)) || R.t(Permissions.seesDashboardMoney($u))))) {
$sum = (await Demo.dailySummaryFor($bid));
if (((R.cmp(R.at($sum, "orders"), 0) > 0) || (R.cmp(R.at($sum, "sales"), 0) > 0))) {
(await $add(("daily-" + R.s(R.at($sum, "date"))), R.m(["text", F.__("ملخّص اليوم: :sales · :orders طلب · صافي :net", R.m(["sales", (await Demo.money(R.at($sum, "sales")))], ["orders", R.at($sum, "orders")], ["net", (await Demo.money(R.at($sum, "net")))]))], ["time", F.__("ملخّص اليوم")], ["section", "dashboard"], ["icon", "bar-chart-3"], ["color", "success"], ["url", F.route("admin.dashboard")])));
}
}
if ((R.t($unfiltered) || (R.t($u) && R.t((await R.call($u, "may", [Permissions.BUSINESS_EXPORT])))))) {
$archives = (await R.call(R.call(R.call(R.call(BusinessArchive.query().where("business_id", $bid), "whereIn", ["status", R.l(BusinessArchive.READY, BusinessArchive.FAILED)]), "orderByDesc", ["completed_at"]), "limit", [4]), "get", []));
L14: for (const [, v14] of R.each($archives)) {
$archive = v14;
$ready = R.same(R.prop($archive, "status"), BusinessArchive.READY);
if ((R.t($ready) && !R.t(R.call($archive, "downloadable", [])))) {
continue L14;
}
$period = (await R.call($archive, "periodLabel", []));
$weekly = R.call($archive, "isWeekly", []);
(await $add(((("archive-" + R.s(R.prop($archive, "id"))) + "-") + R.s(R.prop($archive, "status"))), R.m(["text", (((R.t($ready) && R.t($weekly))) ? F.__("تم تجهيز الأرشيف الأسبوعي :period — يمكنك تحميله الآن.", R.m(["period", $period])) : (R.t($ready)) ? F.__("تم تجهيز الأرشيف الشهري :period — يمكنك تحميله الآن.", R.m(["period", $period])) : (R.t($weekly)) ? F.__("تعذّر تجهيز الأرشيف الأسبوعي :period.", R.m(["period", $period])) : F.__("تعذّر تجهيز الأرشيف الشهري :period.", R.m(["period", $period])))], ["time", (R.call(F.optional(R.prop($archive, "completed_at")), "diffForHumans", []) ?? "—")], ["section", "settings"], ["icon", (R.t($ready) ? "archive" : "triangle-alert")], ["color", (R.t($ready) ? "success" : "warning")], ["url", F.route("admin.settings.index", R.m(["section", "backup"], ["archive", R.prop($archive, "id")]))])));
if ((R.t($ready) && R.t((await R.call($archive, "changedSinceBuilt", []))))) {
(await $add(("archive-changed-" + R.s(R.prop($archive, "id"))), R.m(["text", (R.t($weekly) ? F.__("الأرشيف الأسبوعي :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.", R.m(["period", $period])) : F.__("الأرشيف الشهري :period تغيّر بعد تجهيزه — سُجّلت قيود بتاريخ داخله بعد بنائه، فالملف لا يحملها.", R.m(["period", $period])))], ["time", (R.call(F.optional(R.prop($archive, "completed_at")), "diffForHumans", []) ?? "—")], ["section", "settings"], ["icon", "triangle-alert"], ["color", "warning"], ["url", F.route("admin.settings.index", R.m(["section", "backup"], ["archive", R.prop($archive, "id")]))])));
}
}
}
if ((R.t($unfiltered) || ((R.t($u) && R.t((await R.call($u, "may", [Permissions.RECEIPT_APPROVE])))) && R.t((await R.call($u, "may", [Permissions.RECEIPT_VIEW])))))) {
$waiting = (await R.call(R.call(R.call(R.call(R.call(GoodsReceiptNote.query().where("business_id", $bid), "where", ["status", GoodsReceipts.PENDING]), "with", ["supplier"]), "orderBy", ["id"]), "limit", [$limit]), "get", []));
L15: for (const [, v15] of R.each($waiting)) {
$note = v15;
(await $add(("grn-" + R.s(R.prop($note, "id"))), R.m(["text", F.__("استلام شحنة بانتظار الاعتماد: :n — :s", R.m(["n", R.prop($note, "number")], ["s", (R.prop((await R.prop($note, "supplier")), "name") ?? F.__("بلا مورّد"))]))], ["time", R.call(F.optional(R.prop($note, "received_at")), "format", ["Y-m-d"])], ["section", "inventory"], ["icon", "package-plus"], ["color", "warning"], ["url", F.route("admin.inventory.receipts", R.m(["status", GoodsReceipts.PENDING]))])));
}
}
(await Demo.monthStartReminders($bid, $u, $unfiltered, $add));
$low = (await R.call(R.call(R.call(R.call(Product.query().where("business_id", $bid), "needsStockAlert", []), "orderBy", ["quantity"]), "limit", [$limit]), "get", []));
L16: for (const [, v16] of R.each($low)) {
$p = v16;
(await $add(("low-" + R.s(R.prop($p, "id"))), R.m(["text", ((R.cmp(R.prop($p, "quantity"), 0) <= 0) ? F.__("نفد المخزون: :name (:qty متبقٍ)", R.m(["name", R.prop($p, "name")], ["qty", R.prop($p, "quantity")])) : F.__("مخزون منخفض: :name (:qty متبقٍ)", R.m(["name", R.prop($p, "name")], ["qty", R.prop($p, "quantity")])))], ["time", F.__("تنبيه مخزون")], ["section", "inventory"], ["icon", "alert-triangle"], ["color", ((R.cmp(R.prop($p, "quantity"), 0) <= 0) ? "danger" : "warning")], ["url", F.route("admin.inventory.index")])));
}
if ((R.t(F.config("pos.till_health_bell")) && (R.t($unfiltered) || (R.t($u) && R.t((await R.call($u, "allows", ["settings"]))))))) {
L17: for (const [k17, v17] of R.each((await TillHealth.bellItems(R.int($bid))))) {
$key = k17;
$item = R.cp(v17);
(await $add($key, R.add($item, R.m(["section", "settings"]))));
}
}
if ((R.t($unfiltered) || (R.t($u) && R.t((await BoutiqueAccess.issue($u)))))) {
L18: for (const [k18, v18] of R.each((await BoutiqueReminders.bellItems(R.int($bid))))) {
$key = k18;
$item = R.cp(v18);
(await $add($key, R.add($item, R.m(["section", "products"]))));
}
}
if (((R.t($u) && R.t((await R.prop($u, "business")))) && R.t((await PlanFeatures.allows((await R.prop($u, "business")), "enterprise_alerts"))))) {
L19: for (const [k19, v19] of R.each((await BranchAlerts.for($u, $limit)))) {
$key = k19;
$item = R.cp(v19);
(await $add($key, R.cp($item)));
}
}
$dormantPref = (await R.call(R.call(Setting.query().where("business_id", $bid), "where", ["key", "notify_dormant_customers"]), "value", ["value"]));
if (($dormantPref !== "0")) {
$days = (await AlertMetrics.dormantDays($bid));
L20: for (const [, v20] of R.each(R.call((await AlertMetrics.dormantCustomers($bid, $days)), "take", [$limit]))) {
$c = v20;
$since = Carbon.parse(R.prop($c, "last_at"));
(await $add(("dormant-" + R.s(R.prop($c, "id"))), R.m(["text", F.__("عميل راكد: :name — آخر شراء قبل :days يومًا", R.m(["name", R.prop($c, "name")], ["days", R.int(R.call($since, "diffInDays", [F.now()]))]))], ["time", R.call($since, "format", ["Y-m-d"])], ["section", "customers"], ["icon", "user-x"], ["color", "warning"], ["url", F.route("admin.customers.show", R.prop($c, "id"))])));
}
}
L21: for (const [, v21] of R.each((await R.call(R.call(CustomAlert.query().where("business_id", $bid), "where", ["active", true]), "get", [])))) {
$alert = v21;
$due = ((R.prop($alert, "type") === "reminder") ? ((R.prop($alert, "due_at") != null) && R.t(R.call(R.prop($alert, "due_at"), "lte", [F.now()]))) : (await AlertMetrics.triggered($alert, $bid)));
if (!R.t($due)) {
continue L21;
}
(await $add(("custom-" + R.s(R.prop($alert, "id"))), R.m(["text", (await R.prop($alert, "message"))], ["resolve", ((R.prop($alert, "type") === "reminder") ? Notifications.MANUAL : Notifications.AUTO)], ["time", ((R.prop($alert, "type") === "reminder") ? R.call(F.optional(R.prop($alert, "due_at")), "format", ["Y-m-d"]) : F.__("تنبيه مخصّص"))], ["section", R.prop($alert, "section")], ["icon", ((R.prop($alert, "type") === "reminder") ? "bell-ring" : "target")], ["color", (R.t(_t4 = R.prop($alert, "color")) ? _t4 : "warning")], ["url", R.call($alert, "url", [])])));
}
$stray = (await R.call(R.call(R.call(R.call(R.call(R.call(StorePaymentIntent.query().where("business_id", $bid), "where", ["status", StorePaymentIntent.PAID]), "whereNull", ["order_id"]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["refund_status"]), "orWhere", ["refund_status", "!=", StorePaymentIntent.REFUND_SENT]))]), "orderByDesc", ["id"]), "limit", [$limit]), "get", []));
L22: for (const [, v22] of R.each($stray)) {
$s = v22;
$needsRefund = (R.same(R.prop($s, "refund_status"), StorePaymentIntent.REFUND_PENDING) || R.same(R.prop($s, "refund_status"), StorePaymentIntent.REFUND_FAILED));
if (R.t($needsRefund)) {
(await $add(("refund-due-" + R.s(R.prop($s, "id"))), R.m(["text", F.__("دفعةٌ تحتاج ردًّا للزبون — :amount · لم يُنشأ لها طلب", R.m(["amount", R.prop($s, "amount")]))], ["hint", F.__("رُدَّها من لوحة Paymob، فالمبلغ الذي وافق عليه الزبون لم يصر طلبًا.")], ["time", R.call(F.optional(R.prop($s, "paid_at")), "format", ["Y-m-d H:i"])], ["section", "orders"], ["icon", "credit-card"], ["color", "danger"], ["url", F.route("admin.orders.index")])));
continue L22;
}
(await $add(("stray-payment-" + R.s(R.prop($s, "id"))), R.m(["text", F.__("دفعةٌ وصلت ولم يُنشأ لها طلب — :amount", R.m(["amount", R.prop($s, "amount")]))], ["time", R.call(F.optional(R.prop($s, "paid_at")), "format", ["Y-m-d H:i"])], ["section", "orders"], ["icon", "credit-card"], ["color", "danger"], ["url", F.route("admin.orders.index")])));
}
$refunded = (await R.call(R.call(R.call(R.call(R.call(R.call(StorePaymentIntent.query().where("business_id", $bid), "whereNotNull", ["order_id"]), "where", ["refund_status", StorePaymentIntent.REFUND_SENT]), "with", ["order"]), "orderByDesc", ["id"]), "limit", [$limit]), "get", []));
L23: for (const [, v23] of R.each($refunded)) {
$r = v23;
if ((((await R.prop($r, "order")) == null) || R.same(R.prop((await R.prop($r, "order")), "status"), OrderStatus.CANCELLED))) {
continue L23;
}
(await $add(("refunded-order-" + R.s(R.prop($r, "id"))), R.m(["text", F.__("استُرجعت دفعةُ الطلب :number — والطلبُ ما زال قائمًا", R.m(["number", R.prop((await R.prop($r, "order")), "number")]))], ["hint", F.__("ألغِ الطلب إن لم يُسلَّم — فيعود المخزون وفرصة الكوبون معًا.")], ["time", R.call(F.optional(R.prop($r, "refunded_at")), "format", ["Y-m-d H:i"])], ["section", "orders"], ["icon", "credit-card"], ["color", "warning"], ["url", F.route("admin.orders.index")])));
}
$reviews = (await R.call(R.call(R.call(R.call(R.call(Order.query().where("business_id", $bid), "whereNotNull", ["loyalty_review"]), "where", ["status", "!=", OrderStatus.CANCELLED]), "orderByDesc", ["id"]), "limit", [$limit]), "get", [R.l("id", "number", "loyalty_review", "ordered_at", "created_at")]));
L24: for (const [, v24] of R.each($reviews)) {
$o = v24;
$r = R.arr(R.prop($o, "loyalty_review"));
$suspected = ((R.at($r, "context") ?? null) === "suspected");
(await $add(("loyalty-review-" + R.s(R.prop($o, "id"))), R.m(["text", (R.t($suspected) ? F.__("بيعة :number وصلت بعد انقطاع وأرقامُ خصمها لا تتّبع أيَّ قواعد — لا تُعتمد قبل التحقّق", R.m(["number", R.prop($o, "number")])) : F.__("بيعة :number وصلت بعد انقطاع وفيها مخالفةٌ ماليّة تحتاج مراجعة", R.m(["number", R.prop($o, "number")])))], ["hint", (await Demo.offlineReviewHint($r))], ["time", R.call(F.optional((R.prop($o, "ordered_at") ?? R.prop($o, "created_at"))), "format", ["Y-m-d H:i"])], ["section", "orders"], ["icon", "star"], ["color", (R.t($suspected) ? "danger" : "warning")], ["url", F.route("admin.orders.show", R.prop($o, "number"))])));
}
$paidLinks = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(CustomerPaymentLink.query().where("business_id", $bid), "where", ["status", CustomerPaymentLink.PAID]), "where", ["is_live", true]), "where", ["paid_at", ">=", R.call(F.now(), "subDays", [Demo.PAID_LINK_DAYS])]), "with", [R.l("customer:id,name,name_en", "invoice:id,number")]), "orderByDesc", ["paid_at"]), "limit", [$limit]), "get", []));
L25: for (const [, v25] of R.each($paidLinks)) {
$link = v25;
$name = (R.t(_t5 = R.prop((await R.prop($link, "customer")), "name")) ? _t5 : "—");
$amount = (await Demo.money(R.num(R.prop($link, "amount"))));
$toInvoice = (((await R.prop($link, "invoice")) != null) && (R.t($unfiltered) || (R.t($u) && R.t((await R.call($u, "allows", ["orders"]))))));
(await $add(("link-paid-" + R.s(R.prop($link, "id"))), R.m(["text", (((await R.prop($link, "invoice")) != null) ? F.__("وصلت دفعة :amount من :name عبر رابط الدفع — فاتورة :invoice", R.m(["amount", $amount], ["name", $name], ["invoice", R.prop((await R.prop($link, "invoice")), "number")])) : F.__("وصلت دفعة :amount من :name عبر رابط الدفع", R.m(["amount", $amount], ["name", $name])))], ["time", R.call(F.optional(R.prop($link, "paid_at")), "format", ["Y-m-d H:i"])], ["section", "finance"], ["icon", "credit-card"], ["color", "success"], ["url", (R.t($toInvoice) ? F.route("admin.customerInvoices.show", R.prop($link, "customer_invoice_id")) : F.route("admin.finance.paymentLinks"))])));
}
L26: for (const [, v26] of R.each(R.at($waSender, "adopted"))) {
$r = v26;
(await $add(("wa-sender-on-" + R.s(R.prop($r, "id"))), R.m(["text", F.__("رسائل متجرك تخرج الآن من رقمك :phone", R.m(["phone", (R.t(_t6 = R.prop($r, "phone")) ? _t6 : "—")]))], ["time", R.call(F.optional(R.prop($r, "adopted_at")), "format", ["Y-m-d H:i"])], ["section", "integrations"], ["icon", "message-circle"], ["color", "success"], ["url", WhatsAppBusinessApp.urlFor((await R.prop($r, "connection")))])));
}
L27: for (const [, v27] of R.each((await WhatsAppClientLinks.recent($limit, $bid)))) {
$l = v27;
(await $add(("wa-client-link-" + R.s(R.prop($l, "id"))), R.m(["text", F.__("رُبط رقم واتساب :phone بمتجرك من رابطٍ أرسله فريق أبعاد — إن لم يكن منك فافصله وراسلنا", R.m(["phone", (R.t(_t7 = R.prop($l, "connected_phone")) ? _t7 : "—")]))], ["time", R.call(F.optional(R.prop($l, "connected_at")), "format", ["Y-m-d H:i"])], ["section", "integrations"], ["icon", "message-circle"], ["color", "info"], ["url", WhatsAppBusinessApp.urlFor((await R.prop($l, "connection")))])));
}
L28: for (const [, v28] of R.each((await PaymobRefunds.linkCases($bid, $limit)))) {
$case = v28;
$name = (R.t(_t8 = R.at($case, "customer")) ? _t8 : "—");
$toInvoice = ((R.at($case, "invoice_id") != null) && (R.t($unfiltered) || (R.t($u) && R.t((await R.call($u, "allows", ["orders"]))))));
$refunded = R.at($case, "refunded");
(await $add(((("link-refund-" + R.s(R.at($case, "id"))) + "-") + R.s(R.int(F.round((R.num(($refunded ?? 0)) * 1000))))), R.m(["text", ((($refunded == null)) ? F.__("أبلغت Paymob باسترجاعٍ من دفعة :name عبر رابط الدفع — المبلغ يُراجَع في Paymob", R.m(["name", $name])) : ((R.cmp($refunded, R.at($case, "amount")) >= 0)) ? F.__("أبلغت Paymob بردّ :amount كاملًا من دفعة :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى", R.m(["amount", (await Demo.money($refunded))], ["name", $name], ["payment", R.at($case, "payment")])) : F.__("أبلغت Paymob بردّ :amount من :total دفعها :name عبر رابط الدفع — التحصيل :payment قائمٌ حتى يُسوّى", R.m(["amount", (await Demo.money($refunded))], ["total", (await Demo.money(R.at($case, "amount")))], ["name", $name], ["payment", R.at($case, "payment")])))], ["hint", ((($refunded == null)) ? F.__("لا يُعكس شيءٌ تلقائيًّا. راجع المبلغ في لوحة Paymob قبل التسوية.") : ((R.cmp($refunded, R.at($case, "amount")) >= 0)) ? F.__("لا يُعكس شيءٌ تلقائيًّا. الردُّ الكامل يُسوّى بإلغاء التحصيل من المالية.") : F.__("ردٌّ جزئيّ — لا تُلغِ التحصيل كلَّه."))], ["section", "finance"], ["icon", "credit-card"], ["color", "warning"], ["url", (R.t($toInvoice) ? F.route("admin.customerInvoices.show", R.at($case, "invoice_id")) : F.route("admin.finance.paymentLinks"))])));
}
$pending = (await R.call(R.call(R.call(R.call(R.call(Order.query().where("business_id", $bid), "sold", []), "whereIn", ["status", R.l("جديد", "قيد التجهيز")]), "orderByDesc", ["id"]), "limit", [$limit]), "get", []));
L29: for (const [, v29] of R.each($pending)) {
$o = v29;
$web = R.same(R.prop($o, "channel"), SalesChannel.WEBSITE);
(await $add(("order-" + R.s(R.prop($o, "number"))), R.m(["text", (R.t($web) ? F.__("طلبٌ جديد من الموقع الإلكتروني: :number", R.m(["number", R.prop($o, "number")])) : F.__("طلب :number بانتظار التجهيز", R.m(["number", R.prop($o, "number")])))], ["time", R.call(F.optional(R.prop($o, "ordered_at")), "format", ["Y-m-d H:i"])], ["section", "orders"], ["action", (R.t($web) ? Permissions.ORDER_WEBSITE_NOTIFY : null)], ["icon", (R.t($web) ? "globe" : "receipt")], ["color", (R.t($web) ? "success" : "info")], ["url", F.route("admin.orders.show", R.prop($o, "number"))])));
}
return $items;
  }

  static async business($id: any): Promise<any> {
let $business: any; 
$business = (F.is_numeric($id) ? (await R.call(Business.query().with("plan"), "find", [R.int($id)])) : null);
return (R.t($business) ? (await Demo.businessRow($business)) : R.l());
  }

  static async businessBranches($businessId: any): Promise<any> {
let $staff: any; $businessId = R.int($businessId); 
$staff = (await R.call(R.call(R.call(R.call(R.call(User.query().where("business_id", $businessId), "where", ["role", "!=", "super_admin"]), "whereNotNull", ["branch"]), "selectRaw", ["branch, COUNT(*) as c"]), "groupBy", ["branch"]), "pluck", ["c", "branch"]));
return R.call(R.call((await R.call(R.call(Branch.query().where("business_id", $businessId), "orderBy", ["id"]), "get", [])), "map", [(($b: any): any => R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["phone", R.prop($b, "phone")], ["address", R.prop($b, "address")], ["employees", R.int((R.at($staff, R.prop($b, "name")) ?? 0))]))]), "all", []);
  }

  static async businessCounts($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.m(["employees", (await R.call(R.call(User.query().where("business_id", $businessId), "where", ["role", "!=", "super_admin"]), "count", []))], ["products", (await R.call(Product.query().where("business_id", $businessId), "count", []))], ["orders", (await R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "count", []))]);
  }

  static async businessName(): Promise<any> {
let $bid: any; 
$bid = (await Demo.bid());
return ((await R.call(Business.query().where("id", $bid), "value", ["name"])) ?? F.__("متجري"));
  }

  static async businessOrders($businessId: any, $limit: any = 8): Promise<any> {
$businessId = R.int($businessId); $limit = R.int($limit); 
return R.call(R.call((await R.call(R.call(R.call(R.call(R.call(Order.query().where("business_id", $businessId), "sold", []), "withCount", ["items"]), "orderByDesc", ["ordered_at"]), "limit", [$limit]), "get", [])), "map", [(($o: any): any => R.m(["id", R.prop($o, "number")], ["customer", Demo.customerLabel(R.prop($o, "customer_name"))], ["items_count", R.int(R.prop($o, "items_count"))], ["total", R.num(R.prop($o, "total"))], ["payment", R.prop($o, "payment_method")], ["status", R.prop($o, "status")], ["date", (R.call(F.optional(R.prop($o, "ordered_at")), "format", ["Y-m-d H:i"]) ?? "—")]))]), "all", []);
  }

  static async businessOverview($businessId: any): Promise<any> {
let $q: any, $count: any, $sales: any; $businessId = R.int($businessId); 
$q = R.call(Order.query().where("business_id", $businessId), "sold", []);
$count = (await R.call(R.clone($q), "count", []));
$sales = R.num((await R.call(R.clone($q), "sum", ["total"])));
return R.m(["sales", $sales], ["orders", $count], ["average", ((R.cmp($count, 0) > 0) ? F.round(R.div(R.num($sales), R.num($count)), 3) : 0)]);
  }

  static async businessRow($b: any): Promise<any> {

return R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["name_en", R.prop($b, "name_en")], ["type", R.prop($b, "type")], ["owner", R.prop($b, "owner_name")], ["phone", R.prop($b, "phone")], ["email", R.prop($b, "email")], ["plan", (R.prop((await R.prop($b, "plan")), "name") ?? "—")], ["status", R.prop($b, "status")], ["registered", (R.call(F.optional(R.prop($b, "starts_at")), "format", ["Y-m-d"]) ?? "—")], ["branches", R.prop($b, "branches_count")], ["logo", R.prop($b, "logo")], ["city", R.prop($b, "city")], ["country", R.prop($b, "country")]);
  }

  static async businessSettings(): Promise<any> {

return R.call((await R.call(Setting.query().where("business_id", (await Demo.bid())), "pluck", ["value", "key"])), "all", []);
  }

  static async businesses(): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(R.call(Business.query(), "real", []), "with", ["plan"]), "orderByDesc", ["id"]), "get", [])), "map", [(async ($b: any) => (await Demo.businessRow($b)))])), "all", []);
  }

  static async businessesGrowthSeries(): Promise<any> {

return (await Demo.yearSeries(R.call(Business.query(), "real", []), "starts_at", "COUNT(*)", R.call(R.call(F.now(), "startOfYear", []), "toDateString", []), R.call(R.call(F.now(), "endOfYear", []), "toDateString", []), false));
  }

  static async cogsByBucket($bid: any, $start: any, $end: any = null, $branchId: any = null, $channel: any = null, $unit: any = null): Promise<any> {
let $costs: any, $cogs: any, $bucket: any, $key: any, $cost: any, $entryBucket: any; $bid = R.int($bid); if ($branchId != null) $branchId = R.int($branchId); if ($channel != null) $channel = R.s($channel); if ($unit != null) $unit = R.s($unit); 
$costs = (await R.call(R.call(DB.table("products"), "where", ["business_id", $bid]), "pluck", ["cost", "id"]));
$cogs = R.l();
$bucket = (($unit == null) ? "'all'" : (("(select " + R.s(Demo.bucketSql("ordered_at", $unit))) + " from orders where orders.id = order_items.order_id)"));
(await R.call((await R.call(R.call(R.call(OrderItem.query().whereHas("order", (($q: any): any => { R.call(R.call(R.call(R.call(R.call($q, "where", ["business_id", $bid]), "sold", []), "when", [$start, (($x: any): any => R.call($x, "where", ["ordered_at", ">=", $start]))]), "when", [$end, (($x: any): any => R.call($x, "where", ["ordered_at", "<", $end]))]), "when", [$branchId, (($x: any): any => R.call($x, "where", ["branch_id", $branchId]))]);
SalesChannel.scope($q, $channel); })), "selectRaw", [(("" + R.s($bucket) + " as bucket, product_id, SUM(quantity) as qty, SUM(cost * quantity) as cost_snapshot, ") + R.s(Demo.COSTED_QTY))]), "groupBy", ["bucket", "product_id"]), "get", [])), "each", [(($r: any): any => { let $key: any; $key = R.s(R.prop($r, "bucket"));
$cogs = R.put($cogs, [$key], R.cp(R.add(R.add((R.at($cogs, $key) ?? 0), R.num(R.prop($r, "cost_snapshot"))), (R.num((R.at($costs, R.prop($r, "product_id")) ?? 0)) * (R.int(R.prop($r, "qty")) - R.int(R.prop($r, "costed_qty"))))))); })]));
if ((($channel == null) || ($channel === ""))) {
L30: for (const [k30, v30] of R.each((await Demo.addonCostByBucket($bid, $start, $end, $branchId, $bucket)))) {
$key = k30;
$cost = v30;
$cogs = R.put($cogs, [$key], R.cp(R.add((R.at($cogs, $key) ?? 0), $cost)));
}
$entryBucket = (($unit == null) ? "'all'" : Demo.bucketSql("journal_entries.entry_date", $unit));
(await R.call((await R.call(R.call(R.call(Ledger.consignedCostLines($bid, $start, $end, $branchId), "selectRaw", [("" + R.s($entryBucket) + " as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")]), "groupBy", ["bucket"]), "get", [])), "each", [(($r: any): any => { $cogs = R.put($cogs, [R.s(R.prop($r, "bucket"))], R.cp(R.add((R.at($cogs, R.s(R.prop($r, "bucket"))) ?? 0), R.num(R.prop($r, "cost"))))); })]));
(await R.call((await R.call(R.call(R.call(BoutiqueInvoicePieces.cost($bid, $start, $end, $branchId), "selectRaw", [("" + R.s($entryBucket) + " as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")]), "groupBy", ["bucket"]), "get", [])), "each", [(($r: any): any => { $cogs = R.put($cogs, [R.s(R.prop($r, "bucket"))], R.cp(R.add((R.at($cogs, R.s(R.prop($r, "bucket"))) ?? 0), R.num(R.prop($r, "cost"))))); })]));
(await R.call((await R.call(R.call(R.call(InvoiceStock.cost($bid, $start, $end, $branchId), "selectRaw", [("" + R.s($entryBucket) + " as bucket, SUM(journal_lines.debit - journal_lines.credit) as cost")]), "groupBy", ["bucket"]), "get", [])), "each", [(($r: any): any => { $cogs = R.put($cogs, [R.s(R.prop($r, "bucket"))], R.cp(R.add((R.at($cogs, R.s(R.prop($r, "bucket"))) ?? 0), R.num(R.prop($r, "cost"))))); })]));
}
return $cogs;
  }

  static async cogsFor($bid: any, $start: any, $end: any = null, $branchId: any = null, $channel: any = null): Promise<any> {
$bid = R.int($bid); if ($branchId != null) $branchId = R.int($branchId); if ($channel != null) $channel = R.s($channel); 
return F.array_sum((await Demo.cogsByBucket($bid, $start, $end, $branchId, $channel)));
  }

  static async currencies(): Promise<any> {

return R.call(R.call((await R.call(R.call(R.call(Currency.query().where("business_id", (await Demo.bid())), "orderByDesc", ["is_base"]), "orderBy", ["code"]), "get", [])), "map", [(($c: any): any => R.m(["id", R.prop($c, "id")], ["code", R.prop($c, "code")], ["name", R.prop($c, "name")], ["symbol", R.prop($c, "symbol")], ["rate", R.num(R.prop($c, "rate"))], ["is_base", R.t(R.prop($c, "is_base"))], ["active", R.t(R.prop($c, "active"))]))]), "all", []);
  }

  static async currencyFor($businessId: any): Promise<any> {
let $settings: any, $row: any, _t1: any, $cur: any, $code: any; $businessId = R.int($businessId); 
$settings = R.call((await R.call(Setting.query().where("business_id", $businessId), "pluck", ["value", "key"])), "all", []);
$row = (await R.call(R.call(Currency.query().where("business_id", $businessId), "where", ["is_base", true]), "first", []));
if (R.t($row)) {
$cur = R.m(["code", R.prop($row, "code")], ["symbol", (R.t(_t1 = R.prop($row, "symbol")) ? _t1 : R.prop($row, "code"))], ["rate", R.num(R.prop($row, "rate"))], ["is_base", true]);
} else {
$code = F.strtoupper(F.trim(R.s((R.at($settings, "currency") ?? ""))));
$code = (R.t(F.preg_match("/^[A-Z]{3}$/", $code)) ? $code : "OMR");
$cur = R.m(["code", $code], ["symbol", (R.at(Demo.SYMBOLS, $code) ?? $code)], ["rate", 1], ["is_base", true]);
}
return Demo.withFormat($cur, $settings);
  }

  static async currentBranchId(): Promise<any> {
let $id: any; 
$id = R.int(((await R.call(R.prop(F.request(), "attributes"), "get", [Demo.TILL_BRANCH])) ?? F.session("current_branch")));
if ((R.cmp($id, 0) <= 0)) {
return null;
}
return (R.t((await R.call(R.call(Branch.query().whereKey($id), "where", ["business_id", (await Demo.bid())]), "exists", []))) ? $id : null);
  }

  static async currentBranchName(): Promise<any> {
let $id: any; 
$id = (await Demo.currentBranchId());
if (!R.t($id)) {
return F.__("كل الفروع");
}
return ((await R.call(R.call(Branch.query().where("id", $id), "where", ["business_id", (await Demo.bid())]), "value", ["name"])) ?? F.__("كل الفروع"));
  }

  static customerLabel($name: any): any {
let $label: any; if ($name != null) $name = R.s($name); 
$label = R.s($name);
return ((($label === "") || ($label === "عميل نقدي")) ? F.__("عميل نقدي") : $label);
  }

  static async dailySummaryFor($bid: any, $date: any = null): Promise<any> {
let $start: any, $end: any, $orders: any, $ordersSales: any, $count: any, $avg: any, $sales: any, $newCustomers: any, $expenses: any, $revenue: any, $cogs: any, $top: any, $prevSales: any; $bid = R.int($bid); 
$date = (R.t($date) ? R.call($date, "copy", []) : F.now());
$start = R.call(R.call($date, "copy", []), "startOfDay", []);
$end = R.call(R.call($date, "copy", []), "endOfDay", []);
$orders = ((): any => R.call(R.call(Order.query().where("business_id", $bid), "sold", []), "whereBetween", ["ordered_at", R.l($start, $end)]));
$ordersSales = R.num((await R.call($orders(), "sum", ["total"])));
$count = (await R.call($orders(), "count", []));
$avg = (R.t($count) ? R.div(R.num($ordersSales), R.num($count)) : 0);
$sales = R.add($ordersSales, (await StandaloneInvoiceSales.total($bid, $start, R.call(R.call($start, "copy", []), "addDay", []))));
$newCustomers = (await R.call(R.call(Customer.query().where("business_id", $bid), "whereBetween", ["created_at", R.l($start, $end)]), "count", []));
$expenses = (await Ledger.operatingExpenses($bid, $start, R.call(R.call($start, "copy", []), "addDay", [])));
$revenue = (await Ledger.netRevenue($bid, $start, R.call(R.call($start, "copy", []), "addDay", [])));
$cogs = (await Demo.cogsFor($bid, $start, R.call(R.call($start, "copy", []), "addDay", [])));
$top = (await R.call(R.call(R.call(R.call(OrderItem.query().whereHas("order", (($w: any): any => R.call(R.call(R.call($w, "where", ["business_id", $bid]), "sold", []), "whereBetween", ["ordered_at", R.l($start, $end)]))), "selectRaw", ["name, SUM(quantity) as q"]), "groupBy", ["name"]), "orderByDesc", ["q"]), "first", []));
$prevSales = R.add(R.num((await R.call(R.call(R.call(Order.query().where("business_id", $bid), "sold", []), "whereBetween", ["ordered_at", R.l(R.call(R.call($start, "copy", []), "subDay", []), R.call(R.call($end, "copy", []), "subDay", []))]), "sum", ["total"]))), (await StandaloneInvoiceSales.total($bid, R.call(R.call($start, "copy", []), "subDay", []), $start)));
return R.m(["date", R.call($start, "format", ["Y-m-d"])], ["sales", F.round($sales, 3)], ["orders", $count], ["avg", F.round($avg, 3)], ["new_customers", $newCustomers], ["expenses", F.round($expenses, 3)], ["net", F.round(((R.num($revenue) - R.num($cogs)) - R.num($expenses)), 3)], ["top_product", R.prop($top, "name")], ["top_qty", R.int((R.prop($top, "q") ?? 0))], ["trend", Demo.trend($sales, $prevSales)]);
  }

  static async dismissedNotificationKeys(): Promise<any> {
let $u: any; 
$u = R.call(F.auth(), "user", []);
if (!R.t($u)) {
return R.l();
}
return R.call((await R.call(R.call(DismissedNotification.query().where("user_id", R.prop($u, "id")), "where", ["created_at", ">=", R.call(F.now(), "subDays", [Demo.DISMISSAL_DAYS])]), "pluck", ["notif_key"])), "all", []);
  }

  static async displayCurrency(): Promise<any> {
let $code: any, $c: any, _t1: any; 
if (((Demo._displayCur != null) && R.same(Demo._displayBid, (await Demo.bid())))) {
return Demo._displayCur;
}
Demo._displayBid = (await Demo.bid());
$code = F.session("display_currency");
if (R.t($code)) {
$c = (await R.call(R.call(R.call(Currency.query().where("business_id", (await Demo.bid())), "where", ["code", $code]), "where", ["active", true]), "first", []));
if (R.t($c)) {
return (Demo._displayCur = Demo.withFormat(R.m(["code", R.prop($c, "code")], ["symbol", (R.t(_t1 = R.prop($c, "symbol")) ? _t1 : R.prop($c, "code"))], ["rate", R.num(R.prop($c, "rate"))], ["is_base", R.t(R.prop($c, "is_base"))]), (await Demo.businessSettings())));
}
}
return (Demo._displayCur = (await Demo.baseCurrency()));
  }

  static formatMoney($value: any, $cur: any): any {
$value = R.num($value); 
return Money.format($value, $cur);
  }

  static image($seed: any, $w: any = 400, $h: any = 400): any {
$seed = R.s($seed); $w = R.int($w); $h = R.int($h); 
return ("" + "https://picsum.photos/seed/" + R.s($seed) + "/" + R.s($w) + "/" + R.s($h));
  }

  static ln($ar: any, $en: any): any {
if ($ar != null) $ar = R.s($ar); if ($en != null) $en = R.s($en); 
return (((R.call(F.app(), "getLocale", []) === "en") && F.filled($en)) ? $en : R.s($ar));
  }

  static async money($value: any): Promise<any> {
let $cur: any; 
$cur = (await Demo.displayCurrency());
return Demo.formatMoney((R.num($value) * R.num(R.at($cur, "rate"))), $cur);
  }

  static monthLabel($m: any): any {

return ((R.call(F.app(), "getLocale", []) === "ar") ? R.at(Demo.AR_MONTHS, R.prop($m, "month")) : R.call($m, "translatedFormat", ["F"]));
  }

  static async monthStartReminders($bid: any, $u: any, $unfiltered: any, $add: any): Promise<any> {
let $from: any, $to: any, $label: any, $run: any, $usedBefore: any, $approved: any, $salaried: any, $joined: any, $e: any, $left: any, $due: any; $bid = R.int($bid); $unfiltered = R.t($unfiltered); 
$from = R.call(R.call(F.now(), "subMonthNoOverflow", []), "startOfMonth", []);
$to = R.call(R.call($from, "copy", []), "endOfMonth", []);
$label = R.call($from, "format", ["Y-m"]);
if ((R.t($unfiltered) || (R.t($u) && R.t((await R.call($u, "may", [Permissions.PAYROLL_APPROVE])))))) {
$run = (await R.call(R.call(PayrollRun.query().where("business_id", $bid), "whereBetween", ["period", R.l($from, $to)]), "first", []));
$usedBefore = (await R.call(R.call(PayrollRun.query().where("business_id", $bid), "where", ["period", "<", $from]), "exists", []));
$approved = (R.t($run) && (R.prop($run, "status") !== "مسودة"));
if ((!R.t($approved) && (R.t($run) || R.t($usedBefore)))) {
(await R.fn($add)(((("month-payroll-" + R.s($label)) + "-") + R.s((R.t($run) ? "draft" : "none"))), R.m(["text", (R.t($run) ? F.__("مسيرة رواتب :m لم تُعتمد بعد — ربح الشهر لا يحمل رواتبه حتى تُعتمد.", R.m(["m", $label])) : F.__("لم تُفتح مسيرة رواتب :m بعد — ربح الشهر لا يحمل رواتبه حتى تُفتح وتُعتمد.", R.m(["m", $label])))], ["time", F.__("أول الشهر")], ["section", "employees"], ["icon", "wallet"], ["color", "warning"], ["url", F.route("admin.payroll.index")])));
}
if ((!R.t($approved) && (R.t($run) || R.t($usedBefore)))) {
$salaried = (($q: any): any => R.call(R.call($q, "where", ["basic_salary", ">", 0]), "orWhere", ["allowances", ">", 0]));
$joined = (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(User.query().where("business_id", $bid), "where", ["status", "نشط"]), "where", [$salaried]), "where", ["created_at", ">", R.call(R.call($from, "copy", []), "endOfDay", [])]), "where", ["created_at", "<=", $to]), "orderBy", ["id"]), "limit", [5]), "get", []));
L31: for (const [, v31] of R.each($joined)) {
$e = v31;
(await R.fn($add)(((("month-joined-" + R.s($label)) + "-") + R.s(R.prop($e, "id"))), R.m(["text", F.__("انضمّ :n في :d — مسيرة :m تحسب له راتب شهر كامل، فراجع سطره قبل الاعتماد.", R.m(["n", R.prop($e, "name")], ["d", R.call(R.prop($e, "created_at"), "format", ["Y-m-d"])], ["m", $label]))], ["time", F.__("أول الشهر")], ["section", "employees"], ["icon", "user-plus"], ["color", "info"], ["url", F.route("admin.payroll.index")])));
}
$left = (await R.call(R.call(R.call(R.call(R.call(R.call(User.query().where("business_id", $bid), "where", ["status", "!=", "نشط"]), "where", [$salaried]), "whereBetween", ["updated_at", R.l($from, $to)]), "orderBy", ["id"]), "limit", [5]), "get", []));
L32: for (const [, v32] of R.each($left)) {
$e = v32;
(await R.fn($add)(((("month-left-" + R.s($label)) + "-") + R.s(R.prop($e, "id"))), R.m(["text", F.__("عُطّل حساب :n خلال :m — المسيرة لا تُدرج من عُطّل، فإن كان له مستحقّ عن أيّام عمله فراجعه قبل الاعتماد.", R.m(["n", R.prop($e, "name")], ["m", $label]))], ["time", F.__("أول الشهر")], ["section", "employees"], ["icon", "user-minus"], ["color", "info"], ["url", F.route("admin.payroll.index")])));
}
}
}
$due = F.round(R.num((await R.call((await R.call(R.call(FixedAsset.query().where("business_id", $bid), "where", ["status", "نشط"]), "get", [])), "sum", [(($a: any): any => R.call($a, "dueThrough", [$to]))]))), 3);
if ((R.cmp($due, 0) > 0)) {
(await R.fn($add)(("month-depreciation-" + R.s($label)), R.m(["text", F.__("إهلاك مستحقّ حتى نهاية :m لم يُرحَّل بعد (:a) — ربح الشهر لا يحمله حتى يُرحَّل.", R.m(["m", $label], ["a", (await Demo.money($due))]))], ["time", F.__("أول الشهر")], ["section", "finance"], ["icon", "building-2"], ["color", "warning"], ["url", F.route("admin.finance.assets")])));
}
  }

  static async notificationFeed(): Promise<any> {
let $u: any, $bid: any, $dismissed: any, $states: any, $key: any, $kept: any, $feed: any; 
$u = R.call(F.auth(), "user", []);
$bid = R.int((R.prop($u, "business_id") ?? 0));
if (((!R.t($u) || ($bid === 0)) || R.t(LiveStamp.pending($bid)))) {
return (await Demo.buildNotificationFeed());
}
$dismissed = (await Demo.dismissedNotificationKeys());
$states = (await Notifications.openStates($u, $bid));
try {
$key = ("bell-feed:" + R.s(F.sha1(F.json_encode(R.l(R.prop($u, "id"), $bid, R.int((await Demo.currentBranchId())), R.call(F.app(), "getLocale", []), R.call(F.session(), "has", ["impersonator_id"]), R.t(F.config("pos.till_health_bell")), (await LiveStamp.current($bid)), $dismissed, R.call(R.call(R.call($states, "map", [(($state: any): any => R.call($state, "getAttributes", []))]), "values", []), "all", []))))));
$kept = (await Cache.get($key));
} catch (err: any) {
R.fatal(err);
{
return (await Demo.buildNotificationFeed($dismissed, $states));
}
}
if (F.is_array($kept)) {
return $kept;
}
$feed = (await Demo.buildNotificationFeed($dismissed, $states));
if (!R.t(LiveStamp.pending($bid))) {
try {
(await Cache.put($key, $feed, Demo.BELL_SECONDS));
} catch (err: any) {
R.fatal(err);
{

}
}
}
return $feed;
  }

  static async offlineReviewHint($r: any): Promise<any> {
let $money: any, $lines: any, $reason: any, _t1: any, _t2: any; 
$money = (async ($v: any) => (await Demo.money(R.num($v))));
$lines = R.l();
L33: for (const [, v33] of R.each(R.arr((R.at($r, "reasons") ?? R.l("not_covered"))))) {
$reason = v33;
$lines = R.put($lines, [R.NEXT], R.cp((_t1 = $reason, (_t1 === "program_off") ? F.__("برنامج النقاط أو الاستبدال مُطفأ حين وصلت فلم تُصرف نقطة.") : (_t1 === "balance_short") ? F.__("طُلبت :requested نقطة ولم يكفِ رصيد العميل حين وصلت فصُرفت :spent.", R.m(["requested", R.int((R.at($r, "requested_points") ?? 0))], ["spent", R.int((R.at($r, "spent_points") ?? 0))])) : (_t1 === "over_cap") ? F.__("خصم النقاط :discount فوق سقف الاستبدال اليوم :cap.", R.m(["discount", (await $money((R.at($r, "discount") ?? 0)))], ["cap", (await $money((R.at($r, "cap") ?? 0)))])) : (_t1 === "amount_mismatch") ? F.__("قُبض عند الصندوق :collected وكُتبت الفاتورة بـ:recorded.", R.m(["collected", (await $money((R.at($r, "collected") ?? 0)))], ["recorded", (await $money((R.at($r, "recorded") ?? 0)))])) : F.__("خصمٌ بقيمة :gap لم تغطّه نقاط العميل بقواعد اليوم.", R.m(["gap", (await $money((R.at($r, "gap") ?? 0)))])))));
}
$lines = R.put($lines, [R.NEXT], R.cp((_t2 = (R.at($r, "context") ?? null), (_t2 === "rules_changed") ? F.__("السبب: الشاشة حسبت بقواعد استبدالٍ تغيّرت قبل أن تصل البيعة.") : (_t2 === "suspected") ? F.__("أرقام الشاشة لا تتّبع حتى القواعد التي قالت إنّها حسبت بها — تحقّق من البيعة مع الكاشير قبل اعتمادها.") : (_t2 === "unverified") ? F.__("لم تُرسل الشاشة قواعدها (أو تغيّرت الأسعار معها) فلا يُعرف سبب الفرق.") : "")));
$lines = R.put($lines, [R.NEXT], R.cp(F.__("لم يُغيَّر المبلغ المقبوض ولم يُسجَّل دينٌ على العميل.")));
return F.implode(" ", F.array_filter(R.cp($lines)));
  }

  static async planDistribution(): Promise<any> {
let $rows: any; 
$rows = (await R.call((await R.call((await R.call(R.call(R.call(Business.query(), "real", []), "with", ["plan"]), "get", [])), "groupBy", [(async ($b: any) => (R.prop((await R.prop($b, "plan")), "name") ?? F.__("بدون باقة")))])), "map", [(async ($it: any) => (await R.call($it, "count", [])))]));
return R.m(["labels", R.call(R.call($rows, "keys", []), "all", [])], ["series", R.call(R.call($rows, "values", []), "all", [])]);
  }

  static async revenueSeries(): Promise<any> {

return (await Demo.yearSeries(Invoice.query().where("status", Billing.PAID), "issued_at", "SUM(amount)", R.call(R.call(F.now(), "startOfYear", []), "toDateString", []), R.call(R.call(F.now(), "endOfYear", []), "toDateString", [])));
  }

  static async subscriptionStats(): Promise<any> {
let $subscribed: any, $trialing: any, $expired: any, $monthly: any; 
$subscribed = (await R.call(R.call(Business.query(), "subscribed", []), "count", []));
$trialing = (await R.call(R.call(Business.query(), "trialing", []), "count", []));
$expired = (R.num((await R.call(R.call(Business.query(), "real", []), "count", []))) - R.num((await R.call(R.call(Business.query(), "live", []), "count", []))));
$monthly = R.num((await R.call(R.call(Subscription.query().whereIn("business_id", R.call(R.call(Business.query(), "subscribed", []), "select", ["id"])), "whereIn", ["id", R.call(R.call(R.call(Subscription.query(), "granted", []), "selectRaw", ["MAX(id)"]), "groupBy", ["business_id"])]), "sum", ["amount"])));
return R.m(["active", $subscribed], ["trialing", $trialing], ["expired", $expired], ["monthly_revenue", $monthly], ["yearly_revenue", (R.num($monthly) * 12)]);
  }

  static async subscriptions(): Promise<any> {

return R.call((await R.call((await R.call(R.call(Subscription.query().with("business", "plan"), "orderByDesc", ["id"]), "get", [])), "map", [(async ($s: any) => R.m(["id", R.prop($s, "id")], ["business_id", R.prop($s, "business_id")], ["plan_id", R.prop($s, "plan_id")], ["sector_id", R.prop((await R.prop($s, "business")), "sector_id")], ["business", (R.prop((await R.prop($s, "business")), "name") ?? "—")], ["plan", (R.prop((await R.prop($s, "plan")), "name") ?? "—")], ["start", (R.call(F.optional(R.prop($s, "starts_at")), "format", ["Y-m-d"]) ?? "—")], ["end", (R.call(F.optional(R.prop($s, "ends_at")), "format", ["Y-m-d"]) ?? "—")], ["amount", R.num(R.prop($s, "amount"))], ["payment", R.prop($s, "payment_status")], ["status", R.prop($s, "status")], ["grantable", (R.t((await R.prop($s, "business"))) ? AdminGrants.asked((await R.prop($s, "business"))) : false)]))])), "all", []);
  }

  static async superStats(): Promise<any> {
let $mStart: any, $lmStart: any, $yStart: any, $lyStart: any, $total: any, $active: any, $realUsers: any, $users: any, $subscribed: any, $trialing: any, $bizNew: any, $bizNewLast: any, $activeNew: any, $activeNewLast: any, $usersNew: any, $usersNewLast: any, $subsNew: any, $subsNewLast: any, $mrrAt: any, $mrr: any, $mrrLast: any, $churned: any, $activeAtStart: any, $churnRate: any, $trialingAt: any, $trialingLast: any, $paid: any, $monthly: any, $monthlyLast: any, $yearly: any, $yearlyLast: any; 
$mStart = R.call(F.now(), "startOfMonth", []);
$lmStart = R.call(R.call(F.now(), "subMonthNoOverflow", []), "startOfMonth", []);
$yStart = R.call(F.now(), "startOfYear", []);
$lyStart = R.call(R.call(F.now(), "subYear", []), "startOfYear", []);
$total = (await R.call(R.call(Business.query(), "real", []), "count", []));
$active = (await R.call(R.call(R.call(Business.query(), "real", []), "where", ["status", "نشط"]), "count", []));
$realUsers = ((): any => User.query().whereDoesntHave("business", (($w: any): any => R.call($w, "where", ["is_demo", true]))));
$users = (await R.call($realUsers(), "count", []));
$subscribed = (await R.call(R.call(Business.query(), "subscribed", []), "count", []));
$trialing = (await R.call(R.call(Business.query(), "trialing", []), "count", []));
$bizNew = (await R.call(R.call(R.call(Business.query(), "real", []), "where", ["starts_at", ">=", $mStart]), "count", []));
$bizNewLast = (await R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["starts_at", ">=", $lmStart]), "where", ["starts_at", "<", $mStart]), "count", []));
$activeNew = (await R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["status", "نشط"]), "where", ["starts_at", ">=", $mStart]), "count", []));
$activeNewLast = (await R.call(R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["status", "نشط"]), "where", ["starts_at", ">=", $lmStart]), "where", ["starts_at", "<", $mStart]), "count", []));
$usersNew = (await R.call(R.call($realUsers(), "where", ["created_at", ">=", $mStart]), "count", []));
$usersNewLast = (await R.call(R.call(R.call($realUsers(), "where", ["created_at", ">=", $lmStart]), "where", ["created_at", "<", $mStart]), "count", []));
$subsNew = (await R.call(R.call(R.call(Business.query(), "subscribed", []), "where", ["starts_at", ">=", $mStart]), "count", []));
$subsNewLast = (await R.call(R.call(R.call(R.call(Business.query(), "subscribed", []), "where", ["starts_at", ">=", $lmStart]), "where", ["starts_at", "<", $mStart]), "count", []));
$mrrAt = (async ($moment: any) => { return R.num((await R.call((await R.call(R.call(R.call(Subscription.query().where("status", "نشط"), "where", ["starts_at", "<=", $moment]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["ends_at"]), "orWhere", ["ends_at", ">=", $moment]))]), "get", [])), "sum", [(($sub: any): any => { let $months: any; $months = ((R.t(R.prop($sub, "starts_at")) && R.t(R.prop($sub, "ends_at"))) ? F.max(1, F.round(R.div(R.num(R.call(R.prop($sub, "starts_at"), "diffInDays", [R.prop($sub, "ends_at")])), 30))) : 1);
return R.div(R.num(R.prop($sub, "amount")), R.num($months)); })]))); });
$mrr = (await $mrrAt(F.now()));
$mrrLast = (await $mrrAt($lmStart));
$churned = (await R.call(R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["starts_at", "<", $mStart]), "where", [(($q: any): any => R.call(R.call($q, "whereIn", ["status", R.l("معطل", "معطّل")]), "orWhere", ["ends_at", "<", F.now()]))]), "where", ["updated_at", ">=", $mStart]), "count", []));
$activeAtStart = F.max(1, (await R.call(R.call(R.call(Business.query(), "real", []), "where", ["starts_at", "<", $mStart]), "count", [])));
$churnRate = F.round((R.div(R.num($churned), R.num($activeAtStart)) * 100));
$trialingAt = (async ($moment: any) => (await R.call(R.call(R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["starts_at", "<=", $moment]), "where", [(($q: any): any => R.call(R.call($q, "whereNull", ["ends_at"]), "orWhere", ["ends_at", ">=", $moment]))]), "whereNotIn", ["status", R.l("معطل", "معطّل")]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["invoices"]), "whereColumn", ["invoices.business_id", "businesses.id"]), "where", ["invoices.status", "مدفوعة"]), "where", ["invoices.issued_at", "<=", $moment]))]), "count", [])));
$trialingLast = (await $trialingAt($mStart));
$paid = ((): any => Invoice.query().where("status", "مدفوعة"));
$monthly = R.num((await R.call(R.call($paid(), "where", ["issued_at", ">=", $mStart]), "sum", ["amount"])));
$monthlyLast = R.num((await R.call(R.call(R.call($paid(), "where", ["issued_at", ">=", $lmStart]), "where", ["issued_at", "<", $mStart]), "sum", ["amount"])));
$yearly = R.num((await R.call(R.call($paid(), "where", ["issued_at", ">=", $yStart]), "sum", ["amount"])));
$yearlyLast = R.num((await R.call(R.call($paid(), "whereBetween", ["issued_at", R.l($lyStart, $yStart)]), "sum", ["amount"])));
return R.l(F.array_merge(R.m(["label", F.__("إجمالي الشركات")], ["value", R.s($total)], ["icon", "building-2"], ["color", "primary"]), Demo.trend($bizNew, $bizNewLast)), F.array_merge(R.m(["label", F.__("الشركات النشطة")], ["value", R.s($active)], ["icon", "circle-check"], ["color", "success"]), Demo.trend($activeNew, $activeNewLast)), F.array_merge(R.m(["label", F.__("الإيراد الشهري المتكرّر")], ["value", (await Demo.money($mrr))], ["icon", "repeat"], ["color", "primary"]), Demo.trend($mrr, $mrrLast)), R.m(["label", F.__("الفاقد هذا الشهر")], ["value", R.s($churned)], ["icon", "user-minus"], ["trend", ((R.s(((R.cmp($churned, 0) > 0) ? "−" : "")) + R.s($churnRate)) + "%")], ["up", ($churned === 0)], ["color", ((R.cmp($churned, 0) > 0) ? "danger" : "success")]), F.array_merge(R.m(["label", F.__("المشتركون")], ["value", R.s($subscribed)], ["icon", "badge-check"], ["color", "success"]), Demo.trend($subsNew, $subsNewLast)), F.array_merge(R.m(["label", F.__("في التجربة")], ["value", R.s($trialing)], ["icon", "hourglass"], ["color", ((R.cmp($trialing, 0) > 0) ? "warning" : "secondary")]), Demo.trend($trialing, $trialingLast)), F.array_merge(R.m(["label", F.__("المستخدمون")], ["value", R.s($users)], ["icon", "users"], ["color", "info"]), Demo.trend($usersNew, $usersNewLast)), F.array_merge(R.m(["label", F.__("الإيرادات الشهرية")], ["value", (await Demo.money($monthly))], ["icon", "wallet"], ["color", "warning"]), Demo.trend($monthly, $monthlyLast)), F.array_merge(R.m(["label", F.__("الإيرادات السنوية")], ["value", (await Demo.money($yearly))], ["icon", "trending-up"], ["color", "primary"]), Demo.trend($yearly, $yearlyLast)));
  }

  static trend($curr: any, $prev: any): any {
let $pct: any, $up: any; $curr = R.num($curr); $prev = R.num($prev); 
if ((R.cmp($prev, 0) <= 0)) {
return R.m(["trend", ((R.cmp($curr, $prev) > 0) ? "+100%" : ((R.cmp($curr, $prev) < 0) ? "−100%" : "0%"))], ["up", (R.cmp($curr, $prev) >= 0)]);
}
$pct = (R.div((R.num($curr) - R.num($prev)), R.num($prev)) * 100);
$up = (R.cmp($pct, 0) >= 0);
return R.m(["trend", ((R.s((R.t($up) ? "+" : "−")) + R.s(F.round(F.abs($pct)))) + "%")], ["up", $up]);
  }

  static async websiteUrl(): Promise<any> {
let $business: any, $site: any, $raw: any; 
$business = (await Business.query().find((await Demo.bid())));
if (((R.t($business) && R.t((await Storefront.published($business)))) && R.t((await PlanFeatures.allows($business, "website"))))) {
return (await Storefront.canonical(R.prop($business, "site_slug"), R.int(R.prop($business, "id"))));
}
$site = (await MarketingSettings.group((await Demo.bid()), "website"));
if (((R.at($site, "site_on") ?? "1") !== "1")) {
return null;
}
$raw = F.trim(R.s((R.at($site, "site_domain") ?? "")));
if (($raw === "")) {
return null;
}
if (!R.t(F.preg_match("#^https?://#i", $raw))) {
if (F.str_contains($raw, ":")) {
return null;
}
$raw = ("https://" + R.s($raw));
}
return (R.t(F.filter_var($raw, 273)) ? $raw : null);
  }

  static withFormat($cur: any, $settings: any): any {
let $fallback: any, $set: any; 
$fallback = (F.in_array(R.at($cur, "code"), R.l("OMR", "KWD", "BHD"), true) ? 3 : 2);
$set = (R.at($settings, "decimals") ?? null);
return R.add($cur, R.m(["decimals", ((($set == null) || ($set === "")) ? $fallback : F.max(0, F.min(4, R.int($set))))], ["before", ((R.at($settings, "symbol_pos") ?? "after") === "before")]));
  }

  static yearMonths(): any {
let $start: any; 
$start = R.call(F.now(), "startOfYear", []);
return F.array_map((($m: any): any => { $m = R.int($m); return R.call(R.call($start, "copy", []), "setMonth", [$m]) }), F.range(1, 12));
  }

  static async yearSeries($query: any, $column: any, $aggregate: any, $from: any, $to: any, $money: any = true): Promise<any> {
let _t1: any, $bucket: any, $values: any, $current: any, $labels: any, $data: any, $m: any, $v: any; $column = R.s($column); $aggregate = R.s($aggregate); $money = R.t($money); 
$bucket = (_t1 = R.call(DB.connection(), "getDriverName", []), (_t1 === "pgsql") ? ("" + "to_char(" + R.s($column) + ", 'YYYY-MM')") : (_t1 === "mysql" || _t1 === "mariadb") ? ("" + "DATE_FORMAT(" + R.s($column) + ", '%Y-%m')") : ("" + "strftime('%Y-%m', " + R.s($column) + ")"));
$values = (await R.call(R.call(R.call(R.call($query, "whereBetween", [$column, R.l($from, $to)]), "selectRaw", [("" + R.s($bucket) + " as bucket, " + R.s($aggregate) + " as v")]), "groupBy", ["bucket"]), "pluck", ["v", "bucket"]));
$current = R.call(F.now(), "startOfMonth", []);
$labels = R.l();
$data = R.l();
L34: for (const [, v34] of R.each(Demo.yearMonths())) {
$m = v34;
$labels = R.put($labels, [R.NEXT], R.cp(Demo.monthLabel($m)));
$v = (R.at($values, R.call($m, "format", ["Y-m"])) ?? 0);
$data = R.put($data, [R.NEXT], R.cp((R.t(R.call($m, "gt", [$current])) ? null : (R.t($money) ? F.round(R.num($v), 3) : R.int($v)))));
}
return R.m(["labels", R.cp($labels)], ["data", R.cp($data)]);
  }
}
R.register(Demo)
