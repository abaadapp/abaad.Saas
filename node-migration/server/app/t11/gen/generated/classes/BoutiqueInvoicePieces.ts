// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { AddonStock } from './AddonStock.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { Money } from './Money.js'
import { Baisa } from './Baisa.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { Product } from './Product.js'
import { RecipeItem } from './RecipeItem.js'
import { ProductVariant } from './ProductVariant.js'
import { Addon } from './Addon.js'
import { Recipe } from './Recipe.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { BoutiqueComponentDue } from './BoutiqueComponentDue.js'
import { Boutique } from './Boutique.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { R, F, ValidationException, DB, RuntimeException } from '../../runtime/index.js'

export class BoutiqueInvoicePieces {
  static fqcn = "App\\Support\\BoutiqueInvoicePieces"

  static async addon($a: any, $qty: any, $itemId: any): Promise<any> {
$qty = R.num($qty); if ($itemId != null) $itemId = R.int($itemId); 
return R.m(["addon", $a], ["inventory_product_id", R.prop($a, "inventory_product_id")], ["each", (await AddonStock.each($a))], ["qty", $qty], ["item_id", $itemId]);
  }

  static amountB($due: any, $quantity: any): any {
$quantity = R.num($quantity); 
return BoutiqueMoney.gross($quantity, R.at($due, "unit_price"));
  }

