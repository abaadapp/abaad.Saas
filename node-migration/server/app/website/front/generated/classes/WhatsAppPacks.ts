// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppMessagePack } from './WhatsAppMessagePack.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppPacks {
  static fqcn = "App\\Support\\WhatsAppPacks"
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(WhatsAppPacks.REQUESTED, WhatsAppPacks.INVOICED)) }
  static get PRICE_KEY(): any { return R.once(this, 'PRICE_KEY', () => "whatsapp_pack_price") }
  static get FALLBACK_PRICE(): any { return R.once(this, 'FALLBACK_PRICE', () => 7.5) }
  static get SIZE_KEY(): any { return R.once(this, 'SIZE_KEY', () => "whatsapp_pack_size") }
  static get FALLBACK_SIZE(): any { return R.once(this, 'FALLBACK_SIZE', () => 500) }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "مطلوبة") }
  static get INVOICED(): any { return R.once(this, 'INVOICED', () => "مصدَّرة") }

  static async open($business: any): Promise<any> {
let $id: any; 
$id = (R.isA($business, "App\\Models\\Business") ? R.prop($business, "id") : $business);
return (await R.call(R.call(R.call(WhatsAppMessagePack.query().where("business_id", $id), "whereIn", ["status", WhatsAppPacks.OPEN]), "latest", ["id"]), "first", []));
  }

  static async price(): Promise<any> {

return F.max(0, R.num(((await WhatsAppPacks.setting(WhatsAppPacks.PRICE_KEY)) ?? WhatsAppPacks.FALLBACK_PRICE)));
  }

  static async setting($key: any): Promise<any> {
let $raw: any; $key = R.s($key); 
$raw = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", $key]), "value", ["value"]));
return ((($raw == null) || ($raw === "")) ? null : R.s($raw));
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
