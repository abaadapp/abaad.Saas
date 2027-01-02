// كُتب أوّلَ مرّةٍ مولَّدًا من Laravel، ثمّ عُدّل باليد (30 ديسمبر 2026: الأزرارُ والردُّ العلنيُّ بلغتين) — فلا يُعاد توليدُه فوقه
/* eslint-disable */
import { InstagramAutomations } from './InstagramAutomations.js'
import { Money } from './Money.js'
import { WhatsAppAutoReply } from './WhatsAppAutoReply.js'
import { ChannelAutomationsSwitch } from './ChannelAutomationsSwitch.js'
import { Activity } from './Activity.js'
import { WhatsAppOrderReplies } from './WhatsAppOrderReplies.js'
import { WhatsAppStatus } from './WhatsAppStatus.js'
import { ChannelAutomationRun } from './ChannelAutomationRun.js'
import { WhatsAppInboundMessage } from './WhatsAppInboundMessage.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { Order } from './Order.js'
import { Customer } from './Customer.js'
import { AutomationAccounts } from './AutomationAccounts.js'
import { ChannelAutomation } from './ChannelAutomation.js'
import { KeywordMatch } from './KeywordMatch.js'
import { Product } from './Product.js'
import { Storefront } from './Storefront.js'
import { InstagramMessenger } from './InstagramMessenger.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { WhatsAppChatMessage } from './WhatsAppChatMessage.js'
import { WhatsAppChat } from './WhatsAppChat.js'
import { Business } from './Business.js'
import { Contention } from './Contention.js'
import { Sitemap } from './Sitemap.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { ChannelAutomationTemplates } from './ChannelAutomationTemplates.js'
import { R, F, DB, Storage, Log, Carbon } from '../../runtime/index.js'

export class ChannelAutomations {
  static fqcn = "App\\Support\\ChannelAutomations"
  static get INSTAGRAM(): any { return R.once(this, 'INSTAGRAM', () => "instagram") }
  static get WHATSAPP(): any { return R.once(this, 'WHATSAPP', () => "whatsapp") }
  static get MAX_NAME(): any { return R.once(this, 'MAX_NAME', () => 80) }
  static get TRIGGERS(): any { return R.once(this, 'TRIGGERS', () => R.m([ChannelAutomations.WHATSAPP, R.l(ChannelAutomations.TRIGGER_KEYWORD)], [ChannelAutomations.INSTAGRAM, R.l(InstagramAutomations.COMMENT, InstagramAutomations.MESSAGE)])) }
  static get MAX_POSTS(): any { return R.once(this, 'MAX_POSTS', () => 20) }
  static get POST_ID(): any { return R.once(this, 'POST_ID', () => "/^[0-9]{5,40}$/") }
  static get MAX_PUBLIC(): any { return R.once(this, 'MAX_PUBLIC', () => 5) }
  static get MAX_KEYWORDS(): any { return R.once(this, 'MAX_KEYWORDS', () => 20) }
  static get MAX_KEYWORD(): any { return R.once(this, 'MAX_KEYWORD', () => 40) }
  static get MAX_TEXT(): any { return R.once(this, 'MAX_TEXT', () => WhatsAppAutoReply.MAX_TEXT) }
  static get BUTTON_REPLY(): any { return R.once(this, 'BUTTON_REPLY', () => "reply") }
  static get BUTTON_LINK(): any { return R.once(this, 'BUTTON_LINK', () => "link") }
  static get BUTTON_TITLE_MAX(): any { return R.once(this, 'BUTTON_TITLE_MAX', () => 20) }
  static get VARIABLES(): any { return R.once(this, 'VARIABLES', () => R.m(["name", R.l("{الاسم}", "{name}")], ["store", R.l("{المتجر}", "{store}")], ["store_link", R.l("{رابط_المتجر}", "{store_link}")], ["product", R.l("{المنتج}", "{product}")], ["price", R.l("{السعر}", "{price}")], ["product_link", R.l("{رابط_المنتج}", "{product_link}")], ["last_order", R.l("{آخر_طلب}", "{last_order}")])) }
  static get COOLDOWN_MAX(): any { return R.once(this, 'COOLDOWN_MAX', () => 10080) }
  static get TRIGGER_KEYWORD(): any { return R.once(this, 'TRIGGER_KEYWORD', () => "keyword") }
  static get MAX_LIST_ROWS(): any { return R.once(this, 'MAX_LIST_ROWS', () => 10) }
  static get MAX_BUTTONS(): any { return R.once(this, 'MAX_BUTTONS', () => 3) }
  static get MAX_AUTOMATIONS(): any { return R.once(this, 'MAX_AUTOMATIONS', () => 50) }
  static get DEFAULT_COOLDOWN(): any { return R.once(this, 'DEFAULT_COOLDOWN', () => 60) }
  static get FILES_DIR(): any { return R.once(this, 'FILES_DIR', () => "channel-automations") }
  static get PICKER_PRODUCTS(): any { return R.once(this, 'PICKER_PRODUCTS', () => 300) }
  static get PLACEHOLDER(): any { return R.once(this, 'PLACEHOLDER', () => "/\\[[^\\]\\n]{1,80}\\]/u") }
  static get SKIP_COOLDOWN(): any { return R.once(this, 'SKIP_COOLDOWN', () => "cooldown") }
  static get SENDING(): any { return R.once(this, 'SENDING', () => "sending") }
  static get SKIP_EMPTY(): any { return R.once(this, 'SKIP_EMPTY', () => "empty_text") }
  static get SKIP_STAFF(): any { return R.once(this, 'SKIP_STAFF', () => "staff_replied") }
  static get REPLY_ID_PREFIX(): any { return R.once(this, 'REPLY_ID_PREFIX', () => "auto:") }
  static get SKIP_PHONE(): any { return R.once(this, 'SKIP_PHONE', () => "replied_from_phone") }
  static get HANDOFF_MINUTES(): any { return R.once(this, 'HANDOFF_MINUTES', () => 60) }

  static async available($business: any): Promise<any> {

return (($business != null) && R.t((await ChannelAutomationsSwitch.allows(R.int(R.prop($business, "id"))))));
  }