  static async assertCovered($invoice: any, $pieces: any, $items: any = null): Promise<any> {
let $currency: any, $paid: any, $left: any, $line: any, $group: any, $due: any, $has: any; 
$currency = (await Money.of(R.int(R.prop($invoice, "business_id"))));
$paid = R.call(F.collect((await BoutiqueInvoicePieces.lines($invoice, $items))), "keyBy", ["item_id"]);
$left = (($b: any): any => { $b = R.int($b); return Money.format(Baisa.toMoney($b), $currency) });
L1: for (const [k1, v1] of R.each(R.call(F.collect($pieces), "groupBy", ["line"]))) {
$line = k1;
$group = v1;
$due = R.int((await R.call($group, "sum", [(($p: any): any => BoutiqueInvoicePieces.amountB(R.at($p, "due"), R.at($p, "quantity")))])));
$has = R.int(R.at(R.at($paid, $line), "paid_b"));
if ((R.cmp($has, $due) < 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name»: يبقى منها بعد الخصم :left، وللبوتيكات عن قطعها :due. خفّف خصمها :by على الأقلّ أو راجع سعرها.", R.m(["name", R.at(R.at($paid, $line), "description")], ["left", $left($has)], ["due", $left($due)], ["by", $left((R.num($due) - R.num($has)))]))])));
}
}
$due = R.int((await R.call(F.collect($pieces), "sum", [(($p: any): any => BoutiqueInvoicePieces.amountB(R.at($p, "due"), R.at($p, "quantity")))])));
$has = Baisa.of(F.max(0, F.round((R.num(R.prop($invoice, "subtotal")) - R.num(R.prop($invoice, "discount_total"))), 3)));
if ((R.cmp($has, $due) < 0)) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("ما يبقى من الطلب بعد الخصم (:left) أقلّ ممّا يُستحقّ للبوتيكات عن أصنافها فيه (:due). خفّف الخصم أو راجع الأسعار.", R.m(["left", $left($has)], ["due", $left($due)]))])));
}
  }

  static cost($businessId: any, $start: any, $end: any, $branchId: any): any {
$businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
return R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("journal_lines"), "join", ["journal_entries", "journal_entries.id", "=", "journal_lines.journal_entry_id"]), "join", ["accounts", "accounts.id", "=", "journal_lines.account_id"]), "where", ["journal_entries.business_id", $businessId]), "where", ["journal_entries.posted", true]), "where", ["accounts.system_key", "cogs"]), "whereIn", ["journal_entries.source", R.l(BoutiqueInvoiceDues.PIECE_ACCRUAL, BoutiqueReturns.SOURCE)]), "when", [$start, (($q: any): any => R.call($q, "where", ["journal_entries.entry_date", ">=", R.call($start, "toDateString", [])]))]), "when", [$end, (($q: any): any => R.call($q, "where", ["journal_entries.entry_date", "<", R.call($end, "toDateString", [])]))]), "when", [$branchId, (($q: any): any => R.call($q, "where", ["journal_entries.branch_id", $branchId]))]);
  }

  static async lines($invoice: any, $items: any = null): Promise<any> {
let $bid: any, $products: any, $recipes: any, $variants: any, $addonIds: any, $addons: any, $out: any, $at: any, $item: any, $product: any, $addon: any, $variant: any, $recipe: any; 
$items ??= (await R.call(R.call(R.call(R.call(CustomerInvoiceItem.query().where("customer_invoice_id", R.prop($invoice, "id")), "whereNull", ["order_item_id"]), "orderBy", ["sort_order"]), "orderBy", ["id"]), "get", []));
$bid = R.int(R.prop($invoice, "business_id"));
$products = R.call((await R.call(R.call(R.call(Product.query().withTrashed(), "where", ["business_id", $bid]), "whereIn", ["id", R.call(R.call((await R.call($items, "pluck", ["product_id"])), "filter", []), "unique", [])]), "get", [])), "keyBy", ["id"]);
$recipes = R.call((await R.call(R.call(R.call(R.call(RecipeItem.query().where("business_id", $bid), "whereIn", ["product_id", R.call($products, "keys", [])]), "orderBy", ["sort_order"]), "orderBy", ["id"]), "get", [])), "groupBy", ["product_id"]);
$variants = R.call((await R.call(R.call(ProductVariant.query().where("business_id", $bid), "whereIn", ["id", R.call(R.call(R.call($items, "map", [(($i: any): any => R.int((R.at(R.at(R.prop($i, "details"), "variant"), "id") ?? 0)))]), "filter", []), "unique", [])]), "get", [])), "keyBy", ["id"]);
$addonIds = R.call(R.call(R.call((await R.call($items, "pluck", ["addon_id"])), "merge", [R.call($items, "flatMap", [(($i: any): any => F.array_column(R.arr((R.at(R.prop($i, "details"), "included") ?? R.l())), "addon_id"))])]), "filter", []), "unique", []);
$addons = R.call((await R.call(R.call(Addon.query().where("business_id", $bid), "whereIn", ["id", $addonIds]), "get", [])), "keyBy", ["id"]);
$out = R.l();
$at = R.l();
L2: for (const [, v2] of R.each($items)) {
$item = v2;
$product = (await R.call($products, "get", [R.prop($item, "product_id")]));
$addon = (await R.call($addons, "get", [R.prop($item, "addon_id")]));
if ((($addon != null) && (R.at($at, R.prop($item, "parent_item_id")) != null))) {
$out = R.put($out, [R.at($at, R.prop($item, "parent_item_id")), "addons", R.NEXT], R.cp((await BoutiqueInvoicePieces.addon($addon, R.num(R.prop($item, "quantity")), R.int(R.prop($item, "id"))))));
$out = R.put($out, [R.at($at, R.prop($item, "parent_item_id")), "paid_b"], R.add(R.at(R.at($out, R.at($at, R.prop($item, "parent_item_id"))), "paid_b"), Baisa.of(R.num(R.prop($item, "line_total")))));
continue L2;
}
$variant = (await R.call($variants, "get", [R.int((R.at(R.at(R.prop($item, "details"), "variant"), "id") ?? 0))]));
$recipe = (R.t($product) ? ((await R.call($recipes, "get", [R.prop($product, "id")])) ?? F.collect()) : F.collect());
$at = R.put($at, [R.prop($item, "id")], R.cp(F.count(R.cp($out))));
$out = R.put($out, [R.NEXT], R.m(["item_id", R.int(R.prop($item, "id"))], ["description", R.s(R.prop($item, "description"))], ["paid_b", Baisa.of(R.num(R.prop($item, "line_total")))], ["product", $product], ["variant", $variant], ["qty", R.num(R.prop($item, "quantity"))], ["has_recipe", (($product != null) && R.t((await Recipe.has($product, $variant, $recipe))))], ["recipe", $recipe], ["standalone_addon", (($product == null) ? $addon : null)], ["components", R.l()], ["addons", R.call(R.call(R.call((await R.call(F.collect(R.arr((R.at(R.prop($item, "details"), "included") ?? R.l()))), "map", [(async ($i: any) => { let $a: any; return (R.t(($a = (await R.call($addons, "get", [R.int((R.at($i, "addon_id") ?? 0))])))) ? (await BoutiqueInvoicePieces.addon($a, R.num((R.at($i, "quantity") ?? 1)), null)) : null) })])), "filter", []), "values", []), "all", [])]));
}
return $out;
  }

  static async of($invoice: any, $items: any = null): Promise<any> {
let $out: any, $l: any, $add: any, $d: any, $n: any, $a: any; 
if ((((($items == null) && R.t((await R.call($invoice, "coversOrders", [])))) || !R.t((await BoutiqueDues.active(R.int(R.prop($invoice, "business_id")))))) || !R.t((await BoutiqueSwitches.on(R.int(R.prop($invoice, "business_id")), BoutiqueSwitches.INVOICE_PIECES))))) {
return R.l();
}
$out = R.l();
L3: for (const [, v3] of R.each((await BoutiqueDues.price(R.int(R.prop($invoice, "business_id")), (await BoutiqueInvoicePieces.lines($invoice, $items)))))) {
$l = v3;
$add = (($l: any): any => (($d: any, $times: any, $key: any, $itemId: any): any => { $times = R.num($times); $key = R.s($key); $itemId = R.int($itemId); $out = R.put($out, [R.NEXT], R.m(["item_id", $itemId], ["line", R.at($l, "item_id")], ["parent", R.at($l, "description")], ["key", $key], ["due", $d], ["quantity", BoutiqueInvoicePieces.whole($d, $times)])); }))($l);
L4: for (const [, v4] of R.each((R.at($l, "boutique_dues") ?? R.l()))) {
$d = v4;
(await $add($d, R.num(R.at($l, "qty")), (R.same(R.at($d, "source"), BoutiqueComponentDue.RECIPE) ? ("r" + R.s(R.at($d, "recipe_item_id"))) : ("s" + R.s(R.at($d, "addon_id")))), R.at($l, "item_id")));
}
L5: for (const [k5, v5] of R.each((R.at($l, "addons") ?? R.l()))) {
$n = k5;
$a = v5;
if (R.t(($d = (R.at($a, "boutique_due") ?? null)))) {
(await $add($d, R.num(R.at($a, "qty")), (("a" + R.s(R.at($d, "addon_id"))) + R.s(((R.at($a, "item_id") == null) ? (":" + R.s($n)) : ""))), (R.at($a, "item_id") ?? R.at($l, "item_id"))));
}
}
}
return $out;
  }

  static async saleLines($invoice: any): Promise<any> {

return (await BoutiqueInvoicePieces.lines($invoice));
  }

  static async snapshot($invoice: any): Promise<any> {
let $pieces: any, $e: any, $rates: any, $now: any, $p: any, $d: any, $rateH: any, $split: any, $line: any; 
try {
$pieces = (await BoutiqueInvoicePieces.of($invoice));
if (R.same($pieces, R.l())) {
return null;
}
(await BoutiqueInvoicePieces.assertCovered($invoice, $pieces));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
R.raise(new RuntimeException(R.s((await R.call(R.call(F.collect(R.call($e, "errors", [])), "flatten", []), "first", []))), 0, $e));
} else throw err
}
$rates = (await R.call(R.call(Boutique.query().where("business_id", R.prop($invoice, "business_id")), "whereIn", ["id", R.call((await R.call(F.collect($pieces), "pluck", ["due.boutique_id"])), "unique", [])]), "pluck", ["bundle_commission_rate", "id"]));
$now = F.now();
L6: for (const [, v6] of R.each($pieces)) {
$p = v6;
$d = R.at($p, "due");
$rateH = BoutiqueMoney.rate((R.at($rates, R.at($d, "boutique_id")) ?? 0));
$split = BoutiqueMoney.split(BoutiqueInvoicePieces.amountB($d, R.at($p, "quantity")), $rateH);
$line = (await BoutiqueInvoiceLine.query().create(R.m(["business_id", R.prop($invoice, "business_id")], ["boutique_id", R.at($d, "boutique_id")], ["boutique_name", R.s(R.at($d, "boutique_name"))], ["customer_invoice_id", R.prop($invoice, "id")], ["customer_invoice_item_id", R.at($p, "item_id")], ["branch_id", R.prop($invoice, "branch_id")], ["product_id", R.at($d, "product_id")], ["kind", BoutiqueInvoiceLine.PIECE], ["piece_key", R.at($p, "key")], ["source", R.at($d, "source")], ["recipe_item_id", (R.at($d, "recipe_item_id") ?? null)], ["addon_id", (R.at($d, "addon_id") ?? null)], ["parent_name", F.mb_substr(R.at($p, "parent"), 0, 255)], ["unit_quantity", R.at($d, "unit_quantity")], ["name", R.at($d, "product_name")], ["quantity", R.at($p, "quantity")], ["unit_price", R.at($d, "unit_price")], ["list_price", R.at($d, "unit_price")], ["gross", Baisa.toMoney(R.at($split, "gross"))], ["discount", 0], ["tax_rate", 0], ["tax_inclusive", false], ["tax_amount", 0], ["rule", BoutiqueInvoiceLine.RULE_PIECE], ["base", Baisa.toMoney(R.at($split, "base"))], ["rate", R.div(R.num($rateH), 100)], ["commission", Baisa.toMoney(R.at($split, "commission"))], ["net", Baisa.toMoney(R.at($split, "net"))], ["issued_at", $now])));
(await BoutiqueInvoiceDues.accrue($line, $invoice));
}
  }

  static whole($d: any, $times: any): any {
let $quantity: any; $times = R.num($times); 
$quantity = F.round((R.num(R.at($d, "unit_quantity")) * R.num($times)), 3);
if (((R.cmp($quantity, 0) <= 0) || (F.abs((R.num($quantity) - F.round($quantity))) > 0.0001))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name» صنفُ بوتيك بكمّيّةٍ كسريّة — يُؤخذ قطعًا كاملة.", R.m(["name", R.at($d, "product_name")]))])));
}
return $quantity;
  }
}
R.register(BoutiqueInvoicePieces)
