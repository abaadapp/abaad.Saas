// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { Product } from './Product.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class GiftCardProduct {
  static fqcn = "App\\Support\\Store\\GiftCardProduct"
  static get MAX(): any { return R.once(this, 'MAX', () => FlowerOrder.CARD_MAX) }

  static async is($businessId: any, $product: any): Promise<any> {
$businessId = R.int($businessId); 
return ((((R.t(GiftCardProduct.marked($businessId, $product)) && R.t(R.prop($product, "active"))) && R.t(R.prop($product, "published"))) && !R.t(R.call($product, "tracksStock", []))) && ((await R.call(R.call(R.call(R.call(Product.query().where("business_id", $businessId), "where", ["is_gift_card", true]), "where", ["active", true]), "where", ["published", true]), "count", [])) === 1));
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
