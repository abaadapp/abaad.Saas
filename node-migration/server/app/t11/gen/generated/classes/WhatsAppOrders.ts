// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOrderSession } from './WhatsAppOrderSession.js'
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { WhatsAppChat } from './WhatsAppChat.js'
import { WhatsAppOrderReplies } from './WhatsAppOrderReplies.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { Setting } from './Setting.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { WhatsAppOrderTexts } from './WhatsAppOrderTexts.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { PaymentLinks } from './PaymentLinks.js'
import { Business } from './Business.js'
import { WhatsAppOrderCheckout } from './WhatsAppOrderCheckout.js'
import { Customer } from './Customer.js'
import { FlowerOrder } from './FlowerOrder.js'
import { Storefront } from './Storefront.js'
import { Money } from './Money.js'
import { WhatsAppEvent } from './WhatsAppEvent.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { WhatsAppOrderFlow } from './WhatsAppOrderFlow.js'
import { ShopClock } from './ShopClock.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppMessage } from './WhatsAppMessage.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { IssueWhatsAppOrderPayment } from './IssueWhatsAppOrderPayment.js'
import { WhatsAppTemplates } from './WhatsAppTemplates.js'
import { Contention } from './Contention.js'
import { SendWhatsAppMessage } from './SendWhatsAppMessage.js'
import { R, F, ValidationException, DB, Carbon } from '../../runtime/index.js'

export class WhatsAppOrders {
  static fqcn = "App\\Support\\WhatsAppOrders"
  static get SEND_LINK(): any { return R.once(this, 'SEND_LINK', () => "link") }
  static get SEND_PAID(): any { return R.once(this, 'SEND_PAID', () => "paid") }
  static get REASON_STAFF(): any { return R.once(this, 'REASON_STAFF', () => "staff") }
  static get REASON_INVOICE_FAILED(): any { return R.once(this, 'REASON_INVOICE_FAILED', () => "invoice_failed") }
  static get REASON_LINK_FAILED(): any { return R.once(this, 'REASON_LINK_FAILED', () => "link_failed") }
  static get SETTING(): any { return R.once(this, 'SETTING', () => "whatsapp_orders_enabled") }
  static get SKIP_REASON(): any { return R.once(this, 'SKIP_REASON', () => "guided_order") }
  static get RETRYABLE(): any { return R.once(this, 'RETRYABLE', () => R.l(WhatsAppOrders.REASON_INVOICE_FAILED, WhatsAppOrders.REASON_LINK_FAILED)) }
  static get SENDING_STALE_MINUTES(): any { return R.once(this, 'SENDING_STALE_MINUTES', () => 5) }
  static get SENDING(): any { return R.once(this, 'SENDING', () => "sending") }
  static get START_ID(): any { return R.once(this, 'START_ID', () => "wo:start") }
  static get STAFF_ID(): any { return R.once(this, 'STAFF_ID', () => "wo:staff") }
  static get REASON_ASKED(): any { return R.once(this, 'REASON_ASKED', () => "asked") }
  static get EXPIRE_HOURS(): any { return R.once(this, 'EXPIRE_HOURS', () => 24) }
  static get START_WORDS(): any { return R.once(this, 'START_WORDS', () => R.l("طلب", "اطلب", "طلب جديد", "ابي اطلب", "ابغي اطلب", "اريد اطلب", "اريد الطلب", "ودي اطلب", "المنيو", "منيو", "القائمه", "order", "new order", "i want to order", "menu")) }
  static get REASON_EMPTY_CATALOG(): any { return R.once(this, 'REASON_EMPTY_CATALOG', () => "empty_catalog") }
  static get REASON_CANCEL_AFTER_LINK(): any { return R.once(this, 'REASON_CANCEL_AFTER_LINK', () => "cancel_after_link") }
  static get REASON_LINK_CLOSED(): any { return R.once(this, 'REASON_LINK_CLOSED', () => "link_closed") }
  static get REASON_SPECIAL(): any { return R.once(this, 'REASON_SPECIAL', () => "special_request") }
  static get REASON_NO_BRANCH(): any { return R.once(this, 'REASON_NO_BRANCH', () => "no_branch") }
  static get REASON_NO_DATES(): any { return R.once(this, 'REASON_NO_DATES', () => "no_dates") }

