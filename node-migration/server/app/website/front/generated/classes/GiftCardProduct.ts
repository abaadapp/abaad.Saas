// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { Product } from './Product.js'
import { SalesChannel } from './SalesChannel.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class GiftCardProduct {
  static fqcn = "App\\Support\\Store\\GiftCardProduct"
  static get MAX(): any { return R.once(this, 'MAX', () => FlowerOrder.CARD_MAX) }

  static async cardLine($item: any, $order: any): Promise<any> {
let $loaded: any, $product: any, $note: any; 
$loaded = (R.t(R.call($item, "relationLoaded", ["product"])) ? R.call($item, "getRelation", ["product"]) : null);
$product = ((R.t($loaded) && R.same(R.int(R.prop($loaded, "business_id")), R.int(R.prop($order, "business_id")))) ? $loaded : (R.t(R.prop($item, "product_id")) ? (await R.call(R.call(R.call(Product.query().withTrashed(), "whereKey", [R.prop($item, "product_id")]), "where", ["business_id", R.prop($order, "business_id")]), "first", [])) : null));
if (R.t(R.prop($product, "is_gift_card"))) {
return true;
}
$note = F.trim(R.s(R.prop($item, "note")));
return (($note !== "") && R.t(GiftCardProduct.legacyCardLine($note, $product, $order)));
  }

  static async is($businessId: any, $product: any): Promise<any> {
$businessId = R.int($businessId); 
return ((((R.t(GiftCardProduct.marked($businessId, $product)) && R.t(R.prop($product, "active"))) && R.t(R.prop($product, "published"))) && !R.t(R.call($product, "tracksStock", []))) && ((await R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["is_gift_card", true]), "where", ["active", true]), "where", ["published", true]), "count", [])) === 1));
  }

  static legacyCardLine($note: any, $product: any, $order: any): any {
let $message: any, $whole: any; $note = R.s($note); 
$message = F.trim(R.s(R.prop($order, "card_message")));
if ((!R.same(R.prop($order, "channel"), SalesChannel.WEBSITE) || ($message === ""))) {
return false;
}
$whole = (((R.same($message, $note) || F.str_starts_with($message, (R.s($note) + "\n\n"))) || F.str_ends_with($message, ("\n\n" + R.s($note)))) || F.str_contains($message, (("\n\n" + R.s($note)) + "\n\n")));
return (R.t($whole) && (($product == null) || !R.t(R.call($product, "tracksStock", []))));
  }

  static marked($businessId: any, $product: any): any {
$businessId = R.int($businessId); 
return (((($product != null) && R.t(GiftCardProduct.on($businessId))) && R.same(R.int(R.prop($product, "business_id")), $businessId)) && R.t(R.prop($product, "is_gift_card")));
  }

  static message($raw: any): any {

return (R.t(F.is_scalar($raw)) ? F.trim(F.str_replace("\r\n", "\n", R.s($raw))) : "");
  }

  static on($businessId: any): any {
let $list: any; $businessId = R.int($businessId); 
$list = F.array_map("intval", R.arr(F.config("storefront.ribbon_gift_card_product_businesses", R.l())));
return F.in_array($businessId, $list, true);
  }

  static orderMessage($lines: any): any {
let $texts: any; 
$texts = F.array_values(F.array_unique(F.array_filter(F.array_map((($l: any): any => (R.t((R.at($l, "gift_card") ?? false)) ? R.s(R.at($l, "note")) : "")), $lines))));
return (R.same($texts, R.l()) ? null : F.implode("\n\n", $texts));
  }

  static async paperNote($item: any, $order: any): Promise<any> {
let $note: any; 
$note = F.trim(R.s(R.prop($item, "note")));
if ((($note === "") || R.t((await GiftCardProduct.cardLine($item, $order))))) {
return null;
}
return R.prop($item, "note");
  }

  static async settle($businessId: any, $lines: any): Promise<any> {
let $i: any, $l: any, $text: any; $businessId = R.int($businessId); $lines = R.cp($lines); 
L1: for (const [k1, v1] of R.each($lines)) {
$i = k1;
$l = v1;
if (!R.t((await GiftCardProduct.is($businessId, (R.at($l, "product") ?? null))))) {
if (R.t(GiftCardProduct.marked($businessId, (R.at($l, "product") ?? null)))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("كرت الهدية غير متاح الآن.")])));
}
$lines = R.put($lines, [$i, "note"], R.cp((await NotesAndEdits.productNote($businessId, (R.at($l, "note") ?? null)))));
continue L1;
}
$text = GiftCardProduct.message((R.at($l, "note") ?? null));
if ((R.cmp(F.mb_strlen($text), GiftCardProduct.MAX) > 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("رسالة كرت الهدية أطول من :max حرفًا.", R.m(["max", GiftCardProduct.MAX]))])));
}
$lines = R.put($lines, [$i, "note"], R.cp((($text === "") ? null : $text)));
$lines = R.put($lines, [$i, "gift_card"], true);
}
return $lines;
  }
}
R.register(GiftCardProduct)
