// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StockCounts } from './StockCounts.js'
import { SaleLines } from './SaleLines.js'
import { User } from './User.js'
import { StockLedger } from './StockLedger.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { InventoryMovement } from './InventoryMovement.js'
import { CustomArrangement } from './CustomArrangement.js'
import { Recipe } from './Recipe.js'
import { AddonStock } from './AddonStock.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { StockCount } from './StockCount.js'
import { StockCountLine } from './StockCountLine.js'
import { Branch } from './Branch.js'
import { Product } from './Product.js'
import { Boutique } from './Boutique.js'
import { Boutiques } from './Boutiques.js'
import { RecipeItem } from './RecipeItem.js'
import { Addon } from './Addon.js'
import { R, F, ValidationException, DB, Carbon, RuntimeException } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class InvoiceStock {
  static fqcn = "App\\Support\\InvoiceStock"
  static get KEY(): any { return R.once(this, 'KEY', () => "invoice_stock") }
  static get ISSUE(): any { return R.once(this, 'ISSUE', () => "issue") }
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "customer_invoice") }
  static get COST(): any { return R.once(this, 'COST', () => "customer_invoice_cost") }
  static get SALE(): any { return R.once(this, 'SALE', () => "بيع") }

  static async applies($invoice: any): Promise<any> {

return (R.t((await InvoiceStock.on(R.int(R.prop($invoice, "business_id"))))) && !R.t((await R.call($invoice, "coversOrders", []))));
  }

  static assertWhole($lines: any): any {
let $whole: any, $l: any, $product: any, $moves: any, $a: any; 
$whole = (($q: any): any => (F.abs((R.num($q) - F.round(R.num($q)))) < 0.0001));
L1: for (const [, v1] of R.each($lines)) {
$l = v1;
$product = (R.at($l, "product") ?? null);
$moves = ((R.t($product) && (R.t(R.call($product, "tracksStock", [])) || R.t((R.at($l, "has_recipe") ?? false)))) || R.t(R.prop((R.at($l, "standalone_addon") ?? null), "inventory_product_id")));
if ((R.t($moves) && !R.t($whole(R.at($l, "qty"))))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name» يخرج من الرفّ — يُباع بعددٍ صحيح لا بكسر.", R.m(["name", R.s((R.at($l, "description") ?? ""))]))])));
}
L2: for (const [, v2] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v2;
if ((R.t((R.at($a, "inventory_product_id") ?? null)) && !R.t($whole(R.at($a, "qty"))))) {
R.raise(ValidationException.withMessages(R.m(["items", F.__("«:name» يخرج من الرفّ — يُباع بعددٍ صحيح لا بكسر.", R.m(["name", R.s((R.prop(R.at($a, "addon"), "name") ?? ""))]))])));
}
}
}
  }

  static cost($businessId: any, $start: any, $end: any, $branchId: any): any {
$businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
return R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("journal_lines"), "join", ["journal_entries", "journal_entries.id", "=", "journal_lines.journal_entry_id"]), "join", ["accounts", "accounts.id", "=", "journal_lines.account_id"]), "leftJoin", ["journal_entries as cost_original", "cost_original.id", "=", "journal_entries.reverses_id"]), "where", ["journal_entries.business_id", $businessId]), "where", ["journal_entries.posted", true]), "where", ["accounts.system_key", "cogs"]), "where", [(($q: any): any => R.call(R.call($q, "where", [(($own: any): any => R.call(R.call($own, "whereNull", ["journal_entries.reverses_id"]), "where", ["journal_entries.source", InvoiceStock.COST]))]), "orWhere", ["cost_original.source", InvoiceStock.COST]))]), "when", [$start, (($q: any): any => R.call($q, "where", ["journal_entries.entry_date", ">=", R.call($start, "toDateString", [])]))]), "when", [$end, (($q: any): any => R.call($q, "where", ["journal_entries.entry_date", "<", R.call($end, "toDateString", [])]))]), "when", [$branchId, (($q: any): any => R.call($q, "where", ["journal_entries.branch_id", $branchId]))]);
  }

  static async costDate($invoice: any): Promise<any> {
let $baseline: any, $date: any; 
$baseline = (await StockCounts.baseline(R.int(R.prop($invoice, "business_id")), (await InvoiceStock.shelfBranch($invoice))));
$date = Carbon.parse(R.prop($invoice, "issued_at"));
return ((R.t($baseline) && R.t(R.call(R.call($date, "startOfDay", []), "lte", [R.call(R.call(R.prop($baseline, "started_at"), "copy", []), "startOfDay", [])]))) ? F.now() : $date);
  }

  static async exemptions($invoice: any): Promise<any> {

return R.call(R.call((await R.call(R.call(R.call(R.call(DB.table("customer_invoice_stock_exemptions"), "where", ["customer_invoice_id", R.prop($invoice, "id")]), "selectRaw", ["item_id, MAX(item_quantity) as q"]), "groupBy", ["item_id"]), "pluck", ["q", "item_id"])), "map", [(($q: any): any => R.int($q))]), "all", []);
  }

  static async issued($invoice: any, $locked: any, $userId: any): Promise<any> {
let $bid: any, $lines: any, $needed: any, $shelf: any, $e: any, $by: any, $source: any, $type: any, $units: any, $cost: any; if ($userId != null) $userId = R.int($userId); 
if (!R.t((await InvoiceStock.applies($invoice)))) {
return null;
}
if (R.t(R.call((await InvoiceStock.movements($invoice, InvoiceStock.ISSUE)), "isNotEmpty", []))) {
return null;
}
$bid = R.int(R.prop($invoice, "business_id"));
$lines = (await InvoiceStock.withoutExempted($invoice, (await InvoiceStock.lines($invoice))));
if (R.same($lines, R.l())) {
return null;
}
try {
InvoiceStock.assertWhole($lines);
$needed = (await InvoiceStock.productIds($lines));
if ((($locked == null) || !R.same(F.array_diff($needed, $locked), R.l()))) {
R.raise(new RuntimeException(F.__("تغيّرت بنود الفاتورة أثناء إصدارها — أعد الإصدار.")));
}
$shelf = (await InvoiceStock.shelfBranch($invoice));
(await R.call(new SaleLines($bid), "assertStock", [$lines, $shelf]));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
R.raise(new RuntimeException(R.s((await R.call(R.call(F.collect(R.call($e, "errors", [])), "flatten", []), "first", []))), 0, $e));
} else throw err
}
$by = (($userId != null) ? (await R.call(User.query().whereKey($userId), "value", ["name"])) : null);
$source = R.m(["type", InvoiceStock.SOURCE], ["id", R.int(R.prop($invoice, "id"))], ["event", InvoiceStock.ISSUE]);
L3: for (const [k3, v3] of R.each((await InvoiceStock.moves($lines)))) {
$type = k3;
$units = v3;
(await StockLedger.move($bid, $shelf, F.array_map((($n: any): any => (-R.num($n))), $units), $type, $by, R.prop($invoice, "number"), $source));
}
$cost = (await InvoiceStock.shelfCost($bid, $lines, (await InvoiceStock.piecesCounted($invoice))));
if ((R.cmp($cost, 0) > 0)) {
(await Ledger.post($bid, (R.s(F.__("تكلفة بيع — فاتورة عميل ")) + R.s(R.prop($invoice, "number"))), R.l(R.m(["account", "cogs"], ["debit", $cost]), R.m(["account", "inventory"], ["credit", $cost])), (await InvoiceStock.costDate($invoice)), InvoiceStock.COST, R.prop($invoice, "branch_id"), $userId, $invoice));
}
  }

  static async lines($invoice: any): Promise<any> {

return (await BoutiqueInvoicePieces.saleLines($invoice));
  }

  static async lockForIssue($invoice: any): Promise<any> {
let $lines: any, $ids: any, $l: any; 
if ((!R.same(R.prop($invoice, "status"), CustomerInvoice.DRAFT) || !R.t((await InvoiceStock.applies($invoice))))) {
return null;
}
$lines = (await InvoiceStock.lines($invoice));
$ids = R.cp((await InvoiceStock.productIds($lines)));
L4: for (const [, v4] of R.each($lines)) {
$l = v4;
if (((R.at($l, "product") ?? null) != null)) {
$ids = R.put($ids, [R.NEXT], R.int(R.prop(R.at($l, "product"), "id")));
}
}
$ids = R.cp(F.array_values(F.array_unique(R.cp($ids))));
F.sort($ids);
(await StockLedger.lockShelves(R.int(R.prop($invoice, "business_id")), R.cp($ids)));
return $ids;
  }

  static async movements($invoice: any, $event: any): Promise<any> {
$event = R.s($event); 
return (await R.call(R.call(R.call(R.call(InventoryMovement.query().where("business_id", R.prop($invoice, "business_id")), "where", ["source_type", InvoiceStock.SOURCE]), "where", ["source_id", R.prop($invoice, "id")]), "where", ["source_event", $event]), "get", [R.l("id", "product_id", "branch_id", "quantity", "type")]));
  }

  static async moves($lines: any): Promise<any> {
let $sale: any, $recipe: any, $l: any, $pid: any, $q: any; 
$sale = R.l();
$recipe = R.l();
L5: for (const [, v5] of R.each($lines)) {
$l = v5;
L6: for (const [k6, v6] of R.each(CustomArrangement.consumption((R.at($l, "components") ?? R.l()), R.int(R.at($l, "qty"))))) {
$pid = k6;
$q = v6;
$recipe = R.put($recipe, [$pid], R.cp(R.add((R.at($recipe, $pid) ?? 0), $q)));
}
if ((!R.t(R.at($l, "product")) || R.t((R.at($l, "no_stock") ?? false)))) {
continue L5;
}
if (!R.t((R.at($l, "has_recipe") ?? false))) {
$sale = R.put($sale, [R.prop(R.at($l, "product"), "id")], R.cp(R.add((R.at($sale, R.prop(R.at($l, "product"), "id")) ?? 0), R.int(R.at($l, "qty")))));
continue L5;
}
L7: for (const [k7, v7] of R.each((await Recipe.consumptionFor(R.at($l, "product"), (R.at($l, "variant") ?? null), R.int(R.at($l, "qty")), R.at($l, "recipe"))))) {
$pid = k7;
$q = v7;
$recipe = R.put($recipe, [$pid], R.cp(R.add((R.at($recipe, $pid) ?? 0), $q)));
}
}
return R.m([InvoiceStock.SALE, R.cp($sale)], [StockLedger.RECIPE, F.array_map((($q: any): any => Recipe.units($q)), R.cp($recipe))], [StockLedger.ADDON, AddonStock.units(SaleLines.addonConsumption($lines))]);
  }

  static async on($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await AccountingPolicies.on($businessId, InvoiceStock.KEY));
  }

  static async piecesCounted($invoice: any): Promise<any> {

return (await R.call(R.call(R.call(BoutiqueInvoiceLine.query().where("business_id", R.prop($invoice, "business_id")), "where", ["customer_invoice_id", R.prop($invoice, "id")]), "where", ["kind", BoutiqueInvoiceLine.PIECE]), "exists", []));
  }

  static predates($invoice: any, $baseline: any): any {

return ((R.t(R.prop($invoice, "created_at")) && R.t(R.call(R.prop($invoice, "created_at"), "lt", [R.prop($baseline, "started_at")]))) || (R.t(R.prop($invoice, "issued_at")) && R.t(R.call(R.call(Carbon.parse(R.prop($invoice, "issued_at")), "startOfDay", []), "lt", [R.call(R.call(R.prop($baseline, "started_at"), "copy", []), "startOfDay", [])]))));
  }

  static async productIds($lines: any): Promise<any> {
let $ids: any, $units: any, $pid: any; 
$ids = R.l();
L8: for (const [, v8] of R.each((await InvoiceStock.moves($lines)))) {
$units = v8;
L9: for (const [, v9] of R.each(F.array_keys($units))) {
$pid = v9;
$ids = R.put($ids, [R.NEXT], R.int($pid));
}
}
$ids = R.cp(F.array_values(F.array_unique(R.cp($ids))));
F.sort($ids);
return $ids;
  }

  static async resolve($locked: any, $input: any): Promise<any> {
let $bid: any, $shelf: any, $baseline: any, $note: any, $lines: any, $err: any, $plans: any, $perProduct: any, $itemId: any, $qty: any, $line: any, $product: any, $needs: any, $units: any, $pid: any, $n: any, $productId: any, $need: any, $linked: any, $cover: any, $cl: any, $plan: any; 
if (R.t((await R.call($locked, "coversOrders", [])))) {
return null;
}
$bid = R.int(R.prop($locked, "business_id"));
$shelf = (await InvoiceStock.shelfBranch($locked));
if (!R.t((await InvoiceStock.on($bid)))) {
if (R.t((await StockCounts.frozen($bid, $shelf)))) {
R.raise(ValidationException.withMessages(R.m(["stock", F.__("الإصدار اليدويّ مجمَّد في هذا الفرع: جردٌ معتمَدٌ بانتظار تشغيل السياسة. شغّلها أو أعد الجرد.")])));
}
return null;
}
$baseline = (await StockCounts.baseline($bid, $shelf));
if (($baseline == null)) {
if (R.t((await R.call(R.call(R.call(StockCount.query().where("business_id", $bid), "whereNotNull", ["activated_at"]), "whereNull", ["retired_at"]), "exists", [])))) {
R.raise(ValidationException.withMessages(R.m(["stock", F.__("هذا الفرع لم يُجرَد بعد تشغيل خصم المخزون — اجرده واعتمد جرده قبل إصدار فواتيره.")])));
}
return null;
}
if ((R.prop($locked, "stock_decided_at") != null)) {
return null;
}
if (!R.t(InvoiceStock.predates($locked, $baseline))) {
return null;
}
$note = F.trim(R.s((R.at($input, "note") ?? "")));
if ((($input == null) || (F.mb_strlen($note) < 5))) {
R.raise(ValidationException.withMessages(R.m(["stock_decision", F.__("هذه الفاتورة سبقت جردَ الفرع (:at): اكتب قرارَ المخزون وملاحظته — هل خرج شيءٌ من بنودها قبل الجرد؟", R.m(["at", R.call(R.prop($baseline, "started_at"), "format", ["Y-m-d H:i"])]))])));
}
$lines = R.call(F.collect((await InvoiceStock.lines($locked))), "keyBy", [(($l: any): any => R.int(R.at($l, "item_id")))]);
$err = (($m: any): any => { $m = R.s($m); return ValidationException.withMessages(R.m(["stock_decision", $m])) });
$plans = R.l();
$perProduct = R.l();
L10: for (const [k10, v10] of R.each(R.arr((R.at($input, "exempt") ?? R.l())))) {
$itemId = k10;
$qty = v10;
$qty = R.int($qty);
if ((R.cmp($qty, 0) <= 0)) {
continue L10;
}
$line = (await R.call($lines, "get", [R.int($itemId)]));
$product = (R.at($line, "product") ?? null);
if (((!R.t($line) || !R.t($product)) || R.t((R.at($line, "no_stock") ?? false)))) {
R.raise($err(F.__("لا يُعفى هذا البند: لا يخرج من الرفّ أصلًا.")));
}
if ((R.cmp($qty, R.int(R.at($line, "qty"))) > 0)) {
R.raise($err(F.__("كمّيّةُ الإعفاء أكبر من كمّيّة البند.")));
}
if ((!!R.t(R.at($line, "addons")) && !R.same($qty, R.int(R.at($line, "qty"))))) {
R.raise($err(F.__("بندٌ بإضافات: يُعفى كلُّه أو لا يُعفى جزئيًّا. أصدره بخصم، أو أعفِ كمّيّته كاملة.")));
}
$needs = R.l();
L11: for (const [, v11] of R.each((await InvoiceStock.moves(R.l(R.add(R.m(["qty", $qty]), $line)))))) {
$units = v11;
L12: for (const [k12, v12] of R.each($units)) {
$pid = k12;
$n = v12;
$needs = R.put($needs, [R.int($pid)], R.cp(R.add((R.at($needs, R.int($pid)) ?? 0), R.int($n))));
}
}
if (R.same($needs, R.l())) {
R.raise($err(F.__("لا يُعفى هذا البند: لا يخرج من الرفّ أصلًا.")));
}
$plans = R.put($plans, [R.NEXT], R.m(["item", R.int($itemId)], ["qty", $qty], ["needs", R.cp($needs)]));
L13: for (const [k13, v13] of R.each($needs)) {
$pid = k13;
$n = v13;
$perProduct = R.put($perProduct, [$pid], R.cp(R.add((R.at($perProduct, $pid) ?? 0), $n)));
}
}
L14: for (const [k14, v14] of R.each($perProduct)) {
$productId = k14;
$need = v14;
$linked = R.int((await R.call(R.call(R.call(R.call(DB.table("stock_count_covered_invoices"), "where", ["stock_count_id", R.prop($baseline, "id")]), "where", ["customer_invoice_id", R.prop($locked, "id")]), "where", ["product_id", $productId]), "value", ["quantity"])));
if ((R.cmp($linked, $need) < 0)) {
R.raise($err(F.__("هذه الفاتورة لم يحسبها الجردُ المعتمد لهذا الصنف (#:p، المطلوب :q، المحسوب :l) — أصدرها بخصم، أو أعد فتح الجرد.", R.m(["p", $productId], ["q", $need], ["l", $linked]))));
}
}
$cover = R.l();
F.ksort($perProduct);
L15: for (const [k15, v15] of R.each($perProduct)) {
$productId = k15;
$need = v15;
$cl = (await R.call(R.call(R.call(R.call(R.call(StockCountLine.query().where("stock_count_id", R.prop($baseline, "id")), "where", ["product_id", $productId]), "where", ["reason", "unrecorded_cost"]), "where", ["kind", "own"]), "lockForUpdate", []), "first", []));
if ((!R.t($cl) || (R.cmp((R.num(R.prop($cl, "covered_qty")) - R.num(R.prop($cl, "exempted_qty"))), $need) < 0))) {
R.raise($err(F.__("لا يغطّي الجردُ المعتمد هذا الإعفاء (الصنف #:p، المطلوب :q). أصدر الفاتورة بخصم، أو أعد فتح الجرد.", R.m(["p", $productId], ["q", $need]))));
}
(await R.call($cl, "increment", ["exempted_qty", $need]));
$cover = R.put($cover, [$productId], R.int(R.prop($cl, "id")));
}
L16: for (const [, v16] of R.each($plans)) {
$plan = v16;
L17: for (const [k17, v17] of R.each(R.at($plan, "needs"))) {
$pid = k17;
$n = v17;
(await R.call(DB.table("customer_invoice_stock_exemptions"), "insert", [R.m(["business_id", $bid], ["customer_invoice_id", R.int(R.prop($locked, "id"))], ["item_id", R.at($plan, "item")], ["item_quantity", R.at($plan, "qty")], ["product_id", $pid], ["quantity", $n], ["stock_count_line_id", R.at($cover, $pid)], ["created_at", F.now()], ["updated_at", F.now()])]));
}
}
(await R.call(R.call($locked, "forceFill", [R.m(["stock_decision_note", $note], ["stock_decided_by", R.call(F.auth(), "id", [])], ["stock_decided_at", F.now()])]), "save", []));
  }

  static async screenOpen(): Promise<any> {

return ((F.array_key_exists(InvoiceStock.KEY, AccountingPolicies.registry()) && R.t(AccountingPolicies.available(InvoiceStock.KEY))) && !R.t((await AccountingPolicies.killed(InvoiceStock.KEY))));
  }

  static async shelfBranch($invoice: any): Promise<any> {
let $main: any; 
if ((R.prop($invoice, "branch_id") != null)) {
return R.int(R.prop($invoice, "branch_id"));
}
$main = (await R.call(R.call(Branch.query().where("business_id", R.prop($invoice, "business_id")), "orderBy", ["id"]), "value", ["id"]));
return (($main != null) ? R.int($main) : null);
  }

  static async shelfCost($businessId: any, $lines: any, $piecesCounted: any): Promise<any> {
let $ids: any, $l: any, $products: any, $boutiques: any, $owned: any, $card: any, $piece: any, $costs: any, $total: any, $qty: any, $product: any, $unit: any, $standalone: any, $a: any, $pid: any; $businessId = R.int($businessId); $piecesCounted = R.t($piecesCounted); 
$ids = R.cp((await InvoiceStock.productIds($lines)));
L18: for (const [, v18] of R.each($lines)) {
$l = v18;
if (R.t((R.at($l, "product") ?? null))) {
$ids = R.put($ids, [R.NEXT], R.int(R.prop(R.at($l, "product"), "id")));
}
}
$ids = R.cp(F.array_values(F.array_unique(R.cp($ids))));
$products = (R.same($ids, R.l()) ? F.collect() : R.call((await R.call(R.call(R.call(Product.query().withTrashed(), "where", ["business_id", $businessId]), "whereIn", ["id", R.cp($ids)]), "get", [R.l("id", "cost", "boutique_id", "tracks_stock")])), "keyBy", ["id"]));
$boutiques = R.call((await R.call(R.call(Boutique.query().where("business_id", $businessId), "whereIn", ["id", R.call(R.call(R.call((await R.call($products, "pluck", ["boutique_id"])), "filter", []), "unique", []), "all", [])]), "pluck", ["id"])), "flip", []);
$owned = (async ($id: any) => { let $b: any; $id = R.int($id); return ((($b = R.prop((await R.call($products, "get", [$id])), "boutique_id")) != null) && R.t(R.call($boutiques, "has", [$b]))) });
$card = (async ($id: any) => { let $p: any; $id = R.int($id); return (((($p = (await R.call($products, "get", [$id]))) != null) && R.t(R.call($p, "tracksStock", []))) ? R.num(R.prop($p, "cost")) : 0) });
$piece = (async ($id: any) => { $id = R.int($id); return ((R.t($piecesCounted) && R.t((await $owned($id)))) ? 0 : (await $card($id))) });
$costs = R.call((await R.call(R.call($products, "keys", []), "mapWithKeys", [(async ($id: any) => R.m([R.int($id), (await $piece(R.int($id)))]))])), "all", []);
$total = 0;
L19: for (const [, v19] of R.each($lines)) {
$l = v19;
$qty = R.int(R.at($l, "qty"));
if (R.t((R.at($l, "product") ?? null))) {
$product = R.at($l, "product");
$unit = (R.t((R.at($l, "has_recipe") ?? false)) ? (await Recipe.unitCost($product, (R.at($l, "variant") ?? null), R.at($l, "recipe"), $costs)) : (R.t((await $owned(R.int(R.prop($product, "id"))))) ? Boutiques.CONSIGNED_COST : (await $card(R.int(R.prop($product, "id"))))));
$total = R.add($total, (R.num($unit) * R.num($qty)));
} else if (R.t(($standalone = (R.at($l, "standalone_addon") ?? null)))) {
if (R.t(R.prop($standalone, "inventory_product_id"))) {
$total = R.add($total, (F.round((R.num((await $piece(R.int(R.prop($standalone, "inventory_product_id"))))) * R.num(AddonStock.each($standalone))), 3) * R.num($qty)));
}
continue L19;
}
L20: for (const [, v20] of R.each((R.at($l, "addons") ?? R.l()))) {
$a = v20;
if (R.t(($pid = (R.at($a, "inventory_product_id") ?? null)))) {
$total = R.add($total, (F.round((R.num((await $piece(R.int($pid)))) * R.num(R.at($a, "each"))), 3) * R.int(R.at($a, "qty"))));
}
}
}
return F.round(R.cp($total), 3);
  }

  static async shelvesOf($businessId: any, $lines: any): Promise<any> {
let $ids: any, $products: any, $components: any, $addonIds: any, $line: any, $included: any, $stocked: any; $businessId = R.int($businessId); 
$ids = F.array_column($lines, "product_id");
if (!R.t((await InvoiceStock.on($businessId)))) {
return $ids;
}
$products = F.array_values(F.array_unique(F.array_filter(F.array_map("intval", $ids))));
$components = (R.same($products, R.l()) ? R.l() : R.call((await R.call(R.call(RecipeItem.query().where("business_id", $businessId), "whereIn", ["product_id", $products]), "pluck", ["component_product_id"])), "all", []));
$addonIds = R.l();
L21: for (const [, v21] of R.each($lines)) {
$line = v21;
$addonIds = R.put($addonIds, [R.NEXT], R.int((R.at($line, "addon_id") ?? 0)));
L22: for (const [, v22] of R.each(R.arr((R.at((R.at($line, "details") ?? R.l()), "included") ?? R.l())))) {
$included = v22;
$addonIds = R.put($addonIds, [R.NEXT], R.int((R.at($included, "addon_id") ?? 0)));
}
}
$addonIds = R.cp(F.array_values(F.array_unique(F.array_filter(R.cp($addonIds)))));
$stocked = (R.same($addonIds, R.l()) ? R.l() : R.call((await R.call(R.call(R.call(Addon.query().where("business_id", $businessId), "whereIn", ["id", R.cp($addonIds)]), "whereNotNull", ["inventory_product_id"]), "pluck", ["inventory_product_id"])), "all", []));
return F.array_merge($ids, $components, $stocked);
  }

  static async withoutExempted($invoice: any, $lines: any): Promise<any> {
let $ex: any, $out: any, $l: any, $left: any; 
$ex = (await InvoiceStock.exemptions($invoice));
if (R.same($ex, R.l())) {
return $lines;
}
$out = R.l();
L23: for (const [, v23] of R.each($lines)) {
$l = R.cp(v23);
$left = (R.int(R.at($l, "qty")) - R.int((R.at($ex, R.int(R.at($l, "item_id"))) ?? 0)));
if ((R.cmp($left, 0) <= 0)) {
continue L23;
}
$l = R.put($l, ["qty"], R.cp($left));
$out = R.put($out, [R.NEXT], R.cp($l));
}
return $out;
  }
}
R.register(InvoiceStock)