  static async active($business: any): Promise<any> {

return (((($business != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($business, "id"))))) && R.t((await WhatsAppOrders.enabled(R.int(R.prop($business, "id")))))) && !F.in_array(false, (await WhatsAppOrders.readiness($business)), true));
  }

  static allowed($businessId: any): any {
$businessId = R.int($businessId); 
return F.in_array($businessId, F.array_map("intval", R.arr(F.config("whatsapp.guided_orders_businesses", R.l()))), true);
  }

  static async cannotResendLink($session: any): Promise<any> {
let $retry: any, $link: any, $status: any, $since: any; 
$retry = (R.same(R.prop($session, "state"), WhatsAppOrderSession.NEEDS_HUMAN) && F.in_array(R.prop($session, "handoff_reason"), WhatsAppOrders.RETRYABLE, true));
if ((!R.same(R.prop($session, "state"), WhatsAppOrderSession.AWAITING_PAYMENT) && !R.t($retry))) {
return F.__("لا رابط دفع يُعاد لهذا الطلب.");
}
$link = ((R.prop($session, "payment_link_id") != null) ? (await R.call(CustomerPaymentLink.query().where("business_id", R.prop($session, "business_id")), "find", [R.prop($session, "payment_link_id")])) : null);
if ((($link != null) && !R.t((await R.call($link, "open", []))))) {
return F.__("رابط الدفع انتهى أو أُغلق — أنشئ رابطًا من صفحة الفاتورة.");
}
if (R.t($retry)) {
return null;
}
$status = (await WhatsAppOrders.sendStatus($session, WhatsAppOrders.SEND_LINK));
if (($status == null)) {
$since = (R.prop($session, "confirmed_at") ?? R.prop($session, "updated_at"));
return ((($since != null) && R.t(R.call($since, "lt", [R.call(F.now(), "subMinutes", [WhatsAppOrders.SENDING_STALE_MINUTES])]))) ? null : F.__("الرابط يُجهَّز الآن — انتظر قليلًا."));
}
return (R.t(WhatsAppOrders.undelivered($status)) ? null : F.__("رسالة الرابط وصلت العميل أو في طريقها — لا حاجة لإعادتها."));
  }

  static async claimSend($locked: any, $key: any): Promise<any> {
let $context: any, $entry: any, $attempt: any; $key = R.s($key); 
$context = R.cp(R.arr((R.prop($locked, "context") ?? R.l())));
$entry = (R.at(R.at($context, "sends"), $key) ?? null);
if ((F.is_array($entry) && !R.t(WhatsAppOrders.undelivered((await WhatsAppOrders.sendStatus($locked, $key)))))) {
return null;
}
$attempt = (R.int((F.is_array($entry) ? (R.at($entry, "n") ?? 0) : 0)) + 1);
$context = R.put($context, ["sends", $key], R.m(["state", WhatsAppOrders.SENDING], ["via", null], ["id", null], ["n", $attempt], ["at", R.call(F.now(), "toIso8601String", [])]));
R.setProp($locked, "context", R.cp($context));
return $attempt;
  }

  static async close($chat: any, $user: any): Promise<any> {
void $user; 
(await DB.transaction((async () => { let $session: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$session = (await R.call(WhatsAppOrderSession.query().where("open_key", R.prop($chat, "id")), "first", []));
if (($session == null)) {
R.raise(ValidationException.withMessages(R.m(["order", F.__("لا طلب آليًّا مفتوحًا في هذه المحادثة.")])));
}
(await R.call(R.call($session, "forceFill", [R.m(["state", WhatsAppOrderSession.CANCELLED], ["step", null], ["open_key", null], ["closed_at", F.now()], ["error", (R.prop($session, "error") ?? "closed_by_staff")])]), "save", [])); })));
  }

  static async deliver($chat: any, $line: any, $messages: any, $lang: any, $sessionId: any = null): Promise<any> {
let $message: any, $record: any; $lang = R.s($lang); if ($sessionId != null) $sessionId = R.int($sessionId); 
L1: for (const [, v1] of R.each($messages)) {
$message = v1;
$record = (await WhatsAppOrderReplies.send($chat, $line, $message, $lang));
if ((($sessionId != null) && (R.at($message, "track") != null))) {
(await WhatsAppOrders.recordSend($sessionId, R.s(R.at($message, "track")), "chat", R.int(R.prop($record, "id")), R.same(R.prop($record, "status"), WhatsAppStatus.FAILED)));
}
}
  }

  static digits($text: any): any {
$text = R.s($text); 
$text = F.strtr(F.trim($text), R.m(["٠", "0"], ["١", "1"], ["٢", "2"], ["٣", "3"], ["٤", "4"], ["٥", "5"], ["٦", "6"], ["٧", "7"], ["٨", "8"], ["٩", "9"], ["۰", "0"], ["۱", "1"], ["۲", "2"], ["۳", "3"], ["۴", "4"], ["۵", "5"], ["۶", "6"], ["۷", "7"], ["۸", "8"], ["۹", "9"]));
return F.trim((F.preg_replace("/[^0-9+]/", "", $text) ?? ""));
  }

  static async enabled($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", WhatsAppOrders.SETTING]), "value", ["value"])) === "1");
  }

  static expired($session: any): any {

return ((F.in_array(R.prop($session, "state"), R.l(WhatsAppOrderSession.COLLECTING, WhatsAppOrderSession.CONFIRMING, WhatsAppOrderSession.NEEDS_HUMAN), true) && (R.prop($session, "last_activity_at") != null)) && R.t(R.call(R.prop($session, "last_activity_at"), "lt", [R.call(F.now(), "subHours", [WhatsAppOrders.EXPIRE_HOURS])])));
  }

  static async fail($session: any, $reason: any, $say: any, $e: any, $quiet: any = false): Promise<any> {
let $chat: any, _t1: any, $line: any, $why: any; $reason = R.s($reason); $say = R.s($say); $quiet = R.t($quiet); 
(await R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "update", [R.m(["state", WhatsAppOrderSession.NEEDS_HUMAN], ["handoff_reason", $reason], ["error", F.mb_substr(((R.s($reason) + ":") + R.s(F.class_basename($e))), 0, 60)])]));
if (R.t($quiet)) {
return null;
}
$chat = (await R.prop($session, "chat"));
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $why = R.at(_t1, "reason"), _t1);
if ((($why == null) && ($line != null))) {
(await WhatsAppOrderReplies.send($chat, $line, R.m(["kind", "text"], ["body", WhatsAppOrderTexts.say(R.s(R.prop($session, "language")), $say)]), R.s(R.prop($session, "language"))));
}
  }

  static async forChat($chat: any): Promise<any> {
let $session: any, $invoice: any, $link: any; 
if (!R.t(WhatsAppOrders.allowed(R.int(R.prop($chat, "business_id"))))) {
return null;
}
$session = (await WhatsAppOrders.latest($chat));
if (($session == null)) {
return null;
}
$invoice = (R.t(R.prop($session, "customer_invoice_id")) ? (await R.call(CustomerInvoice.query().where("business_id", R.prop($chat, "business_id")), "find", [R.prop($session, "customer_invoice_id")])) : null);
$link = (R.t(R.prop($session, "payment_link_id")) ? (await R.call(CustomerPaymentLink.query().where("business_id", R.prop($chat, "business_id")), "find", [R.prop($session, "payment_link_id")])) : null);
return R.m(["id", R.int(R.prop($session, "id"))], ["state", R.s(R.prop($session, "state"))], ["open", R.call($session, "isOpen", [])], ["step", R.prop($session, "step")], ["total", ((R.prop($session, "total") != null) ? R.num(R.prop($session, "total")) : null)], ["reason", R.prop($session, "handoff_reason")], ["error", R.prop($session, "error")], ["items", F.count(R.arr(R.prop($session, "cart")))], ["invoice", (R.t($invoice) ? R.m(["id", R.int(R.prop($invoice, "id"))], ["number", R.s(R.prop($invoice, "number"))]) : null)], ["link", (R.t($link) ? R.m(["status", R.s(R.prop($link, "status"))], ["open", (await R.call($link, "open", []))], ["url", R.s(R.prop($link, "short_url"))]) : null)], ["link_uncertain", ((($invoice != null) && ($link == null)) && ((await PaymentLinks.doubt($invoice)) != null))], ["link_message", (await WhatsAppOrders.sendStatus($session, WhatsAppOrders.SEND_LINK))], ["paid_message", (await WhatsAppOrders.sendStatus($session, WhatsAppOrders.SEND_PAID))], ["can_resend_link", (R.t(R.call($session, "isOpen", [])) && ((await WhatsAppOrders.cannotResendLink($session)) == null))], ["can_resend_paid", (R.same(R.prop($session, "state"), WhatsAppOrderSession.PAID) && R.t(WhatsAppOrders.undelivered((await WhatsAppOrders.sendStatus($session, WhatsAppOrders.SEND_PAID)))))], ["updated_at", R.call(F.optional(R.prop($session, "updated_at")), "toIso8601String", [])]);
  }

  static async handoff($chat: any, $user: any): Promise<any> {
void $user; 
(await DB.transaction((async () => { let $session: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$session = (await R.call(WhatsAppOrderSession.query().where("open_key", R.prop($chat, "id")), "first", []));
if (($session != null)) {
(await R.call(R.call($session, "forceFill", [R.m(["state", WhatsAppOrderSession.NEEDS_HUMAN], ["handoff_reason", WhatsAppOrders.REASON_STAFF], ["step", null])]), "save", []));
return null;
}
(await WhatsAppOrderSession.query().create(R.m(["business_id", R.prop($chat, "business_id")], ["chat_id", R.prop($chat, "id")], ["customer_phone", R.s(R.prop($chat, "customer_phone"))], ["customer_id", R.prop($chat, "customer_id")], ["language", "ar"], ["state", WhatsAppOrderSession.NEEDS_HUMAN], ["handoff_reason", WhatsAppOrders.REASON_STAFF], ["open_key", R.prop($chat, "id")], ["cart", R.l()], ["details", R.l()], ["context", R.l()], ["last_activity_at", F.now()]))); })));
  }

  static input($message: any): any {
let $interactive: any, $reply: any, $id: any, $text: any; 
$interactive = R.arr((R.at($message, "interactive") ?? R.l()));
$reply = R.arr((R.at($interactive, "button_reply") ?? (R.at($interactive, "list_reply") ?? R.l())));
$id = (R.at($reply, "id") ?? (R.at(R.at($message, "button"), "payload") ?? null));
$text = (R.at(R.at($message, "text"), "body") ?? (R.at($reply, "title") ?? (R.at(R.at($message, "button"), "text") ?? "")));
return R.m(["id", ((F.is_string($id) && ($id !== "")) ? F.mb_substr($id, 0, 256) : null)], ["text", F.mb_substr(F.trim(R.s($text)), 0, 2000)], ["type", R.s((R.at($message, "type") ?? "unknown"))]);
  }

  static async issue($sessionId: any, $byStaff: any = false, $userId: any = null, $replaceUncertain: any = false): Promise<any> {
let $session: any, $business: any, $invoice: any, $e: any, $link: any, $attempt: any; $sessionId = R.int($sessionId); $byStaff = R.t($byStaff); if ($userId != null) $userId = R.int($userId); $replaceUncertain = R.t($replaceUncertain); 
$session = (await WhatsAppOrderSession.query().find($sessionId));
if ((($session == null) || !R.same(R.prop($session, "state"), WhatsAppOrderSession.AWAITING_PAYMENT))) {
return null;
}
$business = (await Business.query().find(R.prop($session, "business_id")));
if (($business == null)) {
return null;
}
try {
$invoice = (await WhatsAppOrderCheckout.invoice($business, $session));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "App\\Support\\WhatsAppOrderPriceChanged")) {
$e = err;
(await WhatsAppOrders.reconfirm($business, $session, R.prop($e, "preview")));
return null;
} else {
$e = err;
F.report($e);
(await WhatsAppOrders.fail($session, WhatsAppOrders.REASON_INVOICE_FAILED, "failed_issue", $e, $byStaff));
return null;
}
}
try {
$link = ((R.prop($session, "payment_link_id") != null) ? (await R.call(CustomerPaymentLink.query().where("business_id", R.prop($business, "id")), "findOrFail", [R.prop($session, "payment_link_id")])) : R.at((await PaymentLinks.forInvoice($invoice, $userId, undefined, undefined, $replaceUncertain)), 0));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await WhatsAppOrders.fail($session, WhatsAppOrders.REASON_LINK_FAILED, "failed_link", $e, $byStaff));
return null;
}
}
$attempt = (await DB.transaction((async () => { let $locked: any, $attempt: any; $locked = (await R.call(R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "lockForUpdate", []), "first", []));
if ((R.prop($locked, "payment_link_id") == null)) {
R.setProp($locked, "payment_link_id", R.prop($link, "id"));
}
$attempt = ((R.same(R.prop($locked, "state"), WhatsAppOrderSession.AWAITING_PAYMENT) && R.t((await R.call($link, "open", [])))) ? (await WhatsAppOrders.claimSend($locked, WhatsAppOrders.SEND_LINK)) : null);
(await R.call($locked, "save", []));
return $attempt; })));
if (($attempt != null)) {
(await WhatsAppOrders.sendLink((await R.call($session, "fresh", [])), $invoice, $link, $attempt));
}
  }

  static async languageFor($business: any, $chat: any, $text: any): Promise<any> {
let $known: any; $text = R.s($text); 
$known = (R.t(R.prop($chat, "customer_id")) ? (await R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "whereKey", [R.prop($chat, "customer_id")]), "value", ["language"])) : null);
if (F.in_array($known, R.l("ar", "en"), true)) {
return $known;
}
return ((!R.t(F.preg_match("/\\p{Arabic}/u", $text)) && R.t(F.preg_match("/[A-Za-z]/", $text))) ? "en" : "ar");
  }

  static async latest($chat: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(WhatsAppOrderSession.query().where("business_id", R.prop($chat, "business_id")), "where", ["chat_id", R.prop($chat, "id")]), "orderByRaw", ["CASE WHEN open_key IS NULL THEN 1 ELSE 0 END"]), "orderByDesc", ["id"]), "first", []));
  }

  static localPhone($normalized: any): any {
let $digits: any; $normalized = R.s($normalized); 
$digits = (F.preg_replace("/\\D/", "", $normalized) ?? "");
return ((F.str_starts_with($digits, "968") && (F.strlen($digits) === 11)) ? F.substr($digits, 3) : ("+" + R.s($digits)));
  }

  static normalize($text: any): any {
$text = R.s($text); 
$text = F.mb_strtolower(F.trim($text));
$text = (F.preg_replace("/[\\x{064B}-\\x{065F}\\x{0670}\\x{0640}]/u", "", $text) ?? $text);
$text = F.strtr($text, R.m(["أ", "ا"], ["إ", "ا"], ["آ", "ا"], ["ٱ", "ا"], ["ى", "ي"], ["ة", "ه"], ["ؤ", "و"], ["ئ", "ي"]));
$text = (F.preg_replace("/[^\\p{L}\\p{N}\\s]/u", " ", $text) ?? $text);
return F.trim((F.preg_replace("/\\s+/u", " ", $text) ?? $text));
  }

  static async notifyPaid($session: any, $attempt: any): Promise<any> {
let $lang: any, $business: any, $invoice: any, $d: any, $when: any, $chat: any, _t1: any, $line: any, $reason: any, $body: any, $record: any, $amount: any, $row: any, $e: any; $attempt = R.int($attempt); 
try {
$lang = R.s(R.prop($session, "language"));
$business = (await Business.query().find(R.prop($session, "business_id")));
$invoice = (await R.call(CustomerInvoice.query().where("business_id", R.prop($session, "business_id")), "find", [R.prop($session, "customer_invoice_id")]));
if ((($business == null) || ($invoice == null))) {
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_PAID, null, null, true));
return null;
}
$d = R.arr(R.prop($session, "details"));
$when = (await WhatsAppOrderCheckout.whenText(R.int(R.prop($business, "id")), R.s((R.at($d, "fulfil") ?? FlowerOrder.DELIVERY)), $d, $lang));
$chat = (await R.prop($session, "chat"));
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $reason = R.at(_t1, "reason"), _t1);
if ((($reason == null) && ($line != null))) {
$body = WhatsAppOrderTexts.say($lang, "paid", R.m(["number", R.s(R.prop($invoice, "number"))]));
if (($when != null)) {
$body = R.s($body) + ("\n" + R.s(WhatsAppOrderTexts.say($lang, "paid_when", R.m(["when", $when]))));
}
$body = R.s($body) + ("\n" + R.s(WhatsAppOrderTexts.say($lang, "paid_thanks")));
$record = (await WhatsAppOrderReplies.send($chat, $line, R.m(["kind", "text"], ["body", $body]), $lang));
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_PAID, "chat", R.int(R.prop($record, "id")), R.same(R.prop($record, "status"), WhatsAppStatus.FAILED)));
return null;
}
$amount = Money.format(R.num(R.prop($invoice, "total")), (await Storefront.currency($business)));
$row = (await WhatsAppOrders.template($business, $session, WhatsAppEvent.ORDER_PAID, R.l(R.s((R.at($d, "name") ?? "")), R.s(R.prop($invoice, "number")), $amount, R.s(($when ?? "—"))), ("paid:" + R.s($attempt))));
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_PAID, "log", R.prop($row, "id"), (($row == null) || !R.same(R.prop($row, "status"), WhatsAppStatus.QUEUED))));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_PAID, null, null, true));
}
}
  }

  static async prepared($invoiceId: any): Promise<any> {
let $session: any, $attempt: any, $e: any; $invoiceId = R.int($invoiceId); 
try {
$session = (await R.call(WhatsAppOrderSession.query().where("customer_invoice_id", $invoiceId), "first", []));
if (($session == null)) {
return null;
}
$attempt = (await DB.transaction((async () => { let $locked: any, $attempt: any; $locked = (await R.call(R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "lockForUpdate", []), "first", []));
if (!F.in_array(R.prop($locked, "state"), R.l(WhatsAppOrderSession.AWAITING_PAYMENT, WhatsAppOrderSession.NEEDS_HUMAN), true)) {
return null;
}
R.call($locked, "forceFill", [R.m(["state", WhatsAppOrderSession.PAID], ["step", null], ["paid_at", F.now()], ["open_key", null], ["closed_at", F.now()])]);
$attempt = (await WhatsAppOrders.claimSend($locked, WhatsAppOrders.SEND_PAID));
(await R.call($locked, "save", []));
return $attempt; })));
if (($attempt != null)) {
(await WhatsAppOrders.notifyPaid((await R.call($session, "fresh", [])), $attempt));
}
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
}
}
  }

  static async readiness($business: any): Promise<any> {
let $bid: any, $line: any; 
$bid = R.int(R.prop($business, "id"));
$line = (await WhatsAppConnections.resolve($business));
return R.m(["number", (((((await WhatsAppFeature.blockReason($business)) == null) && R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN)) && ($line != null)) && R.same(R.prop($line, "owner_type"), WhatsAppMode.OWNER_BUSINESS))], ["inbox", (await WhatsAppInbox.available($business))], ["preparation", (await CustomerInvoicePreparations.on($bid))], ["payment_links", (await PaymentLinks.ready($bid))]);
  }

  static async receive($connection: any, $message: any, $row: any): Promise<any> {
let $business: any, $e: any; 
$business = (await Business.query().find(R.prop($connection, "business_id")));
if (!R.t((await WhatsAppOrders.active($business)))) {
return false;
}
try {
return (await WhatsAppOrders.take($business, $connection, $message, $row));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return (await R.call(R.call(R.call(WhatsAppOrderSession.query().where("business_id", R.prop($business, "id")), "where", ["customer_phone", R.s(R.prop($row, "from_phone"))]), "whereNotNull", ["open_key"]), "exists", []));
}
}
  }

  static async reconfirm($business: any, $session: any, $preview: any): Promise<any> {
let $chat: any, _t1: any, $fresh: any, $result: any, _t2: any, $line: any, $reason: any; 
$chat = (await R.prop($session, "chat"));
(_t1 = (await DB.transaction((async () => { let $locked: any, $result: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$locked = (await R.call(R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "lockForUpdate", []), "first", []));
if ((!R.same(R.prop($locked, "state"), WhatsAppOrderSession.AWAITING_PAYMENT) || (R.prop($locked, "customer_invoice_id") != null))) {
return R.l($locked, null);
}
$result = (await R.call(new WhatsAppOrderFlow($business, $locked), "reconfirm", [$preview]));
(await R.call($locked, "save", []));
return R.l($locked, $result); }))), $fresh = R.at(_t1, 0), $result = R.at(_t1, 1), _t1);
if (($result == null)) {
return null;
}
(_t2 = (await WhatsAppInbox.check($chat)), $line = R.at(_t2, "line"), $reason = R.at(_t2, "reason"), _t2);
if ((($reason == null) && ($line != null))) {
(await WhatsAppOrders.deliver($chat, $line, R.at($result, "messages"), R.s(R.prop($fresh, "language"))));
}
  }

  static async recordSend($sessionId: any, $key: any, $via: any, $id: any, $failed: any): Promise<any> {
$sessionId = R.int($sessionId); $key = R.s($key); if ($via != null) $via = R.s($via); if ($id != null) $id = R.int($id); $failed = R.t($failed); 
(await DB.transaction((async () => { let $locked: any, $context: any, $previous: any, $error: any; $locked = (await R.call(R.call(WhatsAppOrderSession.query().whereKey($sessionId), "lockForUpdate", []), "first", []));
if (($locked == null)) {
return null;
}
$context = R.cp(R.arr((R.prop($locked, "context") ?? R.l())));
$previous = R.arr((R.at(R.at($context, "sends"), $key) ?? R.l()));
$context = R.put($context, ["sends", $key], R.m(["state", (R.t($failed) ? WhatsAppStatus.FAILED : "done")], ["via", $via], ["id", $id], ["n", F.max(1, R.int((R.at($previous, "n") ?? 1)))], ["at", R.call(F.now(), "toIso8601String", [])]));
R.setProp($locked, "context", R.cp($context));
$error = (R.s($key) + "_not_sent");
if (R.t($failed)) {
R.setProp($locked, "error", $error);
} else if (R.same(R.prop($locked, "error"), $error)) {
R.setProp($locked, "error", null);
}
(await R.call($locked, "save", [])); })));
  }

  static async resendLink($chat: any, $user: any = null, $replaceUncertain: any = false): Promise<any> {
let $session: any; $replaceUncertain = R.t($replaceUncertain); 
$session = (await DB.transaction((async () => { let $locked: any, $why: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$locked = (await R.call(R.call(WhatsAppOrderSession.query().where("open_key", R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$why = (($locked == null) ? F.__("لا طلب آليًّا مفتوحًا في هذه المحادثة.") : (await WhatsAppOrders.cannotResendLink($locked)));
if (($why != null)) {
R.raise(ValidationException.withMessages(R.m(["order", $why])));
}
if (R.same(R.prop($locked, "state"), WhatsAppOrderSession.NEEDS_HUMAN)) {
(await R.call(R.call($locked, "forceFill", [R.m(["state", WhatsAppOrderSession.AWAITING_PAYMENT], ["handoff_reason", null], ["error", null])]), "save", []));
}
return $locked; })));
(await WhatsAppOrders.issue(R.int(R.prop($session, "id")), true, R.prop($user, "id"), $replaceUncertain));
(await R.call($session, "refresh", []));
return (R.same(R.prop($session, "state"), WhatsAppOrderSession.CONFIRMING) ? WhatsAppOrderSession.CONFIRMING : (await WhatsAppOrders.sendStatus($session, WhatsAppOrders.SEND_LINK)));
  }

  static async resendPaid($chat: any): Promise<any> {
let _t1: any, $session: any, $attempt: any; 
(_t1 = (await DB.transaction((async () => { let $latest: any, $locked: any, $attempt: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$latest = (await WhatsAppOrders.latest($chat));
$locked = (($latest != null) ? (await R.call(R.call(WhatsAppOrderSession.query().whereKey(R.prop($latest, "id")), "lockForUpdate", []), "first", [])) : null);
if ((($locked == null) || !R.same(R.prop($locked, "state"), WhatsAppOrderSession.PAID))) {
R.raise(ValidationException.withMessages(R.m(["order", F.__("لا طلب مدفوعًا في هذه المحادثة.")])));
}
if (!R.t(WhatsAppOrders.undelivered((await WhatsAppOrders.sendStatus($locked, WhatsAppOrders.SEND_PAID))))) {
R.raise(ValidationException.withMessages(R.m(["order", F.__("رسالة التأكيد وصلت العميل أو في طريقها — لا حاجة لإعادتها.")])));
}
$attempt = (await WhatsAppOrders.claimSend($locked, WhatsAppOrders.SEND_PAID));
(await R.call($locked, "save", []));
return R.l($locked, $attempt); }))), $session = R.at(_t1, 0), $attempt = R.at(_t1, 1), _t1);
(await WhatsAppOrders.notifyPaid((await R.call($session, "fresh", [])), R.int($attempt)));
return (await WhatsAppOrders.sendStatus((await R.call($session, "fresh", [])), WhatsAppOrders.SEND_PAID));
  }

  static async save($businessId: any, $on: any): Promise<any> {
$businessId = R.int($businessId); $on = R.t($on); 
(await Setting.query().updateOrCreate(R.m(["business_id", $businessId], ["key", WhatsAppOrders.SETTING]), R.m(["value", (R.t($on) ? "1" : "0")])));
  }

  static async sendLink($session: any, $invoice: any, $link: any, $attempt: any): Promise<any> {
let $lang: any, $chat: any, $business: any, $amount: any, $expires: any, _t1: any, $line: any, $reason: any, $record: any, $name: any, $row: any, $e: any; $attempt = R.int($attempt); 
try {
$lang = R.s(R.prop($session, "language"));
$chat = (await R.prop($session, "chat"));
$business = (await Business.query().find(R.prop($session, "business_id")));
$amount = Money.format(R.num(R.prop($link, "amount")), (await Storefront.currency($business)));
$expires = (R.t(R.prop($link, "expires_at")) ? ShopClock.day(R.call(R.call(R.prop($link, "expires_at"), "toImmutable", []), "setTimezone", [ShopClock.zone()]), $lang) : "");
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $reason = R.at(_t1, "reason"), _t1);
if ((($reason == null) && ($line != null))) {
$record = (await WhatsAppOrderReplies.send($chat, $line, R.m(["kind", "cta"], ["body", WhatsAppOrderTexts.say($lang, "link", R.m(["number", R.s(R.prop($invoice, "number"))], ["total", $amount], ["expires", $expires]))], ["label", WhatsAppOrderTexts.say($lang, "pay_now")], ["url", R.s(R.prop($link, "short_url"))]), $lang));
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_LINK, "chat", R.int(R.prop($record, "id")), R.same(R.prop($record, "status"), WhatsAppStatus.FAILED)));
return null;
}
$name = R.s((R.at(R.arr(R.prop($session, "details")), "name") ?? ""));
$row = (await WhatsAppOrders.template($business, $session, WhatsAppEvent.ORDER_PAYMENT_LINK, R.l($name, R.s(R.prop($invoice, "number")), $amount, R.s(R.prop($link, "short_url"))), ((("link:" + R.s(R.prop($link, "id"))) + ":") + R.s($attempt))));
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_LINK, "log", R.prop($row, "id"), (($row == null) || !R.same(R.prop($row, "status"), WhatsAppStatus.QUEUED))));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
(await WhatsAppOrders.recordSend(R.int(R.prop($session, "id")), WhatsAppOrders.SEND_LINK, null, null, true));
}
}
  }

  static async sendStatus($session: any, $key: any): Promise<any> {
let $entry: any, $at: any, $id: any, _t1: any, $status: any; $key = R.s($key); 
$entry = (R.at(R.at(R.arr((R.prop($session, "context") ?? R.l())), "sends"), $key) ?? null);
if (!F.is_array($entry)) {
return null;
}
if (R.same((R.at($entry, "state") ?? null), WhatsAppOrders.SENDING)) {
$at = ((R.at($entry, "at") != null) ? Carbon.parse(R.s(R.at($entry, "at"))) : null);
return ((($at != null) && R.t(R.call($at, "gt", [R.call(F.now(), "subMinutes", [WhatsAppOrders.SENDING_STALE_MINUTES])]))) ? WhatsAppOrders.SENDING : WhatsAppStatus.FAILED);
}
$id = R.int((R.at($entry, "id") ?? 0));
$status = (_t1 = ((R.cmp($id, 0) > 0) ? (R.at($entry, "via") ?? null) : null), (_t1 === "chat") ? (await R.call(R.call(WhatsAppChatMessage.query().where("business_id", R.prop($session, "business_id")), "whereKey", [$id]), "value", ["status"])) : (_t1 === "log") ? (await R.call(R.call(WhatsAppMessage.query().where("business_id", R.prop($session, "business_id")), "whereKey", [$id]), "value", ["status"])) : null);
return ($status ?? WhatsAppStatus.FAILED);
  }

  static starts($input: any): any {

if (F.in_array(R.at($input, "id"), R.l(WhatsAppOrders.START_ID, WhatsAppOrders.STAFF_ID), true)) {
return true;
}
return ((R.at($input, "id") == null) && F.in_array(WhatsAppOrders.normalize(R.s(R.at($input, "text"))), WhatsAppOrders.START_WORDS, true));
  }

  static async take($business: any, $connection: any, $message: any, $row: any): Promise<any> {
let $chat: any, $input: any, $open: any, _t1: any, $line: any, $reason: any, _t2: any, $session: any, $result: any; 
$chat = (await R.call(R.call(R.call(WhatsAppChat.query().where("business_id", R.prop($business, "id")), "where", ["phone_number_id", R.s(R.prop($connection, "phone_number_id"))]), "where", ["customer_phone", R.s(R.prop($row, "from_phone"))]), "first", []));
if (($chat == null)) {
return false;
}
$input = WhatsAppOrders.input($message);
$open = (await R.call(WhatsAppOrderSession.query().where("open_key", R.prop($chat, "id")), "exists", []));
if ((!R.t($open) && !R.t(WhatsAppOrders.starts($input)))) {
return false;
}
(_t1 = (await WhatsAppInbox.check($chat)), $line = R.at(_t1, "line"), $reason = R.at(_t1, "reason"), _t1);
if ((($reason != null) || ($line == null))) {
return false;
}
if (F.in_array(R.at($input, "type"), WhatsAppAutoReply.NOT_A_MESSAGE, true)) {
return $open;
}
(_t2 = (await DB.transaction((async () => { let $session: any, $result: any; (await R.call(R.call(WhatsAppChat.query().whereKey(R.prop($chat, "id")), "lockForUpdate", []), "first", []));
$session = (await R.call(R.call(WhatsAppOrderSession.query().where("open_key", R.prop($chat, "id")), "lockForUpdate", []), "first", []));
if ((($session != null) && R.t(WhatsAppOrders.expired($session)))) {
(await R.call(R.call($session, "forceFill", [R.m(["state", WhatsAppOrderSession.CANCELLED], ["error", "expired"], ["open_key", null], ["closed_at", F.now()])]), "save", []));
$session = null;
}
if (($session == null)) {
if (!R.t(WhatsAppOrders.starts($input))) {
return R.l(null, null);
}
$session = (await WhatsAppOrderSession.query().create(R.m(["business_id", R.prop($business, "id")], ["chat_id", R.prop($chat, "id")], ["customer_phone", R.s(R.prop($chat, "customer_phone"))], ["customer_id", R.prop($chat, "customer_id")], ["language", (await WhatsAppOrders.languageFor($business, $chat, R.at($input, "text")))], ["state", WhatsAppOrderSession.COLLECTING], ["open_key", R.prop($chat, "id")], ["cart", R.l()], ["details", R.l()], ["context", R.l()], ["last_activity_at", F.now()])));
if (R.same(R.at($input, "id"), WhatsAppOrders.STAFF_ID)) {
(await R.call(R.call($session, "forceFill", [R.m(["state", WhatsAppOrderSession.NEEDS_HUMAN], ["handoff_reason", WhatsAppOrders.REASON_ASKED])]), "save", []));
return R.l($session, R.m(["messages", R.l(R.m(["kind", "text"], ["body", WhatsAppOrderTexts.say(R.prop($session, "language"), "handoff")]))], ["issue", false]));
}
$result = (await R.call(new WhatsAppOrderFlow($business, $session), "start", []));
} else if (R.same(R.prop($session, "state"), WhatsAppOrderSession.NEEDS_HUMAN)) {
(await R.call(R.call($session, "forceFill", [R.m(["last_activity_at", F.now()])]), "save", []));
return R.l($session, R.m(["messages", R.l()], ["issue", false]));
} else {
$result = (await R.call(new WhatsAppOrderFlow($business, $session), "handle", [$input]));
}
R.setProp($session, "last_activity_at", F.now());
(await R.call($session, "save", []));
return R.l($session, $result); }))), $session = R.at(_t2, 0), $result = R.at(_t2, 1), _t2);
if (($session == null)) {
return false;
}
(await WhatsAppOrders.deliver($chat, $line, R.at($result, "messages"), R.s(R.prop($session, "language")), R.int(R.prop($session, "id"))));
if (R.t(R.at($result, "issue"))) {
(await R.dispatch(new IssueWhatsAppOrderPayment(R.int(R.prop($session, "id"))), [["onQueue", [R.s(F.config("whatsapp.queue", "whatsapp"))]]]));
}
return true;
  }

  static async template($business: any, $session: any, $event: any, $variables: any, $key: any): Promise<any> {
let $mode: any, $connection: any, $template: any, $base: any, $skip: any, $row: any; $event = R.s($event); $key = R.s($key); 
$mode = (await WhatsAppFeature.effectiveMode($business));
$connection = (await WhatsAppConnections.resolve($business));
$template = (await WhatsAppTemplates.resolve($business, $event, $mode, R.prop($session, "language")));
if ((($template != null) && !R.same(R.prop($template, "meta_status"), WhatsAppTemplates.APPROVED))) {
$template = null;
}
$base = R.m(["business_id", R.prop($business, "id")], ["order_id", null], ["customer_invoice_id", R.prop($session, "customer_invoice_id")], ["customer_id", R.prop($session, "customer_id")], ["whatsapp_connection_id", R.prop($connection, "id")], ["sender_phone_number_id", R.prop($connection, "phone_number_id")], ["source_mode", $mode], ["event_type", $event], ["direction", "outbound"], ["recipient_phone", R.s(R.prop($session, "customer_phone"))], ["template_name", R.prop($template, "template_name")], ["language_code", R.call($template, "languageFor", [R.prop($session, "language")], true)], ["dedupe_key", ((((("wo:" + R.s(R.prop($business, "id"))) + ":") + R.s(R.prop($session, "id"))) + ":") + R.s($key))], ["metadata", R.m(["variables", F.array_values($variables)], ["whatsapp_order_session_id", R.int(R.prop($session, "id"))])]);
$skip = ((($connection == null)) ? (await WhatsAppConnections.whyNone($business)) : (($template == null)) ? WhatsAppStatus.SKIP_NO_TEMPLATE : null);
$row = (await Contention.attempt((async () => (await WhatsAppMessage.query().create(R.add($base, (($skip == null) ? R.m(["status", WhatsAppStatus.QUEUED], ["quota_consumed", false], ["queued_at", F.now()]) : R.m(["status", WhatsAppStatus.SKIPPED], ["error_code", $skip], ["quota_consumed", false]))))))));
if ((($row != null) && ($skip == null))) {
(await R.dispatch(new SendWhatsAppMessage(R.prop($row, "id")), [["onQueue", [R.s(F.config("whatsapp.queue", "whatsapp"))]]]));
}
return $row;
  }

  static undelivered($status: any): any {
if ($status != null) $status = R.s($status); 
return F.in_array($status, WhatsAppStatus.TERMINAL, true);
  }

  static async view($business: any): Promise<any> {

if (!R.t(WhatsAppOrders.allowed(R.int(R.prop($business, "id"))))) {
return null;
}
return R.m(["enabled", (await WhatsAppOrders.enabled(R.int(R.prop($business, "id"))))], ["active", (await WhatsAppOrders.active($business))], ["checks", (await WhatsAppOrders.readiness($business))]);
  }

  static async welcome($business: any, $text: any, $lang: any): Promise<any> {
$text = R.s($text); $lang = R.s($lang); 
if (!R.t((await WhatsAppOrders.active($business)))) {
return null;
}
return WhatsAppOrderReplies.interactive(R.m(["kind", "buttons"], ["body", $text], ["buttons", R.l(R.l(WhatsAppOrders.START_ID, WhatsAppOrderTexts.say($lang, "welcome_order")), R.l(WhatsAppOrders.STAFF_ID, WhatsAppOrderTexts.say($lang, "welcome_staff")))]));
  }
}
R.register(WhatsAppOrders)
