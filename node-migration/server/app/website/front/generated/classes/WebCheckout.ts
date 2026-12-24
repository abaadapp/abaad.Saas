// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderWindow } from './OrderWindow.js'
import { Money } from './Money.js'
import { Product } from './Product.js'
import { WebsiteSoldOut } from './WebsiteSoldOut.js'
import { Shelf } from './Shelf.js'
import { DeliverySchedule } from './DeliverySchedule.js'
import { Coupon } from './Coupon.js'
import { Customers } from './Customers.js'
import { Customer } from './Customer.js'
import { FlowerOrder } from './FlowerOrder.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { PaymentMethods } from './PaymentMethods.js'
import { Paymob } from './Paymob.js'
import { StoreTerms } from './StoreTerms.js'
import { CardIdentity } from './CardIdentity.js'
import { StoreBranches } from './StoreBranches.js'
import { SaleLines } from './SaleLines.js'
import { Business } from './Business.js'
import { CouponLimits } from './CouponLimits.js'
import { PriceMovedAfterPayment } from './PriceMovedAfterPayment.js'
import { GiftCard } from './GiftCard.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderStatus } from './OrderStatus.js'
import { GiftOrders } from './GiftOrders.js'
import { OrderNumbers } from './OrderNumbers.js'
import { Setting } from './Setting.js'
import { Boutiques } from './Boutiques.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { Recipe } from './Recipe.js'
import { StockLedger } from './StockLedger.js'
import { AddonStock } from './AddonStock.js'
import { Transaction } from './Transaction.js'
import { Activity } from './Activity.js'
import { CheckoutFields } from './CheckoutFields.js'
import { Vat } from './Vat.js'
import { ImageVariants } from './ImageVariants.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { EnglishCheckout } from './EnglishCheckout.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { CustomerPhone } from './CustomerPhone.js'
import { R, F, ValidationException, DB, Carbon } from '../../runtime/index.js'
import { Books } from '../../native/books.js'

export class WebCheckout {
  static fqcn = "App\\Support\\Store\\WebCheckout"
  static get MAX_QTY(): any { return R.once(this, 'MAX_QTY', () => 50) }
  static get MAX_LINES(): any { return R.once(this, 'MAX_LINES', () => 40) }
  static get MAX_ADDON_QTY(): any { return R.once(this, 'MAX_ADDON_QTY', () => 20) }
  static get PAY_CARD(): any { return R.once(this, 'PAY_CARD', () => "card") }
  static get SLOT(): any { return R.once(this, 'SLOT', () => "_slot") }
  static get BRANCH(): any { return R.once(this, 'BRANCH', () => "_branch") }
  static get BOUTIQUE_PRICES(): any { return R.once(this, 'BOUTIQUE_PRICES', () => "_boutique_prices") }
  static get PAY_COD(): any { return R.once(this, 'PAY_COD', () => "cod") }
  static get PAY_TRANSFER(): any { return R.once(this, 'PAY_TRANSFER', () => "transfer") }
  static get MAX_ADDONS(): any { return R.once(this, 'MAX_ADDONS', () => 20) }

  static async accepts($business: any, $settling: any = null): Promise<any> {
let $bid: any; 
$bid = R.int(R.prop($business, "id"));
return (((R.call($business, "storefrontTheme", []) != null) && (R.t((await WebCheckout.settles($bid, $settling))) || R.t((await OrderWindow.open($bid))))) && !R.same((await WebCheckout.payments($bid, $settling)), R.l()));
  }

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

  static async assertAccepting($business: any, $lang: any, $settling: any = null): Promise<any> {
let $bid: any, $closed: any; $lang = R.s($lang); 
if (R.t((await WebCheckout.accepts($business, $settling)))) {
return null;
}
$bid = R.int(R.prop($business, "id"));
$closed = (!R.t((await WebCheckout.settles($bid, $settling))) && !R.t((await OrderWindow.open($bid))));
R.raise(ValidationException.withMessages(R.m(["items", (R.t($closed) ? (await OrderWindow.message($bid, $lang)) : F.__("المتجر لا يستقبل طلبات من الموقع الآن."))])));
  }

