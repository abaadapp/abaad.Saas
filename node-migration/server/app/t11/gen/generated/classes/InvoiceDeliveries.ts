// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Branch } from './Branch.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { StockLedger } from './StockLedger.js'
import { Product } from './Product.js'
import { DocumentPaper } from './DocumentPaper.js'
import { DeliveryNote } from './DeliveryNote.js'
import { DeliveryNoteItem } from './DeliveryNoteItem.js'
import { Activity } from './Activity.js'
import { DocumentSequence } from './DocumentSequence.js'
import { BranchStock } from './BranchStock.js'
import { InvoiceStock } from './InvoiceStock.js'
import { InventoryMovement } from './InventoryMovement.js'
import { R, F, RuntimeException, Carbon, DB } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class InvoiceDeliveries {
  static fqcn = "App\\Support\\InvoiceDeliveries"
  static get DELIVERED(): any { return R.once(this, 'DELIVERED', () => "مُسلَّم") }
  static get MOVEMENT(): any { return R.once(this, 'MOVEMENT', () => "تسليم فاتورة") }
  static get MOVE_SOURCE(): any { return R.once(this, 'MOVE_SOURCE', () => "delivery_note") }
  static get OUT(): any { return R.once(this, 'OUT', () => "deliver") }
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "تسليم") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغى") }
  static get PREFIX(): any { return R.once(this, 'PREFIX', () => "DN-") }

  static async branchOf($invoice: any): Promise<any> {

return (R.prop($invoice, "branch_id") ?? (await R.call(R.call(Branch.query().where("business_id", R.prop($invoice, "business_id")), "orderBy", ["id"]), "value", ["id"])));
  }

  static async create($invoice: any, $quantities: any, $data: any = R.l(), $userId: any = null, $employeeName: any = null): Promise<any> {
let $wanted: any, $bid: any, $items: any, $productIds: any; if ($userId != null) $userId = R.int($userId); if ($employeeName != null) $employeeName = R.s($employeeName); 
if (!R.same(R.prop($invoice, "status"), CustomerInvoice.ISSUED)) {
R.raise(new RuntimeException(F.__("يُسلَّم من فاتورةٍ صادرة — لا من مسودّةٍ ولا ملغاة.")));
}
$wanted = R.call(R.call(F.collect($quantities), "mapWithKeys", [(($q: any, $id: any): any => R.m([R.int($id), F.round(R.num($q), 3)]))]), "filter", [(($q: any): any => { $q = R.num($q); return (R.cmp($q, 0) > 0) })]);
if (R.t(R.call($wanted, "isEmpty", []))) {
R.raise(new RuntimeException(F.__("اكتب كميةً لبندٍ واحدٍ على الأقل.")));
}
$bid = R.int(R.prop($invoice, "business_id"));
$items = R.call((await R.prop($invoice, "items")), "keyBy", ["id"]);
$productIds = R.call(R.call(R.call(R.call((await R.call(R.call($wanted, "keys", []), "map", [(async ($id: any) => R.prop((await R.call($items, "get", [$id])), "product_id"))])), "filter", []), "unique", []), "values", []), "all", []);
return (await DB.transaction((async () => { let $left: any, $moves: any, $products: any, $branchId: any, $itemId: any, $qty: any, $item: any, $product: any, $onShelf: any, $note: any, $deltas: any, $cost: any; (await StockLedger.lockShelves($bid, $productIds));
$left = (await InvoiceDeliveries.remaining($invoice));
$moves = !R.t((await InvoiceDeliveries.tookStock($invoice)));
$products = R.call((await R.call(R.call(Product.query().where("business_id", $bid), "whereIn", ["id", $productIds]), "get", [])), "keyBy", ["id"]);
$branchId = (await InvoiceDeliveries.branchOf($invoice));
L1: for (const [k1, v1] of R.each($wanted)) {
$itemId = k1;
$qty = v1;
$item = (await R.call($items, "get", [$itemId]));
if (($item == null)) {
R.raise(new RuntimeException(F.__("هذا البند ليس من بنود الفاتورة.")));
}
if (((R.num($qty) - R.num((R.at($left, $itemId) ?? 0))) > 0.0005)) {
R.raise(new RuntimeException(F.__("«:item»: الباقي للتسليم :left فقط.", R.m(["item", R.prop($item, "description")], ["left", DocumentPaper.qty((R.at($left, $itemId) ?? 0))]))));
}
$product = (R.t(R.prop($item, "product_id")) ? (await R.call($products, "get", [R.prop($item, "product_id")])) : null);
if (((R.t($moves) && ($product != null)) && R.t(R.call($product, "tracksStock", [])))) {
if ((F.abs((R.num($qty) - F.round($qty))) > 0.0005)) {
R.raise(new RuntimeException(F.__("«:item» يُعدّ في المخزون بالوحدة الكاملة — اكتب كميةً صحيحة.", R.m(["item", R.prop($item, "description")]))));
}
$onShelf = (await InvoiceDeliveries.onShelf($bid, $branchId, $product));
if ((R.cmp($onShelf, R.int(F.round($qty))) < 0)) {
R.raise(new RuntimeException(F.__("«:item»: المتاح في المخزن :have فقط.", R.m(["item", R.prop($item, "description")], ["have", $onShelf]))));
}
}
}
$note = (await DeliveryNote.query().create(R.m(["business_id", $bid], ["branch_id", $branchId], ["customer_id", R.prop($invoice, "customer_id")], ["customer_invoice_id", R.prop($invoice, "id")], ["project_id", R.prop($invoice, "project_id")], ["number", (await InvoiceDeliveries.nextNumber($bid))], ["delivered_at", ((R.at($data, "delivered_at") != null) ? R.call(Carbon.parse(R.at($data, "delivered_at")), "toDateString", []) : R.call(F.today(), "toDateString", []))], ["recipient", (R.at($data, "recipient") ?? R.prop($invoice, "attention_to"))], ["driver", (R.at($data, "driver") ?? null)], ["address", (R.at($data, "address") ?? R.prop($invoice, "customer_address"))], ["status", InvoiceDeliveries.DELIVERED], ["notes", (R.at($data, "notes") ?? null)], ["created_by", $userId])));
$deltas = R.l();
$cost = 0;
L2: for (const [k2, v2] of R.each($wanted)) {
$itemId = k2;
$qty = v2;
$item = (await R.call($items, "get", [$itemId]));
(await DeliveryNoteItem.query().create(R.m(["delivery_note_id", R.prop($note, "id")], ["product_id", R.prop($item, "product_id")], ["customer_invoice_item_id", R.prop($item, "id")], ["name", F.mb_substr(R.s(R.prop($item, "description")), 0, 255)], ["quantity", $qty])));
$product = (R.t(R.prop($item, "product_id")) ? (await R.call($products, "get", [R.prop($item, "product_id")])) : null);
if (((R.t($moves) && ($product != null)) && R.t(R.call($product, "tracksStock", [])))) {
$deltas = R.put($deltas, [R.int(R.prop($product, "id"))], R.cp((R.num((R.at($deltas, R.int(R.prop($product, "id"))) ?? 0)) - R.int(F.round($qty)))));
$cost = R.add($cost, F.round((R.num($qty) * R.num(R.prop($product, "cost"))), 3));
}
}
(await StockLedger.move($bid, $branchId, R.cp($deltas), InvoiceDeliveries.MOVEMENT, $employeeName, ((R.s(R.prop($note, "number")) + " — ") + R.s(R.prop($invoice, "number"))), R.m(["type", InvoiceDeliveries.MOVE_SOURCE], ["id", R.int(R.prop($note, "id"))], ["event", InvoiceDeliveries.OUT])));
$cost = R.cp(F.round(R.cp($cost), 3));
if ((R.cmp($cost, 0) > 0)) {
(await Ledger.post($bid, F.__("تكلفة تسليم — :note (فاتورة :invoice)", R.m(["note", R.prop($note, "number")], ["invoice", R.prop($invoice, "number")])), R.l(R.m(["account", "cogs"], ["debit", R.cp($cost)]), R.m(["account", "inventory"], ["credit", R.cp($cost)])), Carbon.parse(R.prop($note, "delivered_at")), InvoiceDeliveries.SOURCE, $branchId, $userId, $note));
}
(await Activity.log("created", ((("كتب مذكّرة تسليم " + R.s(R.prop($note, "number"))) + " من الفاتورة ") + R.s(R.prop($invoice, "number"))), R.m(["subject_id", R.prop($note, "id")], ["subject_type", "delivery_note"], ["business_id", $bid])));
return (await R.call($note, "fresh", ["items"])); })));
  }

  static async nextNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DocumentSequence.next($businessId, "App\\Models\\DeliveryNote", InvoiceDeliveries.PREFIX));
  }

  static async onShelf($businessId: any, $branchId: any, $product: any): Promise<any> {
$businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); 
(await BranchStock.ensureAllocated($businessId, R.int(R.prop($product, "id")), R.int(R.prop($product, "quantity"))));
if (($branchId == null)) {
return R.int(R.prop($product, "quantity"));
}
return R.int((await R.call(R.call(BranchStock.query().where("branch_id", $branchId), "where", ["product_id", R.prop($product, "id")]), "value", ["quantity"])));
  }

  static async remaining($invoice: any): Promise<any> {
let $delivered: any; 
$delivered = (await R.call(R.call(R.call(R.call(R.call(R.call(DeliveryNoteItem.query(), "join", ["delivery_notes", "delivery_notes.id", "=", "delivery_note_items.delivery_note_id"]), "where", ["delivery_notes.customer_invoice_id", R.prop($invoice, "id")]), "where", ["delivery_notes.status", "!=", InvoiceDeliveries.CANCELLED]), "groupBy", ["delivery_note_items.customer_invoice_item_id"]), "selectRaw", ["delivery_note_items.customer_invoice_item_id as item_id, SUM(delivery_note_items.quantity) as qty"]), "pluck", ["qty", "item_id"]));
return R.call(R.call((await R.prop($invoice, "items")), "mapWithKeys", [(($i: any): any => R.m([R.int(R.prop($i, "id")), F.round(F.max(0, (R.num(R.prop($i, "quantity")) - R.num((R.at($delivered, R.prop($i, "id")) ?? 0)))), 3)]))]), "all", []);
  }

  static async tookStock($invoice: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(InventoryMovement.query().where("business_id", R.prop($invoice, "business_id")), "where", ["source_type", InvoiceStock.SOURCE]), "where", ["source_id", R.prop($invoice, "id")]), "where", ["source_event", InvoiceStock.ISSUE]), "exists", []));
  }
}
R.register(InvoiceDeliveries)
