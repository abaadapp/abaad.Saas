// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StockLedger } from './StockLedger.js'
import { Business } from './Business.js'
import { GoodsReceiptNote } from './GoodsReceiptNote.js'
import { ReceiveRefused } from './ReceiveRefused.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { Activity } from './Activity.js'
import { PurchaseOrderTotals } from './PurchaseOrderTotals.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { JournalEntry } from './JournalEntry.js'
import { Product } from './Product.js'
import { BranchStock } from './BranchStock.js'
import { InventoryMovement } from './InventoryMovement.js'
import { Vat } from './Vat.js'
import { R, F, Carbon, DB } from '../../runtime/index.js'
import { BooksPeriod, Ledger } from '../../native/ledger.js'

export class GoodsReceipts {
  static fqcn = "App\\Support\\GoodsReceipts"
  static get PENDING(): any { return R.once(this, 'PENDING', () => "بانتظار الاعتماد") }
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "معتمد") }
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "إذن استلام") }

  static async approve($note: any, $by: any = null): Promise<any> {

return (await DB.transaction((async () => { let $locked: any, $po: any, $orderItems: any, $value: any, $lines: any, $taxShares: any, $prebooked: any, $lineNo: any, $line: any, $qty: any, $item: any, _t1c1: any, $per: any, $share: any, $unit: any, $tax: any, $covered: any, $booked: any, $coveredBy: any, $outstanding: any; (await StockLedger.lockShelves(R.prop($note, "business_id"), R.call((await R.call(R.call($note, "items", []), "pluck", ["product_id"])), "all", [])));
(await R.call(R.call(Business.query().whereKey(R.prop($note, "business_id")), "lockForUpdate", []), "first", []));
$locked = (await R.call(R.call(GoodsReceiptNote.query().where("business_id", R.prop($note, "business_id")), "lockForUpdate", []), "findOrFail", [R.prop($note, "id")]));
if (!R.same(R.prop($locked, "status"), GoodsReceipts.PENDING)) {
R.raise(new ReceiveRefused((R.same(R.prop($locked, "status"), GoodsReceipts.APPROVED) ? F.__("هذا الاستلام معتمدٌ مسبقًا") : F.__("هذا الاستلام مرفوض — لا يُعتمد")), "info"));
}
$po = (R.t(R.prop($locked, "purchase_order_id")) ? (await R.call(R.call(PurchaseOrder.query().where("business_id", R.prop($locked, "business_id")), "lockForUpdate", []), "find", [R.prop($locked, "purchase_order_id")])) : null);
$orderItems = (R.t($po) ? R.call((await R.call(R.call(R.call($po, "items", []), "lockForUpdate", []), "get", [])), "keyBy", ["id"]) : F.collect());
$value = 0;
$lines = (await R.call(R.call($locked, "items", []), "get", []));
$taxShares = (R.t($po) ? (await GoodsReceipts.taxShares($locked, $po, $orderItems, $lines)) : R.l());
$prebooked = (R.t($po) ? (await GoodsReceipts.prebooked(R.int(R.prop($locked, "business_id")), $po, $orderItems)) : 0);
$lineNo = 0;
L1: for (const [, v1] of R.each($lines)) {
$line = v1;
$qty = R.int(R.prop($line, "quantity"));
(($lineNo = R.num($lineNo) + 1) - 1);
if ((R.cmp($qty, 0) <= 0)) {
continue L1;
}
$item = (R.t(R.prop($line, "purchase_order_item_id")) ? (R.at($orderItems, R.prop($line, "purchase_order_item_id")) ?? null) : null);
if ((R.t($item) && (R.cmp($qty, R.int(R.prop($item, "remaining"))) > 0))) {
R.raise(new ReceiveRefused(F.__("الكمية المستلمة أكبر من المتبقّي: :items", R.m(["items", (((((R.s(R.prop($line, "name")) + " (") + R.s(F.__("المتبقّي"))) + " ") + R.s(R.prop($item, "remaining"))) + ")")]))));
}
if (R.t(R.prop($line, "product_id"))) {
$per = R.num((R.t(_t1c1 = R.prop($line, "units_per_purchase_unit")) ? _t1c1 : 1));
$per = ((R.cmp($per, 0) > 0) ? $per : 1);
$share = R.num((R.at($taxShares, R.prop($line, "id")) ?? 0));
$unit = ((R.cmp($share, 0) > 0) ? R.div(R.num(R.add(GoodsReceipts.lineValue($line, $orderItems), $share)), R.num($qty)) : R.num(R.prop($line, "cost")));
(await GoodsReceipts.shelve(R.prop($locked, "business_id"), R.prop($locked, "branch_id"), R.int(R.prop($line, "product_id")), R.int(F.round((R.num($qty) * R.num($per)))), F.round(R.div(R.num($unit), R.num($per)), 3), $by));
}
if (R.t(R.prop($line, "product_id"))) {
$value = R.add($value, GoodsReceipts.lineValue($line, $orderItems));
}
(await R.call($item, "increment", ["received_quantity", $qty], true));
}
$tax = F.round(F.array_sum($taxShares), 3);
$value = R.cp(F.round(R.add($value, $tax), 3));
$covered = F.min(R.cp($value), $prebooked);
$booked = F.round((R.num($value) - R.num($covered)), 3);
$coveredBy = (((R.cmp($covered, 0) > 0) && R.t($po)) ? (await GoodsReceipts.prebookingEntry(R.int(R.prop($locked, "business_id")), R.int(R.prop($po, "id")))) : null);
if (((R.cmp($booked, 0) <= 0) && (R.cmp($value, 0) > 0))) {
(await BooksPeriod.assertOpen(R.int(R.prop($locked, "business_id")), Carbon.parse((R.prop($locked, "received_at") ?? F.now()))));
}
if ((R.cmp($booked, 0) > 0)) {
(await Ledger.post(R.prop($locked, "business_id"), (R.s(F.__("استلام بضاعة — ")) + R.s(R.prop($locked, "number"))), R.l(R.m(["account", "inventory"], ["debit", $booked]), R.m(["account", "goods_received_not_invoiced"], ["credit", $booked], ["memo", R.prop((await R.prop($locked, "supplier")), "name")])), Carbon.parse((R.prop($locked, "received_at") ?? F.now())), GoodsReceipts.SOURCE, R.prop($locked, "branch_id"), R.prop($by, "id"), $locked));
}
(await R.call($locked, "update", [R.m(["status", GoodsReceipts.APPROVED], ["approved_at", F.now()], ["approved_by", R.prop($by, "id")], ["covered_by_journal_entry_id", R.prop($coveredBy, "id")], ["covered_value", F.round($covered, 3)], ["capitalised_tax", $tax])]));
if (R.t($po)) {
$outstanding = (await R.call(R.call(R.call($po, "items", []), "whereColumn", ["received_quantity", "<", "quantity"]), "exists", []));
(await R.call($po, "update", [R.m(["status", (R.t($outstanding) ? "مستلم جزئيًا" : "مستلم")], ["received_at", (R.t($outstanding) ? null : F.now())])]));
}
(await Activity.log("updated", (("اعتمد الاستلام " + R.s(R.prop($locked, "number"))) + R.s(((R.cmp($covered, 0) > 0) ? (((((" — قيمتُه " + F.number_format($covered, 3, ".", "")) + " قُيّدت سلفًا بسند المورّد ") + R.s((R.prop((await R.prop($coveredBy, "sourceable")), "supplier_ref") ?? ""))) + " فلا قيدَ مكرّر") + R.s(((R.cmp($booked, 0) > 0) ? ((" (وقُيّد الباقي " + F.number_format($booked, 3, ".", "")) + ")") : ""))) : ""))), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "goods_receipt_note"])));
return (await R.call($locked, "fresh", ["items"])); })));
  }

  static async holdingBalance($businessId: any, $purchaseOrderId: any): Promise<any> {
let _t1: any, $debit: any, $credit: any; $businessId = R.int($businessId); $purchaseOrderId = R.int($purchaseOrderId); 
(_t1 = (await GoodsReceipts.ledgerSums($businessId, $purchaseOrderId, "goods_received_not_invoiced")), $debit = R.at(_t1, 0), $credit = R.at(_t1, 1), _t1);
return F.round((R.num($credit) - R.num($debit)), 3);
  }

  static itemValue($item: any, $receivedQty: any): any {
let $discount: any, $net: any; $receivedQty = R.num($receivedQty); 
$discount = ((R.prop($item, "discount") != null) ? R.num(R.prop($item, "discount")) : 0);
if (((R.cmp($discount, 0) <= 0) || (R.num(R.prop($item, "quantity")) <= 0))) {
return F.round((R.num($receivedQty) * R.num(R.prop($item, "cost"))), 3);
}
$net = PurchaseOrderTotals.line(R.m(["cost", R.num(R.prop($item, "cost"))], ["quantity", R.num(R.prop($item, "quantity"))], ["discount", $discount]));
return F.round(R.div((R.num($net) * R.num(F.min($receivedQty, R.num(R.prop($item, "quantity"))))), R.num(R.prop($item, "quantity"))), 3);
  }

  static async ledgerSums($businessId: any, $purchaseOrderId: any, $accountKey: any): Promise<any> {
let $account: any, $notes: any, $invoices: any, $row: any; $businessId = R.int($businessId); $purchaseOrderId = R.int($purchaseOrderId); $accountKey = R.s($accountKey); 
$account = (await Ledger.account($businessId, $accountKey));
if (!R.t($account)) {
return R.l(0, 0);
}
$notes = (await R.call(GoodsReceiptNote.query().where("purchase_order_id", $purchaseOrderId), "pluck", ["id"]));
$invoices = (await R.call(SupplierInvoice.query().where("purchase_order_id", $purchaseOrderId), "pluck", ["id"]));
$row = (await R.call(R.call(R.call(R.call(R.call(R.call(DB.table("journal_lines as l"), "join", ["journal_entries as j", "j.id", "=", "l.journal_entry_id"]), "where", ["l.account_id", R.prop($account, "id")]), "where", ["j.business_id", $businessId]), "where", [(($w: any): any => { R.call(R.call(R.call($w, "where", [(($x: any): any => R.call(R.call($x, "where", ["j.sourceable_type", "App\\Models\\GoodsReceiptNote"]), "whereIn", ["j.sourceable_id", $notes]))]), "orWhere", [(($x: any): any => R.call(R.call($x, "where", ["j.sourceable_type", "App\\Models\\SupplierInvoice"]), "whereIn", ["j.sourceable_id", $invoices]))]), "orWhere", [(($x: any): any => R.call(R.call($x, "where", ["j.sourceable_type", "App\\Models\\PurchaseOrder"]), "where", ["j.sourceable_id", $purchaseOrderId]))]); })]), "selectRaw", ["coalesce(sum(l.debit),0) as d, coalesce(sum(l.credit),0) as c"]), "first", []));
return R.l(R.num((R.prop($row, "d") ?? 0)), R.num((R.prop($row, "c") ?? 0)));
  }

  static lineValue($line: any, $orderItems: any): any {
let $item: any; 
$item = (R.t(R.prop($line, "purchase_order_item_id")) ? (R.at($orderItems, R.prop($line, "purchase_order_item_id")) ?? null) : null);
if (((R.t($item) && (R.prop($item, "discount") != null)) && (R.num(R.prop($item, "discount")) > 0))) {
return F.round((R.num(GoodsReceipts.itemValue($item, (R.num(R.prop($item, "received_quantity")) + R.int(R.prop($line, "quantity"))))) - R.num(GoodsReceipts.itemValue($item, R.num(R.prop($item, "received_quantity"))))), 3);
}
return F.round((R.int(R.prop($line, "quantity")) * R.num(R.prop($line, "cost"))), 3);
  }

  static async pendingQuantities($purchaseOrderId: any, $exceptNoteId: any = null): Promise<any> {
$purchaseOrderId = R.int($purchaseOrderId); if ($exceptNoteId != null) $exceptNoteId = R.int($exceptNoteId); 
return R.call(R.call((await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("goods_receipt_note_items as i"), "join", ["goods_receipt_notes as n", "n.id", "=", "i.goods_receipt_note_id"]), "where", ["n.purchase_order_id", $purchaseOrderId]), "where", ["n.status", GoodsReceipts.PENDING]), "when", [$exceptNoteId, (($q: any): any => R.call($q, "where", ["n.id", "!=", $exceptNoteId]))]), "whereNotNull", ["i.purchase_order_item_id"]), "groupBy", ["i.purchase_order_item_id"]), "selectRaw", ["i.purchase_order_item_id as item_id, SUM(i.quantity) as qty"]), "get", [])), "mapWithKeys", [(($r: any): any => R.m([R.int(R.prop($r, "item_id")), R.num(R.prop($r, "qty"))]))]), "all", []);
  }

  static async prebooked($businessId: any, $po: any, $orderItems: any): Promise<any> {
let $taxBefore: any; $businessId = R.int($businessId); 
$taxBefore = R.num((await R.call(R.call(R.call(DB.table("goods_receipt_notes"), "where", ["purchase_order_id", R.prop($po, "id")]), "where", ["status", GoodsReceipts.APPROVED]), "sum", ["capitalised_tax"])));
return F.max(0, F.round(((R.num((await GoodsReceipts.recognizedStock($businessId, R.int(R.prop($po, "id"))))) - R.num((await GoodsReceipts.receivedValueBefore($orderItems)))) - R.num($taxBefore)), 3));
  }

  static async prebookingEntry($businessId: any, $purchaseOrderId: any): Promise<any> {
let $inventory: any, $invoices: any; $businessId = R.int($businessId); $purchaseOrderId = R.int($purchaseOrderId); 
$inventory = (await Ledger.account($businessId, "inventory"));
$invoices = (await R.call(SupplierInvoice.query().where("purchase_order_id", $purchaseOrderId), "pluck", ["id"]));
if ((!R.t($inventory) || R.t(R.call($invoices, "isEmpty", [])))) {
return null;
}
return (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(JournalEntry.query().where("business_id", $businessId), "where", ["sourceable_type", "App\\Models\\SupplierInvoice"]), "whereIn", ["sourceable_id", $invoices]), "where", ["source", "سند مورّد"]), "whereNull", ["reversed_at"]), "whereNull", ["reverses_id"]), "whereExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["journal_lines as l"]), "whereColumn", ["l.journal_entry_id", "journal_entries.id"]), "where", ["l.account_id", R.prop($inventory, "id")]), "where", ["l.debit", ">", 0]))]), "with", ["sourceable"]), "orderBy", ["id"]), "first", []));
  }

  static async receivedValueBefore($orderItems: any): Promise<any> {

return F.round(R.num((await R.call(R.call($orderItems, "filter", [(($i: any): any => R.prop($i, "product_id"))]), "sum", [(($i: any): any => GoodsReceipts.itemValue($i, R.num(R.prop($i, "received_quantity"))))]))), 3);
  }

  static async recognizedStock($businessId: any, $purchaseOrderId: any): Promise<any> {
let _t1: any, $debit: any, $credit: any; $businessId = R.int($businessId); $purchaseOrderId = R.int($purchaseOrderId); 
(_t1 = (await GoodsReceipts.ledgerSums($businessId, $purchaseOrderId, "inventory")), $debit = R.at(_t1, 0), $credit = R.at(_t1, 1), _t1);
return F.round((R.num($debit) - R.num($credit)), 3);
  }

  static async record($po: any, $lines: any, $data: any = R.l(), $by: any = null): Promise<any> {

return (await DB.transaction((async () => { let $locked: any, $items: any, $pending: any, $noteItems: any, $over: any, $item: any, $qty: any, $room: any, _t1c1: any, $note: any, $line: any; (await StockLedger.lockShelves(R.int(R.prop($po, "business_id")), R.call(R.call(R.call((await R.call(R.call($po, "items", []), "pluck", ["product_id"])), "filter", []), "map", [(($id: any): any => R.int($id))]), "all", [])));
(await R.call(R.call(Business.query().whereKey(R.prop($po, "business_id")), "lockForUpdate", []), "first", []));
$locked = (await R.call(R.call(PurchaseOrder.query().where("business_id", R.prop($po, "business_id")), "lockForUpdate", []), "findOrFail", [R.prop($po, "id")]));
$items = (await R.call(R.call(R.call($locked, "items", []), "lockForUpdate", []), "get", []));
if ((R.prop($locked, "status") === "مستلم")) {
R.raise(new ReceiveRefused(F.__("أمر الشراء مستلم مسبقًا"), "info"));
}
$pending = (await GoodsReceipts.pendingQuantities(R.prop($locked, "id")));
$noteItems = R.l();
$over = R.l();
L2: for (const [, v2] of R.each($items)) {
$item = v2;
$qty = R.int((R.at($lines, R.prop($item, "id")) ?? 0));
if ((R.cmp($qty, 0) <= 0)) {
continue L2;
}
$room = (R.int(R.prop($item, "remaining")) - R.int((R.at($pending, R.prop($item, "id")) ?? 0)));
if ((R.cmp($qty, $room) > 0)) {
$over = R.put($over, [R.NEXT], (((((R.s(R.prop($item, "name")) + " (") + R.s(F.__("المتاح"))) + " ") + R.s(F.max(0, $room))) + ")"));
continue L2;
}
$noteItems = R.put($noteItems, [R.NEXT], R.m(["purchase_order_item_id", R.prop($item, "id")], ["product_id", R.prop($item, "product_id")], ["name", R.prop($item, "name")], ["quantity", $qty], ["units_per_purchase_unit", R.num((R.t(_t1c1 = R.prop($item, "units_per_purchase_unit")) ? _t1c1 : 1))], ["cost", PurchaseOrderTotals.netUnitCost(R.num(R.prop($item, "cost")), R.num(R.prop($item, "quantity")), ((R.prop($item, "discount") != null) ? R.num(R.prop($item, "discount")) : null))]));
}
if (R.t($over)) {
R.raise(new ReceiveRefused(F.__("الكمية المستلمة أكبر من المتاح: :items", R.m(["items", F.implode("، ", R.cp($over))]))));
}
if (!R.t($noteItems)) {
R.raise(new ReceiveRefused(F.__("لا كميةَ لاستلامها — اكتب ما وصلك من كل صنف.")));
}
$note = (await GoodsReceiptNote.query().create(R.m(["business_id", R.prop($locked, "business_id")], ["branch_id", R.prop($locked, "branch_id")], ["supplier_id", R.prop($locked, "supplier_id")], ["purchase_order_id", R.prop($locked, "id")], ["number", (await GoodsReceiptNote.nextNumber(R.prop($locked, "business_id")))], ["status", GoodsReceipts.PENDING], ["received_at", (R.at($data, "received_at") ?? R.call(F.now(), "toDateString", []))], ["receiver", (R.at($data, "receiver") ?? R.prop($by, "name"))], ["notes", (R.at($data, "notes") ?? null)], ["attachment", (R.at($data, "attachment") ?? null)], ["attachment_name", (R.at($data, "attachment_name") ?? null)], ["submitted_by", R.prop($by, "id")])));
L3: for (const [, v3] of R.each($noteItems)) {
$line = v3;
(await R.call(R.call($note, "items", []), "create", [$line]));
}
(await Activity.log("created", ((("سجّل استلامًا بانتظار الاعتماد " + R.s(R.prop($note, "number"))) + " على ") + R.s(R.prop($locked, "number"))), R.m(["subject_id", R.prop($note, "id")], ["subject_type", "goods_receipt_note"])));
return (await R.call($note, "fresh", ["items"])); })));
  }

  static async shelve($bid: any, $branchId: any, $productId: any, $qty: any, $cost: any, $by: any): Promise<any> {
let $product: any, $onHand: any, $newCost: any; $bid = R.int($bid); if ($branchId != null) $branchId = R.int($branchId); $productId = R.int($productId); $qty = R.int($qty); $cost = R.num($cost); 
$product = (await R.call(Product.query().where("business_id", $bid), "find", [$productId]));
if (!R.t($product)) {
return null;
}
if (!R.t(R.call($product, "tracksStock", []))) {
(await R.call($product, "update", [R.m(["cost", F.round($cost, 3)])]));
return null;
}
(await BranchStock.ensureAllocated($bid, R.prop($product, "id"), R.int(R.prop($product, "quantity"))));
$onHand = R.int(R.prop($product, "quantity"));
(await R.call($product, "increment", ["quantity", $qty]));
(await BranchStock.adjust($bid, $branchId, R.prop($product, "id"), $qty));
$newCost = ((R.cmp($onHand, 0) > 0) ? R.div(((R.num($onHand) * R.num(R.prop($product, "cost"))) + (R.num($qty) * R.num($cost))), R.num(R.add($onHand, $qty))) : $cost);
(await R.call($product, "update", [R.m(["cost", F.round($newCost, 3)])]));
(await InventoryMovement.query().create(R.m(["business_id", $bid], ["branch_id", $branchId], ["product_id", R.prop($product, "id")], ["product_name", R.prop($product, "name")], ["sku", R.prop($product, "sku")], ["type", "إضافة كمية"], ["quantity", ("+" + R.s($qty))], ["employee_name", (R.prop($by, "name") ?? R.prop(R.call(F.auth(), "user", []), "name"))])));
  }

  static async taxShares($note: any, $po: any, $orderItems: any, $lines: any): Promise<any> {
let $poTax: any, $base: any, $mine: any, $thisValue: any, $before: any, $cumulative: any, $total: any, $shares: any, $given: any, $last: any, $id: any, $lineValue: any; 
$poTax = F.round(R.num(R.prop($po, "tax")), 3);
if (((R.cmp($poTax, 0) <= 0) || R.t((await Vat.enabled(R.int(R.prop($note, "business_id"))))))) {
return R.l();
}
$base = F.round(R.num((await R.call($orderItems, "sum", [(($i: any): any => GoodsReceipts.itemValue($i, R.num(R.prop($i, "quantity"))))]))), 3);
$mine = R.call(R.call($lines, "filter", [(($l: any): any => (R.t(R.prop($l, "product_id")) && (R.int(R.prop($l, "quantity")) > 0)))]), "mapWithKeys", [(($l: any): any => R.m([R.prop($l, "id"), GoodsReceipts.lineValue($l, $orderItems)]))]);
$thisValue = F.round(R.num((await R.call($mine, "sum", []))), 3);
if (((R.cmp($base, 0) <= 0) || (R.cmp($thisValue, 0) <= 0))) {
return R.l();
}
$before = (await GoodsReceipts.receivedValueBefore($orderItems));
$cumulative = (($x: any): any => { $x = R.num($x); return F.round(R.div((R.num($poTax) * R.num(F.min($x, $base))), R.num($base)), 3) });
$total = F.round((R.num($cumulative(R.add($before, $thisValue))) - R.num($cumulative($before))), 3);
if ((R.cmp($total, 0) <= 0)) {
return R.l();
}
$shares = R.l();
$given = 0;
$last = R.call(R.call($mine, "keys", []), "last", []);
L4: for (const [k4, v4] of R.each($mine)) {
$id = k4;
$lineValue = v4;
$shares = R.put($shares, [$id], R.cp((R.same($id, $last) ? F.round((R.num($total) - R.num($given)), 3) : F.round(R.div((R.num($total) * R.num($lineValue)), R.num($thisValue)), 3))));
$given = F.round(R.add($given, R.at($shares, $id)), 3);
}
return $shares;
  }
}
R.register(GoodsReceipts)
