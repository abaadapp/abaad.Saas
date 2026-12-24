// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Product } from './Product.js'
import { WebsiteSoldOut } from './WebsiteSoldOut.js'
import { Shelf } from './Shelf.js'
import { Coupon } from './Coupon.js'
import { Money } from './Money.js'
import { FlowerOrder } from './FlowerOrder.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { SaleLines } from './SaleLines.js'
import { StoreBranches } from './StoreBranches.js'
import { GiftCard } from './GiftCard.js'
import { CheckoutFields } from './CheckoutFields.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { Vat } from './Vat.js'
import { ImageVariants } from './ImageVariants.js'
import { MarketingSettings } from './MarketingSettings.js'
import { R, F, ValidationException } from '../../runtime/index.js'

export class WebCheckout {
  static fqcn = "App\\Support\\Store\\WebCheckout"
  static get BOUTIQUE_PRICES(): any { return R.once(this, 'BOUTIQUE_PRICES', () => "_boutique_prices") }
  static get MAX_ADDONS(): any { return R.once(this, 'MAX_ADDONS', () => 20) }
  static get MAX_LINES(): any { return R.once(this, 'MAX_LINES', () => 40) }
  static get MAX_QTY(): any { return R.once(this, 'MAX_QTY', () => 50) }
  static get MAX_ADDON_QTY(): any { return R.once(this, 'MAX_ADDON_QTY', () => 20) }

