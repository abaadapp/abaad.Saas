// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOrderTexts } from './WhatsAppOrderTexts.js'
import { Storefront } from './Storefront.js'
import { Money } from './Money.js'
import { Customer } from './Customer.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { Customers } from './Customers.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { WhatsAppOrderPriceChanged } from './WhatsAppOrderPriceChanged.js'
import { InvoiceStock } from './InvoiceStock.js'
import { StockLedger } from './StockLedger.js'
import { WhatsAppOrderSession } from './WhatsAppOrderSession.js'
import { CustomerFlags } from './CustomerFlags.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { ProductName } from './ProductName.js'
import { StoreBranches } from './StoreBranches.js'
import { FlowerOrder } from './FlowerOrder.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { Vat } from './Vat.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { WebCheckout } from './WebCheckout.js'
import { Refusal } from './Refusal.js'
import { WhatsAppOrderReplies } from './WhatsAppOrderReplies.js'
import { DeliverySchedule } from './DeliverySchedule.js'
import { ShopClock } from './ShopClock.js'
import { R, F, RuntimeException, DB, Validator, Carbon } from '../../runtime/index.js'

export class WhatsAppOrderCheckout {
  static fqcn = "App\\Support\\WhatsAppOrderCheckout"
  static get FORM_TOKEN(): any { return R.once(this, 'FORM_TOKEN', () => "whatsapp-order:") }