  /** ‏‏عنوانُ الزرّ بالإنجليزيّة — اختياريٌّ، وبغيابه يخرج العنوانُ العربيّ كما كان */
  static titleEn($b: any): any {
const $en: any = F.mb_substr(F.trim(R.s((R.at($b, "title_en") ?? ""))), 0, ChannelAutomations.BUTTON_TITLE_MAX);
return (($en === "") ? R.l() : R.m(["title_en", $en]));
  }

  /** ‏‏نصُّ لغةٍ كُتب فعلًا: ما بقي فيه قوسان من القالب لم يُكتب بعد، فلا يخرج ولا يمنع التشغيل (قرارُ المالك 2026-12-30: تكفي لغةٌ واحدة) */
  static written($automation: any, $lang: any): any {
const $text: any = F.trim(R.s(R.prop($automation, (($lang === "en") ? "reply_en" : "reply_ar"))));
return (R.t(F.preg_match(ChannelAutomations.PLACEHOLDER, $text)) ? "" : $text);
  }

  /** ‏‏كُتب بالإنجليزيّة؟ — حرفٌ لاتينيٌّ ولا حرفَ عربيًّا */
  static isEnglish($text: any): any {

return (!R.t(F.preg_match("/\\p{Arabic}/u", R.s($text))) && R.t(F.preg_match("/\\p{Latin}/u", R.s($text))));
  }

  /** ‏‏لغةُ النصّ الذي يخرج فعلًا (`render`): من لغتُه الإنجليزيّةُ ولا نصَّ إنجليزيًّا يصله العربيّ — وأزرارُه معه */
  static spoken($automation: any, $lang: any): any {
const $ar = (ChannelAutomations.written($automation, "ar") !== ""), $en = (ChannelAutomations.written($automation, "en") !== "");
return (($lang === "en") ? ($en ? "en" : "ar") : (($ar || !$en) ? "ar" : "en"));
  }

  static titleIn($b: any, $lang: any): any {

return R.s((($lang === "en") && F.filled((R.at($b, "title_en") ?? null))) ? R.at($b, "title_en") : R.at($b, "title"));
  }

  static buttons($buttons: any, $max: any = ChannelAutomations.MAX_BUTTONS): any {
let $clean: any, $b: any, $title: any; $max = R.int($max); 
$clean = R.l();
L1: for (const [, v1] of R.each($buttons)) {
$b = v1;
$title = F.mb_substr(F.trim(R.s((R.at($b, "title") ?? ""))), 0, ChannelAutomations.BUTTON_TITLE_MAX);
if (($title === "")) {
continue L1;
}
if (R.same((R.at($b, "type") ?? null), ChannelAutomations.BUTTON_LINK)) {
return R.l(R.add(R.m(["type", ChannelAutomations.BUTTON_LINK], ["title", $title], ["url", F.mb_substr(F.trim(R.s((R.at($b, "url") ?? ""))), 0, 500)]), ChannelAutomations.titleEn($b)));
}
$clean = R.put($clean, [R.NEXT], R.add(R.m(["type", ChannelAutomations.BUTTON_REPLY], ["title", $title]), ChannelAutomations.titleEn($b)));
}
return F.array_slice(R.cp($clean), 0, $max);
  }

  static async claim($business: any, $automation: any, $row: any): Promise<any> {

return (await DB.transaction((async () => { let $run: any; $run = (await ChannelAutomations.reserve($business, $automation, ChannelAutomations.WHATSAPP, ChannelAutomations.sourceKey($row), R.s(R.prop($row, "from_phone"))));
if (($run != null)) {
(await R.call(R.call($row, "forceFill", [R.m(["replied_at", F.now()])]), "save", []));
}
return $run; })));
  }

  static async delete($automation: any): Promise<any> {
let $name: any, $id: any, $channel: any, $file: any; 
$name = R.prop($automation, "name");
$id = R.prop($automation, "id");
$channel = ChannelAutomations.label(R.s(R.prop($automation, "channel")));
$file = R.prop($automation, "attachment_path");
(await R.call($automation, "delete", []));
if (F.filled($file)) {
(await R.call(Storage.disk("local"), "delete", [$file]));
}
(await Activity.log("settings", (((R.s($channel) + " — حُذفت أتمتة «") + R.s($name)) + "»"), R.m(["subject_type", "App\\Models\\ChannelAutomation"], ["subject_id", $id])));
  }

  static async deliver($business: any, $connection: any, $automation: any, $row: any, $run: any, $chat: any, $body: any, $lang: any): Promise<any> {
let $message: any, $sent: any, $ok: any, _t1: any, $code: any, $result: any, _t2: any; $body = R.s($body); $lang = R.s($lang); 
$message = (await ChannelAutomations.message($automation, $business, $body, $lang));
if (($chat != null)) {
$sent = (await WhatsAppOrderReplies.send($chat, $connection, $message, $lang, ((R.s(F.__("رد آلي")) + " · ") + R.s(R.prop($automation, "name")))));
$ok = R.same(R.prop($sent, "status"), WhatsAppStatus.SENT);
$code = (R.t($ok) ? null : R.s((R.t(_t1 = R.prop($sent, "error_code")) ? _t1 : "provider_failed")));
} else {
$result = (await WhatsAppOrderReplies.transmit($connection, R.s(R.prop($row, "from_phone")), $message));
$ok = R.t(R.at($result, "ok"));
$code = (R.t($ok) ? null : R.s((R.t(_t2 = R.at($result, "code")) ? _t2 : "provider_failed")));
}
(await R.call(R.call($run, "forceFill", [R.m(["status", (R.t($ok) ? ChannelAutomationRun.SENT : ChannelAutomationRun.FAILED)], ["reason", (($code == null) ? null : F.mb_substr($code, 0, 60))])]), "save", []));
(await R.call(R.call($row, "forceFill", [(R.t($ok) ? R.m(["reply_status", WhatsAppInboundMessage.SENT], ["reply_reason", F.mb_substr(("automation:" + R.s(R.prop($automation, "id"))), 0, 60)]) : R.m(["reply_status", WhatsAppInboundMessage.FAILED], ["reply_reason", F.mb_substr(R.s($code), 0, 60)], ["replied_at", null]))]), "save", []));
if (!R.t($ok)) {
Log.warning("whatsapp.automation_failed", R.m(["business_id", R.prop($business, "id")], ["automation_id", R.prop($automation, "id")], ["meta_code", $code]));
}
  }

