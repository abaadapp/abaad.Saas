// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOrderCatalog } from './WhatsAppOrderCatalog.js'
import { WebCheckout } from './WebCheckout.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { CheckoutFields } from './CheckoutFields.js'
import { EnglishCheckout } from './EnglishCheckout.js'
import { FlowerOrder } from './FlowerOrder.js'
import { WhatsAppOrderTexts } from './WhatsAppOrderTexts.js'
import { WhatsAppOrderReplies } from './WhatsAppOrderReplies.js'
import { StoreBranches } from './StoreBranches.js'
import { WhatsAppOrderCheckout } from './WhatsAppOrderCheckout.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { GiftOrders } from './GiftOrders.js'
import { ShopClock } from './ShopClock.js'
import { DeliverySchedule } from './DeliverySchedule.js'
import { CardIdentity } from './CardIdentity.js'
import { OrderWindow } from './OrderWindow.js'
import { WhatsAppOrderSession } from './WhatsAppOrderSession.js'
import { Customer } from './Customer.js'
import { Storefront } from './Storefront.js'
import { Money } from './Money.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOrderFlow {
  static fqcn = "App\\Support\\WhatsAppOrderFlow"
  static get STAFF_WORDS(): any { return R.once(this, 'STAFF_WORDS', () => R.l("موظف", "خدمه العملاء", "staff", "agent", "human", "support")) }
  static get CANCEL_WORDS(): any { return R.once(this, 'CANCEL_WORDS', () => R.l("الغاء", "الغي", "cancel", "stop")) }
  static get RESTART_WORDS(): any { return R.once(this, 'RESTART_WORDS', () => R.l("ابدا من جديد", "من جديد", "restart", "start over")) }
  static get MAX_QTY(): any { return R.once(this, 'MAX_QTY', () => 50) }
  static get MAX_ADDON_QTY(): any { return R.once(this, 'MAX_ADDON_QTY', () => 20) }
  static get ADDRESS_MAX(): any { return R.once(this, 'ADDRESS_MAX', () => 400) }
  static get NAME_MAX(): any { return R.once(this, 'NAME_MAX', () => 120) }
  static get MAX_LINES(): any { return R.once(this, 'MAX_LINES', () => 20) }
  out: any = R.l()
  issue: any = false
  lang: any
  bid: any
  business: any
  s: any

  constructor($business: any, $s: any) {
this.business = $business; this.s = $s; 
R.setProp(this, "bid", R.int(R.prop($business, "id")));
R.setProp(this, "lang", ((R.prop($s, "language") === "en") ? "en" : "ar"));
  }

  async afterQuantity(): Promise<any> {
let $product: any; 
$product = (await this.draftProduct());
if (!R.t($product)) {
return false;
}
if (!R.same((await WhatsAppOrderCatalog.addons(this.bid, $product, this.lang)), R.l())) {
(await this.go("addons"));
return true;
}
return (await this.commitDraft());
  }

  async answer($step: any, $value: any, $text: any): Promise<any> {
let _t1: any, $ok: any; $step = R.s($step); if ($value != null) $value = R.s($value); $text = R.s($text); 
$ok = (_t1 = $step, (_t1 === "category") ? (await this.onCategory($value)) : (_t1 === "product") ? (await this.onProduct($value)) : (_t1 === "variant") ? (await this.onVariant($value)) : (_t1 === "qty") ? (await this.onQty($value, $text)) : (_t1 === "card_text") ? (await this.onCardText($value, $text)) : (_t1 === "addons") ? (await this.onAddons($value)) : (_t1 === "cart") ? (await this.onCart($value)) : (_t1 === "edit") ? (await this.onEdit($value)) : (_t1 === "fulfil") ? (await this.onFulfil($value)) : (_t1 === "name") ? (await this.onName($text)) : (_t1 === "recipient") ? (await this.onRecipient($value)) : (_t1 === "recipient_name") ? (await this.onRecipientName($text)) : (_t1 === "recipient_phone") ? (await this.onRecipientPhone($text)) : (_t1 === "area") ? (await this.onArea($value, $text)) : (_t1 === "address") ? (await this.onAddress($value, $text)) : (_t1 === "date") ? (await this.onDate($value)) : (_t1 === "slot") ? (await this.onSlot($value)) : (_t1 === "branch") ? (await this.onBranch($value)) : (_t1 === "gift") ? (await this.onGift($value)) : (_t1 === "occasion") ? (await this.onOccasion($value)) : (_t1 === "card") ? (await this.onCard($value, $text)) : (_t1 === "hide") ? (await this.onHide($value)) : (_t1 === "card_confirm") ? (await this.onCardConfirm($value)) : (_t1 === "confirm") ? (await this.onConfirm($value)) : false);
if (($ok === false)) {
this.say("invalid");
(await this.ask());
}
  }

  async areas(): Promise<any> {

return F.array_values(F.array_filter(F.array_map("trim", R.arr((R.at((await WebCheckout.settings(this.bid)), "areas") ?? R.l())))));
  }

  async ask($greet: any = false): Promise<any> {
let $step: any, _t1: any, _t2: any; $greet = R.t($greet); 
R.setProp(this.s, "seq", (R.int(R.prop(this.s, "seq")) + 1));
$step = R.s(R.prop(this.s, "step"));
(_t1 = $step, (_t1 === "category") ? (await this.askCategory($greet)) : (_t1 === "product") ? (await this.askProduct()) : (_t1 === "variant") ? (await this.askVariant()) : (_t1 === "qty") ? (await this.askQty()) : (_t1 === "card_text") ? this.text("card_text", R.m(["max", GiftCardProduct.MAX])) : (_t1 === "addons") ? (await this.askAddons()) : (_t1 === "cart") ? (await this.askCart()) : (_t1 === "edit") ? this.buttons("edit_menu", R.l(R.l("add", "add_more"), R.l("empty", "empty_cart"), R.l("details", "change_details"))) : (_t1 === "fulfil") ? this.buttons("pick_fulfil", F.array_map((($f: any): any => R.l($f, $f)), (await CheckoutFields.fulfilments(this.bid)))) : (_t1 === "name") ? this.text((R.t(EnglishCheckout.on(this.bid)) ? "ask_name_en" : "ask_name")) : (_t1 === "recipient") ? this.buttons((R.same(this.fulfil(), FlowerOrder.PICKUP) ? "ask_pickup_person" : "ask_recipient"), R.l(R.l("me", "me"), R.l("other", "someone_else"))) : (_t1 === "recipient_name") ? this.text((R.t(EnglishCheckout.on(this.bid)) ? "ask_recipient_name_en" : "ask_recipient_name")) : (_t1 === "recipient_phone") ? this.text("ask_recipient_phone") : (_t1 === "area") ? (await this.askArea()) : (_t1 === "address") ? (await this.askAddress()) : (_t1 === "date") ? (await this.askDate()) : (_t1 === "slot") ? (await this.askSlot()) : (_t1 === "branch") ? (await this.askBranch()) : (_t1 === "gift") ? this.buttons("ask_gift", R.l(R.l("yes", "yes_gift"), R.l("no", "no_gift"))) : (_t1 === "occasion") ? this.askOccasion() : (_t1 === "card") ? (_t2 = R.m(["kind", "buttons"], ["body", WhatsAppOrderTexts.say(this.lang, "ask_card", R.m(["max", FlowerOrder.CARD_MAX]))], ["buttons", R.l(R.l(this.id("none"), WhatsAppOrderTexts.say(this.lang, "no_card")))]), R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], _t2)), _t2) : (_t1 === "hide") ? this.buttons("ask_hide", R.l(R.l("hide", "hide"), R.l("show", "show"))) : (_t1 === "card_confirm") ? this.buttons("card_reveals", R.l(R.l("keep", "print_as_is"), R.l("rewrite", "rewrite"))) : (_t1 === "confirm") ? this.buttons("ask_confirm", R.l(R.l("yes", "confirm"), R.l("edit", "edit"), R.l("cancel", "cancel")), R.m(["total", (await this.money(R.num(R.prop(this.s, "total"))))])) : null);
  }

  async askAddons(): Promise<any> {
let $product: any, $addons: any, $chosen: any, $names: any, $body: any, $rows: any; 
$product = (await this.draftProduct());
if (!R.t($product)) {
(await this.go("category"));
return null;
}
$addons = (await WhatsAppOrderCatalog.addons(this.bid, $product, this.lang));
$chosen = R.call(F.collect(R.arr((R.at(this.ctx("draft"), "addons") ?? R.l()))), "keyBy", ["id"]);
$names = R.call(F.collect($addons), "keyBy", ["id"]);
$body = WhatsAppOrderTexts.say(this.lang, "pick_addons", R.m(["product", WhatsAppOrderCatalog.productName($product, this.lang)]));
if (R.t(R.call($chosen, "isNotEmpty", []))) {
$body = R.s($body) + ("\n" + R.s(WhatsAppOrderTexts.say(this.lang, "addons_chosen", R.m(["list", R.call(R.call($chosen, "map", [(($a: any): any => ((R.s((R.at(R.at($names, R.at($a, "id")), "name") ?? "")) + " ×") + R.s(R.at($a, "qty"))))]), "implode", ["، "])]))));
}
$rows = (await F.array_map((async ($a: any) => R.l(this.id(("a:" + R.s(R.at($a, "id")))), R.at($a, "name"), ("+" + R.s((await this.money(R.at($a, "price"))))))), $addons));
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", $body], ["button", WhatsAppOrderTexts.say(this.lang, "addons")], ["rows", F.array_merge(R.l(R.l(this.id("done"), WhatsAppOrderTexts.say(this.lang, "addons_done"), WhatsAppOrderTexts.say(this.lang, "addons_done_hint"))), F.array_slice($rows, 0, (R.num(WhatsAppOrderReplies.ROWS_MAX) - 1)))])));
  }

  async askAddress(): Promise<any> {
let $key: any; 
$key = (R.t(EnglishCheckout.on(this.bid)) ? "ask_address_en" : "ask_address");
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.cp((R.t((await CheckoutFields.requires(this.bid, "address"))) ? R.m(["kind", "text"], ["body", WhatsAppOrderTexts.say(this.lang, $key)]) : R.m(["kind", "buttons"], ["body", WhatsAppOrderTexts.say(this.lang, $key)], ["buttons", R.l(R.l(this.id("skip"), WhatsAppOrderTexts.say(this.lang, "skip")))])))));
  }

  async askArea(): Promise<any> {
let $areas: any, $rows: any, $i: any, $area: any; 
$areas = (await this.areas());
if (R.same($areas, R.l())) {
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.cp((R.t((await CheckoutFields.requires(this.bid, "area"))) ? R.m(["kind", "text"], ["body", WhatsAppOrderTexts.say(this.lang, "ask_area")]) : R.m(["kind", "buttons"], ["body", WhatsAppOrderTexts.say(this.lang, "ask_area")], ["buttons", R.l(R.l(this.id("skip"), WhatsAppOrderTexts.say(this.lang, "skip")))])))));
return null;
}
$rows = R.l();
L1: for (const [k1, v1] of R.each($areas)) {
$i = k1;
$area = v1;
$rows = R.put($rows, [R.NEXT], R.l(this.id(("ar:" + R.s($i))), $area, null));
}
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_area")], ["button", WhatsAppOrderTexts.say(this.lang, "areas")], ["rows", this.paged(R.cp($rows), R.l())])));
  }

  async askBranch(): Promise<any> {
let $rows: any; 
$rows = R.call(R.call(R.call((await StoreBranches.pickupChoices(this.bid)), "map", [(($b: any): any => R.l(this.id(("b:" + R.s(R.prop($b, "id")))), R.s(R.prop($b, "name")), (F.filled((R.prop($b, "address") ?? null)) ? R.s(R.prop($b, "address")) : null)))]), "values", []), "all", []);
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_branch")], ["button", WhatsAppOrderTexts.say(this.lang, "branches")], ["rows", F.array_slice($rows, 0, WhatsAppOrderReplies.ROWS_MAX)])));
  }

  async askCart(): Promise<any> {
let $body: any; 
$body = (await WhatsAppOrderCheckout.cartText(this.business, this.cart(), this.lang));
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "buttons"], ["body", $body], ["buttons", (R.same(this.cart(), R.l()) ? R.l(R.l(this.id("add"), WhatsAppOrderTexts.say(this.lang, "add_more"))) : R.l(R.l(this.id("add"), WhatsAppOrderTexts.say(this.lang, "add_more")), R.l(this.id("checkout"), WhatsAppOrderTexts.say(this.lang, "to_checkout")), R.l(this.id("empty"), WhatsAppOrderTexts.say(this.lang, "empty_cart"))))])));
  }

  async askCategory($greet: any): Promise<any> {
let $categories: any, $cart: any, $fixed: any, $rows: any; $greet = R.t($greet); 
$categories = (await WhatsAppOrderCatalog.categories(this.bid, this.lang));
$cart = this.cart();
if (R.same($categories, R.l())) {
this.say("empty_catalog");
this.handoff(WhatsAppOrders.REASON_EMPTY_CATALOG, true);
return null;
}
if (((F.count($categories) === 1) && R.same($cart, R.l()))) {
this.context(R.m(["category_id", R.at(R.at($categories, 0), "id")]));
R.setProp(this.s, "step", "product");
if (R.t($greet)) {
this.say("greet", R.m(["shop", this.shopName()]));
}
(await this.askProduct());
return null;
}
$fixed = R.l();
if (!R.same($cart, R.l())) {
$fixed = R.put($fixed, [R.NEXT], R.l(this.id("checkout"), WhatsAppOrderTexts.say(this.lang, "checkout_row"), WhatsAppOrderTexts.say(this.lang, "checkout_row_hint", R.m(["count", F.count($cart)]))));
}
$fixed = R.put($fixed, [R.NEXT], R.l(this.id("special"), WhatsAppOrderTexts.say(this.lang, "special"), WhatsAppOrderTexts.say(this.lang, "special_hint")));
$rows = F.array_map((($c: any): any => R.l(this.id(("c:" + R.s(R.at($c, "id")))), R.at($c, "name"), null)), $categories);
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", ((R.s(WhatsAppOrderTexts.say(this.lang, (R.t($greet) ? "greet" : "pick_category"), R.m(["shop", this.shopName()]))) + "\n") + R.s(WhatsAppOrderTexts.say(this.lang, "hint")))], ["button", WhatsAppOrderTexts.say(this.lang, "categories")], ["rows", this.paged($rows, R.cp($fixed))])));
  }

  async askDate(): Promise<any> {
let $rows: any; 
$rows = F.array_map((($d: any): any => R.l(this.id(("d:" + R.s(R.at($d, "date")))), R.at($d, "label"), null)), (await this.dates()));
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_date")], ["button", WhatsAppOrderTexts.say(this.lang, "dates")], ["rows", this.paged($rows, R.l())])));
  }

  askOccasion(): any {
let $rows: any; 
$rows = F.array_map((($o: any): any => R.l(this.id(("oc:" + R.s(R.at($o, "value")))), F.__(R.s(R.at(FlowerOrder.OCCASION_LABELS, R.at($o, "value"))), R.l(), this.lang), null)), GiftOrders.occasionOptions());
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_occasion")], ["button", WhatsAppOrderTexts.say(this.lang, "occasions")], ["rows", F.array_merge(R.l(R.l(this.id("none"), WhatsAppOrderTexts.say(this.lang, "no_occasion"), null)), F.array_slice($rows, 0, (R.num(WhatsAppOrderReplies.ROWS_MAX) - 1)))])));
  }

  async askProduct(): Promise<any> {
let $category: any, $products: any, $rows: any, $back: any; 
$category = R.int((this.ctx("category_id") ?? 0));
$products = (await WhatsAppOrderCatalog.products(this.bid, $category, this.lang));
$rows = (await F.array_map((async ($p: any) => R.l(this.id(("p:" + R.s(R.at($p, "id")))), R.at($p, "name"), (R.s((R.t(R.at($p, "from")) ? ((this.lang === "en") ? "From " : "من ") : "")) + R.s((await this.money(R.at($p, "price"))))))), $products));
$back = R.l(R.l(this.id("back"), WhatsAppOrderTexts.say(this.lang, "back_categories"), null));
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_product", R.m(["category", (await WhatsAppOrderCatalog.categoryName(this.bid, $category, this.lang))]))], ["button", WhatsAppOrderTexts.say(this.lang, "products")], ["rows", this.paged($rows, $back)])));
  }

  async askQty(): Promise<any> {
let $product: any; 
$product = (await this.draftProduct());
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "buttons"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_qty", R.m(["product", (R.t($product) ? WhatsAppOrderCatalog.productName($product, this.lang) : "")], ["max", WhatsAppOrderFlow.MAX_QTY]))], ["buttons", R.l(R.l(this.id("q:1"), "1"), R.l(this.id("q:2"), "2"), R.l(this.id("q:3"), "3"))])));
  }

  async askSlot(): Promise<any> {
let $slots: any, $date: any, $rows: any; 
$slots = (await this.slots());
if (R.same($slots, R.l())) {
(await this.detail(R.m(["date", null])));
(await this.go("date"));
return null;
}
$date = R.s((R.at(this.details(), "date") ?? ""));
$rows = F.array_map((($s: any): any => R.l(this.id(("s:" + R.s(R.at($s, "id")))), R.at($s, "label"), (R.at($s, "hint") ?? null))), $slots);
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_slot", R.m(["date", (($date !== "") ? ShopClock.day(ShopClock.date($date), this.lang) : "")]))], ["button", WhatsAppOrderTexts.say(this.lang, "slots")], ["rows", F.array_slice($rows, 0, WhatsAppOrderReplies.ROWS_MAX)])));
  }

  async askVariant(): Promise<any> {
let $product: any, $rows: any; 
$product = (await this.draftProduct());
if (!R.t($product)) {
(await this.go("category"));
return null;
}
$rows = (await F.array_map((async ($v: any) => R.l(this.id(("v:" + R.s(R.at($v, "id")))), R.at($v, "name"), (await this.money(R.at($v, "price"))))), (await WhatsAppOrderCatalog.variants($product, this.lang))));
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "list"], ["body", WhatsAppOrderTexts.say(this.lang, "pick_variant", R.m(["product", WhatsAppOrderCatalog.productName($product, this.lang)]))], ["button", WhatsAppOrderTexts.say(this.lang, "variants")], ["rows", F.array_slice($rows, 0, WhatsAppOrderReplies.ROWS_MAX)])));
  }

  async asksDate(): Promise<any> {

return (R.t((await DeliverySchedule.on(this.bid))) || R.t((await CheckoutFields.shows(this.bid, "date"))));
  }

  async awaiting($cancel: any): Promise<any> {
let $link: any, $invoice: any; $cancel = R.t($cancel); 
if (R.t($cancel)) {
this.say("cannot_cancel");
this.handoff(WhatsAppOrders.REASON_CANCEL_AFTER_LINK, true);
return null;
}
$link = (await R.prop(this.s, "paymentLink"));
$invoice = (await R.prop(this.s, "invoice"));
if (($link == null)) {
this.say((F.filled(R.prop(this.s, "error")) ? "failed_link" : "issuing"));
return null;
}
if (!R.t((await R.call($link, "open", [])))) {
this.handoff(WhatsAppOrders.REASON_LINK_CLOSED);
return null;
}
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "cta"], ["body", WhatsAppOrderTexts.say(this.lang, "awaiting", R.m(["number", R.s(R.prop($invoice, "number"))]))], ["label", WhatsAppOrderTexts.say(this.lang, "pay_now")], ["url", R.s(R.prop($link, "short_url"))], ["track", WhatsAppOrders.SEND_LINK])));
  }

  buttons($key: any, $buttons: any, $replace: any = R.l()): any {
$key = R.s($key); 
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "buttons"], ["body", WhatsAppOrderTexts.say(this.lang, $key, $replace)], ["buttons", F.array_map((($b: any): any => R.l(this.id(R.at($b, 0)), WhatsAppOrderTexts.say(this.lang, R.at($b, 1)))), $buttons)])));
  }

  cardReveals(): any {
let $d: any; 
$d = this.details();
if ((!R.t((R.at($d, "hide_sender") ?? false)) || F.blank((R.at($d, "card_message") ?? null)))) {
return false;
}
return (R.t(CardIdentity.reveals(R.s(R.at($d, "card_message")), R.s((R.at($d, "name") ?? "")), R.s(R.prop(this.s, "customer_phone")), R.s((R.at($d, "recipient_name") ?? "")))) || R.t(CardIdentity.reveals(R.s(R.at($d, "card_message")), "", WhatsAppOrders.localPhone(R.s(R.prop(this.s, "customer_phone"))))));
  }

  cart(): any {

return F.array_values(R.arr((R.prop(this.s, "cart") ?? R.l())));
  }

  async checkout(): Promise<any> {
let $d: any, $fulfilments: any, $known: any, $delivery: any, $choices: any, $branch: any, $wantsRecipient: any, $areas: any, $preview: any, $e: any; 
if (R.same(this.cart(), R.l())) {
(await this.go("category"));
return true;
}
if (!R.t((await OrderWindow.open(this.bid)))) {
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "text"], ["body", (await OrderWindow.message(this.bid, this.lang))])));
(await this.go("cart"));
return true;
}
R.setProp(this.s, "state", WhatsAppOrderSession.COLLECTING);
$d = this.details();
$fulfilments = (await CheckoutFields.fulfilments(this.bid));
if (!F.in_array((R.at($d, "fulfil") ?? null), $fulfilments, true)) {
if ((F.count($fulfilments) === 1)) {
(await this.detail(R.m(["fulfil", R.at($fulfilments, 0)])));
return (await this.checkout());
}
return (R.t((await this.go("fulfil"))) || R.t(true));
}
if (F.blank((R.at($d, "name") ?? null))) {
$known = (await this.knownName());
if (($known != null)) {
(await this.detail(R.m(["name", $known])));
return (await this.checkout());
}
return (R.t((await this.go("name"))) || R.t(true));
}
$delivery = R.same(R.at($d, "fulfil"), FlowerOrder.DELIVERY);
if ((!R.t($delivery) && F.blank((R.at($d, "branch_id") ?? null)))) {
$choices = (await StoreBranches.pickupChoices(this.bid));
if ((R.cmp((await R.call($choices, "count", [])), 1) > 0)) {
return (R.t((await this.go("branch"))) || R.t(true));
}
$branch = (await StoreBranches.default(this.bid));
if (($branch == null)) {
this.handoff(WhatsAppOrders.REASON_NO_BRANCH);
return true;
}
(await this.detail(R.m(["branch_id", R.int(R.prop($branch, "id"))])));
}
$wantsRecipient = ((!R.t($delivery) || R.t((await CheckoutFields.shows(this.bid, "recipient")))) || R.t((R.at($d, "is_gift") ?? false)));
if ((R.t($wantsRecipient) && !F.array_key_exists("recipient_self", $d))) {
return (R.t((await this.go("recipient"))) || R.t(true));
}
if (((R.at($d, "recipient_self") ?? true) === false)) {
if (F.blank((R.at($d, "recipient_name") ?? null))) {
return (R.t((await this.go("recipient_name"))) || R.t(true));
}
if (F.blank((R.at($d, "recipient_phone") ?? null))) {
return (R.t((await this.go("recipient_phone"))) || R.t(true));
}
}
if (R.t($delivery)) {
$areas = (await this.areas());
if ((!F.array_key_exists("area", $d) && (!R.same($areas, R.l()) || R.t((await CheckoutFields.shows(this.bid, "area")))))) {
return (R.t((await this.go("area"))) || R.t(true));
}
if ((!F.array_key_exists("address", $d) && R.t((await CheckoutFields.shows(this.bid, "address"))))) {
return (R.t((await this.go("address"))) || R.t(true));
}
}
if (R.t((await this.asksDate()))) {
if (F.blank((R.at($d, "date") ?? null))) {
if (R.same((await this.dates()), R.l())) {
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "text"], ["body", ((await DeliverySchedule.unavailableSays(this.bid, this.lang)) ?? WhatsAppOrderTexts.say(this.lang, "no_dates"))])));
this.handoff(WhatsAppOrders.REASON_NO_DATES);
return true;
}
return (R.t((await this.go("date"))) || R.t(true));
}
if ((!R.same((await this.slots()), R.l()) && F.blank((R.at($d, "slot") ?? null)))) {
return (R.t((await this.go("slot"))) || R.t(true));
}
}
if (R.t((await GiftOrders.on(this.bid)))) {
if (!F.array_key_exists("is_gift", $d)) {
return (R.t((await this.go("gift"))) || R.t(true));
}
if (R.t(R.at($d, "is_gift"))) {
if (!F.array_key_exists("recipient_self", $d)) {
return (R.t((await this.go("recipient"))) || R.t(true));
}
if (!F.array_key_exists("occasion", $d)) {
return (R.t((await this.go("occasion"))) || R.t(true));
}
if ((!F.array_key_exists("card_message", $d) || (R.at($d, "card_message") == null))) {
return (R.t((await this.go("card"))) || R.t(true));
}
if (!F.array_key_exists("hide_sender", $d)) {
return (R.t((await this.go("hide"))) || R.t(true));
}
if ((R.t(this.cardReveals()) && !R.t((R.at($d, "card_identity_confirmed") ?? false)))) {
return (R.t((await this.go("card_confirm"))) || R.t(true));
}
}
}
try {
$preview = (await WhatsAppOrderCheckout.preview(this.business, this.s));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException") || R.isA(err, "RuntimeException")) {
$e = err;
this.say("cart_problem", R.m(["why", (await WhatsAppOrderCheckout.reason($e))]));
(await this.go("cart"));
return true;
} else throw err
}
(await this.summary($preview));
return true;
  }

  async cleanName($text: any): Promise<any> {
let $name: any; $text = R.s($text); 
$name = F.trim((F.preg_replace("/\\s+/u", " ", $text) ?? $text));
if ((F.mb_strlen($name) < 2)) {
this.say("too_short");
(await this.ask());
return null;
}
if ((R.t(EnglishCheckout.on(this.bid)) && !R.t(F.preg_match(EnglishCheckout.NAME, $name)))) {
this.say("english_only");
(await this.ask());
return null;
}
return F.mb_substr($name, 0, WhatsAppOrderFlow.NAME_MAX);
  }

  close($state: any): any {
$state = R.s($state); 
R.setProp(this.s, "state", $state);
R.setProp(this.s, "step", null);
R.setProp(this.s, "open_key", null);
R.setProp(this.s, "closed_at", F.now());
  }

  async commitDraft(): Promise<any> {
let $draft: any, $product: any, $cart: any; 
$draft = R.arr(this.ctx("draft"));
$product = (await this.draftProduct());
if (!R.t($product)) {
return false;
}
$cart = R.cp(this.cart());
$cart = R.put($cart, [R.NEXT], R.m(["product_id", R.int(R.at($draft, "product_id"))], ["variant_id", (R.at($draft, "variant_id") ?? null)], ["qty", R.int(R.at($draft, "qty"))], ["addons", F.array_values(R.arr((R.at($draft, "addons") ?? R.l())))], ["note", (R.at($draft, "note") ?? null)]));
$cart = R.cp(F.array_slice(R.cp($cart), (-R.num(WhatsAppOrderFlow.MAX_LINES))));
this.context(R.m(["draft", null]));
try {
(await WhatsAppOrderCheckout.quote(this.business, R.cp($cart), this.details()));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException") || R.isA(err, "RuntimeException")) {
this.say("unavailable_line", R.m(["product", WhatsAppOrderCatalog.productName($product, this.lang)]));
(await this.go("cart"));
return true;
} else throw err
}
R.setProp(this.s, "cart", R.cp($cart));
this.say("added");
(await this.go("cart"));
return true;
  }

  async confirm(): Promise<any> {
let $preview: any, $e: any; 
if (!R.t((await OrderWindow.open(this.bid)))) {
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "text"], ["body", (await OrderWindow.message(this.bid, this.lang))])));
(await this.go("cart"));
return true;
}
if (((R.t((await DeliverySchedule.on(this.bid))) && F.filled((R.at(this.details(), "slot") ?? null))) && ((await DeliverySchedule.pick(this.bid, this.fulfil(), R.s(R.at(this.details(), "date")), R.s(R.at(this.details(), "slot")))) == null))) {
this.say("slot_gone");
(await this.detail(R.m(["date", null], ["slot", null])));
return (await this.checkout());
}
try {
$preview = (await WhatsAppOrderCheckout.preview(this.business, this.s));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException") || R.isA(err, "RuntimeException")) {
$e = err;
this.say("cart_problem", R.m(["why", (await WhatsAppOrderCheckout.reason($e))]));
(await this.go("cart"));
return true;
} else throw err
}
if (((R.prop(this.s, "total") == null) || (F.abs((R.num(R.prop(this.s, "total")) - R.num(R.at(R.at($preview, "totals"), "total")))) > 0.0005))) {
this.say("price_changed");
(await this.summary($preview));
return true;
}
R.setProp(this.s, "state", WhatsAppOrderSession.AWAITING_PAYMENT);
R.setProp(this.s, "step", null);
R.setProp(this.s, "confirmed_at", F.now());
this.say("issuing");
R.setProp(this, "issue", true);
return true;
  }

  context($values: any): any {

R.setProp(this.s, "context", F.array_merge(R.arr((R.prop(this.s, "context") ?? R.l())), $values));
  }

  ctx($key: any): any {
$key = R.s($key); 
return (R.at(R.arr((R.prop(this.s, "context") ?? R.l())), $key) ?? null);
  }

  async dates(): Promise<any> {
let $today: any, $out: any, $i: any, $day: any; 
if (R.t((await DeliverySchedule.on(this.bid)))) {
return F.array_map((($d: any): any => R.m(["date", R.at($d, "date")], ["label", R.at($d, "label")])), (R.at((await DeliverySchedule.forPage(this.bid, R.l(this.fulfil()), this.lang)), this.fulfil()) ?? R.l()));
}
$today = R.call(ShopClock.now(), "startOfDay", []);
$out = R.l();
L2: for (($i = 0); ((R.cmp($i, (await CheckoutFields.maxDays(this.bid))) <= 0) && (R.cmp($i, 30) < 0)); (($i = R.num($i) + 1) - 1)) {
$day = R.call($today, "addDays", [$i]);
$out = R.put($out, [R.NEXT], R.m(["date", R.call($day, "format", ["Y-m-d"])], ["label", ShopClock.day($day, this.lang)]));
}
return $out;
  }

  detail($values: any): any {

R.setProp(this.s, "details", F.array_merge(this.details(), $values));
  }

  details(): any {

return R.arr((R.prop(this.s, "details") ?? R.l()));
  }

  draft($values: any): any {

this.context(R.m(["draft", F.array_merge(R.arr((this.ctx("draft") ?? R.l())), $values)]));
  }

  async draftProduct(): Promise<any> {
let $id: any; 
$id = R.int((R.at(this.ctx("draft"), "product_id") ?? 0));
return ((R.cmp($id, 0) > 0) ? (await WhatsAppOrderCatalog.product(this.bid, $id)) : null);
  }

  async emptyCart(): Promise<any> {

R.setProp(this.s, "cart", R.l());
R.setProp(this.s, "total", null);
this.say("cart_emptied");
this.context(R.m(["page", 0]));
(await this.go("category"));
return true;
  }

  fulfil(): any {

return R.s((R.at(this.details(), "fulfil") ?? FlowerOrder.DELIVERY));
  }

  async go($step: any): Promise<any> {
$step = R.s($step); 
if (!R.same($step, R.prop(this.s, "step"))) {
this.context(R.m(["page", 0]));
}
R.setProp(this.s, "step", $step);
(await this.ask());
return true;
  }

  async handle($input: any): Promise<any> {
let _t1: any, $value: any, $stale: any, $text: any, $word: any; 
(_t1 = (await this.value(R.at($input, "id"))), $value = R.at(_t1, 0), $stale = R.at(_t1, 1), _t1);
$text = F.trim(R.s(R.at($input, "text")));
$word = WhatsAppOrders.normalize($text);
if (R.t($stale)) {
this.say("stale");
(await this.ask());
return this.result();
}
if ((($value == null) && R.t(this.language($word)))) {
(await this.ask());
return this.result();
}
if ((($value === "staff") || (($value == null) && F.in_array($word, WhatsAppOrderFlow.STAFF_WORDS, true)))) {
this.handoff(WhatsAppOrders.REASON_ASKED);
return this.result();
}
if (R.same(R.prop(this.s, "state"), WhatsAppOrderSession.AWAITING_PAYMENT)) {
(await this.awaiting((($value === "cancel") || (($value == null) && F.in_array($word, WhatsAppOrderFlow.CANCEL_WORDS, true)))));
return this.result();
}
if ((($value === "cancel") || (($value == null) && F.in_array($word, WhatsAppOrderFlow.CANCEL_WORDS, true)))) {
(await this.close(WhatsAppOrderSession.CANCELLED));
this.say("cancelled");
return this.result();
}
if ((($value == null) && F.in_array($word, WhatsAppOrderFlow.RESTART_WORDS, true))) {
(await this.restart());
return this.result();
}
(await this.answer(R.s(R.prop(this.s, "step")), $value, $text));
return this.result();
  }

  handoff($reason: any, $quiet: any = false): any {
$reason = R.s($reason); $quiet = R.t($quiet); 
R.setProp(this.s, "state", WhatsAppOrderSession.NEEDS_HUMAN);
R.setProp(this.s, "handoff_reason", $reason);
R.setProp(this.s, "step", null);
if (!R.t($quiet)) {
this.say("handoff");
}
return true;
  }

  id($value: any): any {
$value = R.s($value); 
return ((((("o:" + R.s(R.prop(this.s, "id"))) + ":") + R.s(R.prop(this.s, "seq"))) + ":") + R.s($value));
  }

  async knownName(): Promise<any> {
let $customer: any, $name: any, $english: any; 
$customer = (R.t(R.prop(this.s, "customer_id")) ? (await R.call(Customer.query().where("business_id", this.bid), "find", [R.prop(this.s, "customer_id")])) : null);
$name = F.trim(R.s((R.prop($customer, "name") ?? "")));
if ((($name === "") || (F.mb_strlen($name) < 2))) {
return null;
}
if ((R.t(EnglishCheckout.on(this.bid)) && !R.t(F.preg_match(EnglishCheckout.NAME, $name)))) {
$english = F.trim(R.s((R.prop($customer, "name_en") ?? "")));
return ((($english !== "") && R.t(F.preg_match(EnglishCheckout.NAME, $english))) ? $english : null);
}
return F.mb_substr($name, 0, WhatsAppOrderFlow.NAME_MAX);
  }

  language($word: any): any {
let _t1: any, $to: any; $word = R.s($word); 
$to = (_t1 = $word, (_t1 === "english" || _t1 === "en") ? "en" : (_t1 === "عربي" || _t1 === "arabic" || _t1 === "ar") ? "ar" : null);
if (($to == null)) {
return false;
}
R.setProp(this, "lang", $to);
R.setProp(this.s, "language", $to);
return true;
  }

  async money($value: any): Promise<any> {
$value = R.num($value); 
return Money.format($value, (await Storefront.currency(this.business)));
  }

  async onAddons($value: any): Promise<any> {
let $product: any, $id: any, $addons: any, $found: any, $a: any; if ($value != null) $value = R.s($value); 
$product = (await this.draftProduct());
if ((!R.t($product) || ($value == null))) {
return false;
}
if (($value === "done")) {
return (await this.commitDraft());
}
if (!F.str_starts_with($value, "a:")) {
return false;
}
$id = R.int(F.substr($value, 2));
if (!F.in_array($id, F.array_column((await WhatsAppOrderCatalog.addons(this.bid, $product, this.lang)), "id"), true)) {
return false;
}
$addons = R.cp(R.arr((R.at(this.ctx("draft"), "addons") ?? R.l())));
$found = false;
L3: for (const [k3] of R.each($addons)) {
$a = R.cp(R.at($addons, k3))
try {
if (R.same(R.int(R.at($a, "id")), $id)) {
$a = R.put($a, ["qty"], R.cp(F.min(WhatsAppOrderFlow.MAX_ADDON_QTY, (R.int(R.at($a, "qty")) + 1))));
$found = true;
}
} finally { $addons = R.put($addons, [k3], $a) }
}
$a = undefined;
if ((!R.t($found) && (R.cmp(F.count(R.cp($addons)), WebCheckout.MAX_ADDONS) < 0))) {
$addons = R.put($addons, [R.NEXT], R.m(["id", $id], ["qty", 1]));
}
this.draft(R.m(["addons", F.array_values(R.cp($addons))]));
(await this.ask());
return true;
  }

  async onAddress($value: any, $text: any): Promise<any> {
if ($value != null) $value = R.s($value); $text = R.s($text); 
if ((($value === "skip") && !R.t((await CheckoutFields.requires(this.bid, "address"))))) {
(await this.detail(R.m(["address", ""])));
return (await this.checkout());
}
if (($value != null)) {
return false;
}
if ((F.mb_strlen($text) < 4)) {
this.say("too_short");
(await this.ask());
return true;
}
if ((R.t(EnglishCheckout.on(this.bid)) && !R.t(F.preg_match(EnglishCheckout.ADDRESS, $text)))) {
this.say("english_only");
(await this.ask());
return true;
}
(await this.detail(R.m(["address", F.mb_substr($text, 0, WhatsAppOrderFlow.ADDRESS_MAX)])));
return (await this.checkout());
  }

  async onArea($value: any, $text: any): Promise<any> {
let $areas: any; if ($value != null) $value = R.s($value); $text = R.s($text); 
$areas = (await this.areas());
if (!R.same($areas, R.l())) {
if (($value === "more")) {
return (R.t((await this.page(1))) || R.t(true));
}
if (((($value == null) || !F.str_starts_with($value, "ar:")) || !(R.at($areas, R.int(F.substr($value, 3))) != null))) {
return false;
}
(await this.detail(R.m(["area", R.at($areas, R.int(F.substr($value, 3)))])));
this.context(R.m(["page", 0]));
return (await this.checkout());
}
if ((($value === "skip") && !R.t((await CheckoutFields.requires(this.bid, "area"))))) {
(await this.detail(R.m(["area", ""])));
return (await this.checkout());
}
if ((($value != null) || (F.mb_strlen($text) < 2))) {
return false;
}
(await this.detail(R.m(["area", F.mb_substr($text, 0, 60)])));
return (await this.checkout());
  }

  async onBranch($value: any): Promise<any> {
let $id: any; if ($value != null) $value = R.s($value); 
if ((($value == null) || !F.str_starts_with($value, "b:"))) {
return false;
}
$id = R.int(F.substr($value, 2));
if (!R.t(R.call((await StoreBranches.pickupChoices(this.bid)), "contains", [(($b: any): any => R.same(R.int(R.prop($b, "id")), $id))]))) {
return false;
}
(await this.detail(R.m(["branch_id", $id], ["date", null], ["slot", null])));
return (await this.checkout());
  }

  async onCard($value: any, $text: any): Promise<any> {
if ($value != null) $value = R.s($value); $text = R.s($text); 
if (($value === "none")) {
(await this.detail(R.m(["card_message", ""], ["card_identity_confirmed", false])));
return (await this.checkout());
}
if ((($value != null) || ($text === ""))) {
return false;
}
if ((R.cmp(F.mb_strlen($text), FlowerOrder.CARD_MAX) > 0)) {
this.say("card_too_long", R.m(["max", FlowerOrder.CARD_MAX]));
(await this.ask());
return true;
}
(await this.detail(R.m(["card_message", $text], ["card_identity_confirmed", false])));
return (await this.checkout());
  }

  async onCardConfirm($value: any): Promise<any> {
let _t1: any; if ($value != null) $value = R.s($value); 
return (_t1 = $value, (_t1 === "keep") ? ((R.t((await this.detail(R.m(["card_identity_confirmed", true])))) || R.t(true)) && R.t((await this.checkout()))) : (_t1 === "rewrite") ? ((R.t((await this.detail(R.m(["card_message", null], ["card_identity_confirmed", false])))) || R.t(true)) && R.t((await this.checkout()))) : false);
  }

  async onCardText($value: any, $text: any): Promise<any> {
if ($value != null) $value = R.s($value); $text = R.s($text); 
if ((($value != null) || ($text === ""))) {
return false;
}
if ((R.cmp(F.mb_strlen($text), GiftCardProduct.MAX) > 0)) {
this.say("card_too_long", R.m(["max", GiftCardProduct.MAX]));
(await this.ask());
return true;
}
this.draft(R.m(["qty", 1], ["note", $text]));
return (await this.afterQuantity());
  }

  async onCart($value: any): Promise<any> {
let _t1: any; if ($value != null) $value = R.s($value); 
return (_t1 = $value, (_t1 === "add") ? (R.t((await this.go("category"))) || R.t(true)) : (_t1 === "checkout") ? (!R.same(this.cart(), R.l()) ? (await this.checkout()) : (R.t((await this.go("category"))) || R.t(true))) : (_t1 === "empty") ? (await this.emptyCart()) : false);
  }

  async onCategory($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
return (((($value === "checkout") && !R.same(this.cart(), R.l()))) ? (await this.checkout()) : (($value === "special")) ? (R.t(this.handoff(WhatsAppOrders.REASON_SPECIAL)) || R.t(true)) : (($value === "more")) ? (R.t((await this.page(1))) || R.t(true)) : ((($value != null) && F.str_starts_with($value, "c:"))) ? (await this.pickCategory(R.int(F.substr($value, 2)))) : false);
  }

  async onConfirm($value: any): Promise<any> {
let _t1: any; if ($value != null) $value = R.s($value); 
return (_t1 = $value, (_t1 === "yes") ? (await this.confirm()) : (_t1 === "edit") ? (R.t((await this.go("edit"))) || R.t(true)) : false);
  }

  async onDate($value: any): Promise<any> {
let $date: any; if ($value != null) $value = R.s($value); 
if (($value === "more")) {
return (R.t((await this.page(1))) || R.t(true));
}
if ((($value == null) || !F.str_starts_with($value, "d:"))) {
return false;
}
$date = F.substr($value, 2);
if (!F.in_array($date, F.array_column((await this.dates()), "date"), true)) {
this.say("slot_gone");
(await this.ask());
return true;
}
(await this.detail(R.m(["date", $date], ["slot", null])));
this.context(R.m(["page", 0]));
return (await this.checkout());
  }

  async onEdit($value: any): Promise<any> {
let _t1: any; if ($value != null) $value = R.s($value); 
return (_t1 = $value, (_t1 === "add") ? (R.t((await this.go("category"))) || R.t(true)) : (_t1 === "empty") ? (await this.emptyCart()) : (_t1 === "details") ? (await this.resetDetails()) : false);
  }

  async onFulfil($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
if (!F.in_array($value, (await CheckoutFields.fulfilments(this.bid)), true)) {
return false;
}
(await this.detail(R.m(["fulfil", $value], ["date", null], ["slot", null], ["branch_id", null])));
return (await this.checkout());
  }

  async onGift($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
if (!F.in_array($value, R.l("yes", "no"), true)) {
return false;
}
(await this.detail((($value === "yes") ? R.m(["is_gift", true]) : R.m(["is_gift", false], ["occasion", null], ["card_message", null], ["hide_sender", false], ["card_identity_confirmed", false]))));
return (await this.checkout());
  }

  async onHide($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
if (!F.in_array($value, R.l("hide", "show"), true)) {
return false;
}
(await this.detail(R.m(["hide_sender", ($value === "hide")], ["card_identity_confirmed", false])));
return (await this.checkout());
  }

  async onName($text: any): Promise<any> {
let $name: any; $text = R.s($text); 
$name = (await this.cleanName($text));
if (($name == null)) {
return true;
}
(await this.detail(R.m(["name", $name])));
return (await this.checkout());
  }

  async onOccasion($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
if (($value === "none")) {
(await this.detail(R.m(["occasion", ""])));
return (await this.checkout());
}
if (((($value == null) || !F.str_starts_with($value, "oc:")) || !F.in_array(F.substr($value, 3), FlowerOrder.OCCASIONS, true))) {
return false;
}
(await this.detail(R.m(["occasion", F.substr($value, 3)])));
return (await this.checkout());
  }

  async onProduct($value: any): Promise<any> {
let $product: any, $variants: any; if ($value != null) $value = R.s($value); 
if (($value === "back")) {
this.context(R.m(["page", 0]));
(await this.go("category"));
return true;
}
if (($value === "more")) {
return (R.t((await this.page(1))) || R.t(true));
}
if ((($value == null) || !F.str_starts_with($value, "p:"))) {
return false;
}
$product = (await WhatsAppOrderCatalog.product(this.bid, R.int(F.substr($value, 2))));
if ((!R.t($product) || !R.same(R.int(R.prop($product, "category_id")), R.int((this.ctx("category_id") ?? 0))))) {
return false;
}
this.context(R.m(["draft", R.m(["product_id", R.int(R.prop($product, "id"))], ["variant_id", null], ["qty", 1], ["addons", R.l()], ["note", null])], ["page", 0]));
$variants = (await WhatsAppOrderCatalog.variants($product, this.lang));
if (!R.same($variants, R.l())) {
(await this.go("variant"));
} else if (R.t((await WhatsAppOrderCatalog.isCard(this.bid, $product)))) {
(await this.go("card_text"));
} else {
(await this.go("qty"));
}
return true;
  }

  async onQty($value: any, $text: any): Promise<any> {
let $raw: any; if ($value != null) $value = R.s($value); $text = R.s($text); 
$raw = ((($value != null) && F.str_starts_with($value, "q:")) ? F.substr($value, 2) : WhatsAppOrders.digits($text));
if (((!R.t(F.preg_match("/^\\d{1,3}$/", R.s($raw))) || (R.int($raw) < 1)) || (R.cmp(R.int($raw), WhatsAppOrderFlow.MAX_QTY) > 0))) {
this.say("bad_qty", R.m(["max", WhatsAppOrderFlow.MAX_QTY]));
(await this.ask());
return true;
}
this.draft(R.m(["qty", R.int($raw)]));
return (await this.afterQuantity());
  }

  async onRecipient($value: any): Promise<any> {
if ($value != null) $value = R.s($value); 
if (!F.in_array($value, R.l("me", "other"), true)) {
return false;
}
(await this.detail((($value === "me") ? R.m(["recipient_self", true], ["recipient_name", null], ["recipient_phone", null]) : R.m(["recipient_self", false]))));
return (await this.checkout());
  }

  async onRecipientName($text: any): Promise<any> {
let $name: any; $text = R.s($text); 
$name = (await this.cleanName($text));
if (($name == null)) {
return true;
}
(await this.detail(R.m(["recipient_name", $name])));
return (await this.checkout());
  }

  async onRecipientPhone($text: any): Promise<any> {
let $phone: any; $text = R.s($text); 
$phone = WhatsAppOrders.digits($text);
if ((!R.t(WhatsAppPhone.isValid($phone)) || !R.t(F.preg_match("/^[0-9+()\\-\\s]{8,32}$/", $phone)))) {
this.say("bad_phone");
(await this.ask());
return true;
}
(await this.detail(R.m(["recipient_phone", $phone])));
return (await this.checkout());
  }

  async onSlot($value: any): Promise<any> {
let $slot: any, $date: any; if ($value != null) $value = R.s($value); 
if ((($value == null) || !F.str_starts_with($value, "s:"))) {
return false;
}
$slot = F.substr($value, 2);
$date = R.s((R.at(this.details(), "date") ?? ""));
if (R.t((await DeliverySchedule.on(this.bid)))) {
if (((await DeliverySchedule.pick(this.bid, this.fulfil(), $date, $slot)) == null)) {
this.say("slot_gone");
(await this.detail(R.m(["slot", null])));
(await this.go("slot"));
return true;
}
} else if (!(R.at(R.at((await WebCheckout.settings(this.bid)), "slots"), R.int($slot)) != null)) {
return false;
}
(await this.detail(R.m(["slot", $slot])));
return (await this.checkout());
  }

  async onVariant($value: any): Promise<any> {
let $product: any, $id: any; if ($value != null) $value = R.s($value); 
$product = (await this.draftProduct());
if (((!R.t($product) || ($value == null)) || !F.str_starts_with($value, "v:"))) {
return false;
}
$id = R.int(F.substr($value, 2));
if (!F.in_array($id, F.array_column((await WhatsAppOrderCatalog.variants($product, this.lang)), "id"), true)) {
return false;
}
this.draft(R.m(["variant_id", $id]));
(await this.go((R.t((await WhatsAppOrderCatalog.isCard(this.bid, $product))) ? "card_text" : "qty")));
return true;
  }

  async page($delta: any): Promise<any> {
$delta = R.int($delta); 
this.context(R.m(["page", F.max(0, R.add(R.int((this.ctx("page") ?? 0)), $delta))]));
(await this.ask());
return true;
  }

  paged($rows: any, $fixed: any): any {
let $room: any, $page: any, $per: any, $pages: any, $slice: any; 
$room = (R.num(WhatsAppOrderReplies.ROWS_MAX) - F.count($fixed));
$page = R.int((this.ctx("page") ?? 0));
$per = ((R.cmp(F.count($rows), $room) > 0) ? (R.num($room) - 1) : $room);
$pages = F.max(1, R.int(F.ceil(R.div(F.count($rows), R.num(F.max(1, $per))))));
$page = (R.int($page) % R.int($pages));
this.context(R.m(["page", $page]));
$slice = R.cp(F.array_slice($rows, (R.num($page) * R.num($per)), $per));
if ((R.cmp($pages, 1) > 0)) {
$slice = R.put($slice, [R.NEXT], R.l(this.id("more"), WhatsAppOrderTexts.say(this.lang, "more"), (((((R.s(WhatsAppOrderTexts.say(this.lang, "more_hint")) + " (") + R.s(R.add($page, 1))) + "/") + R.s($pages)) + ")")));
}
return F.array_merge($fixed, R.cp($slice));
  }

  async pickCategory($categoryId: any): Promise<any> {
let $names: any; $categoryId = R.int($categoryId); 
$names = F.array_column((await WhatsAppOrderCatalog.categories(this.bid, this.lang)), "id");
if (!F.in_array($categoryId, $names, true)) {
return false;
}
this.context(R.m(["category_id", $categoryId], ["page", 0]));
(await this.go("product"));
return true;
  }

  async reconfirm($preview: any): Promise<any> {

this.say("price_changed");
(await this.summary($preview));
return this.result();
  }

  async resetDetails(): Promise<any> {

R.setProp(this.s, "details", R.l());
R.setProp(this.s, "total", null);
return (await this.checkout());
  }

  async restart(): Promise<any> {

R.setProp(this.s, "cart", R.l());
R.setProp(this.s, "details", R.l());
R.setProp(this.s, "total", null);
R.setProp(this.s, "state", WhatsAppOrderSession.COLLECTING);
this.context(R.m(["draft", null], ["page", 0], ["category_id", null]));
R.setProp(this.s, "step", "category");
(await this.ask(true));
  }

  result(): any {

return R.m(["messages", this.out], ["issue", this.issue]);
  }

  say($key: any, $replace: any = R.l()): any {
$key = R.s($key); 
this.text($key, $replace);
  }

  shopName(): any {

return R.s((((this.lang === "en") && F.filled((R.prop(this.business, "name_en") ?? null))) ? R.prop(this.business, "name_en") : R.prop(this.business, "name")));
  }

  async slots(): Promise<any> {
let $date: any, $day: any, $out: any, $i: any, $slot: any; 
$date = R.s((R.at(this.details(), "date") ?? ""));
if (R.t((await DeliverySchedule.on(this.bid)))) {
L4: for (const [, v4] of R.each((R.at((await DeliverySchedule.forPage(this.bid, R.l(this.fulfil()), this.lang)), this.fulfil()) ?? R.l()))) {
$day = v4;
if (R.same(R.at($day, "date"), $date)) {
return F.array_map((($s: any): any => R.m(["id", R.s(R.at($s, "id"))], ["label", R.s(R.at($s, "label"))], ["hint", ((R.cmp(F.mb_strlen(R.s(R.at($s, "label"))), WhatsAppOrderReplies.ROW_TITLE_MAX) > 0) ? R.s(R.at($s, "label")) : null)])), R.at($day, "slots"));
}
}
return R.l();
}
if (!R.t((await CheckoutFields.shows(this.bid, "slot")))) {
return R.l();
}
$out = R.l();
L5: for (const [k5, v5] of R.each(R.arr((R.at((await WebCheckout.settings(this.bid)), "slots") ?? R.l())))) {
$i = k5;
$slot = v5;
if (F.filled($slot)) {
$out = R.put($out, [R.NEXT], R.m(["id", R.s($i)], ["label", R.s($slot)], ["hint", null]));
}
}
return $out;
  }

  async start(): Promise<any> {

R.setProp(this.s, "step", "category");
(await this.ask(true));
return this.result();
  }

  async summary($preview: any): Promise<any> {

R.setProp(this.s, "total", R.at(R.at($preview, "totals"), "total"));
R.setProp(this.s, "state", WhatsAppOrderSession.CONFIRMING);
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "text"], ["body", (await WhatsAppOrderCheckout.summary(this.business, this.s, $preview, this.lang))])));
(await this.go("confirm"));
  }

  text($key: any, $replace: any = R.l()): any {
$key = R.s($key); 
R.setProp(this, "out", R.put(R.cp(this.out), [R.NEXT], R.m(["kind", "text"], ["body", WhatsAppOrderTexts.say(this.lang, $key, $replace)])));
  }

  value($id: any): any {
let $parts: any; if ($id != null) $id = R.s($id); 
if ((($id == null) || ($id === ""))) {
return R.l(null, false);
}
if (F.in_array($id, R.l(WhatsAppOrders.START_ID, WhatsAppOrders.STAFF_ID), true)) {
return R.l((R.same($id, WhatsAppOrders.STAFF_ID) ? "staff" : null), false);
}
$parts = F.explode(":", $id, 4);
if (((F.count($parts) !== 4) || (R.at($parts, 0) !== "o"))) {
return R.l(null, false);
}
if ((!R.same(R.int(R.at($parts, 1)), R.int(R.prop(this.s, "id"))) || !R.same(R.int(R.at($parts, 2)), R.int(R.prop(this.s, "seq"))))) {
return R.l(null, true);
}
return R.l(R.at($parts, 3), false);
  }
}
R.register(WhatsAppOrderFlow)