  static async addons($raw: any): Promise<any> {
let $qty: any, $a: any, $id: any, $n: any; 
$qty = R.l();
L1: for (const [, v1] of R.each((F.is_array($raw) ? $raw : R.l()))) {
$a = v1;
$id = ((await F.is_array($a)) ? R.int((R.at($a, "id") ?? 0)) : 0);
$n = ((await F.is_array($a)) ? R.int((R.at($a, "qty") ?? 1)) : 0);
if (((R.cmp($id, 0) > 0) && (R.cmp($n, 0) > 0))) {
$qty = R.put($qty, [$id], R.cp(F.min(WebCheckout.MAX_ADDON_QTY, R.add((R.at($qty, $id) ?? 0), $n))));
}
}
if ((R.cmp(F.count(R.cp($qty)), WebCheckout.MAX_ADDONS) > 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("لا يتّسع الصنفُ الواحد لأكثر من :max إضافة.", R.m(["max", WebCheckout.MAX_ADDONS]))])));
}
return F.array_map((($id: any, $n: any): any => R.m(["addon_id", $id], ["qty", $n])), F.array_keys(R.cp($qty)), R.cp($qty));
  }

  static async assertPublished($bid: any, $lines: any, $settling: any = false, $fromWhatsApp: any = false): Promise<any> {
let $ids: any, $shown: any, $hidden: any, $out: any, $l: any, $available: any; $bid = R.int($bid); $settling = R.t($settling); $fromWhatsApp = R.t($fromWhatsApp); 
$ids = R.call(R.call(R.call(R.call(F.collect($lines), "map", [(($l: any): any => R.prop(R.at($l, "product"), "id"))]), "filter", []), "unique", []), "values", []);
$shown = (R.t($settling) ? R.call($ids, "all", []) : R.call((await R.call(R.call(R.call(Product.query().where("business_id", $bid), "whereIn", ["id", $ids]), "where", ["published", true]), "pluck", ["id"])), "all", []));
$hidden = R.call($ids, "diff", [$shown]);
if ((R.t(R.call($hidden, "isNotEmpty", [])) || R.t(R.call(F.collect($lines), "contains", [(($l: any): any => !R.t(R.at($l, "product")))])))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("صنفٌ في سلّتك لم يعد متاحًا — أزله وأعد المحاولة.")])));
}
if (((!R.t($settling) && !R.t($fromWhatsApp)) && R.t(WebsiteSoldOut.allowed($bid)))) {
$out = R.call((await R.call(R.call(R.call(Product.query().where("business_id", $bid), "whereIn", ["id", $ids]), "where", ["website_sold_out", true]), "pluck", ["id"])), "all", []);
L2: for (const [, v2] of R.each($lines)) {
$l = v2;
if (F.in_array(R.int(R.prop(R.at($l, "product"), "id")), $out, true)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name» نفدت كميته — أزله من سلّتك ثمّ أكمل الطلب.", R.m(["name", R.at($l, "name")]))])));
}
}
}
$available = (await Shelf.availability($bid, R.call($ids, "all", [])));
L3: for (const [, v3] of R.each($lines)) {
$l = v3;
if (!R.t((R.at($available, R.int(R.prop(R.at($l, "product"), "id"))) ?? false))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name» نفد من المتجر.", R.m(["name", R.at($l, "name")]))])));
}
}
  }

  static async coupon($bid: any, $code: any, $subtotal: any, $lock: any): Promise<any> {
let $coupon: any, $error: any; $bid = R.int($bid); if ($code != null) $code = R.s($code); $subtotal = R.num($subtotal); $lock = R.t($lock); 
$code = F.trim(R.s($code));
if (($code === "")) {
return R.l(null, 0, null);
}
$coupon = (await R.call(R.call(R.call(Coupon.query().where("business_id", $bid), "whereRaw", ["UPPER(code) = ?", R.l(F.strtoupper($code))]), "when", [$lock, (($q: any): any => R.call($q, "lockForUpdate", []))]), "first", []));
$error = ((!R.t($coupon)) ? F.__("كود الخصم غير صحيح") : (!R.t(R.prop($coupon, "active"))) ? F.__("هذا الكوبون موقوف") : (R.t(R.call($coupon, "isExpired", []))) ? F.__("انتهت صلاحية الكوبون") : (((R.prop($coupon, "max_uses") != null) && (R.cmp(R.prop($coupon, "used_count"), R.prop($coupon, "max_uses")) >= 0))) ? F.__("انتهت مرات استخدام الكوبون") : ((R.cmp($subtotal, R.num(R.prop($coupon, "min_order"))) < 0)) ? F.__("الحد الأدنى للطلب :amount", R.m(["amount", Money.format(R.num(R.prop($coupon, "min_order")), (await Money.of($bid)))])) : null);
if (($error != null)) {
return R.l(null, 0, $error);
}
return R.l($coupon, F.round(F.min(R.num(R.call($coupon, "discountFor", [$subtotal])), $subtotal), 3), null);
  }

  static deliveryFee($settings: any, $fulfil: any, $subtotal: any): any {
$fulfil = R.s($fulfil); $subtotal = R.num($subtotal); 
if ((R.same($fulfil, FlowerOrder.PICKUP) || (R.cmp($subtotal, 0) <= 0))) {
return 0;
}
if (((R.at($settings, "free_over") != null) && (R.cmp($subtotal, R.at($settings, "free_over")) >= 0))) {
return 0;
}
return R.at($settings, "fee");
  }

  static async items($raw: any): Promise<any> {
let $items: any, $i: any, $id: any, $qty: any; 
$raw = F.array_values((F.is_array($raw) ? $raw : R.l()));
if ((R.cmp(F.count($raw), WebCheckout.MAX_LINES) > 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("السلة لا تتّسع لأكثر من :max صنفًا مختلفًا — احذف صنفًا ثم أعد المحاولة.", R.m(["max", WebCheckout.MAX_LINES]))])));
}
$items = R.l();
L4: for (const [, v4] of R.each($raw)) {
$i = v4;
$id = R.int((R.at($i, "id") ?? 0));
$qty = R.int((R.at($i, "qty") ?? 0));
if (((R.cmp($id, 0) <= 0) || (R.cmp($qty, 0) <= 0))) {
continue L4;
}
$items = R.put($items, [R.NEXT], R.m(["id", $id], ["variant_id", (!!R.t(R.at($i, "variant_id")) ? R.int(R.at($i, "variant_id")) : null)], ["qty", F.min(WebCheckout.MAX_QTY, $qty)], ["name", ""], ["note", GiftCardProduct.message((R.at($i, "note") ?? null))], ["addons", (await WebCheckout.addons((R.at($i, "addons") ?? null)))]));
}
if (R.same($items, R.l())) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("السلة فارغة")])));
}
return $items;
  }

  static async quote($business: any, $payload: any, $lock: any = false, $settling: any = false, $fromWhatsApp: any = false): Promise<any> {
let $bid: any, $items: any, $sale: any, $lines: any, $subtotal: any, $promo: any, _t1: any, $coupon: any, $discount: any, $promoError: any, $tax: any, $offered: any, $asked: any, $fallback: any, $fulfil: any, $settings: any, $delivery: any, $total: any; $lock = R.t($lock); $settling = R.t($settling); $fromWhatsApp = R.t($fromWhatsApp); 
$bid = R.int(R.prop($business, "id"));
$items = (await WebCheckout.items((R.at($payload, "items") ?? R.l())));
$sale = new SaleLines($bid);
if (R.t($settling)) {
R.call($sale, "pinBoutiquePrices", [R.arr((R.at($payload, WebCheckout.BOUTIQUE_PRICES) ?? R.l()))]);
}
$lines = R.cp((await R.call($sale, "priceItems", [$items, (R.t($settling) ? SaleLines.SETTLING : SaleLines.WEBSITE)])));
if (R.t($lock)) {
$lines = R.cp((await R.call($sale, "lockShelves", [R.cp($lines), (R.t($settling) ? SaleLines.SETTLING : SaleLines.WEBSITE)])));
}
(await WebCheckout.assertPublished($bid, R.cp($lines), $settling, $fromWhatsApp));
if (!R.t($settling)) {
(await R.call($sale, "assertStock", [F.array_map((($l: any): any => R.m(["product", null], ["qty", R.int(R.at($l, "qty"))], ["addons", (R.at($l, "addons") ?? R.l())])), R.cp($lines)), R.prop((await StoreBranches.resolve($bid, WebCheckout.text((R.at($payload, "fulfil") ?? "")), (R.at($payload, StoreBranches.FIELD) ?? null), false)), "id")]));
}
$lines = R.cp((await GiftCardProduct.settle($bid, R.cp($lines))));
if (R.t((await GiftCard.wanted($bid, $payload)))) {
$lines = R.put($lines, [R.NEXT], R.cp((await GiftCard.line($bid))));
}
$subtotal = F.round((await R.call(F.collect(R.cp($lines)), "sum", [(($l: any): any => R.add((R.num(R.at($l, "price")) * R.num(R.at($l, "qty"))), (R.at($l, "addons_total") ?? 0)))])), 3);
$promo = (R.t((await CheckoutFields.shows($bid, "promo"))) ? WebCheckout.text((R.at($payload, "promo") ?? null)) : null);
(_t1 = (await WebCheckout.coupon($bid, $promo, $subtotal, $lock)), $coupon = R.at(_t1, 0), $discount = R.at(_t1, 1), $promoError = R.at(_t1, 2), _t1);
if (!R.t($settling)) {
(await BoutiqueDues.assertCovered($bid, R.cp($lines), $subtotal, $discount));
}
$tax = (await R.call($sale, "taxFor", [R.cp($lines), $subtotal, $discount]));
if (R.t((await Vat.inclusive($bid)))) {
$subtotal = F.round((R.num($subtotal) - R.num($tax)), 3);
}
$offered = (await CheckoutFields.fulfilments($bid));
$asked = WebCheckout.text((R.at($payload, "fulfil") ?? ""));
$fallback = (F.in_array(FlowerOrder.DELIVERY, $offered, true) ? FlowerOrder.DELIVERY : R.at($offered, 0));
$fulfil = (F.in_array($asked, $offered, true) ? $asked : $fallback);
$settings = (await WebCheckout.settings($bid));
$delivery = WebCheckout.deliveryFee($settings, $fulfil, $subtotal);
$total = F.round(R.add(R.add(F.max(0, (R.num($subtotal) - R.num($discount))), $tax), $delivery), 3);
return R.m(["lines", F.array_map((($l: any, $i: any): any => (void $i, R.m(["id", R.int(R.prop(R.at($l, "product"), "id"))], ["variant_id", R.prop(R.at($l, "variant"), "id")], ["name", R.at($l, "name")], ["name_en", R.prop(R.at($l, "product"), "name_en")], ["variant", R.prop(R.at($l, "variant"), "name")], ["variant_en", R.prop(R.at($l, "variant"), "name_en")], ["image", ImageVariants.url(R.s(R.call(R.at($l, "product"), "getRawOriginal", ["image"])), ImageVariants.THUMB)], ["price", R.num(R.at($l, "price"))], ["qty", R.int(R.at($l, "qty"))], ["line", F.round(R.add((R.num(R.at($l, "price")) * R.num(R.at($l, "qty"))), (R.at($l, "addons_total") ?? 0)), 3)], ["addons", F.array_map((($a: any): any => R.m(["id", R.int(R.prop(R.at($a, "addon"), "id"))], ["name", R.prop(R.at($a, "addon"), "name")], ["name_en", R.prop(R.at($a, "addon"), "name_en")], ["qty", R.int(R.at($a, "qty"))], ["price", R.num(R.at($a, "price"))], ["total", R.num(R.at($a, "total"))])), F.array_values((R.at($l, "addons") ?? R.l())))], ["gift_card", R.t((R.at($l, "gift_card") ?? false))], ["note", (R.at($l, "note") ?? null)]))), R.cp($lines), F.array_keys(R.cp($lines)))], ["subtotal", $subtotal], ["discount", $discount], ["delivery", $delivery], ["tax", $tax], ["total", $total], ["coupon", R.prop($coupon, "code")], ["promo_error", $promoError], ["free_over", R.at($settings, "free_over")], ["fulfil", $fulfil], ["_lines", R.cp($lines)], ["_coupon", $coupon]);
  }

  static async settings($businessId: any): Promise<any> {
let $site: any, $list: any, _t1: any; $businessId = R.int($businessId); 
$site = (await MarketingSettings.group($businessId, "website"));
$list = (($raw: any): any => { let _t1c1: any; $raw = R.s($raw); return F.array_values(F.array_filter(F.array_map("trim", (R.t(_t1c1 = F.preg_split("/[\\n,،]+/u", $raw)) ? _t1c1 : R.l())))) });
return R.m(["fee", F.round(F.max(0, R.num((R.t(_t1 = R.at($site, "store_delivery_fee")) ? _t1 : 0))), 3)], ["free_over", ((R.at($site, "store_free_delivery_over") !== "") ? F.round(R.num(R.at($site, "store_free_delivery_over")), 3) : null)], ["areas", $list(R.s(R.at($site, "store_delivery_areas")))], ["slots", $list(R.s(R.at($site, "store_delivery_slots")))], ["hours", F.trim(R.s(R.at($site, "store_hours")))], ["note", F.trim(R.s(R.at($site, "store_delivery_note")))], ["note_en", F.trim(R.s((R.at($site, "store_delivery_note_en") ?? "")))], ["image_note", F.trim(R.s(R.at($site, "store_image_note")))], ["image_note_en", F.trim(R.s((R.at($site, "store_image_note_en") ?? "")))], ["area_note", F.trim(R.s((R.at($site, "store_delivery_area_note") ?? "")))], ["area_note_en", F.trim(R.s((R.at($site, "store_delivery_area_note_en") ?? "")))], ["cod", ((R.at($site, "store_pay_cod") ?? "1") === "1")], ["transfer", ((R.at($site, "store_pay_transfer") ?? "0") === "1")], ["bank", F.trim(R.s(R.at($site, "store_bank")))], ["allow_orders", ((R.at($site, "store_allow_orders") ?? "1") === "1")]);
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }
}
R.register(WebCheckout)