  static label($channel: any): any {
$channel = R.s($channel); 
return (R.same($channel, ChannelAutomations.INSTAGRAM) ? "إنستقرام" : "واتساب");
  }

  static async lastOrder($business: any, $phone: any, $chat: any, $lang: any): Promise<any> {
let _t1: any, $customerId: any, $order: any; if ($phone != null) $phone = R.s($phone); $lang = R.s($lang); 
$customerId = (R.t(_t1 = R.prop($chat, "customer_id")) ? _t1 : (R.t($phone) ? (await WhatsAppInbox.customerFor(R.int(R.prop($business, "id")), $phone)) : null));
$order = (R.t($customerId) ? (await R.call(R.call(R.call(Order.query().where("business_id", R.prop($business, "id")), "where", ["customer_id", $customerId]), "orderByDesc", ["id"]), "first", [R.l("id", "number", "status")])) : null);
if (($order == null)) {
return (($lang === "en") ? "We couldn't find an order under your number — our team will reply shortly." : "لم نجد طلبًا مسجّلًا برقمك — سيردّ عليك فريقنا قريبًا.");
}
return (($lang === "en") ? ((("Your order " + R.s(R.prop($order, "number"))) + ": ") + R.s(F.__(R.s(R.prop($order, "status")), R.l(), "en"))) : ((("طلبك رقم " + R.s(R.prop($order, "number"))) + ": ") + R.s(R.prop($order, "status"))));
  }

  static maxButtons($channel: any): any {
$channel = R.s($channel); 
return (R.same($channel, ChannelAutomations.WHATSAPP) ? ChannelAutomations.MAX_LIST_ROWS : ChannelAutomations.MAX_BUTTONS);
  }

  static async message($automation: any, $business: any, $body: any, $lang: any = "ar"): Promise<any> {
let $buttons: any, $link: any, $url: any, $replies: any, $options: any; $body = R.s($body); $lang = ChannelAutomations.spoken($automation, R.s($lang)); 
$buttons = F.array_values(F.array_filter(R.arr(R.prop($automation, "buttons")), (($b: any): any => (F.is_array($b) && F.filled((R.at($b, "title") ?? null))))));
$link = R.call(F.collect($buttons), "firstWhere", ["type", ChannelAutomations.BUTTON_LINK]);
if (F.filled(R.prop($automation, "attachment_path"))) {
return R.m(["kind", "media"], ["body", $body], ["path", R.s(R.prop($automation, "attachment_path"))], ["mime", R.s(R.prop($automation, "attachment_mime"))], ["name", R.s(R.prop($automation, "attachment_name"))]);
}
if (($link != null)) {
$url = (await ChannelAutomations.url(R.s((R.at($link, "url") ?? "")), $automation, $business));
return (($url != null) ? R.m(["kind", "cta"], ["body", $body], ["label", ChannelAutomations.titleIn($link, $lang)], ["url", $url]) : R.m(["kind", "text"], ["body", $body]));
}
$replies = F.array_slice(F.array_values(F.array_filter($buttons, (($b: any): any => R.same((R.at($b, "type") ?? null), ChannelAutomations.BUTTON_REPLY)))), 0, ChannelAutomations.MAX_LIST_ROWS);
if (R.same($replies, R.l())) {
return R.m(["kind", "text"], ["body", $body]);
}
$options = F.array_map((($b: any, $i: any): any => R.l((((R.s(ChannelAutomations.REPLY_ID_PREFIX) + R.s(R.prop($automation, "id"))) + ":") + R.s($i)), ChannelAutomations.titleIn($b, $lang))), $replies, F.array_keys($replies));
if ((R.cmp(F.count($options), ChannelAutomations.MAX_BUTTONS) > 0)) {
return R.m(["kind", "list"], ["body", $body], ["button", (R.t(F.preg_match("/\\p{Arabic}/u", $body)) ? "اختر من القائمة" : "Choose")], ["rows", $options]);
}
return R.m(["kind", "buttons"], ["body", $body], ["buttons", $options]);
  }

  static async name($business: any, $phone: any, $chat: any): Promise<any> {
let _t1: any, $customerId: any, $name: any, _t2: any; if ($phone != null) $phone = R.s($phone); 
$customerId = (R.t(_t1 = R.prop($chat, "customer_id")) ? _t1 : (R.t($phone) ? (await WhatsAppInbox.customerFor(R.int(R.prop($business, "id")), $phone)) : null));
$name = (R.t($customerId) ? (await R.call(R.call(Customer.query().where("business_id", R.prop($business, "id")), "whereKey", [$customerId]), "value", ["name"])) : null);
return F.mb_substr(F.trim(R.s((R.t(_t2 = $name) ? _t2 : R.prop($chat, "profile_name")))), 0, 60);
  }

  static async pick($businessId: any, $channel: any, $text: any, $trigger: any = null, $posts: any = R.l()): Promise<any> {
let $best: any, $score: any, $rows: any, $automation: any, $chosen: any, $hit: any, $mine: any, _t1: any; $businessId = R.int($businessId); $channel = R.s($channel); $text = R.s($text); if ($trigger != null) $trigger = R.s($trigger); 
$best = null;
$score = null;
(await AutomationAccounts.claim($businessId, $channel));
$rows = R.call(R.call((await AutomationAccounts.automations($businessId, $channel)), "where", ["status", ChannelAutomation.PUBLISHED]), "take", [ChannelAutomations.MAX_AUTOMATIONS]);
L2: for (const [, v2] of R.each($rows)) {
$automation = v2;
if ((($trigger != null) && !R.same(R.prop($automation, "trigger"), $trigger))) {
continue L2;
}
$chosen = ChannelAutomations.postIds($automation);
if ((!R.same($chosen, R.l()) && R.same(F.array_intersect($chosen, $posts), R.l()))) {
continue L2;
}
if ((F.filled(R.prop($automation, "excluded")) && (KeywordMatch.first($text, R.arr(R.prop($automation, "excluded"))) != null))) {
continue L2;
}
$hit = ((R.same(R.prop($automation, "match"), KeywordMatch.ANY) && !R.same($chosen, R.l())) ? "" : KeywordMatch.first($text, R.arr(R.prop($automation, "keywords")), R.s(R.prop($automation, "match"))));
if (($hit == null)) {
continue L2;
}
$mine = R.l((!R.same($chosen, R.l()) ? 1 : 0), (R.same(R.prop($automation, "match"), KeywordMatch.EXACT) ? 1 : 0), F.mb_strlen(KeywordMatch.normalize($hit)));
if ((($score == null) || (R.cmp($mine, $score) > 0))) {
(_t1 = R.l($automation, $mine), $best = R.at(_t1, 0), $score = R.at(_t1, 1), _t1);
}
}
return $best;
  }

