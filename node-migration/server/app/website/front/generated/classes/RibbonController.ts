// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { StoreCustomPages } from './StoreCustomPages.js'
import { MarketingSettings } from './MarketingSettings.js'
import { StorePage } from './StorePage.js'
import { SaleLines } from './SaleLines.js'
import { ProductAddons } from './ProductAddons.js'
import { Shelf } from './Shelf.js'
import { ProductName } from './ProductName.js'
import { Money } from './Money.js'
import { Storefront } from './Storefront.js'
import { CategoryName } from './CategoryName.js'
import { ImageVariants } from './ImageVariants.js'
import { WebsiteSoldOut } from './WebsiteSoldOut.js'
import { Category } from './Category.js'
import { WebCheckout } from './WebCheckout.js'
import { GiftCard } from './GiftCard.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { CheckoutFields } from './CheckoutFields.js'
import { DeliverySchedule } from './DeliverySchedule.js'
import { StoreTerms } from './StoreTerms.js'
import { StoreBranches } from './StoreBranches.js'
import { EnglishCheckout } from './EnglishCheckout.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { GiftOrders } from './GiftOrders.js'
import { FlowerOrder } from './FlowerOrder.js'
import { CardIdentity } from './CardIdentity.js'
import { StoreNav } from './StoreNav.js'
import { MerchantData } from './MerchantData.js'
import { RibbonTexts } from './RibbonTexts.js'
import { OrderWindow } from './OrderWindow.js'
import { Seo } from './Seo.js'
import { StoreLegal } from './StoreLegal.js'
import { StoreFooter } from './StoreFooter.js'
import { StoreCollections } from './StoreCollections.js'
import { StoreMedia } from './StoreMedia.js'
import { StoreHeader } from './StoreHeader.js'
import { StoreVisualBar } from './StoreVisualBar.js'
import { StoreSeo } from './StoreSeo.js'
import { StoreWhatsapp } from './StoreWhatsapp.js'
import { Portal } from './Portal.js'
import { Order } from './Order.js'
import { PaymentMethods } from './PaymentMethods.js'
import { PaidReceipt } from './PaidReceipt.js'
import { ThankYouPage } from './ThankYouPage.js'
import { BestSellers } from './BestSellers.js'
import { NewArrivals } from './NewArrivals.js'
import { RibbonPicks } from './RibbonPicks.js'
import { Review } from './Review.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { StorefrontController } from './StorefrontController.js'
import { ProductDescription } from './ProductDescription.js'
import { ProductReviews } from './ProductReviews.js'
import { RibbonUpsells } from './RibbonUpsells.js'
import { PdfController } from './PdfController.js'
import { ShelfOrder } from './ShelfOrder.js'
import { Product } from './Product.js'
import { ShopClock } from './ShopClock.js'
import { R, F, Str, Storage } from '../../runtime/index.js'