  static async assertAgreed($bid: any, $form: any, $quote: any): Promise<any> {
let $agreed: any; $bid = R.int($bid); 
$agreed = (R.at($form, "agreed_total") ?? null);
if ((($agreed == null) || ($agreed === ""))) {
return null;
}
if (R.same(R.int(F.round((R.num($agreed) * 1000))), R.int(F.round((R.num(R.at($quote, "total")) * 1000))))) {
return null;
}
R.raise(ValidationException.withMessages(R.m(["total", F.__("تغيّر إجمالي طلبك إلى :total — راجعه ثمّ أكّد الطلب مرّة أخرى.", R.m(["total", Money.format(R.num(R.at($quote, "total")), (await Money.of($bid)))]))])));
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

  static async chosenSlot($bid: any, $form: any, $settling: any = false): Promise<any> {
let $fulfil: any, $date: any, $id: any; $bid = R.int($bid); $settling = R.t($settling); 
if (!R.t((await DeliverySchedule.on($bid)))) {
return null;
}
$fulfil = R.s((R.at($form, "fulfil") ?? ""));
$date = (R.at($form, "date") ?? null);
$id = (R.at($form, "slot") ?? null);
if (R.t($settling)) {
return (await DeliverySchedule.lookup($bid, $fulfil, $date, $id));
}
return ((await DeliverySchedule.pick($bid, $fulfil, $date, $id)) ?? R.raise(ValidationException.withMessages(R.m(["slot", F.__("هذه الفترة لم تعد متاحة — اختر فترة أخرى.")]))));
  }

  static async coupon($bid: any, $code: any, $subtotal: any, $lock: any): Promise<any> {
let $coupon: any, $error: any; $bid = R.int($bid); if ($code != null) $code = R.s($code); $subtotal = R.num($subtotal); $lock = R.t($lock); 
$code = F.trim(R.s($code));
if (($code === "")) {
return R.l(null, 0, null);
}
$coupon = (await R.call((await R.call(R.call(Coupon.query().where("business_id", $bid), "whereRaw", ["UPPER(code) = ?", R.l(F.strtoupper($code))]), "when", [$lock, (($q: any): any => R.call($q, "lockForUpdate", []))])), "first", []));
$error = ((!R.t($coupon)) ? F.__("كود الخصم غير صحيح") : (!R.t(R.prop($coupon, "active"))) ? F.__("هذا الكوبون موقوف") : (R.t(R.call($coupon, "isExpired", []))) ? F.__("انتهت صلاحية الكوبون") : (((R.prop($coupon, "max_uses") != null) && (R.cmp(R.prop($coupon, "used_count"), R.prop($coupon, "max_uses")) >= 0))) ? F.__("انتهت مرات استخدام الكوبون") : ((R.cmp($subtotal, R.num(R.prop($coupon, "min_order"))) < 0)) ? F.__("الحد الأدنى للطلب :amount", R.m(["amount", Money.format(R.num(R.prop($coupon, "min_order")), (await Money.of($bid)))])) : null);
if (($error != null)) {
return R.l(null, 0, $error);
}
return R.l($coupon, F.round(F.min(R.num(R.call($coupon, "discountFor", [$subtotal])), $subtotal), 3), null);
  }

  static async customer($bid: any, $form: any, $lang: any): Promise<any> {
let $existing: any, $data: any; $bid = R.int($bid); $lang = R.s($lang); 
$existing = (await WebCheckout.existingCustomer($bid, R.at($form, "phone")));
if (R.t($existing)) {
if ((R.prop($existing, "language") == null)) {
(await R.call(R.call($existing, "forceFill", [R.m(["language", (F.in_array($lang, R.l("ar", "en"), true) ? $lang : "ar")])]), "save", []));
}
return (await R.call($existing, "refresh", []));
}
$data = Customers.asEntered(R.m(["business_id", $bid], ["name", F.trim(R.at($form, "name"))], ["phone", F.trim(R.at($form, "phone"))], ["language", (F.in_array($lang, R.l("ar", "en"), true) ? $lang : "ar")]));
return (await Customer.query().create($data));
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

  static async existingCustomer($bid: any, $phone: any): Promise<any> {
let $wanted: any, $found: any; $bid = R.int($bid); if ($phone != null) $phone = R.s($phone); 
if (F.blank($phone)) {
return null;
}
$wanted = WhatsAppPhone.normalize($phone);
$found = (await R.call((await R.call(R.call(R.call(Customer.query().where("business_id", $bid), "whereNotNull", ["phone"]), "where", ["phone", "!=", ""]), "get", [R.l("id", "name", "name_en", "phone", "language")])), "first", [(($c: any): any => (R.same(R.s(R.prop($c, "phone")), R.s($phone)) || (($wanted != null) && R.same(WhatsAppPhone.normalize(R.prop($c, "phone")), $wanted))))]));
return (R.t($found) ? (await Customer.query().find(R.prop($found, "id"))) : null);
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

  static async payments($businessId: any, $settling: any = null): Promise<any> {
let $s: any, $out: any; $businessId = R.int($businessId); 
$s = (await WebCheckout.settings($businessId));
$out = R.l();
if (R.t(R.at($s, "cod"))) {
$out = R.put($out, [WebCheckout.PAY_COD], R.cp(PaymentMethods.CASH));
}
if (R.t(R.at($s, "transfer"))) {
$out = R.put($out, [WebCheckout.PAY_TRANSFER], R.cp(PaymentMethods.TRANSFER));
}
if ((R.t((await Paymob.enabled($businessId))) || R.t((await WebCheckout.settles($businessId, $settling))))) {
$out = R.put($out, [WebCheckout.PAY_CARD], R.cp(PaymentMethods.CARD));
}
return $out;
  }

  static async place($business: any, $payload: any, $lang: any = "ar", $paid: any = false, $intent: any = null): Promise<any> {
let $bid: any, $settling: any, $form: any, $terms: any, $slot: any; $lang = R.s($lang); $paid = R.t($paid); 
$bid = R.int(R.prop($business, "id"));
$settling = ((R.t($paid) && R.t((await WebCheckout.settles($bid, $intent)))) ? $intent : null);
if (!R.t($paid)) {
$payload = WebCheckout.untrusted($payload);
}
(await WebCheckout.assertAccepting($business, $lang, $settling));
$form = (await WebCheckout.validated($bid, $payload, $settling));
if (!R.t($paid)) {
(await StoreTerms.check($bid, $payload, $lang));
}
$terms = (await StoreTerms.columns($bid, (R.t($paid) ? (R.at($payload, StoreTerms.STAMP) ?? null) : (await StoreTerms.stamp($bid, $lang)))));
$slot = (R.t($paid) ? (DeliverySchedule.fromSnapshot((R.at($payload, WebCheckout.SLOT) ?? null)) ?? (await WebCheckout.chosenSlot($bid, $form, true))) : (await WebCheckout.chosenSlot($bid, $form)));
return (await DB.transaction((async () => { let $q: any, $lines: any, $branch: any, $branchId: any, $branchName: any, $customer: any, $couponKey: any, $why: any, $agreed: any, $same: any, $charged: any, $now: any, $method: any, _t1c1: any, $scheduled: any, $until: any, $wantsCard: any, $order: any, $boutiqueOf: any, $idx: any, $l: any, $item: any, $a: any, $row: any, $sale: any, $recipeUse: any, $pid: any, $qty: any, $by: any, $e: any; $q = (await WebCheckout.quote($business, R.add($payload, R.m(["fulfil", R.at($form, "fulfil")])), true, (await WebCheckout.settles($bid, $settling))));
$lines = R.at($q, "_lines");
if (!R.t($paid)) {
(await CardIdentity.check($bid, $form, $lines));
}
$branch = (R.t($paid) ? (R.call((await StoreBranches.live($bid)), "firstWhere", ["id", R.int((R.at($payload, WebCheckout.BRANCH) ?? 0))]) ?? (await StoreBranches.resolve($bid, R.at($form, "fulfil"), (R.at($form, StoreBranches.FIELD) ?? null), false))) : (await StoreBranches.resolve($bid, R.at($form, "fulfil"), (R.at($form, StoreBranches.FIELD) ?? null))));
$branchId = R.prop($branch, "id");
$branchName = (R.prop($branch, "name") ?? "الفرع الرئيسي");
(await R.call(new SaleLines($bid), "assertStock", [$lines, $branchId]));
(await R.call(R.call(Business.query().whereKey($bid), "lockForUpdate", []), "first", []));
$customer = (await WebCheckout.customer($bid, $form, $lang));
$couponKey = CouponLimits.identity($customer, R.at($form, "phone"));
if ((R.t(R.at($q, "_coupon")) && R.t(($why = (await CouponLimits.refusal(R.at($q, "_coupon"), $couponKey, R.prop($customer, "id"), $intent)))))) {
R.raise(ValidationException.withMessages(R.m(["promo", $why])));
}
if ((!R.t($paid) && (R.at($q, "promo_error") != null))) {
$agreed = (R.at($form, "agreed_total") ?? null);
$same = (($agreed != null) && R.same(R.int(F.round((R.num($agreed) * 1000))), R.int(F.round((R.num(R.at($q, "total")) * 1000)))));
if (!R.t($same)) {
R.raise(ValidationException.withMessages(R.m(["promo", F.__(":why الإجمالي الجديد :total — أكّد الطلب مرّة أخرى للموافقة عليه.", R.m(["why", R.at($q, "promo_error")], ["total", Money.format(R.num(R.at($q, "total")), (await Money.of($bid)))]))])));
}
}
if (!R.t($paid)) {
(await WebCheckout.assertAgreed($bid, $form, $q));
}
if ((R.t($paid) && ($intent != null))) {
$charged = R.int(F.round((R.num(R.prop($intent, "amount")) * 1000)));
$now = R.int(F.round((R.num(R.at($q, "total")) * 1000)));
if (!R.same($charged, $now)) {
R.raise(new PriceMovedAfterPayment($charged, $now));
}
}
$method = R.at((await WebCheckout.payments($bid, $settling)), R.at($form, "pay"));
(_t1c1 = (($slot != null) ? DeliverySchedule.bounds($slot) : R.l(WebCheckout.scheduledFor($form), null)), $scheduled = R.at(_t1c1, 0), $until = R.at(_t1c1, 1), _t1c1);
$wantsCard = (await GiftCard.wanted($bid, $payload));
$order = (await R.call(new OrderNumbers($bid), "createNumbered", [R.add(R.add(R.add(R.add(R.m(["business_id", $bid], ["customer_name", R.prop($customer, "name")], ["customer_name_en", R.prop($customer, "name_en")], ["customer_id", R.prop($customer, "id")], ["employee_name", F.__("الموقع الإلكتروني")], ["user_id", null], ["branch_id", $branchId], ["branch", $branchName], ["pos_device_id", null], ["channel", SalesChannel.WEBSITE], ["bank_account_id", null], ["payment_method", $method], ["payment_status", (R.t($paid) ? "مدفوع" : "غير مدفوع")], ["subtotal", R.at($q, "subtotal")], ["discount", R.at($q, "discount")], ["coupon_code", R.prop(R.at($q, "_coupon"), "code")], ["coupon_discount", R.at($q, "discount")], ["tax", R.at($q, "tax")], ["delivery_fee", R.at($q, "delivery")], ["total", R.at($q, "total")], ["ordered_at", F.now()], ["status", OrderStatus.PENDING], ["notes", (F.filled((R.at($form, "notes") ?? null)) ? F.trim(F.str_replace("\r\n", "\n", R.s(R.at($form, "notes")))) : null)], ["delivery_slot", (R.at($slot, "id") ?? null)], ["scheduled_until", R.call($until, "toDateTimeString", [], true)]), $terms), (await GiftOrders.columns($bid, $form))), GiftCard.columns($wantsCard, (R.at($form, "card_align") ?? null), (R.t($wantsCard) ? (await GiftCard.keep($bid, (R.at($form, "card_file") ?? null), (R.at($form, "card_file_name") ?? null))) : null))), (await FlowerOrder.attributes(R.m(["fulfillment_type", R.at($form, "fulfil")], ["recipient_name", (F.filled((R.at($form, "recipient_name") ?? null)) ? R.at($form, "recipient_name") : R.at($form, "name"))], ["recipient_phone", (F.filled((R.at($form, "recipient_phone") ?? null)) ? R.at($form, "recipient_phone") : R.at($form, "phone"))], ["sender_name", R.at($form, "name")], ["scheduled_for", R.call($scheduled, "toDateTimeString", [], true)], ["card_message", (R.t(GiftCardProduct.on($bid)) ? GiftCardProduct.orderMessage($lines) : (R.at($form, "card") ?? null))], ["delivery_address", (R.same(R.at($form, "fulfil"), FlowerOrder.DELIVERY) ? F.trim(((R.s((R.at($form, "area") ?? "")) + " — ") + R.s((R.at($form, "address") ?? ""))), " —\t") : null)], ["delivery_notes", (($slot != null) ? DeliverySchedule.label($slot, "ar") : (R.at($form, "slot") ?? null))])))), (await R.call(new OrderNumbers($bid), "salePrefix", [])), F.max(1, R.int(((await R.call(R.call(Setting.query().where("business_id", $bid), "where", ["key", "inv_start"]), "value", ["value"])) ?? 1)))]));
$boutiqueOf = (await Boutiques.attribute($bid, $lines));
L5: for (const [k5, v5] of R.each(F.array_values($lines))) {
$idx = k5;
$l = v5;
$item = (await R.call(R.call($order, "items", []), "create", [R.m(["product_id", R.prop(R.at($l, "product"), "id")], ["variant_id", R.prop(R.at($l, "variant"), "id")], ["variant_name", R.prop(R.at($l, "variant"), "name")], ["variant_sku", R.prop(R.at($l, "variant"), "sku")], ["name", R.at($l, "name")], ["price", R.at($l, "price")], R.spread(Boutiques.itemColumns((R.at($boutiqueOf, $idx) ?? null), R.num((R.at($l, "cost") ?? 0)))), ["quantity", R.at($l, "qty")], ["note", (R.at($l, "note") ?? null)], ["total", F.round((R.num(R.at($l, "price")) * R.num(R.at($l, "qty"))), 3)], ["addons_total", R.num((R.at($l, "addons_total") ?? 0))], ["custom_details", null])]));
(await BoutiqueDues.forItem($order, $item, $l));
L6: for (const [, v6] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v6;
$row = (await R.call((await R.call($item, "addons", [])), "create", [(await SaleLines.addonRow($a))]));
(await BoutiqueDues.forAddon($order, $item, $row, $a));
}
}
$sale = R.l();
$recipeUse = R.l();
L7: for (const [, v7] of R.each($lines)) {
$l = v7;
if (!R.t(R.at($l, "product"))) {
continue L7;
}
if (R.t((R.at($l, "no_stock") ?? false))) {
continue L7;
}
if (!R.t((R.at($l, "has_recipe") ?? false))) {
$sale = R.put($sale, [R.prop(R.at($l, "product"), "id")], R.cp(R.add((R.at($sale, R.prop(R.at($l, "product"), "id")) ?? 0), R.at($l, "qty"))));
continue L7;
}
L8: for (const [k8, v8] of R.each((await Recipe.consumptionFor(R.at($l, "product"), (R.at($l, "variant") ?? null), R.at($l, "qty"), R.at($l, "recipe"))))) {
$pid = k8;
$qty = v8;
$recipeUse = R.put($recipeUse, [$pid], R.cp(R.add((R.at($recipeUse, $pid) ?? 0), $qty)));
}
}
$by = F.__("الموقع الإلكتروني");
(await StockLedger.move($bid, $branchId, F.array_map((($n: any): any => (-R.num($n))), R.cp($sale)), "بيع", $by));
(await StockLedger.move($bid, $branchId, F.array_map((($n: any): any => (-R.num(Recipe.units($n)))), R.cp($recipeUse)), StockLedger.RECIPE, $by, R.prop($order, "number")));
(await StockLedger.move($bid, $branchId, F.array_map((($n: any): any => (-R.num($n))), AddonStock.units(SaleLines.addonConsumption($lines))), StockLedger.ADDON, $by, R.prop($order, "number")));
if (R.t(R.at($q, "_coupon"))) {
(await R.call(R.at($q, "_coupon"), "increment", ["used_count"]));
(await CouponLimits.record(R.at($q, "_coupon"), $order, $couponKey, R.prop($customer, "id"), $intent));
}
(await Transaction.query().create(R.m(["business_id", $bid], ["order_id", R.prop($order, "id")], ["reference", R.prop($order, "number")], ["description", ("مبيعات الموقع الإلكتروني — " + R.s(R.prop($order, "customer_name")))], ["kind", Transaction.WEB_SALE], ["method", $method], ["bank_account_id", null], ["type", "دخل"], ["amount", R.prop($order, "total")], ["tax_amount", (R.prop($order, "tax") ?? 0)], ["employee_name", $by], ["occurred_at", (R.prop($order, "ordered_at") ?? F.now())])));
try {
(await Books.recordSale($order));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "App\\Exceptions\\LedgerRefused")) {
$e = err;
(await Activity.log("updated", ((("تعذّر ترحيل قيد البيع " + R.s(R.prop($order, "number"))) + ": ") + R.s(R.call($e, "getMessage", []))), R.m(["business_id", $bid], ["subject_id", R.prop($order, "id")], ["subject_type", "order"])));
} else throw err
}
(await Activity.log("checkout", ((("طلبٌ من الموقع " + R.s(R.prop($order, "number"))) + " بقيمة ") + R.s(Money.format(R.num(R.prop($order, "total")), (await Money.of($bid))))), R.m(["business_id", $bid], ["subject_id", R.prop($order, "id")])));
return $order; })));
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

  static scheduledFor($form: any): any {
let $day: any, $slot: any, $m: any, $h: any, $mer: any; 
if (!F.filled((R.at($form, "date") ?? null))) {
return null;
}
$day = R.call(Carbon.parse(R.at($form, "date")), "startOfDay", []);
$slot = R.s((R.at($form, "slot") ?? ""));
if (R.t(F.preg_match("/(\\d{1,2})\\s*(am|pm|ص|م)?/iu", $slot, (m: any) => ($m = m)))) {
$h = R.int(R.at($m, 1));
$mer = F.mb_strtolower((R.at($m, 2) ?? ""));
if ((F.in_array($mer, R.l("pm", "م"), true) && (R.cmp($h, 12) < 0))) {
$h = R.add($h, 12);
}
return R.call(R.call($day, "copy", []), "setTime", [F.min(23, R.cp($h)), 0]);
}
return R.call(R.call($day, "copy", []), "setTime", [9, 0]);
  }

  static async settings($businessId: any): Promise<any> {
let $site: any, $list: any, _t1: any; $businessId = R.int($businessId); 
$site = (await MarketingSettings.group($businessId, "website"));
$list = (($raw: any): any => { let _t1c1: any; $raw = R.s($raw); return F.array_values(F.array_filter(F.array_map("trim", (R.t(_t1c1 = F.preg_split("/[\\n,،]+/u", $raw)) ? _t1c1 : R.l())))) });
return R.m(["fee", F.round(F.max(0, R.num((R.t(_t1 = R.at($site, "store_delivery_fee")) ? _t1 : 0))), 3)], ["free_over", ((R.at($site, "store_free_delivery_over") !== "") ? F.round(R.num(R.at($site, "store_free_delivery_over")), 3) : null)], ["areas", $list(R.s(R.at($site, "store_delivery_areas")))], ["slots", $list(R.s(R.at($site, "store_delivery_slots")))], ["hours", F.trim(R.s(R.at($site, "store_hours")))], ["note", F.trim(R.s(R.at($site, "store_delivery_note")))], ["note_en", F.trim(R.s((R.at($site, "store_delivery_note_en") ?? "")))], ["image_note", F.trim(R.s(R.at($site, "store_image_note")))], ["image_note_en", F.trim(R.s((R.at($site, "store_image_note_en") ?? "")))], ["area_note", F.trim(R.s((R.at($site, "store_delivery_area_note") ?? "")))], ["area_note_en", F.trim(R.s((R.at($site, "store_delivery_area_note_en") ?? "")))], ["cod", ((R.at($site, "store_pay_cod") ?? "1") === "1")], ["transfer", ((R.at($site, "store_pay_transfer") ?? "0") === "1")], ["bank", F.trim(R.s(R.at($site, "store_bank")))], ["allow_orders", ((R.at($site, "store_allow_orders") ?? "1") === "1")]);
  }

  static async settles($bid: any, $intent: any): Promise<any> {
$bid = R.int($bid); 
return (($intent != null) && R.t((await R.call(R.call(R.call(R.call(StorePaymentIntent.query().whereKey(R.prop($intent, "id")), "where", ["business_id", $bid]), "where", ["status", StorePaymentIntent.PAID]), "whereNotNull", ["provider_transaction_id"]), "exists", []))));
  }

  static text($value: any): any {

return (R.t(F.is_scalar($value)) ? F.trim(R.s($value)) : "");
  }

  static async toCard($business: any, $payload: any, $lang: any = "ar"): Promise<any> {
let $bid: any, $form: any, $quote: any, $branch: any, $customer: any, $couponKey: any, $intent: any, $e: any; $payload = R.cp($payload); $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$payload = R.cp(WebCheckout.untrusted(R.cp($payload)));
(await WebCheckout.assertAccepting($business, $lang));
$form = (await WebCheckout.validated($bid, R.cp($payload)));
$quote = (await WebCheckout.quote($business, R.add($payload, R.m(["fulfil", R.at($form, "fulfil")]))));
(await WebCheckout.assertAgreed($bid, $form, $quote));
$branch = (await StoreBranches.resolve($bid, R.at($form, "fulfil"), (R.at($form, StoreBranches.FIELD) ?? null)));
(await R.call(new SaleLines($bid), "assertStock", [R.at($quote, "_lines"), R.prop($branch, "id")]));
(await CardIdentity.check($bid, $form, R.at($quote, "_lines")));
(await StoreTerms.check($bid, R.cp($payload), $lang));
$payload = R.put($payload, [StoreTerms.STAMP], R.cp((await StoreTerms.stamp($bid, $lang))));
$payload = R.put($payload, [WebCheckout.SLOT], R.cp((await WebCheckout.chosenSlot($bid, $form))));
$payload = R.put($payload, [WebCheckout.BRANCH], R.cp(R.prop($branch, "id")));
$payload = R.put($payload, [WebCheckout.BOUTIQUE_PRICES], R.cp(BoutiqueDues.pinned(R.at($quote, "_lines"))));
$customer = (R.t(R.at($quote, "_coupon")) ? (await WebCheckout.existingCustomer($bid, R.at($form, "phone"))) : null);
$couponKey = (R.t(R.at($quote, "_coupon")) ? CouponLimits.identity($customer, R.at($form, "phone")) : null);
$intent = (await DB.transaction((($payload: any): any => (async () => { let $intent: any, $why: any; $intent = (await Paymob.prepare($business, R.cp($payload), $quote, $lang));
if ((R.t(R.at($quote, "_coupon")) && R.t(($why = (await CouponLimits.hold(R.at($quote, "_coupon"), $intent, $couponKey, R.prop($customer, "id"))))))) {
R.raise(ValidationException.withMessages(R.m(["promo", $why])));
}
return $intent; }))(R.cp($payload))));
try {
return R.at((await Paymob.start($business, $intent, R.cp($payload), $quote)), "url");
} catch (err: any) {
R.fatal(err);
{
$e = err;
(await CouponLimits.releaseReservation($intent));
R.raise($e);
}
}
  }

  static token($order: any): any {

return F.substr(F.hash_hmac("sha256", ((("web-order:" + R.s(R.prop($order, "id"))) + ":") + R.s(R.prop($order, "number"))), R.s(F.config("app.key"))), 0, 20);
  }

  static untrusted($payload: any): any {

return F.array_filter($payload, (($key: any): any => !F.str_starts_with(R.s($key), "_")), 2);
  }

  static async validated($bid: any, $payload: any, $settling: any = null): Promise<any> {
let $settings: any, $payments: any, $gifts: any, $field: any, _t1: any, $rules: any, $phoneWhy: any, $v: any; $bid = R.int($bid); 
$settings = (await WebCheckout.settings($bid));
$payments = (await WebCheckout.payments($bid, $settling));
$gifts = (await GiftOrders.on($bid));
$field = (async ($name: any, $rules: any) => { let _t1c1: any; $name = R.s($name); return (_t1c1 = (await CheckoutFields.state($bid, $name)), (R.same(_t1c1, CheckoutFields.OFF)) ? null : (R.same(_t1c1, CheckoutFields.REQUIRED)) ? F.array_merge(R.l("required"), $rules) : F.array_merge(R.l("nullable"), $rules)) });
$rules = F.array_filter(R.add(R.add(R.add(R.m(["name", EnglishCheckout.rules($bid, R.l("required", "string", "max:120"), EnglishCheckout.NAME)], ["phone", R.l("required", "string", "max:32", "regex:/^[0-9+()\\-\\s]{8,}$/")], ["fulfil", R.l("required", ("in:" + F.implode(",", (($settling != null) ? FlowerOrder.FULFILLMENT : (await CheckoutFields.fulfilments($bid))))))], ["area", (R.t((await CheckoutFields.shows($bid, "area"))) ? R.l("nullable", "string", "max:120") : null)], ["address", EnglishCheckout.rules($bid, (R.t((await CheckoutFields.shows($bid, "address"))) ? R.l("nullable", "string", "max:500") : null), EnglishCheckout.ADDRESS)], ["date", (($settling != null) ? R.l("nullable", "date") : (await $field("date", R.l("date", "after_or_equal:today", ("before_or_equal:" + R.s(R.call(R.call(F.today(), "addDays", [(await CheckoutFields.maxDays($bid))]), "toDateString", [])))))))], ["slot", (($settling != null) ? R.l("nullable", "string", "max:60") : (await $field("slot", R.l("string", "max:60"))))], ["card", R.l("nullable", "string", ("max:" + R.s(FlowerOrder.CARD_MAX)))], ["pay", R.l("required", ("in:" + F.implode(",", (R.t(_t1 = F.array_keys($payments)) ? _t1 : R.l("-")))))], [StoreBranches.FIELD, R.l("nullable", "integer", "min:1")], ["recipient_name", EnglishCheckout.rules($bid, ((await $field("recipient", R.l("string", "max:120"))) ?? (R.t($gifts) ? R.l("nullable", "string", "max:120") : null)), EnglishCheckout.NAME)], ["recipient_phone", (R.t((await CheckoutFields.shows($bid, "recipient"))) ? F.array_merge(R.l((R.t((await CheckoutFields.requires($bid, "recipient"))) ? "required" : "nullable")), F.array_slice(FlowerOrder.PHONE_RULE, 1)) : (R.t($gifts) ? FlowerOrder.PHONE_RULE : null))], ["agreed_total", R.l("nullable", "numeric", "min:0")], ["gift_card", R.l("nullable", "boolean")], ["card_align", R.l("nullable", ("in:" + F.implode(",", GiftCard.ALIGNS)))], ["card_file", R.l("nullable", "string", "max:64")], ["card_file_name", R.l("nullable", "string", "max:160")]), (await GiftOrders.rules($bid))), (await CardIdentity.rules($bid))), (await NotesAndEdits.checkoutRules($bid))));
$phoneWhy = ((($settling == null) && F.is_string((R.at($payload, "phone") ?? null))) ? CustomerPhone.refusal(R.at($payload, "phone")) : null);
$v = F.validator($payload, $rules, R.add(R.add(R.m(["name.required", F.__("اكتب اسمك.")], ["phone.required", F.__("اكتب رقم هاتفك.")], ["phone.regex", ($phoneWhy ?? F.__("رقم الهاتف غير صحيح."))], ["date.required", F.__("اختر موعد التسليم.")], ["date.after_or_equal", F.__("الموعد لا يكون في الماضي.")], ["pay.in", F.__("اختر وسيلة الدفع.")]), EnglishCheckout.messages()), NotesAndEdits.checkoutMessages()));
(await R.call($v, "after", [(async ($v: any) => { let $why: any, $hasText: any, $hasFile: any, $f: any, $msg: any, $scheduled: any, $list: any, $days: any, $day: any; if (((($settling == null) && !R.t(R.call(R.call($v, "errors", []), "has", ["phone"]))) && !R.t(WhatsAppPhone.isValid(R.s(R.at($payload, "phone")))))) {
R.call(R.call($v, "errors", []), "add", ["phone", F.__("رقم الهاتف غير صحيح.")]);
} else if (((($settling == null) && !R.t(R.call(R.call($v, "errors", []), "has", ["phone"]))) && (($why = CustomerPhone.refusal(R.s(R.at($payload, "phone")))) != null))) {
R.call(R.call($v, "errors", []), "add", ["phone", $why]);
}
if ((R.t(F.filter_var((R.at($payload, "gift_card") ?? false), 258)) && !R.t((await GiftCard.enabled($bid))))) {
R.call(R.call($v, "errors", []), "add", ["gift_card", F.__("كرت الهدية غير متاح في هذا المتجر.")]);
}
$hasText = (WebCheckout.text((R.at($payload, "card") ?? "")) !== "");
$hasFile = (WebCheckout.text((R.at($payload, "card_file") ?? "")) !== "");
if ((R.t($hasText) && R.t($hasFile))) {
R.call(R.call($v, "errors", []), "add", ["card", F.__("اختر طريقةً واحدة للكرت: رسالةً تكتبها أو ملفًّا ترفعه.")]);
}
if (R.same(WebCheckout.text((R.at($payload, "fulfil") ?? null)), FlowerOrder.DELIVERY)) {
L9: for (const [k9, v9] of R.each(R.m(["address", F.__("اكتب العنوان بالتفصيل.")], ["area", F.__("اختر المنطقة.")]))) {
$f = k9;
$msg = v9;
if ((R.t((await CheckoutFields.requires($bid, $f))) && (WebCheckout.text((R.at($payload, $f) ?? "")) === ""))) {
R.call(R.call($v, "errors", []), "add", [$f, $msg]);
}
}
}
(await GiftOrders.after($v, $bid, $payload));
$scheduled = (await DeliverySchedule.on($bid));
L10: for (const [k10, v10] of R.each(R.m(["area", R.l("areas", F.__("اختر المنطقة."))], ["slot", R.l("slots", F.__("اختر وقت التسليم."))]))) {
$f = k10;
$list = R.at(v10, 0); $msg = R.at(v10, 1);
if ((($settling != null) || (($f === "slot") && R.t($scheduled)))) {
continue L10;
}
if ((((!R.same(R.at($settings, $list), R.l()) && R.t((await CheckoutFields.shows($bid, $f)))) && F.filled((R.at($payload, $f) ?? null))) && !F.in_array(F.trim(R.s(R.at($payload, $f))), R.at($settings, $list), true))) {
R.call(R.call($v, "errors", []), "add", [$f, $msg]);
}
}
if (((($settling == null) && R.t($scheduled)) && !R.t(R.call(R.call($v, "errors", []), "hasAny", [R.l("fulfil", "date", "slot")])))) {
$days = (await DeliverySchedule.days($bid, WebCheckout.text((R.at($payload, "fulfil") ?? ""))));
$day = R.call(F.collect($days), "firstWhere", ["date", WebCheckout.text((R.at($payload, "date") ?? ""))]);
if (($day == null)) {
R.call(R.call($v, "errors", []), "add", ["date", F.__("اختر يومًا متاحًا للتسليم.")]);
} else if (!R.t(R.call(F.collect(R.at($day, "slots")), "contains", ["id", WebCheckout.text((R.at($payload, "slot") ?? ""))]))) {
R.call(R.call($v, "errors", []), "add", ["slot", F.__("هذه الفترة لم تعد متاحة — اختر فترة أخرى.")]);
}
} })]));
return (await R.call($v, "validate", []));
  }
}
R.register(WebCheckout)