  static postIds($automation: any): any {

return F.array_values(F.array_filter(F.array_map((($p: any): any => R.s((F.is_array($p) ? (R.at($p, "id") ?? "") : $p))), R.arr((R.prop($automation, "posts") ?? R.l())))));
  }

  static posts($posts: any): any {
let $out: any, $p: any, $id: any; 
$out = R.l();
L3: for (const [, v3] of R.each($posts)) {
$p = v3;
$id = F.trim(R.s((F.is_array($p) ? (R.at($p, "id") ?? "") : $p)));
if ((R.t(F.preg_match(ChannelAutomations.POST_ID, $id)) && !F.array_key_exists($id, R.cp($out)))) {
$out = R.put($out, [$id], R.m(["id", $id], ["caption", F.mb_substr(F.trim(R.s((F.is_array($p) ? (R.at($p, "caption") ?? "") : ""))), 0, 120)]));
}
}
return F.array_slice(F.array_values(R.cp($out)), 0, ChannelAutomations.MAX_POSTS);
  }

  static async product($automation: any): Promise<any> {

if (F.blank(R.prop($automation, "product_id"))) {
return null;
}
return (await R.call(R.call(Product.query().where("business_id", R.prop($automation, "business_id")), "whereKey", [R.prop($automation, "product_id")]), "first", []));
  }

  static async productLink($business: any, $product: any): Promise<any> {
let $root: any, $shown: any; 
$root = (await ChannelAutomations.storeLink($business));
if ((($root == null) || ($product == null))) {
return $root;
}
$shown = (R.t(R.prop($product, "active")) && R.t(R.prop($product, "published")));
return ((R.same((await Storefront.serves($business)), Storefront.SERVES_THEME) && R.t($shown)) ? ((R.s($root) + "/p/") + R.s(R.prop($product, "id"))) : $root);
  }

  static publicReplies($replies: any): any {
let $clean: any; 
$clean = F.array_map((($r: any): any => F.mb_substr(F.trim(R.s($r)), 0, InstagramMessenger.COMMENT_TEXT)), $replies);
return F.array_slice(F.array_values(F.array_unique(F.array_filter($clean, (($r: any): any => ($r !== ""))))), 0, ChannelAutomations.MAX_PUBLIC);
  }

  static async quiet($businessId: any, $from: any, $automation: any): Promise<any> {
let $hours: any, $staff: any; $businessId = R.int($businessId); $from = R.s($from); 
$hours = F.max(1, R.int(F.ceil(R.div(R.num(F.max(1, R.int(R.prop($automation, "cooldown_minutes")))), 60))));
if (R.t((await WhatsAppCoexistence.repliedFromPhone($businessId, $from, $hours)))) {
return ChannelAutomations.SKIP_PHONE;
}
$staff = (await R.call(R.call(R.call(R.call(R.call(WhatsAppChatMessage.query().where("business_id", $businessId), "whereIn", ["chat_id", R.call(R.call(WhatsAppChat.query().where("business_id", $businessId), "where", ["customer_phone", $from]), "select", ["id"])]), "where", ["direction", WhatsAppChatMessage.OUT]), "whereNotNull", ["sender_user_id"]), "where", ["created_at", ">", R.call(F.now(), "subMinutes", [ChannelAutomations.HANDOFF_MINUTES])]), "exists", []));
return (R.t($staff) ? ChannelAutomations.SKIP_STAFF : null);
  }