  static async cartText($business: any, $cart: any, $lang: any): Promise<any> {
let $currency: any, $lines: any, $quote: any, $line: any; $lang = R.s($lang); 
if (R.same($cart, R.l())) {
return WhatsAppOrderTexts.say($lang, "cart_emptied");
}
$currency = (await Storefront.currency($business));
$lines = R.l(WhatsAppOrderTexts.say($lang, "cart_head"));
try {
$quote = (await WhatsAppOrderCheckout.quote($business, $cart, R.l()));
} catch (err: any) {
R.fatal(err);
{
return WhatsAppOrderTexts.say($lang, "cart_head");
}
}
L1: for (const [, v1] of R.each(R.at($quote, "lines"))) {
$line = v1;
$lines = R.put($lines, [R.NEXT], R.cp(WhatsAppOrderCheckout.lineText($line, $lang, $currency)));
}
$lines = R.put($lines, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "cart_total", R.m(["total", Money.format((R.num(R.at($quote, "subtotal")) + R.num(R.at($quote, "tax"))), $currency)]))));
return F.implode("\n", R.cp($lines));
  }

  static async customer($business: any, $session: any): Promise<any> {
let $bid: any, $phone: any, $known: any, $found: any, $d: any, _t1: any; 
$bid = R.int(R.prop($business, "id"));
$phone = R.s(R.prop($session, "customer_phone"));
if (R.t(R.prop($session, "customer_id"))) {
$known = (await R.call(Customer.query().where("business_id", $bid), "find", [R.prop($session, "customer_id")]));
if (R.t($known)) {
return $known;
}
}
$found = (await R.call((await R.call(R.call(R.call(R.call(Customer.query().where("business_id", $bid), "whereNotNull", ["phone"]), "where", ["phone", "!=", ""]), "orderBy", ["id"]), "get", [R.l("id", "phone")])), "first", [(($c: any): any => R.same(WhatsAppPhone.normalize(R.prop($c, "phone")), $phone))]));
if (R.t($found)) {
return (await Customer.query().find(R.prop($found, "id")));
}
$d = R.arr(R.prop($session, "details"));
return (await Customer.query().create(Customers.asEntered(R.m(["business_id", $bid], ["name", (R.t(_t1 = F.trim(R.s((R.at($d, "name") ?? "")))) ? _t1 : WhatsAppOrders.localPhone($phone))], ["phone", WhatsAppOrders.localPhone($phone)], ["language", ((R.prop($session, "language") === "en") ? "en" : "ar")]))));
  }

  static async invoice($business: any, $session: any): Promise<any> {
let $bid: any, $preview: any, $preparation: any, $e: any, $twin: any; 
$bid = R.int(R.prop($business, "id"));
if ((R.prop($session, "customer_invoice_id") != null)) {
return (await R.call(CustomerInvoice.query().where("business_id", $bid), "findOrFail", [R.prop($session, "customer_invoice_id")]));
}
$preview = (await WhatsAppOrderCheckout.preview($business, $session));
if ((F.abs((R.num(R.at(R.at($preview, "totals"), "total")) - R.num(R.prop($session, "total")))) > 0.0005)) {
R.raise(new WhatsAppOrderPriceChanged($preview));
}
$preparation = (await WhatsAppOrderCheckout.preparation($business, $session, $preview));
try {
return (await DB.transaction((async () => { let $locked: any, $customer: any, $invoice: any; (await StockLedger.lockShelves($bid, (await InvoiceStock.shelvesOf($bid, R.at($preview, "items")))));
$locked = (await R.call(R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($locked, "customer_invoice_id") != null)) {
return (await R.call(CustomerInvoice.query().where("business_id", $bid), "findOrFail", [R.prop($locked, "customer_invoice_id")]));
}
$customer = (await WhatsAppOrderCheckout.customer($business, $locked));
(await CustomerFlags.assertSellable($customer, (await CustomerFlags.settings($bid)), null, null, "customer_id"));
$invoice = (await CustomerInvoices.create($bid, $customer, R.m(["branch_id", R.at($preparation, "branch_id")], ["notes", F.__("طلب عبر واتساب")]), R.at($preview, "items")));
(await R.call(R.call($invoice, "forceFill", [R.m(["form_token", (R.s(WhatsAppOrderCheckout.FORM_TOKEN) + R.s(R.prop($locked, "id")))])]), "save", []));
(await CustomerInvoicePreparations.save($invoice, $preparation));
$invoice = (await CustomerInvoices.issue($invoice));
if ((F.abs((R.num(R.prop($invoice, "total")) - R.num(R.prop($locked, "total")))) > 0.0005)) {
R.raise(new RuntimeException(F.__("مبلغ الفاتورة لا يطابق ما وافق عليه العميل.")));
}
(await R.call(R.call($locked, "forceFill", [R.m(["customer_invoice_id", R.prop($invoice, "id")], ["customer_id", R.prop($customer, "id")])]), "save", []));
R.call($session, "forceFill", [R.m(["customer_invoice_id", R.prop($invoice, "id")], ["customer_id", R.prop($customer, "id")])]);
return $invoice; })));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\QueryException")) {
$e = err;
$twin = (await R.call(R.call(CustomerInvoice.query().where("business_id", $bid), "where", ["form_token", (R.s(WhatsAppOrderCheckout.FORM_TOKEN) + R.s(R.prop($session, "id")))]), "first", []));
if (($twin == null)) {
R.raise($e);
}
(await R.call(WhatsAppOrderSession.query().whereKey(R.prop($session, "id")), "update", [R.m(["customer_invoice_id", R.prop($twin, "id")])]));
R.call($session, "forceFill", [R.m(["customer_invoice_id", R.prop($twin, "id")])]);
return $twin;
} else throw err
}
  }

  static lineText($line: any, $lang: any, $currency: any): any {
let $name: any, $variant: any, $text: any, $a: any; $lang = R.s($lang); 
$name = ProductName.display(R.s(R.at($line, "name")), (R.at($line, "name_en") ?? null), $lang);
$variant = ((($lang === "en") && F.filled((R.at($line, "variant_en") ?? null))) ? R.at($line, "variant_en") : (R.at($line, "variant") ?? null));
$text = (((((("• " + R.s(R.at($line, "qty"))) + " × ") + R.s($name)) + R.s((R.t($variant) ? ((" (" + R.s($variant)) + ")") : ""))) + " — ") + R.s(Money.format(R.num(R.at($line, "line")), $currency)));
L2: for (const [, v2] of R.each((R.at($line, "addons") ?? R.l()))) {
$a = v2;
$text = R.s($text) + ((("\n   + " + R.s(ProductName.display(R.s(R.at($a, "name")), (R.at($a, "name_en") ?? null), $lang))) + " ×") + R.s(R.at($a, "qty")));
}
if ((R.t((R.at($line, "gift_card") ?? false)) || F.filled((R.at($line, "note") ?? null)))) {
$text = R.s($text) + (("\n   «" + F.mb_substr(R.s(R.at($line, "note")), 0, 120)) + "»");
}
return $text;
  }

  static payload($cart: any, $details: any): any {

return R.m(["items", F.array_map((($l: any): any => R.m(["id", R.int(R.at($l, "product_id"))], ["variant_id", (R.at($l, "variant_id") ?? null)], ["qty", R.int(R.at($l, "qty"))], ["note", (R.at($l, "note") ?? null)], ["addons", F.array_map((($a: any): any => R.m(["id", R.int(R.at($a, "id"))], ["qty", R.int(R.at($a, "qty"))])), F.array_values(R.arr((R.at($l, "addons") ?? R.l()))))])), F.array_values($cart))], ["fulfil", (R.at($details, "fulfil") ?? null)], [StoreBranches.FIELD, (R.at($details, "branch_id") ?? null)]);
  }

  static async preparation($business: any, $session: any, $preview: any): Promise<any> {
let $bid: any, $d: any, $fulfil: any, $delivery: any, $self: any, $buyerPhone: any, $branch: any, _t1: any, $when: any, $label: any, $address: any, $card: any, $input: any; 
$bid = R.int(R.prop($business, "id"));
$d = R.arr(R.prop($session, "details"));
$fulfil = R.s((R.at($d, "fulfil") ?? FlowerOrder.DELIVERY));
$delivery = R.same($fulfil, FlowerOrder.DELIVERY);
$self = ((R.at($d, "recipient_self") ?? true) !== false);
$buyerPhone = WhatsAppOrders.localPhone(R.s(R.prop($session, "customer_phone")));
$branch = (R.t($delivery) ? (await StoreBranches.resolve($bid, $fulfil, null, false)) : (await StoreBranches.resolve($bid, $fulfil, (R.at($d, "branch_id") ?? null), false)));
$branch ??= (await StoreBranches.default($bid));
if (($branch == null)) {
R.raise(new RuntimeException(F.__("لا فرعَ يُجهَّز فيه الطلب.")));
}
(_t1 = (await WhatsAppOrderCheckout.when($bid, $fulfil, $d)), $when = R.at(_t1, 0), $label = R.at(_t1, 1), _t1);
$address = F.trim(F.implode(" — ", F.array_filter(R.l(F.trim(R.s((R.at($d, "area") ?? ""))), F.trim(R.s((R.at($d, "address") ?? "")))))));
$card = (F.filled((R.at($d, "card_message") ?? null)) ? R.s(R.at($d, "card_message")) : GiftCardProduct.orderMessage((R.at(R.at($preview, "quote"), "_lines") ?? R.l())));
$input = R.m(["enabled", true], ["fulfillment_type", $fulfil], ["branch_id", R.int(R.prop($branch, "id"))], ["scheduled_for", R.call($when, "format", ["Y-m-d H:i:s"])], ["recipient_name", (R.t($self) ? R.s((R.at($d, "name") ?? "")) : R.s((R.at($d, "recipient_name") ?? "")))], ["recipient_phone", (R.t($self) ? $buyerPhone : R.s((R.at($d, "recipient_phone") ?? "")))], ["delivery_address", (R.t($delivery) ? (($address !== "") ? $address : F.__("يُؤكَّد العنوان مع العميل")) : null)], ["delivery_notes", $label], ["internal_notes", F.__("طلب عبر واتساب — من :phone", R.m(["phone", $buyerPhone]))], ["is_gift", R.t((R.at($d, "is_gift") ?? false))], ["occasion_type", (F.filled((R.at($d, "occasion") ?? null)) ? R.s(R.at($d, "occasion")) : null)], ["card_message", ((await F.filled($card)) ? $card : null)], ["sender_name", R.s((R.at($d, "name") ?? ""))], ["hide_sender", R.t((R.at($d, "hide_sender") ?? false))], ["card_identity_confirmed", R.t((R.at($d, "card_identity_confirmed") ?? false))]);
return R.add((await R.call(Validator.make($input, (await CustomerInvoicePreparations.rules($bid, "")), R.l(), CustomerInvoicePreparations.attributes("")), "validate", [])), R.m(["enabled", true]));
  }

  static async preview($business: any, $session: any): Promise<any> {
let $bid: any, $quote: any, $items: any, $line: any, $product: any, $variant: any, $expanded: any; 
$bid = R.int(R.prop($business, "id"));
$quote = (await WhatsAppOrderCheckout.quote($business, R.arr(R.prop($session, "cart")), R.arr(R.prop($session, "details"))));
$items = R.l();
L3: for (const [, v3] of R.each(R.at($quote, "_lines"))) {
$line = v3;
$product = (R.at($line, "product") ?? null);
if (($product == null)) {
R.raise(new RuntimeException(F.__("بندٌ لا صنفَ له في السلّة.")));
}
$variant = (R.at($line, "variant") ?? null);
$items = R.put($items, [R.NEXT], R.m(["product_id", R.int(R.prop($product, "id"))], ["variant_id", R.prop($variant, "id")], ["description", (R.s(R.prop($product, "name")) + R.s((R.t($variant) ? (" — " + R.s(R.prop($variant, "name"))) : "")))], ["quantity", R.int(R.at($line, "qty"))], ["unit_price", R.num(R.at($line, "price"))], ["tax_rate", (await Vat.rateFor($product, $bid))], ["note", (R.at($line, "note") ?? null)], ["addons", F.array_map((($a: any): any => R.m(["addon_id", R.int(R.prop(R.at($a, "addon"), "id"))], ["quantity", R.int(R.at($a, "qty"))])), F.array_values((R.at($line, "addons") ?? R.l())))]));
}
if ((R.num(R.at($quote, "delivery")) > 0)) {
$items = R.put($items, [R.NEXT], R.m(["description", F.__("رسوم التوصيل")], ["quantity", 1], ["unit_price", R.num(R.at($quote, "delivery"))], ["tax_rate", 0]));
}
$expanded = (await InvoiceLineDetails.expand($bid, R.cp($items)));
return R.m(["quote", $quote], ["items", $expanded], ["totals", (await CustomerInvoices.compute($bid, $expanded))]);
  }

  static async quote($business: any, $cart: any, $details: any): Promise<any> {

return (await WebCheckout.quote($business, WhatsAppOrderCheckout.payload($cart, $details), undefined, undefined, true));
  }

  static async reason($e: any): Promise<any> {

if (R.isA($e, "Illuminate\\Validation\\ValidationException")) {
return R.s(((await R.call(R.call(F.collect(R.call($e, "errors", [])), "flatten", []), "first", [])) ?? R.call($e, "getMessage", [])));
}
return Refusal.message($e);
  }

  static async summary($business: any, $session: any, $preview: any, $lang: any): Promise<any> {
let $currency: any, $m: any, $d: any, $quote: any, $totals: any, $out: any, $line: any, $fulfil: any, $when: any, $self: any, $address: any, $branch: any; $lang = R.s($lang); 
$currency = (await Storefront.currency($business));
$m = (($v: any): any => { $v = R.num($v); return Money.format($v, $currency) });
$d = R.arr(R.prop($session, "details"));
$quote = R.at($preview, "quote");
$totals = R.at($preview, "totals");
$out = R.l(WhatsAppOrderTexts.say($lang, "summary_head"));
L4: for (const [, v4] of R.each(R.at($quote, "lines"))) {
$line = v4;
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderCheckout.lineText($line, $lang, $currency)));
}
$out = R.put($out, [R.NEXT], "");
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_delivery", R.m(["fee", ((R.num(R.at($quote, "delivery")) > 0) ? $m(R.num(R.at($quote, "delivery"))) : WhatsAppOrderTexts.say($lang, "summary_free"))]))));
if ((R.num(R.at($totals, "tax")) > 0)) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_tax", R.m(["tax", $m(R.num(R.at($totals, "tax")))]))));
}
$out = R.put($out, [R.NEXT], (("*" + R.s(WhatsAppOrderTexts.say($lang, "summary_total", R.m(["total", $m(R.num(R.at($totals, "total")))])))) + "*"));
$out = R.put($out, [R.NEXT], "");
$fulfil = R.s((R.at($d, "fulfil") ?? FlowerOrder.DELIVERY));
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_to", R.m(["how", WhatsAppOrderTexts.say($lang, $fulfil)]))));
$when = (await WhatsAppOrderCheckout.whenText(R.int(R.prop($business, "id")), $fulfil, $d, $lang));
if (($when != null)) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_when", R.m(["when", $when]))));
}
$self = ((R.at($d, "recipient_self") ?? true) !== false);
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_recipient", R.m(["name", (R.t($self) ? R.s((R.at($d, "name") ?? "")) : R.s((R.at($d, "recipient_name") ?? "")))], ["phone", (R.t($self) ? WhatsAppOrders.localPhone(R.s(R.prop($session, "customer_phone"))) : R.s((R.at($d, "recipient_phone") ?? "")))]))));
if (R.same($fulfil, FlowerOrder.DELIVERY)) {
$address = F.trim(F.implode(" — ", F.array_filter(R.l(F.trim(R.s((R.at($d, "area") ?? ""))), F.trim(R.s((R.at($d, "address") ?? "")))))));
if (($address !== "")) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_address", R.m(["address", $address]))));
}
} else if (F.filled((R.at($d, "branch_id") ?? null))) {
$branch = R.call((await StoreBranches.live(R.int(R.prop($business, "id")))), "firstWhere", ["id", R.int(R.at($d, "branch_id"))]);
if (R.t($branch)) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_branch", R.m(["branch", R.s(R.prop($branch, "name"))]))));
}
}
if (R.t((R.at($d, "is_gift") ?? false))) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_gift")));
if (F.filled((R.at($d, "card_message") ?? null))) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_card", R.m(["card", R.s(R.at($d, "card_message"))]))));
}
if (R.t((R.at($d, "hide_sender") ?? false))) {
$out = R.put($out, [R.NEXT], R.cp(WhatsAppOrderTexts.say($lang, "summary_hidden")));
}
}
return F.mb_substr(F.implode("\n", R.cp($out)), 0, WhatsAppOrderReplies.TEXT_MAX);
  }

  static async when($bid: any, $fulfil: any, $d: any): Promise<any> {
let $date: any, $slot: any, $snapshot: any, $label: any, $day: any, $m: any, $h: any; $bid = R.int($bid); $fulfil = R.s($fulfil); 
$date = R.s((R.at($d, "date") ?? ""));
$slot = R.s((R.at($d, "slot") ?? ""));
if (((($date !== "") && ($slot !== "")) && R.t((await DeliverySchedule.on($bid))))) {
$snapshot = (await DeliverySchedule.lookup($bid, $fulfil, $date, $slot));
if (($snapshot != null)) {
return R.l(Carbon.instance(R.call(R.at(DeliverySchedule.bounds($snapshot), 0), "toDateTime", [])), (await DeliverySchedule.label($snapshot, "ar")));
}
}
if (($date !== "")) {
$label = (($slot !== "") ? R.s((R.at(R.at((await WebCheckout.settings($bid)), "slots"), R.int($slot)) ?? "")) : "");
$day = R.call(Carbon.parse($date, ShopClock.zone()), "startOfDay", []);
if (R.t(F.preg_match("/(\\d{1,2})\\s*(am|pm|ص|م)?/iu", $label, (m: any) => ($m = m)))) {
$h = R.int(R.at($m, 1));
if ((F.in_array(F.mb_strtolower((R.at($m, 2) ?? "")), R.l("pm", "م"), true) && (R.cmp($h, 12) < 0))) {
$h = R.add($h, 12);
}
return R.l(R.call($day, "setTime", [(await F.min(23, R.cp($h))), 0]), (($label !== "") ? $label : null));
}
return R.l(R.call($day, "setTime", [9, 0]), (($label !== "") ? $label : null));
}
return R.l(Carbon.instance(R.call(ShopClock.now(), "toDateTime", [])), null);
  }

  static async whenText($bid: any, $fulfil: any, $d: any, $lang: any): Promise<any> {
let $date: any, $day: any, $slot: any, $snapshot: any, $label: any; $bid = R.int($bid); $fulfil = R.s($fulfil); $lang = R.s($lang); 
$date = R.s((R.at($d, "date") ?? ""));
if (($date === "")) {
return null;
}
$day = ShopClock.day(ShopClock.date($date), $lang);
$slot = R.s((R.at($d, "slot") ?? ""));
if (($slot === "")) {
return $day;
}
if (R.t((await DeliverySchedule.on($bid)))) {
$snapshot = (await DeliverySchedule.lookup($bid, $fulfil, $date, $slot));
return (R.t($snapshot) ? ((R.s($day) + " — ") + R.s((await DeliverySchedule.label($snapshot, $lang)))) : $day);
}
$label = R.s((R.at(R.at((await WebCheckout.settings($bid)), "slots"), R.int($slot)) ?? ""));
return (($label !== "") ? ((R.s($day) + " — ") + R.s($label)) : $day);
  }
}
R.register(WhatsAppOrderCheckout)