export class RibbonController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Store\\RibbonController"
  static sig: Record<string, string[]> = {"page":["business","path","base"],"legal":["business","kind","base"],"quote":["business","*request"],"place":["business","*request","base"],"giftCard":["business","*request"],"portalChrome":["business","lang"]}
  static get PATHS(): any { return R.once(this, 'PATHS', () => R.l("shop", "about", "contact", "cart", "checkout", "p", "done", "paying", "receipt", StoreCustomPages.PATH)) }
  static get TAKES_ID(): any { return R.once(this, 'TAKES_ID', () => R.l("p", "done", "paying", "receipt", StoreCustomPages.PATH)) }
  static get TINTS(): any { return R.once(this, 'TINTS', () => R.l("#f2d6dc", "#e8c4c8", "#e6dcc8", "#d9e3e0", "#e3d5e4", "#f5e1d7", "#ece8dc", "#dcd3c6")) }

  async about($business: any, $lang: any): Promise<any> {
let $bid: any, $image: any; $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$image = F.trim(R.s((R.at((await MarketingSettings.group($bid, "website")), "store_about_image") ?? "")));
return R.m(["aboutText", (await StorePage.about($bid, $lang))], ["aboutImage", (($image !== "") ? $image : null)], ["shelf", (await R.call(this.shown($bid), "exists", []))]);
  }

  async addons($bid: any, $p: any, $lang: any, $currency: any): Promise<any> {
let $addons: any, $stock: any; $bid = R.int($bid); $lang = R.s($lang); 
$addons = (await ProductAddons.for($p, null, null, SaleLines.WEBSITE));
$stock = (await Shelf.availability($bid, R.call(R.call((await R.call($addons, "pluck", ["inventory_product_id"])), "filter", []), "all", [])));
return R.call(R.call(R.call($addons, "map", [(($a: any): any => R.m(["id", R.int(R.prop($a, "id"))], ["name", ProductName.display(R.prop($a, "name"), R.prop($a, "name_en"), $lang)], ["price", R.num(R.prop($a, "price"))], ["price_text", Money.format(R.num(R.prop($a, "price")), $currency)], ["available", ((R.prop($a, "inventory_product_id") == null) || R.t((R.at($stock, R.int(R.prop($a, "inventory_product_id"))) ?? false)))]))]), "values", []), "all", []);
  }

  async card($p: any, $lang: any, $business: any, $currency: any = null): Promise<any> {
let $prices: any, $price: any; $lang = R.s($lang); 
$currency ??= (await Storefront.currency($business));
$prices = R.call((await R.call(R.call((await R.prop($p, "variants")), "where", ["active", true]), "pluck", ["price"])), "map", [(($v: any): any => R.num($v))]);
$price = (R.t(R.call($prices, "isEmpty", [])) ? R.call($p, "sellingPrice", []) : R.num((await R.call($prices, "min", []))));
return R.m(["id", R.prop($p, "id")], ["name", ProductName.display(R.prop($p, "name"), R.prop($p, "name_en"), $lang)], ["category", (R.t((await R.prop($p, "category"))) ? CategoryName.display(R.prop((await R.prop($p, "category")), "name"), R.prop((await R.prop($p, "category")), "name_en"), $lang) : null)], ["category_id", R.prop($p, "category_id")], ["image", ImageVariants.url(R.call($p, "getRawOriginal", ["image"]), ImageVariants.THUMB)], ["srcset", (await ImageVariants.srcset(R.call($p, "getRawOriginal", ["image"])))], ["price", $price], ["price_text", Money.format($price, $currency)], ["from", ((R.cmp((await R.call($prices, "count", [])), 1) > 0) && !R.same((await R.call($prices, "min", [])), (await R.call($prices, "max", []))))], ["tint", R.at(RibbonController.TINTS, (R.int(R.prop($p, "id")) % R.int(F.count(RibbonController.TINTS))))], ["sold_out", WebsiteSoldOut.of($p)]);
  }

  async categories($bid: any, $lang: any, $shown: any): Promise<any> {
let $counts: any; $bid = R.int($bid); $lang = R.s($lang); 
$shown ??= (await R.call(this.shown($bid), "get", [R.l("id", "category_id")]));
$counts = (await R.call(R.call($shown, "groupBy", ["category_id"]), "map", [(async ($it: any) => (await R.call($it, "count", [])))]));
return R.call(R.call(R.call((await R.call(R.call(Category.query().where("business_id", $bid), "inStoreOrder", []), "get", [])), "filter", [(($c: any): any => (R.int((R.at($counts, R.prop($c, "id")) ?? 0)) > 0))]), "map", [(($c: any): any => R.m(["id", R.prop($c, "id")], ["name", CategoryName.display(R.prop($c, "name"), R.prop($c, "name_en"), $lang)], ["count", R.int(R.at($counts, R.prop($c, "id")))], ["image", (F.filled(R.prop($c, "card_image")) ? R.s(R.prop($c, "card_image")) : null)], ["hidden", R.t(R.prop($c, "card_hidden"))]))]), "values", []);
  }

  async checkoutData($business: any, $lang: any): Promise<any> {
let $bid: any, $s: any, $currency: any, $messageOnly: any, $asProduct: any, $cardPrice: any; $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$s = (await WebCheckout.settings($bid));
$currency = (await Storefront.currency($business));
$messageOnly = GiftCard.messageOnly($bid);
$asProduct = GiftCardProduct.on($bid);
$cardPrice = (R.t($messageOnly) ? null : (await GiftCard.price($bid)));
return R.m(["delivery", $s], ["payments", F.array_keys((await WebCheckout.payments($bid)))], ["accepts", (await WebCheckout.accepts($business))], ["minDate", R.call(F.today(), "toDateString", [])], ["maxDate", R.call(R.call(F.today(), "addDays", [(await CheckoutFields.maxDays($bid))]), "toDateString", [])], ["schedule", (R.t((await DeliverySchedule.on($bid))) ? (await DeliverySchedule.forPage($bid, (await CheckoutFields.fulfilments($bid)), $lang)) : null)], ["noDeliverySays", (R.t((await DeliverySchedule.on($bid))) ? (await DeliverySchedule.unavailableSays($bid, $lang)) : null)], ["terms", (await StoreTerms.forPage($bid, $lang))], ["fields", (await CheckoutFields.all($bid))], ["fulfilments", (await CheckoutFields.fulfilments($bid))], ["pickupBranches", (await StoreBranches.forPage($bid))], ["englishOnly", EnglishCheckout.on($bid)], ["orderNotes", R.m(["on", (await NotesAndEdits.on($bid))], ["max", NotesAndEdits.ORDER_NOTES_MAX])], ["giftOrder", R.m(["on", (await GiftOrders.on($bid))], ["occasions", GiftOrders.occasionOptions()], ["occasion_max", FlowerOrder.CUSTOM_LABEL_MAX])], ["cardConsent", R.m(["on", (await CardIdentity.on($bid))], ["max", GiftCardProduct.MAX])], ["giftCard", R.m(["on", (await GiftCard.enabled($bid))], ["message_only", $messageOnly], ["as_product", $asProduct], ["price", ($cardPrice ?? 0)], ["price_text", (($cardPrice == null) ? "" : Money.format($cardPrice, $currency))], ["accept", ("." + F.implode(",.", GiftCard.MIMES))], ["max_kb", GiftCard.MAX_KB], ["aligns", GiftCard.ALIGNS])]);
  }

  async contact($business: any, $lang: any): Promise<any> {
let $bid: any, $lines: any, $address: any; $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$lines = (await StoreNav.contactLines($bid, $lang));
$address = (R.at($lines, "address") ?? "");
return R.m(["lines", $lines], ["mapUrl", (($address !== "") ? ("https://www.google.com/maps/search/?api=1&query=" + R.s(F.rawurlencode(((R.s(R.prop($business, "name")) + "، ") + R.s($address))))) : null)]);
  }

  async context($business: any, $base: any, $lang: any, $current: any = StoreNav.HOME, $here: any = null): Promise<any> {
let $bid: any, $identity: any, $s: any, $t: any, $nav: any, $catsNav: any, _t1: any, $accepts: any, $wa: any; $base = R.s($base); $lang = R.s($lang); $current = R.s($current); 
$bid = R.int(R.prop($business, "id"));
$identity = R.cp((await MerchantData.identity($bid)));
$identity = R.put($identity, ["about"], R.cp((await StorePage.about($bid, $lang))));
$s = (await WebCheckout.settings($bid));
$t = RibbonTexts.for($lang);
$nav = (await StoreNav.links($bid, $base, $t, $current, $lang, $here));
$catsNav = R.call(R.call((await this.categories($bid, $lang, null)), "take", [6]), "all", []);
return R.m(["business", $business], ["base", $base], ["lang", $lang], ["dir", (($lang === "en") ? "ltr" : "rtl")], ["t", $t], ["logo", (R.t(_t1 = R.prop($business, "logo")) ? _t1 : null)], ["currency", (await Storefront.currency($business))], ["identity", R.cp($identity)], ["hours", (await StorePage.hours($bid, $lang))], ["deliveryNote", (($lang === "en") ? R.at($s, "note_en") : R.at($s, "note"))], ["imageNote", (($lang === "en") ? R.at($s, "image_note_en") : R.at($s, "image_note"))], ["deliveryAreaNote", (($lang === "en") ? R.at($s, "area_note_en") : R.at($s, "area_note"))], ["accepts", ($accepts = (await WebCheckout.accepts($business)))], ["closedSays", (R.t($accepts) ? "" : (R.t((await OrderWindow.open($bid))) ? R.at($t, "closed") : (await OrderWindow.message($bid, $lang))))], ["analytics", (await Seo.tagFor($bid))], ["catsNav", $catsNav], ["tagline", (await StorePage.tagline($bid, $lang))], ["nav", $nav], ["legalLinks", (await StoreLegal.links($bid, $base, $lang))], ["footer", StoreFooter.view(StoreFooter.settings(R.s((R.at((await MarketingSettings.group($bid, "website")), StoreFooter.KEY) ?? ""))), $lang, $t, $base, $nav, $catsNav, (await StoreCollections.visible($bid)), R.s(R.prop($business, "name")))], ["navScroll", (await StoreNav.customized($bid))], ["catalogFit", StoreMedia.fit((R.at((await MarketingSettings.group($bid, "website")), "store_catalog_fit") ?? null))], ["announcement", (await StoreHeader.announcement($bid, $lang))], ["visualBar", (await StoreVisualBar.cards($bid, $lang, $base, $current))], ["seo", (await StoreSeo.head($business, $current, $t, R.cp($identity), $base, R.call(F.request(), "getPathInfo", []), $lang))], ["waNumber", ($wa = StoreWhatsapp.number($bid, R.cp($identity)))], ["waAt", R.l($current, $here)], ["showFloatingWhatsapp", ($wa !== "")], ["floatingWhatsappUrl", null], ["floatingWhatsappSized", null], ["portalHref", (R.t((await Portal.on($bid))) ? (R.same(F.strtolower(R.call(F.request(), "getHost", [])), Portal.host()) ? ("/" + R.s(Portal.PATH)) : Portal.url()) : null)]);
  }

  async customPage($business: any, $slug: any): Promise<any> {
let $bid: any, $page: any; $slug = R.s($slug); 
$bid = R.int(R.prop($business, "id"));
$page = ((F.preg_match(StoreCollections.SLUG, $slug) === 1) ? (R.t((await this.previewing())) ? (await StoreCustomPages.findAny($bid, $slug)) : (await StoreCustomPages.find($bid, $slug))) : null);
F.abort_if(($page == null), 404);
return $page;
  }

  async customPageData($business: any, $page: any, $ctx: any, $lang: any, $base: any): Promise<any> {
let $bid: any, $view: any, $wanted: any, $b: any, $shown: any, $currency: any, $og: any; $ctx = R.cp($ctx); $lang = R.s($lang); $base = R.s($base); 
$bid = R.int(R.prop($business, "id"));
$view = R.cp((await StoreCustomPages.view($bid, $page, $lang, $base)));
$wanted = R.l();
L1: for (const [, v1] of R.each(R.at($view, "blocks"))) {
$b = R.cp(v1);
if ((R.at($b, "ids") != null)) {
F.array_push($wanted, ...R.vals(R.at($b, "ids")));
}
}
$shown = (R.same($wanted, R.l()) ? F.collect() : R.call((await R.call(R.call(R.call(this.shown($bid), "whereIn", ["id", F.array_values(F.array_unique(R.cp($wanted)))]), "with", [R.l("category:id,name,name_en", "variants")]), "get", [])), "keyBy", ["id"]));
$currency = (await Storefront.currency($business));
$view = R.put($view, ["blocks"], R.cp(F.array_values(F.array_filter((await F.array_map((async ($b: any) => { let $cards: any, $id: any; $b = R.cp($b); if (!(R.at($b, "ids") != null)) {
return $b;
}
$cards = R.l();
L2: for (const [, v2] of R.each(R.at($b, "ids"))) {
$id = v2;
if (R.t(R.call($shown, "has", [$id]))) {
$cards = R.put($cards, [R.NEXT], R.cp((await this.card(R.at($shown, $id), $lang, $business, $currency))));
}
}
if ((R.at($b, "type") === "collection")) {
$cards = R.cp(F.array_slice(R.cp($cards), 0, StoreCustomPages.COLLECTION_SHOWN));
}
R.unset($b, ["ids"]);
return (R.same($cards, R.l()) ? null : R.add($b, R.m(["cards", R.cp($cards)]))); }), R.at($view, "blocks")))))));
if ((R.at($view, "intro") !== "")) {
$ctx = R.put($ctx, ["seo", "description"], R.cp(Str.limit(F.preg_replace("/\\s+/u", " ", R.at($view, "intro")), 155)));
}
$og = (R.at(R.at($view, "image"), "url") ?? null);
return R.add($ctx, R.m(["customPage", R.cp($view)], ["ogImage", (($og == null) ? null : (F.str_starts_with($og, "http") ? $og : F.url($og)))]));
  }

  async done($business: any, $id: any, $lang: any, $trusted: any = false): Promise<any> {
let $order: any, $currency: any, $s: any, $t: any, _t1: any; $id = R.int($id); $lang = R.s($lang); $trusted = R.t($trusted); 
$order = (await R.call(R.call(Order.query().where("business_id", R.prop($business, "id")), "with", ["items"]), "find", [$id]));
F.abort_if(($order == null), 404);
F.abort_unless((R.t($trusted) || R.t(F.hash_equals(WebCheckout.token($order), R.s(R.call(F.request(), "query", ["t", ""]))))), 404);
$currency = (await Storefront.currency($business));
$s = (await WebCheckout.settings(R.int(R.prop($business, "id"))));
$t = RibbonTexts.for($lang);
return R.m(["order", R.m(["number", R.prop($order, "number")], ["fulfil", (R.same(R.prop($order, "fulfillment_type"), FlowerOrder.PICKUP) ? R.at($t, "pickup") : R.at($t, "delivery"))], ["date", (await this.when($business, $order, $lang))], ["pay", (_t1 = R.prop($order, "payment_method"), (R.same(_t1, PaymentMethods.TRANSFER)) ? R.at($t, "payBank") : (R.same(_t1, PaymentMethods.CARD)) ? R.at($t, "payCard") : R.at($t, "payCod"))], ["transfer", R.same(R.prop($order, "payment_method"), PaymentMethods.TRANSFER)], ["receipt", (R.t((await PaidReceipt.offered($order))) ? ((("/receipt/" + R.s(R.prop($order, "id"))) + "?t=") + R.s(WebCheckout.token($order))) : null)], ["total", Money.format(R.num(R.prop($order, "total")), $currency)], ["lines", R.call((await R.call((await R.prop($order, "items")), "map", [(async ($i: any) => R.m(["name", (await R.call($i, "displayName", []))], ["qty", R.int(R.prop($i, "quantity"))], ["line", Money.format(R.call($i, "lineTotal", []), $currency)]))])), "all", [])])], ["bank", R.at($s, "bank")], ["thanks", (await ThankYouPage.texts(R.int(R.prop($business, "id")), $lang))]);
  }

  async gallery($p: any): Promise<any> {
let $urls: any; 
$urls = F.array_merge(R.l(R.s(R.prop($p, "image"))), R.call(R.call((await R.prop($p, "images")), "map", [(($i: any): any => R.s(R.prop($i, "url")))]), "all", []));
return F.array_values(F.array_unique(F.array_filter($urls, (($u: any): any => ($u !== "")))));
  }

  async giftCard($business: any, $request: any): Promise<any> {
let $bid: any, $e: any; 
$bid = R.int(R.prop($business, "id"));
if (!R.t((await GiftCard.enabled($bid)))) {
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.m(["file", R.l(F.__("كرت الهدية غير متاح في هذا المتجر."))])]), 422]);
}
try {
(await R.call($request, "validate", [R.m(["file", R.l("required", "file", ("mimes:" + F.implode(",", GiftCard.MIMES)), ("max:" + R.s(GiftCard.MAX_KB)))]), R.m(["file.mimes", F.__("نوع الملف غير مدعوم — صورة أو PDF.")], ["file.max", F.__("الملف أكبر من المسموح.")])]));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call($e, "errors", [])]), 422]);
} else throw err
}
return R.call(F.response(), "json", [R.add(R.m(["ok", true]), (await GiftCard.hold(R.call($request, "file", ["file"]))))]);
  }

  here($first: any, $second: any, $custom: any): any {
let $q: any, _t1: any; if ($first != null) $first = R.s($first); if ($second != null) $second = R.s($second); 
$q = R.call(F.request(), "query", []);
return (_t1 = $first, (R.same(_t1, null)) ? R.m(["type", "home"], ["value", ""]) : (_t1 === "shop") ? ((R.same((R.at($q, "view") ?? null), StoreHeader.VIEW_BEST)) ? R.m(["type", "best"], ["value", ""]) : ((F.is_string((R.at($q, StoreCollections.QUERY) ?? null)) && (R.at($q, StoreCollections.QUERY) !== ""))) ? R.m(["type", "collection"], ["value", R.at($q, StoreCollections.QUERY)]) : ((R.int((R.at($q, "cat") ?? 0)) > 0)) ? R.m(["type", "category"], ["value", R.int(R.at($q, "cat"))]) : R.m(["type", "shop"], ["value", ""])) : (_t1 === "about" || _t1 === "contact") ? R.m(["type", $first], ["value", ""]) : (_t1 === "p") ? R.m(["type", "product"], ["value", R.int($second)]) : (R.same(_t1, StoreCustomPages.PATH)) ? (($custom == null) ? null : R.m(["type", "page"], ["value", R.at($custom, "slug")])) : null);
  }

  async home($business: any, $lang: any): Promise<any> {
let $bid: any, $shown: any, $sold: any, $picked: any, $chosen: any, $best: any, $new: any, $currency: any, $cats: any, $fit: any; $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$shown = (await R.call(R.call(this.shown($bid), "with", [R.l("category:id,name,name_en", "variants")]), "get", []));
$sold = (await BestSellers.quantities($bid, (await R.call($shown, "pluck", ["id"]))));
$picked = (await StorePage.featured($bid));
$chosen = R.call(R.call(R.call($shown, "whereIn", ["id", $picked]), "sortBy", [(($p: any): any => F.array_search(R.prop($p, "id"), $picked, true))]), "values", []);
$best = (R.t(R.call($chosen, "isNotEmpty", [])) ? $chosen : R.call(R.call(R.call($shown, "sortByDesc", [(($p: any): any => R.l(R.int((R.at($sold, R.prop($p, "id")) ?? 0)), R.prop($p, "id")))]), "take", [4]), "values", []));
$new = (await NewArrivals.pick($bid, $shown));
$currency = (await Storefront.currency($business));
$cats = R.call(R.call((await this.categories($bid, $lang, $shown)), "reject", [(($c: any): any => R.at($c, "hidden"))]), "values", []);
$fit = StoreMedia.fit((R.at((await MarketingSettings.group($bid, "website")), "store_catalog_fit") ?? null));
$cats = (await R.call($cats, "map", [(($cats: any): any => (async ($c: any) => { $c = R.cp($c); $c = R.put($c, ["srcset"], R.cp((await ImageVariants.srcset(R.at($c, "image")))));
$c = R.put($c, ["sizes"], R.cp(((R.at($c, "srcset") == null) ? null : StoreMedia.cardSizes((await R.call($cats, "count", [])), StoreMedia.size($bid, R.s(R.at($c, "image"))), $fit))));
return $c; }))($cats)]));
return R.m(["categories", $cats], ["best", R.call((await R.call($best, "map", [(async ($p: any) => (await this.card($p, $lang, $business, $currency)))])), "all", [])], ["new", R.call((await R.call($new, "map", [(async ($p: any) => (await this.card($p, $lang, $business, $currency)))])), "all", [])], ["shelf", R.call($shown, "isNotEmpty", [])], ["sections", (await StorePage.order($bid))], ["hero", (await StorePage.heroImage($bid))], ["bannerImage", (await StorePage.bannerImage($bid))], ["block", (await StorePage.block($bid, $lang))], ["heroFit", StoreMedia.fit((R.at((await MarketingSettings.group($bid, "website")), "store_hero_image_fit") ?? null))], ["bannerFit", StoreMedia.fit((R.at((await MarketingSettings.group($bid, "website")), "store_banner_image_fit") ?? null))], ["blockFit", StoreMedia.fit((R.at((await MarketingSettings.group($bid, "website")), "store_block_image_fit") ?? null))], ["heroTitle", (await StorePage.heroTitle($bid, $lang, RibbonTexts.for($lang)))], ["heroSub", (await StorePage.heroSub($bid, $lang, RibbonTexts.for($lang)))], ["picks", R.call((await R.call((await RibbonPicks.pick($bid, $shown)), "map", [(async ($p: any) => (await this.card($p, $lang, $business, $currency)))])), "all", [])], ["picksTitle", (await RibbonPicks.title($bid, $lang, RibbonTexts.for($lang)))], ["bestPicked", R.call($chosen, "isNotEmpty", [])], ["reviews", R.call(R.call(R.call((await R.call((await R.call(R.call(R.call(R.call(Review.query().where("business_id", $bid), "testimonial", []), "latest", []), "take", [3]), "get", [])), "map", [(async ($r: any) => R.m(["name", (await R.call($r, "displayName", []))], ["text", R.s(R.prop($r, "comment"))], ["rating", R.int(R.prop($r, "rating"))]))])), "filter", [(($r: any): any => (R.at($r, "text") !== ""))]), "values", []), "all", [])]);
  }

  lang(): any {
let $q: any, $lang: any; 
$q = R.call(F.request(), "query", ["lang"]);
$lang = (F.in_array($q, R.l("ar", "en"), true) ? $q : ((R.call(F.request(), "cookie", ["rb_lang"]) === "en") ? "en" : "ar"));
R.call(F.app(), "setLocale", [$lang]);
return $lang;
  }

  async legal($business: any, $kind: any, $base: any): Promise<any> {
let $lang: any, $bid: any, $published: any, $ctx: any; $kind = R.s($kind); $base = R.s($base); 
$lang = this.lang();
$bid = R.int(R.prop($business, "id"));
$published = (await StoreLegal.published($bid, $kind));
F.abort_if(($published == null), 404);
$ctx = (await this.context($business, $base, $lang, R.at(StoreLegal.PATHS, $kind)));
return (await this.render("store.ribbon.legal", R.add($ctx, R.m(["legalTitle", StoreLegal.title($kind, $lang)], ["legalBlocks", StoreLegal.blocks(StoreLegal.bodyFor($published, $lang))], ["legalUpdated", R.call(R.call(R.at($published, "at"), "timezone", [F.config("app.timezone")], true), "format", ["Y/m/d"], true)], ["legalVersion", R.at($published, "version")]))));
  }

  async page($business: any, $path: any, $base: any): Promise<any> {
let $lang: any, _t1: any, $first: any, $second: any, $custom: any, $ctx: any, _t2: any; if ($path != null) $path = R.s($path); $base = R.s($base); 
$lang = this.lang();
(_t1 = F.array_pad(F.explode("/", F.trim(R.s($path), "/"), 2), 2, null), $first = R.at(_t1, 0), $second = R.at(_t1, 1), _t1);
$first = (($first === "") ? null : $first);
if ((($first != null) && !F.in_array($first, RibbonController.PATHS, true))) {
F.abort(404);
}
if ((($second != null) && !F.in_array($first, RibbonController.TAKES_ID, true))) {
F.abort(404);
}
if ((F.in_array($first, StoreNav.OPTIONAL, true) && !R.t((await StoreNav.has(R.int(R.prop($business, "id")), $first, $lang))))) {
F.abort(404);
}
if (($first === "receipt")) {
return (await this.receipt($business, R.s($second)));
}
$custom = (R.same($first, StoreCustomPages.PATH) ? (await this.customPage($business, R.s($second))) : null);
$ctx = (await this.context($business, $base, $lang, ($first ?? StoreNav.HOME), this.here($first, $second, $custom)));
return (_t2 = $first, (R.same(_t2, null)) ? (await this.render("store.ribbon.home", R.add($ctx, (await this.home($business, $lang))))) : (_t2 === "shop") ? (await this.render("store.ribbon.shop", R.add($ctx, (await this.shop($business, $lang, F.request(), $base))))) : (_t2 === "about") ? (await this.render("store.ribbon.about", R.add($ctx, (await this.about($business, $lang))))) : (_t2 === "contact") ? (await this.render("store.ribbon.contact", R.add($ctx, (await this.contact($business, $lang))))) : (_t2 === "p") ? (await this.render("store.ribbon.product", R.add($ctx, (await this.product($business, R.int($second), $lang))))) : (_t2 === "cart") ? (await this.render("store.ribbon.cart", $ctx)) : (_t2 === "checkout") ? (await this.render("store.ribbon.checkout", R.add($ctx, (await this.checkoutData($business, $lang))))) : (_t2 === "done") ? (await this.render("store.ribbon.done", R.add($ctx, (await this.done($business, R.int($second), $lang))))) : (_t2 === "paying") ? (await this.paying($business, R.s($second), $ctx)) : (R.same(_t2, StoreCustomPages.PATH)) ? (await this.render("store.ribbon.page", (await this.customPageData($business, $custom, $ctx, $lang, $base)))) : R.unmatched());
  }

  async paying($business: any, $reference: any, $ctx: any): Promise<any> {
let $intent: any, $order: any; $reference = R.s($reference); 
$intent = (await R.call(R.call(StorePaymentIntent.query().where("business_id", R.prop($business, "id")), "where", ["reference", $reference]), "firstOrFail", []));
if ((R.prop($intent, "order_id") != null)) {
$order = (await Order.query().find(R.prop($intent, "order_id")));
if (($order != null)) {
return (await this.render("store.ribbon.done", R.add($ctx, (await this.done($business, R.int(R.prop($order, "id")), R.at($ctx, "lang"), true)))));
}
}
return (await this.render("store.ribbon.paying", R.add($ctx, R.m(["paid", R.same(R.prop($intent, "status"), StorePaymentIntent.PAID)]))));
  }

  async place($business: any, $request: any, $base: any): Promise<any> {
let $order: any, $e: any; $base = R.s($base); 
try {
if (R.same(R.call($request, "input", ["pay"]), WebCheckout.PAY_CARD)) {
return R.call(F.response(), "json", [R.m(["ok", true], ["redirect", (await WebCheckout.toCard($business, R.call($request, "all", []), this.lang()))])]);
}
$order = (await WebCheckout.place($business, R.call($request, "all", []), this.lang()));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "App\\Support\\Store\\CardIdentityUnconfirmed")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call($e, "errors", [])], ["card_identity", R.m(["token", R.prop($e, "token")], ["source", R.prop($e, "source")])]), 422]);
} else if (R.isA(err, "App\\Support\\Store\\TermsChanged")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call($e, "errors", [])], ["terms", R.prop($e, "terms")]), 422]);
} else if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call($e, "errors", [])]), 422]);
} else if (R.isA(err, "RuntimeException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.m(["pay", R.l(F.__("تعذّر فتحُ صفحة الدفع — جرّب طريقةً أخرى أو أعد المحاولة."))])]), 422]);
} else throw err
}
return R.call(F.response(), "json", [R.m(["ok", true], ["number", R.prop($order, "number")], ["redirect", ((((R.s($base) + "/done/") + R.s(R.prop($order, "id"))) + "?t=") + R.s(WebCheckout.token($order)))])]);
  }

  async portalChrome($business: any, $lang: any): Promise<any> {
let $ctx: any; $lang = R.s($lang); 
$ctx = R.cp((await this.context($business, "", $lang, "my")));
$ctx = R.put($ctx, ["analytics"], "");
$ctx = R.put($ctx, ["visualBar"], R.l());
$ctx = R.put($ctx, ["showFloatingWhatsapp"], false);
$ctx = R.put($ctx, ["seo"], R.cp(R.add(R.m(["index", false], ["canonical", null]), R.at($ctx, "seo"))));
return $ctx;
  }

  async previewing(): Promise<any> {

return ((await R.call(R.prop(F.request(), "attributes"), "get", [StorefrontController.PREVIEW])) === true);
  }

  async product($business: any, $id: any, $lang: any): Promise<any> {
let $bid: any, $p: any, $available: any, $currency: any, $giftCard: any, $raw: any; $id = R.int($id); $lang = R.s($lang); 
$bid = R.int(R.prop($business, "id"));
$p = (await R.call(R.call(this.shown($bid), "with", [R.m([R.NEXT, "category:id,name,name_en"], ["variants", (($q: any): any => R.call(R.call(R.call($q, "where", ["active", true]), "orderBy", ["sort_order"]), "orderBy", ["id"]))], ["images", (($q: any): any => R.call($q, "where", ["business_id", $bid]))])]), "find", [$id]));
F.abort_if(($p == null), 404);
$available = (R.t((R.at((await Shelf.availability($bid, R.l(R.prop($p, "id")))), R.prop($p, "id")) ?? false)) && !R.t(WebsiteSoldOut.of($p)));
$currency = (await Storefront.currency($business));
$giftCard = (await GiftCardProduct.is($bid, $p));
return R.m(["ogImage", ((($raw = R.s(R.call($p, "getRawOriginal", ["image"]))) !== "") ? (F.str_starts_with($raw, "http") ? $raw : F.url(Storage.url($raw))) : null)], ["product", R.add((await this.card($p, $lang, $business, $currency)), R.m(["description", ProductDescription.online($p, $lang)], ["available", $available], ["sizes", (await this.sizes($p, $lang, $currency))], ["gallery", (await this.gallery($p))], ["gift_card", $giftCard], ["card_max", GiftCardProduct.MAX], ["note_on", (!R.t($giftCard) && R.t((await NotesAndEdits.on($bid))))], ["note_max", NotesAndEdits.PRODUCT_NOTE_MAX]))], ["reviews", (await ProductReviews.for($bid, R.int(R.prop($p, "id"))))], ["money", R.m(["d", Money.decimals($currency)], ["symbol", F.__(R.s((R.at($currency, "symbol") ?? "")))], ["before", R.t((R.at($currency, "before") ?? false))])], ["showDeliveryNote", !F.in_array($bid, F.array_map("intval", R.arr(F.config("storefront.ribbon_product_page_without_delivery_note_businesses", R.l()))), true)], ["addons", ((R.t($available) && !R.t($giftCard)) ? (await this.addons($bid, $p, $lang, $currency)) : R.l())], ["upsells", ((R.t($available) && !R.t($giftCard)) ? R.call((await R.call((await RibbonUpsells.for($bid, $p, (await R.call(this.shown($bid), "when", [WebsiteSoldOut.allowed($bid), (($q: any): any => R.call($q, "where", ["website_sold_out", false]))])))), "map", [(async ($u: any) => R.add((await this.card($u, $lang, $business, $currency)), R.m(["sizes", (await this.sizes($u, $lang, $currency))], ["gift_card", (await GiftCardProduct.is($bid, $u))])))])), "all", []) : R.l())]);
  }

  async publicQuote($business: any, $q: any): Promise<any> {
let $currency: any, $lang: any, $m: any; 
$currency = (await Storefront.currency($business));
$lang = this.lang();
$m = (($v: any): any => { $v = R.num($v); return Money.format($v, $currency) });
return R.m(["lines", F.array_map((($l: any): any => R.m(["id", R.at($l, "id")], ["variant_id", R.at($l, "variant_id")], ["name", ProductName.display(R.at($l, "name"), R.at($l, "name_en"), $lang)], ["variant", ((($lang === "en") && F.filled(R.at($l, "variant_en"))) ? R.at($l, "variant_en") : R.at($l, "variant"))], ["image", R.at($l, "image")], ["qty", R.at($l, "qty")], ["price", R.at($l, "price")], ["price_text", $m(R.at($l, "price"))], ["line_text", $m(R.at($l, "line"))], ["gift_card", R.at($l, "gift_card")], ["note", R.at($l, "note")], ["addons", F.array_map((($a: any): any => R.m(["id", R.at($a, "id")], ["qty", R.at($a, "qty")], ["name", ProductName.display(R.at($a, "name"), R.at($a, "name_en"), $lang)], ["total_text", $m(R.at($a, "total"))])), (R.at($l, "addons") ?? R.l()))])), R.at($q, "lines"))], ["subtotal", R.at($q, "subtotal")], ["subtotal_text", $m(R.at($q, "subtotal"))], ["discount", R.at($q, "discount")], ["discount_text", $m(R.at($q, "discount"))], ["delivery", R.at($q, "delivery")], ["delivery_text", $m(R.at($q, "delivery"))], ["tax", R.at($q, "tax")], ["tax_text", $m(R.at($q, "tax"))], ["total", R.at($q, "total")], ["total_text", $m(R.at($q, "total"))], ["coupon", R.at($q, "coupon")], ["promo_error", R.at($q, "promo_error")], ["free_over", R.at($q, "free_over")], ["fulfil", R.at($q, "fulfil")]);
  }

  async quote($business: any, $request: any): Promise<any> {
let $q: any, $e: any; 
this.lang();
try {
$q = (await WebCheckout.quote($business, R.call($request, "all", [])));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["ok", false], ["errors", R.call($e, "errors", [])], ["sold_out", (await WebsiteSoldOut.inCart(R.int(R.prop($business, "id")), R.call($request, "input", ["items"])))]), 422]);
} else throw err
}
return R.call(F.response(), "json", [R.add(R.m(["ok", true]), (await this.publicQuote($business, $q)))]);
  }

  async receipt($business: any, $id: any): Promise<any> {
let $order: any; $id = R.s($id); 
F.abort_unless(F.ctype_digit($id), 404);
$order = (await R.call(R.call(Order.query().where("business_id", R.prop($business, "id")), "with", ["items.addons"]), "find", [R.int($id)]));
F.abort_if(($order == null), 404);
F.abort_unless(F.hash_equals(WebCheckout.token($order), R.s(R.call(F.request(), "query", ["t", ""]))), 404);
F.abort_unless((await PaidReceipt.offered($order)), 404);
return (await R.call((await R.call((await PdfController.thermal(R.int(R.prop($business, "id")), $order)), "header", ["Cache-Control", "no-store, private"])), "header", ["X-Robots-Tag", "noindex, nofollow"]));
  }

  async render($view: any, $data: any): Promise<any> {
let _t1: any, $current: any, $here: any, $res: any; $view = R.s($view); $data = R.cp($data); 
if (R.t((R.at($data, "showFloatingWhatsapp") ?? false))) {
(_t1 = R.at($data, "waAt"), $current = R.at(_t1, 0), $here = R.at(_t1, 1), _t1);
$data = R.put($data, ["floatingWhatsappUrl"], R.cp(StoreWhatsapp.url(R.at($data, "waNumber"), StoreWhatsapp.page(R.at($data, "t"), R.s(R.prop(R.at($data, "business"), "name")), $current, $here, R.cp($data)))));
if ((($current === "p") && !R.same((R.at(R.at($data, "product"), "sizes") ?? R.l()), R.l()))) {
$data = R.put($data, ["floatingWhatsappSized"], R.cp(StoreWhatsapp.url(R.at($data, "waNumber"), StoreWhatsapp.product(R.at($data, "t"), R.s(R.at(R.at($data, "product"), "name")), StoreWhatsapp.productLink(R.at($data, "base"), R.int(R.at(R.at($data, "product"), "id"))), StoreWhatsapp.OPTION))));
}
}
$res = (await R.call(R.call(F.response(), "view", [$view, R.cp($data)]), "header", ["Cache-Control", "no-store"]));
if (F.in_array(R.call(F.request(), "query", ["lang"]), R.l("ar", "en"), true)) {
R.call($res, "cookie", ["rb_lang", R.call(F.request(), "query", ["lang"]), ((60 * 24) * 365), null, null, null, false]);
}
return $res;
  }

  async shop($business: any, $lang: any, $request: any, $base: any): Promise<any> {
let $bid: any, $best: any, $asked: any, $collection: any, $cat: any, $q: any, $shown: any, $currency: any, $categories: any, $list: any; $lang = R.s($lang); $base = R.s($base); 
$bid = R.int(R.prop($business, "id"));
$best = R.same(R.call($request, "query", ["view"]), StoreHeader.VIEW_BEST);
$asked = (R.t($best) ? null : R.call($request, "query", [StoreCollections.QUERY]));
F.abort_if((($asked != null) && !F.is_string($asked)), 404);
$collection = ((F.is_string($asked) && ($asked !== "")) ? (R.t((await this.previewing())) ? (await StoreCollections.findAny($bid, $asked)) : (await StoreCollections.find($bid, $asked))) : null);
F.abort_if(((F.is_string($asked) && ($asked !== "")) && ($collection == null)), 404);
$cat = ((R.t($best) || ($collection != null)) ? 0 : R.int(R.call($request, "query", ["cat", 0])));
$q = F.trim(R.s(R.call($request, "query", ["q", ""])));
$shown = (await R.call(R.call(R.call(this.shown($bid), "with", [R.l("category:id,name,name_en", "variants")]), "orderBy", ["name"]), "get", []));
$currency = (await Storefront.currency($business));
$categories = (await this.categories($bid, $lang, $shown));
$list = (await R.call((await R.call((R.t($best) ? (await BestSellers.ranked($bid, $shown)) : (($collection != null) ? (await StoreCollections.members($collection, $shown)) : $shown)), "when", [(R.cmp($cat, 0) > 0), (($c: any): any => R.call($c, "where", ["category_id", $cat]))])), "when", [($q !== ""), (($c: any): any => R.call($c, "filter", [(($p: any): any => (F.mb_stripos(ProductName.searchable(R.prop($p, "name"), R.prop($p, "name_en")), $q) !== false))]))]));
if ((!R.t($best) && ($collection == null))) {
$list = (await ShelfOrder.apply($bid, $list, $cat));
}
return R.m(["categories", $categories], ["cat", $cat], ["best", $best], ["catName", ((R.cmp($cat, 0) > 0) ? (R.at(R.call($categories, "firstWhere", ["id", $cat]), "name") ?? null) : null)], ["collection", (($collection == null) ? null : R.m(["slug", R.at($collection, "slug")], ["title", StoreCollections.title($collection, $lang)], ["description", StoreCollections.description($collection, $lang)], ["image", ((R.at($collection, "image") !== "") ? R.at($collection, "image") : null)], ["fit", StoreMedia.fit((R.at($collection, "fit") ?? null))], ["size", ((R.at($collection, "image") !== "") ? StoreMedia.size($bid, R.at($collection, "image")) : null)], ["hidden", !R.t(R.at($collection, "visible"))]))], ["shopOptions", (await StoreHeader.shopOptions($bid, $categories, RibbonTexts.for($lang), $base, $cat, $best, (await StoreCollections.visible($bid)), (R.at($collection, "slug") ?? null), $lang))], ["q", $q], ["hasAny", R.call($shown, "isNotEmpty", [])], ["products", R.call(R.call((await R.call($list, "map", [(async ($p: any) => (await this.card($p, $lang, $business, $currency)))])), "values", []), "all", [])]);
  }

  shown($bid: any): any {
$bid = R.int($bid); 
return R.call(R.call(Product.query().where("business_id", $bid), "where", ["active", true]), "where", ["published", true]);
  }

  async sizes($p: any, $lang: any, $currency: any): Promise<any> {
$lang = R.s($lang); 
return R.call(R.call(R.call((await R.prop($p, "variants")), "map", [(($v: any): any => R.m(["id", R.prop($v, "id")], ["name", ((($lang === "en") && F.filled(R.prop($v, "name_en"))) ? R.prop($v, "name_en") : R.prop($v, "name"))], ["price", R.num(R.prop($v, "price"))], ["price_text", Money.format(R.num(R.prop($v, "price")), $currency)]))]), "values", []), "all", []);
  }

  async when($business: any, $order: any, $lang: any): Promise<any> {
let $named: any; $lang = R.s($lang); 
if ((((R.prop($order, "delivery_slot") == null) || (R.prop($order, "scheduled_for") == null)) || (R.prop($order, "scheduled_until") == null))) {
return (R.s(R.call(F.optional(R.prop($order, "scheduled_for")), "format", ["Y-m-d"])) + R.s((R.t(R.prop($order, "delivery_notes")) ? (" · " + R.s(R.prop($order, "delivery_notes"))) : "")));
}
$named = (await DeliverySchedule.lookup(R.int(R.prop($business, "id")), R.s(R.prop($order, "fulfillment_type")), R.call(R.prop($order, "scheduled_for"), "toDateString", []), R.prop($order, "delivery_slot")));
return ((R.s(ShopClock.day(R.prop($order, "scheduled_for"), $lang)) + " · ") + R.s(DeliverySchedule.label(R.m(["from", R.call(R.prop($order, "scheduled_for"), "format", ["H:i"])], ["to", R.call(R.prop($order, "scheduled_until"), "format", ["H:i"])], ["ar", (R.at($named, "ar") ?? "")], ["en", (R.at($named, "en") ?? "")]), $lang)));
  }
}
R.register(RibbonController)