  static async receive($connection: any, $message: any, $row: any): Promise<any> {
let $e: any; 
try {
return (await ChannelAutomations.take($connection, $message, $row));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
return false;
}
}
  }

  /** ‏‏السعرُ بلغة الرسالة لا بلغة العامل: «2.500 ر.ع» لمن يُكلَّم بالعربيّة و«2.500 OMR» لغيره */
  static priceIn($value: any, $currency: any, $lang: any): any {
const $symbol = R.s(F.__(R.s((R.at($currency, "symbol") ?? "")), R.l(), $lang)), $amount = R.s(Money.amount(R.num($value), $currency));
return (R.t((R.at($currency, "before") ?? false)) ? ($symbol + " " + $amount) : ($amount + " " + $symbol));
  }

  /** ‏‏متجرٌ بلا موقع لا رابطَ له: يُحذف الرابطُ وما يمهّد له («تفاصيله وطلبه من هنا:»)، فلا تصل جملةٌ مبتورة */
  static withoutLink($text: any, $tokens: any): any {
let $out = R.s($text);
for (const [, $t] of R.each($tokens)) {
$out = R.s(F.preg_replace(("/[^.!؟?،\\n—–:]*:\\s*" + R.s(F.preg_quote($t, "/")) + "/u"), "", $out) ?? $out);
}
return F.preg_replace("/[\\s—–،]+$/u", "", $out);
  }

  static async render($automation: any, $business: any, $lang: any, $phone: any = null, $chat: any = null, $known: any = R.l()): Promise<any> {
let $text: any, $product: any, $values: any, $key: any, $tokens: any, _t3: any, _t4: any; $lang = R.s($lang); if ($phone != null) $phone = R.s($phone); 
$lang = ChannelAutomations.spoken($automation, $lang);
$text = ChannelAutomations.written($automation, $lang);
if (($text === "")) {
return "";
}
$product = (await ChannelAutomations.product($automation));
$values = R.l();
L4: for (const [k4, v4] of R.each(ChannelAutomations.VARIABLES)) {
$key = k4;
$tokens = v4;
if (!R.t(ChannelAutomations.uses($text, $tokens))) {
continue L4;
}
$values = R.put($values, [$key], R.cp((R.at($known, $key) ?? (_t3 = $key, (_t3 === "name") ? (await ChannelAutomations.name($business, $phone, $chat)) : (_t3 === "store") ? F.trim(R.s((($lang === "en") ? (R.t(_t4 = R.prop($business, "name_en")) ? _t4 : R.prop($business, "name")) : R.prop($business, "name")))) : (_t3 === "store_link") ? R.s((await ChannelAutomations.storeLink($business))) : (_t3 === "product") ? (($product == null) ? "" : F.trim(R.s(((($lang === "en") && F.filled((R.prop($product, "name_en") ?? null))) ? R.prop($product, "name_en") : R.prop($product, "name"))))) : (_t3 === "price") ? (($product == null) ? "" : ChannelAutomations.priceIn(R.prop($product, "price"), (await Storefront.currency($business)), $lang)) : (_t3 === "product_link") ? R.s((await ChannelAutomations.productLink($business, $product))) : (_t3 === "last_order") ? (await ChannelAutomations.lastOrder($business, $phone, $chat, $lang)) : R.unmatched()))));
if ((R.s(R.at($values, $key)) === "") && F.in_array($key, R.l("store_link", "product_link"), true)) {
$text = ChannelAutomations.withoutLink($text, $tokens);
}
$text = F.str_replace($tokens, R.at($values, $key), $text);
}
$text = (F.preg_replace("/[ \\t]+([،,.!؟?])/u", "$1", $text) ?? $text);
$text = (F.preg_replace("/[ \\t]{2,}/u", " ", $text) ?? $text);
return F.trim($text);
  }

  static renderPublic($text: any, $name: any): any {
let $key: any, $tokens: any; $text = R.s($text); if ($name != null) $name = R.s($name); 
L5: for (const [k5, v5] of R.each(ChannelAutomations.VARIABLES)) {
$key = k5;
$tokens = v5;
$text = F.str_replace($tokens, (($key === "name") ? R.s($name) : ""), $text);
}
return F.trim((F.preg_replace("/[ \\t]{2,}/u", " ", $text) ?? $text));
  }

  static async reserve($business: any, $automation: any, $channel: any, $sourceKey: any, $recipient: any): Promise<any> {
$channel = R.s($channel); $sourceKey = R.s($sourceKey); $recipient = R.s($recipient); 
return (await DB.transaction((async () => { let $taken: any, $run: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "first", []));
$taken = (await R.call(R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", R.prop($business, "id")), "where", ["recipient", $recipient]), "where", ["automation_id", R.prop($automation, "id")]), "whereIn", ["status", R.l(ChannelAutomations.SENDING, ChannelAutomationRun.SENT)]), "where", ["created_at", ">", R.call(F.now(), "subMinutes", [F.max(1, R.int(R.prop($automation, "cooldown_minutes")))])]), "exists", []));
if (R.t($taken)) {
return null;
}
$run = (await Contention.attempt((async () => (await ChannelAutomationRun.query().create(R.m(["business_id", R.prop($business, "id")], ["automation_id", R.prop($automation, "id")], ["channel", $channel], ["source_key", $sourceKey], ["recipient", $recipient], ["status", ChannelAutomations.SENDING], ["created_at", F.now()]))))));
return (R.isA($run, "App\\Models\\ChannelAutomationRun") ? $run : null); })));
  }

  static async save($business: any, $data: any, $automation: any, $user: any, $channel: any = ChannelAutomations.WHATSAPP): Promise<any> {
let $triggers: any, $trigger: any, $onComment: any, $posts: any, $public: any, $match: any, $keywords: any, $excluded: any, $buttons: any, $status: any, $file: any, $keeps: any, $ar: any, $en: any, $draft: any, $problem: any, $productId: any, $values: any, $old: any; $channel = R.s($channel); 
$channel = (R.prop($automation, "channel") ?? $channel);
$triggers = R.at(ChannelAutomations.TRIGGERS, $channel);
$trigger = (F.in_array((R.at($data, "trigger") ?? null), $triggers, true) ? R.at($data, "trigger") : (R.prop($automation, "trigger") ?? R.at($triggers, 0)));
$onComment = R.same($trigger, InstagramAutomations.COMMENT);
$posts = (R.t($onComment) ? ChannelAutomations.posts(R.arr((R.at($data, "posts") ?? R.l()))) : R.l());
$public = (R.t($onComment) ? ChannelAutomations.publicReplies(R.arr((R.at($data, "public_replies") ?? R.l()))) : R.l());
$match = (F.in_array((R.at($data, "match") ?? null), (R.t($onComment) ? R.m(R.spread(KeywordMatch.MODES), [R.NEXT, KeywordMatch.ANY]) : KeywordMatch.MODES), true) ? R.at($data, "match") : KeywordMatch.CONTAINS);
$keywords = ChannelAutomations.words(R.arr((R.at($data, "keywords") ?? R.l())));
$excluded = ChannelAutomations.words(R.arr((R.at($data, "excluded") ?? R.l())));
$buttons = (R.t($onComment) ? R.l() : ChannelAutomations.buttons(R.arr((R.at($data, "buttons") ?? R.l())), ChannelAutomations.maxButtons($channel)));
$status = (R.same((R.at($data, "status") ?? null), ChannelAutomation.PUBLISHED) ? ChannelAutomation.PUBLISHED : ChannelAutomation.DRAFT);
$file = ((R.same($channel, ChannelAutomations.WHATSAPP) && R.isA((R.at($data, "attachment") ?? null), "Illuminate\\Http\\UploadedFile")) ? R.at($data, "attachment") : null);
$keeps = ((($file == null) && !R.t((R.at($data, "remove_attachment") ?? false))) && F.filled(R.prop($automation, "attachment_path")));
if ((($file != null) || R.t($keeps))) {
$buttons = R.l();
}
$ar = F.trim(R.s((R.at($data, "reply_ar") ?? "")));
$en = F.trim(R.s((R.at($data, "reply_en") ?? "")));
$draft = new ChannelAutomation(R.m(["channel", $channel], ["trigger", $trigger], ["match", $match], ["keywords", $keywords], ["reply_ar", $ar], ["reply_en", $en], ["buttons", $buttons], ["posts", $posts], ["public_replies", $public]));
if ((R.same($status, ChannelAutomation.PUBLISHED) && (($problem = (await ChannelAutomations.unpublishable($draft))) != null))) {
return R.m(["ok", false], ["automation", null], ["message", $problem]);
}
if ((($automation == null) && (R.cmp((await R.call((await AutomationAccounts.automations(R.int(R.prop($business, "id")), $channel)), "count", [])), ChannelAutomations.MAX_AUTOMATIONS) >= 0))) {
return R.m(["ok", false], ["automation", null], ["message", F.__("وصلت إلى :max أتمتة — احذف واحدة قبل أن تضيف غيرها.", R.m(["max", ChannelAutomations.MAX_AUTOMATIONS]))]);
}
$productId = ((F.filled((R.at($data, "product_id") ?? null)) && R.t((await R.call(R.call(Product.query().where("business_id", R.prop($business, "id")), "whereKey", [R.at($data, "product_id")]), "exists", [])))) ? R.int(R.at($data, "product_id")) : null);
$values = R.m(["name", F.mb_substr(F.trim(R.s(R.at($data, "name"))), 0, ChannelAutomations.MAX_NAME)], ["template", (F.filled((R.at($data, "template") ?? null)) ? F.mb_substr(R.s(R.at($data, "template")), 0, 40) : (await R.prop($automation, "template")))], ["trigger", $trigger], ["match", $match], ["keywords", $keywords], ["excluded", (R.same($excluded, R.l()) ? null : $excluded)], ["reply_ar", F.mb_substr($ar, 0, ChannelAutomations.MAX_TEXT)], ["reply_en", F.mb_substr($en, 0, ChannelAutomations.MAX_TEXT)], ["buttons", (R.same($buttons, R.l()) ? null : $buttons)], ["posts", (R.same($posts, R.l()) ? null : $posts)], ["public_replies", (R.same($public, R.l()) ? null : $public)], ["product_id", $productId], ["status", $status], ["accounts", (await AutomationAccounts.stamp($automation, R.int(R.prop($business, "id")), $channel))], ["cooldown_minutes", F.min(ChannelAutomations.COOLDOWN_MAX, F.max(1, R.int((R.at($data, "cooldown_minutes") ?? ChannelAutomations.DEFAULT_COOLDOWN))))], ["published_at", (R.same($status, ChannelAutomation.PUBLISHED) ? (R.prop($automation, "published_at") ?? F.now()) : R.prop($automation, "published_at"))]);
$old = R.prop($automation, "attachment_path");
if (($file != null)) {
$values = R.put($values, ["attachment_path"], R.cp((await R.call($file, "store", [((R.s(ChannelAutomations.FILES_DIR) + "/") + R.s(R.prop($business, "id"))), "local"]))));
$values = R.put($values, ["attachment_name"], R.cp(F.mb_substr(F.basename(R.s(R.call($file, "getClientOriginalName", []))), 0, 120)));
$values = R.put($values, ["attachment_mime"], R.cp(F.mb_substr(R.s(R.call($file, "getMimeType", [])), 0, 60)));
} else if (!R.t($keeps)) {
$values = R.add($values, R.m(["attachment_path", null], ["attachment_name", null], ["attachment_mime", null]));
}
if (($automation == null)) {
$automation = (await ChannelAutomation.query().create(R.add($values, R.m(["business_id", R.prop($business, "id")], ["channel", $channel], ["created_by", R.prop($user, "id")]))));
} else {
(await R.call(R.call($automation, "forceFill", [R.cp($values)]), "save", []));
}
if ((F.filled($old) && !R.same($old, R.prop($automation, "attachment_path")))) {
(await R.call(Storage.disk("local"), "delete", [$old]));
}
(await Activity.log("settings", ((((R.s(ChannelAutomations.label($channel)) + " — أتمتة «") + R.s(R.prop($automation, "name"))) + "»: ") + R.s((R.same($status, ChannelAutomation.PUBLISHED) ? "نُشرت" : "حُفظت مسوّدة"))), R.m(["subject_type", "App\\Models\\ChannelAutomation"], ["subject_id", R.prop($automation, "id")])));
return R.m(["ok", true], ["automation", $automation], ["message", null]);
  }

  static async setStatus($automation: any, $status: any): Promise<any> {
let $problem: any; $status = R.s($status); 
if (!F.in_array($status, R.l(ChannelAutomation.PUBLISHED, ChannelAutomation.PAUSED), true)) {
return R.m(["ok", false], ["message", F.__("حال غير معروفة.")]);
}
if ((R.same($status, ChannelAutomation.PUBLISHED) && (($problem = (await ChannelAutomations.unpublishable($automation))) != null))) {
return R.m(["ok", false], ["message", $problem]);
}
(await R.call(R.call($automation, "forceFill", [R.m(["status", $status], ["published_at", (R.same($status, ChannelAutomation.PUBLISHED) ? (R.prop($automation, "published_at") ?? F.now()) : R.prop($automation, "published_at"))])]), "save", []));
(await Activity.log("settings", ((((R.s(ChannelAutomations.label(R.s(R.prop($automation, "channel")))) + " — أتمتة «") + R.s(R.prop($automation, "name"))) + "»: ") + R.s((R.same($status, ChannelAutomation.PUBLISHED) ? "شُغّلت" : "أُوقفت"))), R.m(["subject_type", "App\\Models\\ChannelAutomation"], ["subject_id", R.prop($automation, "id")])));
return R.m(["ok", true], ["message", null]);
  }

  static async skip($business: any, $automation: any, $row: any, $reason: any): Promise<any> {
$reason = R.s($reason); 
(await ChannelAutomations.skipped($business, $automation, ChannelAutomations.WHATSAPP, ChannelAutomations.sourceKey($row), R.s(R.prop($row, "from_phone")), $reason));
(await R.call(R.call($row, "forceFill", [R.m(["reply_status", WhatsAppInboundMessage.SKIPPED], ["reply_reason", F.mb_substr(("automation_" + R.s($reason)), 0, 60)])]), "save", []));
  }

  static async skipped($business: any, $automation: any, $channel: any, $sourceKey: any, $recipient: any, $reason: any): Promise<any> {
$channel = R.s($channel); $sourceKey = R.s($sourceKey); $recipient = R.s($recipient); $reason = R.s($reason); 
(await Contention.attempt((async () => (await ChannelAutomationRun.query().create(R.m(["business_id", R.prop($business, "id")], ["automation_id", R.prop($automation, "id")], ["channel", $channel], ["source_key", $sourceKey], ["recipient", $recipient], ["status", ChannelAutomationRun.SKIPPED], ["reason", F.mb_substr($reason, 0, 60)], ["created_at", F.now()]))))));
  }

  static sourceKey($row: any): any {

return F.mb_substr(("wa:" + R.s(R.prop($row, "wamid"))), 0, 191);
  }

  static async storeLink($business: any): Promise<any> {

return (await Sitemap.root($business));
  }

  static async take($connection: any, $message: any, $row: any): Promise<any> {
let $business: any, $input: any, $automation: any, $from: any, $chat: any, $lang: any, $body: any, $reason: any, $run: any; 
$business = (await Business.query().find(R.prop($connection, "business_id")));
if (!R.t((await ChannelAutomations.available($business)))) {
return false;
}
$input = WhatsAppOrders.input($message);
if ((F.in_array(F.strtolower(R.at($input, "type")), WhatsAppAutoReply.NOT_A_MESSAGE, true) || (R.at($input, "text") === ""))) {
return false;
}
$automation = (await ChannelAutomations.pick(R.int(R.prop($business, "id")), ChannelAutomations.WHATSAPP, R.at($input, "text")));
if (($automation == null)) {
return false;
}
$from = R.s(R.prop($row, "from_phone"));
$chat = (await R.call(R.call(R.call(WhatsAppChat.query().where("business_id", R.prop($business, "id")), "where", ["phone_number_id", R.s(R.prop($connection, "phone_number_id"))]), "where", ["customer_phone", $from]), "first", []));
// ‏‏لغةُ ملفّه أوّلًا، ومن لا نعرف لغتَه فلغةُ ما كتب
$lang = (await WhatsAppAutoReply.languageOf(R.int(R.prop($business, "id")), $from));
$lang = ((F.filled($lang) ? ($lang === "en") : ChannelAutomations.isEnglish(R.at($input, "text"))) ? "en" : "ar");
$body = (await ChannelAutomations.render($automation, $business, $lang, $from, $chat));
$reason = ((await WhatsAppAutoReply.blocked($connection, $row, true)) ?? (((F.trim($body) === "") ? ChannelAutomations.SKIP_EMPTY : null) ?? (await ChannelAutomations.quiet(R.int(R.prop($business, "id")), $from, $automation))));
$run = (($reason == null) ? (await ChannelAutomations.claim($business, $automation, $row)) : null);
if ((($reason == null) && ($run == null))) {
$reason = ChannelAutomations.SKIP_COOLDOWN;
}
if (($reason != null)) {
(await ChannelAutomations.skip($business, $automation, $row, $reason));
return true;
}
(await ChannelAutomations.deliver($business, $connection, $automation, $row, $run, $chat, $body, $lang));
return true;
  }

  static async unpublishable($a: any): Promise<any> {
let $instagram: any, $ar: any, $en: any, $texts: any, $link: any, $text: any; 
$instagram = R.same(R.prop($a, "channel"), ChannelAutomations.INSTAGRAM);
$ar = ChannelAutomations.written($a, "ar");
$en = ChannelAutomations.written($a, "en");
$texts = R.m([R.NEXT, $ar], [R.NEXT, $en], R.spread(F.array_map("strval", R.arr((R.prop($a, "public_replies") ?? R.l())))));
if (R.same(R.prop($a, "match"), KeywordMatch.ANY)) {
if (R.same((await ChannelAutomations.postIds($a)), R.l())) {
return F.__("«أي تعليق» يعمل على منشورات تختارها — اختر منشورًا واحدًا على الأقل.");
}
} else if (R.same(R.arr(R.prop($a, "keywords")), R.l())) {
return F.__("اكتب كلمة واحدة على الأقل يكتبها الزبون.");
}
if ((($ar === "") && ($en === ""))) {
if ((F.filled(R.prop($a, "reply_ar")) || F.filled(R.prop($a, "reply_en")))) {
return F.__("أكمل ما بين القوسين [ ] في نص الرد قبل النشر.");
}
return F.__("اكتب نص الرد قبل النشر.");
}
if (R.t(F.preg_match(ChannelAutomations.PLACEHOLDER, F.implode(" ", $texts)))) {
return F.__("أكمل ما بين القوسين [ ] في نص الرد قبل النشر.");
}
if ((R.t($instagram) && R.t(ChannelAutomations.uses(F.implode(" ", $texts), R.at(ChannelAutomations.VARIABLES, "last_order"))))) {
return F.__("«حالة آخر طلب» لا تعمل على إنستقرام — لا رقم للزبون هناك.");
}
if (R.t($instagram)) {
$link = R.call(F.collect(R.arr((R.prop($a, "buttons") ?? R.l()))), "contains", [(($b: any): any => (F.is_array($b) && R.same((R.at($b, "type") ?? null), ChannelAutomations.BUTTON_LINK)))]);
L6: for (const [, v6] of R.each(R.l($ar, $en))) {
$text = v6;
if (((R.cmp(F.strlen($text), InstagramMessenger.TEXT_BYTES) > 0) || (R.t($link) && (R.cmp(F.mb_strlen($text), InstagramMessenger.BUTTON_TEXT) > 0)))) {
return F.__("النص أطول مما يقبله إنستقرام (نحو 500 حرف عربي) — قصّره.");
}
}
}
return null;
  }

  static async url($url: any, $automation: any, $business: any): Promise<any> {
$url = R.s($url); 
$url = F.trim($url);
if (F.in_array($url, R.at(ChannelAutomations.VARIABLES, "store_link"), true)) {
return (await ChannelAutomations.storeLink($business));
}
if (F.in_array($url, R.at(ChannelAutomations.VARIABLES, "product_link"), true)) {
return (await ChannelAutomations.productLink($business, (await ChannelAutomations.product($automation))));
}
return (R.t(F.preg_match("~^https://[^\\s]+$~i", $url)) ? $url : null);
  }

  static uses($text: any, $tokens: any): any {
let $t: any; $text = R.s($text); 
L7: for (const [, v7] of R.each($tokens)) {
$t = v7;
if (F.str_contains($text, $t)) {
return true;
}
}
return false;
  }

  static async view($business: any, $mayManage: any, $channel: any = ChannelAutomations.WHATSAPP): Promise<any> {
let $instagram: any, $rows: any, $currency: any, $root: any, $theme: any, $counts: any; $mayManage = R.t($mayManage); $channel = R.s($channel); 
$instagram = R.same($channel, ChannelAutomations.INSTAGRAM);
$rows = (await AutomationAccounts.automations(R.int(R.prop($business, "id")), $channel));
$currency = (await Storefront.currency($business));
$root = (await ChannelAutomations.storeLink($business));
$theme = R.same((await Storefront.serves($business)), Storefront.SERVES_THEME);
$counts = R.call((await R.call(R.call(R.call(R.call(ChannelAutomationRun.query().where("business_id", R.prop($business, "id")), "whereIn", ["automation_id", (await R.call($rows, "pluck", ["id"]))]), "selectRaw", ["automation_id, status, count(*) as n, max(created_at) as last_at"]), "groupBy", ["automation_id", "status"]), "get", [])), "groupBy", ["automation_id"]);
return R.m(["available", (R.t($instagram) ? (await InstagramAutomations.available($business)) : (await ChannelAutomations.available($business)))], ["may_manage", $mayManage], ["automations", R.call(R.call((await R.call($rows, "map", [(async ($a: any) => { let $mine: any, $last: any; $mine = (await R.call($counts, "get", [R.prop($a, "id"), F.collect()]));
$last = (await R.call($mine, "max", ["last_at"]));
return R.m(["id", R.prop($a, "id")], ["name", R.prop($a, "name")], ["template", (await R.prop($a, "template"))], ["trigger", R.prop($a, "trigger")], ["posts", F.array_values(R.arr((R.prop($a, "posts") ?? R.l())))], ["public_replies", F.array_values(R.arr((R.prop($a, "public_replies") ?? R.l())))], ["match", R.prop($a, "match")], ["keywords", F.array_values(R.arr(R.prop($a, "keywords")))], ["excluded", F.array_values(R.arr((R.prop($a, "excluded") ?? R.l())))], ["reply_ar", R.s(R.prop($a, "reply_ar"))], ["reply_en", R.s(R.prop($a, "reply_en"))], ["buttons", F.array_values(R.arr((R.prop($a, "buttons") ?? R.l())))], ["attachment_name", R.prop($a, "attachment_name")], ["product_id", R.prop($a, "product_id")], ["status", R.prop($a, "status")], ["cooldown_minutes", R.int(R.prop($a, "cooldown_minutes"))], ["counts", R.m(["matched", R.int((await R.call($mine, "sum", ["n"])))], ["sent", R.int((R.prop(R.call($mine, "firstWhere", ["status", ChannelAutomationRun.SENT]), "n") ?? 0))], ["failed", R.int((R.prop(R.call($mine, "firstWhere", ["status", ChannelAutomationRun.FAILED]), "n") ?? 0))])], ["last_run_at", (R.t($last) ? R.call(Carbon.parse($last), "toIso8601String", []) : null)]); })])), "values", []), "all", [])], ["parked", (await AutomationAccounts.parked(R.int(R.prop($business, "id")), $channel))], ["welcome", ((!R.t($instagram) && R.t((await WhatsAppFeature.canUseOwnNumber($business)))) ? R.m(["enabled", R.at((await WhatsAppAutoReply.settings(R.int(R.prop($business, "id")))), "enabled")], ["state", (await WhatsAppAutoReply.state($business))]) : null)], ["templates", (R.t($instagram) ? ChannelAutomationTemplates.instagram() : ChannelAutomationTemplates.all())], ["products", R.call(R.call(R.call((await R.call(R.call(R.call(R.call(Product.query().where("business_id", R.prop($business, "id")), "where", ["active", true]), "orderBy", ["name"]), "limit", [ChannelAutomations.PICKER_PRODUCTS]), "get", [R.l("id", "name", "price", "active", "published")])), "map", [(($p: any): any => R.m(["id", R.prop($p, "id")], ["name", R.s(R.prop($p, "name"))], ["price", Storefront.amount(R.num(R.prop($p, "price")), $currency)], ["link", (((($root != null) && R.t($theme)) && R.t(R.prop($p, "published"))) ? ((R.s($root) + "/p/") + R.s(R.prop($p, "id"))) : $root)]))]), "values", []), "all", [])], ["context", R.m(["store", R.s(R.prop($business, "name"))], ["store_link", $root])], ["variables", F.array_map((($t: any): any => R.at($t, 0)), (R.t($instagram) ? F.array_diff_key(ChannelAutomations.VARIABLES, R.m(["last_order", true])) : ChannelAutomations.VARIABLES))], ["limits", R.m(["automations", ChannelAutomations.MAX_AUTOMATIONS], ["keywords", ChannelAutomations.MAX_KEYWORDS], ["keyword", ChannelAutomations.MAX_KEYWORD], ["name", ChannelAutomations.MAX_NAME], ["text", ChannelAutomations.MAX_TEXT], ["buttons", ChannelAutomations.maxButtons($channel)], ["button_title", ChannelAutomations.BUTTON_TITLE_MAX], ["cooldown_max", ChannelAutomations.COOLDOWN_MAX], ["posts", ChannelAutomations.MAX_POSTS], ["public_replies", ChannelAutomations.MAX_PUBLIC], ["public_reply", InstagramMessenger.COMMENT_TEXT], ["bytes", (R.t($instagram) ? InstagramMessenger.TEXT_BYTES : null)])]);
  }

  static words($words: any): any {
let $out: any, $w: any, $key: any; 
$out = R.l();
L8: for (const [, v8] of R.each($words)) {
$w = v8;
$w = F.mb_substr(F.trim(R.s($w)), 0, ChannelAutomations.MAX_KEYWORD);
$key = KeywordMatch.normalize($w);
if ((($key !== "") && !F.array_key_exists($key, R.cp($out)))) {
$out = R.put($out, [$key], R.cp($w));
}
}
return F.array_slice(F.array_values(R.cp($out)), 0, ChannelAutomations.MAX_KEYWORDS);
  }
}
R.register(ChannelAutomations)
