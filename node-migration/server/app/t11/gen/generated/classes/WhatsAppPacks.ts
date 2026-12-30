// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMessagePack } from './WhatsAppMessagePack.js'
import { Billing } from './Billing.js'
import { Invoice } from './Invoice.js'
import { PlatformPaper } from './PlatformPaper.js'
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { Business } from './Business.js'
import { WhatsAppQuota } from './WhatsAppQuota.js'
import { R, F, DB } from '../../runtime/index.js'

export class WhatsAppPacks {
  static fqcn = "App\\Support\\WhatsAppPacks"
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(WhatsAppPacks.REQUESTED, WhatsAppPacks.INVOICED)) }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "مطلوبة") }
  static get INVOICED(): any { return R.once(this, 'INVOICED', () => "مصدَّرة") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }
  static get PRICE_KEY(): any { return R.once(this, 'PRICE_KEY', () => "whatsapp_pack_price") }
  static get FALLBACK_PRICE(): any { return R.once(this, 'FALLBACK_PRICE', () => 7.5) }
  static get SIZE_KEY(): any { return R.once(this, 'SIZE_KEY', () => "whatsapp_pack_size") }
  static get FALLBACK_SIZE(): any { return R.once(this, 'FALLBACK_SIZE', () => 500) }
  static get PAID(): any { return R.once(this, 'PAID', () => "مدفوعة") }

  static async approve($pack: any): Promise<any> {

return (await DB.transaction((($pack$0: any): any => (async () => { let $invoice: any; let $pack: any = R.cp($pack$0); $pack = (await R.call(R.call(WhatsAppMessagePack.query().whereKey(R.prop($pack, "id")), "lockForUpdate", []), "first", []));
if (!R.same(R.prop($pack, "status"), WhatsAppPacks.REQUESTED)) {
return null;
}
$invoice = (await Invoice.query().create(R.m(["number", (await Billing.nextNumber(R.int(R.prop($pack, "business_id"))))], ["business_id", R.prop($pack, "business_id")], ["plan_id", null], ["amount", R.num(R.prop($pack, "amount"))], ["issued_at", F.now()], ["status", Billing.UNPAID], ["kind", Billing.KIND_MESSAGES], ["note", (R.s((await R.prop($pack, "messages"))) + " رسالة واتساب")])));
(await PlatformPaper.freeze($invoice, "messages", R.l(R.m(["type", "messages"], ["code", "messages"], ["unit", R.num(R.prop($pack, "amount"))], ["recurring", false], ["name", (await PlatformPaper.worded("حزمة رسائل واتساب — :n رسالة", R.m(["n", (await R.prop($pack, "messages"))])))]))));
(await R.call($pack, "update", [R.m(["status", WhatsAppPacks.INVOICED], ["invoice_id", R.prop($invoice, "id")])]));
(await Activity.log("created", ("أُصدرت فاتورة حزمة رسائل: " + R.s(R.prop($invoice, "number"))), R.m(["business_id", null], ["subject_id", R.prop($pack, "business_id")], ["subject_type", "business"])));
return (await R.call($pack, "fresh", [])); }))(R.cp($pack))));
  }

  static async cancel($pack: any): Promise<any> {

if (!F.in_array(R.prop($pack, "status"), WhatsAppPacks.OPEN, true)) {
return $pack;
}
(await R.call($pack, "update", [R.m(["status", WhatsAppPacks.CANCELLED], ["decided_at", F.now()])]));
(await Activity.log("deleted", "أُلغي طلب حزمة رسائل واتساب", R.m(["business_id", null], ["subject_id", R.prop($pack, "business_id")], ["subject_type", "business"])));
return (await R.call($pack, "fresh", []));
  }

  static async forPlatform($business: any, $limit: any = 10): Promise<any> {
$limit = R.int($limit); 
return R.call((await R.call((await R.call(R.call(R.call(R.call(WhatsAppMessagePack.query().with("invoice:id,number"), "where", ["business_id", R.prop($business, "id")]), "latest", ["id"]), "limit", [$limit]), "get", [])), "map", [(async ($p: any) => R.m(["id", R.prop($p, "id")], ["messages", R.int((await R.prop($p, "messages")))], ["amount", R.num(R.prop($p, "amount"))], ["status", R.prop($p, "status")], ["invoice_number", R.prop((await R.prop($p, "invoice")), "number")], ["requested_by_name", R.prop($p, "requested_by_name")], ["created_at", R.call(R.prop($p, "created_at"), "format", ["Y-m-d"], true)]))])), "all", []);
  }

  static async open($business: any): Promise<any> {
let $id: any; 
$id = (R.isA($business, "App\\Models\\Business") ? R.prop($business, "id") : $business);
return (await R.call(R.call(R.call(WhatsAppMessagePack.query().where("business_id", $id), "whereIn", ["status", WhatsAppPacks.OPEN]), "latest", ["id"]), "first", []));
  }

  static async price(): Promise<any> {

return F.max(0, R.num(((await WhatsAppPacks.setting(WhatsAppPacks.PRICE_KEY)) ?? WhatsAppPacks.FALLBACK_PRICE)));
  }

  static async request($business: any, $byName: any = null): Promise<any> {
if ($byName != null) $byName = R.s($byName); 
return (await DB.transaction((async () => { let $open: any, $pack: any; if (R.t(($open = (await WhatsAppPacks.open($business))))) {
return R.m(["pack", $open], ["created", false]);
}
$pack = (await WhatsAppMessagePack.query().create(R.m(["business_id", R.prop($business, "id")], ["messages", (await WhatsAppPacks.size())], ["amount", (await WhatsAppPacks.price())], ["status", WhatsAppPacks.REQUESTED], ["requested_by_name", $byName])));
(await Activity.log("created", (("طلب حزمة رسائل واتساب: " + R.s((await R.prop($pack, "messages")))) + " رسالة"), R.m(["business_id", R.prop($business, "id")], ["subject_id", R.prop($pack, "id")])));
return R.m(["pack", $pack], ["created", true]); })));
  }

  static async setting($key: any): Promise<any> {
let $raw: any; $key = R.s($key); 
$raw = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return ((($raw == null) || ($raw === "")) ? null : R.s($raw));
  }

  static async settle($invoice: any): Promise<any> {
let $pack: any, $business: any; 
$pack = (await R.call(R.call(WhatsAppMessagePack.query().where("invoice_id", R.prop($invoice, "id")), "where", ["status", WhatsAppPacks.INVOICED]), "first", []));
if (!R.t($pack)) {
return null;
}
$business = (await Business.query().find(R.prop($pack, "business_id")));
if (!R.t($business)) {
return null;
}
(await WhatsAppQuota.grant($business, R.int((await R.prop($pack, "messages")))));
(await R.call($pack, "update", [R.m(["status", WhatsAppPacks.PAID], ["decided_at", F.now()])]));
(await Activity.log("created", (((("أُضيفت " + R.s((await R.prop($pack, "messages")))) + " رسالة إلى رصيد «") + R.s(R.prop($business, "name"))) + "»"), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
  }

  static async size(): Promise<any> {

return F.max(1, R.int(((await WhatsAppPacks.setting(WhatsAppPacks.SIZE_KEY)) ?? WhatsAppPacks.FALLBACK_SIZE)));
  }

  static async view($business: any): Promise<any> {
let $pack: any; 
$pack = (await WhatsAppPacks.open($business));
return R.m(["size", (await WhatsAppPacks.size())], ["price", (await WhatsAppPacks.price())], ["status", R.prop($pack, "status")], ["invoice_number", R.prop((await R.prop($pack, "invoice")), "number")], ["requested_at", R.call(R.prop($pack, "created_at"), "format", ["Y-m-d"], true)]);
  }
}
R.register(WhatsAppPacks)
