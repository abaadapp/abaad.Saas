// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { DemoGuard } from './DemoGuard.js'
import { Bank } from './Bank.js'
import { StockAdjustment } from './StockAdjustment.js'
import { Product } from './Product.js'
import { Waste } from './Waste.js'
import { BranchStock } from './BranchStock.js'
import { InventoryMovement } from './InventoryMovement.js'
import { StockLosses } from './StockLosses.js'
import { SupplierInvoices } from './SupplierInvoices.js'
import { FixedAsset } from './FixedAsset.js'
import { AssetCategories } from './AssetCategories.js'
import { Customer } from './Customer.js'
import { Books } from './Books.js'
import { PaymentMethods } from './PaymentMethods.js'
import { Expense } from './Expense.js'
import { Transaction } from './Transaction.js'
import { StockLedger } from './StockLedger.js'
import { PurchaseOrderTotals } from './PurchaseOrderTotals.js'
import { PurchaseOrders } from './PurchaseOrders.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { PurchaseUnits } from './PurchaseUnits.js'
import { GoodsReceipts } from './GoodsReceipts.js'
import { OrderNumbers } from './OrderNumbers.js'
import { SalesChannel } from './SalesChannel.js'
import { OrderStatus } from './OrderStatus.js'
import { Boutiques } from './Boutiques.js'
import { R, F, SplPriorityQueue, RuntimeException, Carbon, DB } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class DemoChemicalsYear {
  static fqcn = "App\\Support\\DemoChemicalsYear"
  static get ASSETS(): any { return R.once(this, 'ASSETS', () => R.l(R.l("رافعة شوكية كهربائية — 2 طن", "معدات", 8500, 96), R.l("شاحنة نقل مواد خطرة — 3 طن", "مركبات", 14000, 96), R.l("رفوف تخزين صناعية للبراميل", "أثاث", 3200, 120), R.l("خزان تخزين وأنابيب نقل للمواد السائلة", "معدات", 4800, 120), R.l("كاميرات مراقبة وأجهزة حاسب", "أجهزة", 1900, 48))) }
  static get MONTHLY(): any { return R.once(this, 'MONTHLY', () => R.l(R.l("إيجار", "bank", 750, 750, 1), R.l("نقل وتوصيل", "cash", 60, 160, 6), R.l("كهرباء وماء", "bank", 140, 260, 10), R.l("اتصالات", "bank", 45, 70, 12), R.l("تسويق", "bank", 80, 300, 15), R.l("صيانة", "cash", 40, 220, 18), R.l("نقل وتوصيل", "cash", 60, 160, 21), R.l("قرطاسية", "cash", 15, 55, 25))) }
  static get BANK_FLOOR(): any { return R.once(this, 'BANK_FLOOR', () => 9000) }
  static get _lastSkipped(): any { return R.sget(this, 'lastSkipped', () => R.l()) }
  static set _lastSkipped(v: any) { R.sset(this, 'lastSkipped', v) }
  today: any
  queue: any
  seq: any = 0
  running: any = false
  p$afterwards: any = R.l()
  skipped: any = R.l()
  committed: any = R.l()
  onOrder: any = R.l()
  bid: any
  refs: any = 0
  bank: any
  owner: any
  accountant: any
  keeper: any
  business: any
  chem: any
  branches: any
  products: any
  suppliers: any
  staff: any
  size: any
  from: any
  payroll: any

  constructor($business: any, $chem: any, $branches: any, $products: any, $suppliers: any, $staff: any, $size: any, $from: any, $payroll: any) {
let $by: any; void $chem; void $branches; void $products; void $suppliers; void $size; void $from; void $payroll; this.business = $business; this.chem = $chem; this.branches = $branches; this.products = $products; this.suppliers = $suppliers; this.staff = $staff; this.size = $size; this.from = $from; this.payroll = $payroll; 
DemoGuard.assertDemo($business);
R.setProp(this, "today", R.call(F.now(), "copy", []));
R.setProp(this, "queue", new SplPriorityQueue());
R.setProp(this, "bid", R.prop($business, "id"));
$by = (($role: any): any => { $role = R.s($role); return (R.call(F.collect($staff), "firstWhere", ["role", $role]) ?? R.at($staff, 0)) });
R.setProp(this, "owner", R.at($staff, 0));
R.setProp(this, "accountant", $by("accountant"));
R.setProp(this, "keeper", $by("inventory"));
  }

  async adjust($k: any): Promise<any> {
let $reason: any, $branch: any, $product: any, $big: any, $delta: any, $cost: any, _t1: any, $adjustment: any; void $k; $k = R.int($k); 
$reason = R.at(StockAdjustment.REASONS, F.mt_rand(0, (F.count(StockAdjustment.REASONS) - 1)));
$branch = R.at(this.branches, ((F.mt_rand(0, 3) === 0) ? 1 : 0));
$product = (await Product.query().find(R.prop(R.at(this.products, F.mt_rand(0, (F.count(this.products) - 1))), "id")));
$big = R.call(this.chem, "isBulk", [$product]);
$delta = (R.t($big) ? (-1) : (-R.num(F.mt_rand(1, 4))));
if ((F.in_array($reason, R.l("جرد", "تصحيح"), true) && (F.mt_rand(0, 2) === 0))) {
$delta = (R.t($big) ? 1 : F.mt_rand(1, 3));
}
$delta = R.int(Waste.normalizeDelta($reason, $delta));
$cost = F.round(R.num(R.prop($product, "cost")), 3);
$adjustment = (await StockAdjustment.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop($branch, "id")], ["product_id", R.prop($product, "id")], ["number", (await StockAdjustment.nextNumber(this.bid))], ["quantity_delta", $delta], ["cost_at_time", $cost], ["reason", $reason], ["notes", (_t1 = $reason, (_t1 === "تلف") ? F.__("عبوة متسرّبة أثناء التفريغ") : (_t1 === "فقد") ? F.__("نقصٌ اكتُشف في الجولة الأسبوعية") : (_t1 === "إهداء") ? F.__("عيّنة لعميل لتجربة المنتج") : (_t1 === "جرد") ? F.__("فرق الجرد الشهري") : F.__("تصحيح إدخال سابق"))], ["created_by", R.prop(this.keeper, "id")], ["adjusted_at", R.call(F.now(), "toDateString", [])])));
(await BranchStock.ensureAllocated(this.bid, R.prop($product, "id"), R.int(R.prop($product, "quantity"))));
if (((R.cmp($delta, 0) < 0) && ((R.cmp((await this.available((R.same(R.prop($branch, "id"), R.prop(R.at(this.branches, 0), "id")) ? 0 : 1), R.prop($product, "id"))), (-R.num($delta))) < 0) || !R.t((await BranchStock.draw(R.prop($branch, "id"), R.prop($product, "id"), (-R.num($delta)))))))) {
R.raise(new RuntimeException(F.__("الرفّ لا يحمل ما يُسوّى")));
}
if ((R.cmp($delta, 0) > 0)) {
(await BranchStock.adjust(this.bid, R.prop($branch, "id"), R.prop($product, "id"), $delta));
}
(await R.call($product, "increment", ["quantity", $delta]));
(await InventoryMovement.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop($branch, "id")], ["product_id", R.prop($product, "id")], ["product_name", R.prop($product, "name")], ["sku", R.prop($product, "sku")], ["type", ((R.cmp($delta, 0) > 0) ? "إضافة كمية" : "خصم كمية")], ["quantity", (R.s(((R.cmp($delta, 0) > 0) ? "+" : "")) + R.s($delta))], ["employee_name", R.prop(this.keeper, "name")])));
(await StockLosses.record(this.bid, F.round((F.abs($delta) * R.num($cost)), 3), (R.cmp($delta, 0) < 0), (((R.s(F.__("تعديل مخزون: ")) + R.s($reason)) + " — ") + R.s(R.prop($product, "name"))), F.now(), R.prop($branch, "id"), R.prop(this.keeper, "id"), R.prop(this.keeper, "name"), $reason, $adjustment));
  }

  afterwards($event: any): any {

R.setProp(this, "afterwards", R.put(R.cp(this.p$afterwards), [R.NEXT], R.cp($event)));
  }

  async at($when: any, $label: any, $event: any): Promise<any> {
let _t1: any; $label = R.s($label); 
if ((R.t(this.running) && R.t(R.call($when, "lt", [F.now()])))) {
$when = R.call(F.now(), "copy", []);
}
if (R.t(R.call($when, "gt", [this.today]))) {
return null;
}
(await R.call(this.queue, "insert", [R.l(R.call($when, "copy", []), $label, $event), (-R.num(R.add((R.num(R.call($when, "getTimestamp", [])) * 100000), ((_t1 = R.num(this.seq) + 1, R.setProp(this, "seq", _t1), _t1) - 1))))]));
  }

  async available($branch: any, $productId: any, $shelf: any = null): Promise<any> {
$branch = R.int($branch); $productId = R.int($productId); if ($shelf != null) $shelf = R.int($shelf); 
$shelf ??= R.int((await R.call(R.call(BranchStock.query().where("branch_id", R.prop(R.at(this.branches, $branch), "id")), "where", ["product_id", $productId]), "value", ["quantity"])));
return (R.num($shelf) - R.num((($branch === 0) ? R.int((R.at(this.committed, $productId) ?? 0)) : 0)));
  }

  async bill($po: any): Promise<any> {
let _t1: any, $invoice: any, $on: any; 
$po = (await R.call($po, "fresh", []));
$invoice = (await SupplierInvoices.create(this.bid, R.m(["supplier_id", R.prop($po, "supplier_id")], ["purchase_order_id", R.prop($po, "id")], ["supplier_ref", ((("SI-" + R.s(R.call(F.now(), "format", ["ym"]))) + "-") + R.s(F.str_pad(R.s((_t1 = R.num(this.refs) + 1, R.setProp(this, "refs", _t1), _t1)), 3, "0", 0)))], ["issued_at", R.call(F.now(), "toDateString", [])], ["due_at", R.call(R.call(F.now(), "addDays", [30]), "toDateString", [])], ["subtotal", R.num(R.prop($po, "items_subtotal"))], ["tax", R.num(R.prop($po, "tax"))]), this.accountant));
(await SupplierInvoices.approve($invoice, this.owner));
$on = ((F.mt_rand(0, 2) === 0) ? R.call(F.now(), "addDays", [F.mt_rand(10, 25)]) : R.call(F.now(), "addDays", [30]));
(await this.at(R.call($on, "setTime", [11, 0]), "سداد مورّد", (async () => (await this.pay($invoice, 0)))));
  }

  async buyAsset($i: any, $name: any, $category: any, $cost: any, $life: any): Promise<any> {
let $asset: any; $i = R.int($i); $name = R.s($name); $category = R.s($category); $life = R.int($life); 
$asset = (await FixedAsset.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop(R.at(this.branches, 0), "id")], ["name", $name], ["code", ("FA-" + R.s(F.str_pad(R.s(R.add($i, 1)), 3, "0", 0)))], ["category", $category], ["purchased_at", R.call(F.now(), "toDateString", [])], ["cost", $cost], ["salvage_value", F.round((R.num($cost) * 0.1), 3)], ["life_months", $life], ["accumulated", 0], ["status", "نشط"])));
(await AssetCategories.unhide(this.bid, R.l($category)));
(await Ledger.post(this.bid, (R.s(F.__("شراء أصل ثابت: ")) + R.s(R.prop($asset, "name"))), R.l(R.m(["account", "fixed_assets"], ["debit", R.num(R.prop($asset, "cost"))], ["memo", R.prop($asset, "name")]), R.m(["account", "bank"], ["credit", R.num(R.prop($asset, "cost"))])), Carbon.parse(R.prop($asset, "purchased_at")), "أصل ثابت", R.prop(R.at(this.branches, 0), "id"), R.prop(this.owner, "id"), $asset));
  }

  async cashierAt($branch: any): Promise<any> {
let $here: any; 
$here = (await R.call(F.collect(this.staff), "filter", [(async ($u: any) => (F.in_array(R.prop($u, "role"), R.l("cashier", "sales"), true) && R.same((await R.prop($u, "branch")), R.prop($branch, "name"))))]));
return (R.t(R.call($here, "isNotEmpty", [])) ? R.at(R.call($here, "values", []), F.mt_rand(0, (R.num((await R.call($here, "count", []))) - 1))) : (R.at(this.staff, 1) ?? this.owner));
  }

  commit($quantities: any, $sign: any = 1): any {
let $pid: any, $qty: any; $sign = R.int($sign); 
L1: for (const [k1, v1] of R.each($quantities)) {
$pid = k1;
$qty = v1;
R.setProp(this, "committed", R.put(R.cp(this.committed), [$pid], R.cp(F.max(0, (R.int((R.at(this.committed, $pid) ?? 0)) + (R.num($sign) * R.int($qty)))))));
}
  }

  async customerFor($i: any): Promise<any> {
$i = R.int($i); 
return (await R.call(R.call(R.call(Customer.query().where("business_id", this.bid), "orderBy", ["id"]), "skip", [(R.int($i) % R.int(24))]), "first", []));
  }

  async deposit(): Promise<any> {
let $cash: any, $amount: any; 
$cash = (await Ledger.balance(this.bid, "cash"));
$amount = (F.floor(R.div((R.num($cash) - 400), 50)) * 50);
if ((R.cmp($amount, 100) < 0)) {
return null;
}
(await Books.recordMovement(this.bid, R.m(["kind", "cash_to_bank"], ["amount", $amount], ["occurred_at", F.now()], ["branch_id", R.prop(R.at(this.branches, 0), "id")], ["description", F.__("إيداع مبيعات الأسبوع في البنك")]), R.prop(this.accountant, "id"), R.prop(this.accountant, "name")));
  }

  async depreciate($month: any): Promise<any> {
let $through: any, $moved: any, $asset: any, $due: any, $lines: any; 
$through = R.call(R.call($month, "copy", []), "endOfMonth", []);
$moved = R.l();
L2: for (const [, v2] of R.each((await R.call(R.call(R.call(FixedAsset.query().where("business_id", this.bid), "where", ["status", "نشط"]), "orderBy", ["id"]), "get", [])))) {
$asset = v2;
$due = R.call($asset, "dueThrough", [$through]);
if ((R.cmp($due, 0) <= 0)) {
continue L2;
}
(await R.call($asset, "update", [R.m(["depreciated_through", R.call($through, "toDateString", [])])]));
(await R.call(FixedAsset.query().whereKey(R.prop($asset, "id")), "increment", ["accumulated", $due]));
$moved = R.put($moved, [R.NEXT], R.m(["name", R.prop($asset, "name")], ["due", $due]));
}
if (R.same($moved, R.l())) {
return null;
}
$lines = R.cp(F.array_map((($m: any): any => R.m(["account", "depreciation"], ["debit", R.at($m, "due")], ["memo", R.at($m, "name")])), R.cp($moved)));
$lines = R.put($lines, [R.NEXT], R.m(["account", "accumulated_depreciation"], ["credit", F.round(F.array_sum(F.array_column(R.cp($moved), "due")), 3)]));
(await Ledger.post(this.bid, F.__("إهلاك شهر :m", R.m(["m", R.call($through, "format", ["Y-m"])])), R.cp($lines), $through, "إهلاك", null, R.prop(this.accountant, "id")));
  }

  async expense($type: any, $side: any, $amount: any, $month: any, $attempt: any = 0): Promise<any> {
let $method: any, $last: any, $m: any, $expense: any, $transaction: any; $type = R.s($type); $side = R.s($side); $amount = R.num($amount); $attempt = R.int($attempt); 
if ((R.cmp((await Ledger.balance(this.bid, $side)), $amount) < 0)) {
$side = (($side === "bank") ? "cash" : "bank");
}
if ((R.cmp((R.num((await Ledger.balance(this.bid, $side))) - R.num((($side === "bank") ? 2000 : 0))), $amount) < 0)) {
if ((R.cmp($attempt, 10) < 0)) {
(await this.at(R.call(F.now(), "addDays", [2]), "مصروف مؤجّل", (async () => (await this.expense($type, $side, $amount, $month, R.add($attempt, 1))))));
}
return null;
}
$method = (($side === "bank") ? PaymentMethods.TRANSFER : PaymentMethods.CASH);
$last = (await R.call(R.call(R.call(Expense.query().where("business_id", this.bid), "whereNotNull", ["reference"]), "orderByDesc", ["id"]), "value", ["reference"]));
$expense = (await Expense.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop(R.at(this.branches, 0), "id")], ["reference", ("EXP-" + R.s(((R.t($last) && R.t(F.preg_match("/(\\d+)$/", $last, (m: any) => ($m = m)))) ? (R.int(R.at($m, 1)) + 1) : 1001)))], ["type", $type], ["description", ((R.s($type) + " — ") + R.s(R.call($month, "translatedFormat", ["F Y"])))], ["amount", $amount], ["method", $method], ["bank_account_id", (($side === "bank") ? R.prop(this.bank, "id") : null)], ["employee_name", R.prop(this.accountant, "name")], ["spent_at", F.now()], ["due_date", R.call(F.now(), "toDateString", [])], ["status", "مدفوع"])));
$transaction = (await Transaction.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop(R.at(this.branches, 0), "id")], ["reference", (await Transaction.nextReference(this.bid))], ["description", ((R.s(R.prop($expense, "type")) + " — ") + R.s(R.prop($expense, "description")))], ["method", $method], ["bank_account_id", R.prop($expense, "bank_account_id")], ["type", "مصروف"], ["amount", $amount], ["employee_name", R.prop($expense, "employee_name")], ["occurred_at", F.now()])));
(await R.call($expense, "update", [R.m(["transaction_id", R.prop($transaction, "id")])]));
(await Books.recordExpense((await R.call($expense, "fresh", []))));
  }

  levels($p: any, $branch: any): any {
let $big: any; $branch = R.int($branch); 
$big = R.call(this.chem, "isBulk", [$p]);
return (($branch === 0) ? (R.t($big) ? R.l(8, 30) : R.l(45, 170)) : (R.t($big) ? R.l(3, 10) : R.l(15, 55)));
  }

  async open($opening: any): Promise<any> {
let $p: any, $k: any, $qty: any, $branchId: any; 
L3: for (const [, v3] of R.each(this.products)) {
$p = v3;
L4: for (const [k4, v4] of R.each((R.at($opening, R.prop($p, "id")) ?? R.l()))) {
$k = k4;
$qty = v4;
if (((R.cmp($qty, 0) <= 0) || !(R.at(this.branches, $k) != null))) {
continue L4;
}
$branchId = R.prop(R.at(this.branches, $k), "id");
(await BranchStock.adjust(this.bid, $branchId, R.prop($p, "id"), $qty));
(await R.call(Product.query().whereKey(R.prop($p, "id")), "increment", ["quantity", $qty]));
(await StockLedger.note(this.bid, $branchId, (await R.call($p, "fresh", [])), $qty, StockLedger.OPENING, R.prop(this.keeper, "name"), F.__("جرد الافتتاح")));
}
}
  }

  async order($branch: any, $supplier: any, $lines: any): Promise<any> {
let $items: any, $p: any, $qty: any, $cost: any, $totals: any, $lead: any, $po: any, $line: any, $split: any; 
$items = R.l();
L5: for (const [, v5] of R.each($lines)) {
$p = R.at(v5, 0); $qty = R.at(v5, 1);
$cost = F.round(R.num((await R.call(Product.query().whereKey(R.prop($p, "id")), "value", ["cost"]))), 3);
$items = R.put($items, [R.NEXT], R.m(["product_id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["purchase_unit", R.call(this.chem, "unitOf", [$p])], ["units_per_purchase_unit", 1], ["cost", $cost], ["quantity", $qty], ["line_total", PurchaseOrderTotals.line(R.m(["cost", $cost], ["quantity", $qty]))]));
}
$totals = PurchaseOrderTotals.compute(R.cp($items), 0, 0, 5);
$lead = R.add(2, F.mt_rand(0, 3));
$po = (await PurchaseOrder.query().create(R.m(["business_id", this.bid], ["branch_id", R.prop($branch, "id")], ["number", (await PurchaseOrders.nextNumber(this.bid))], ["supplier_id", R.prop($supplier, "id")], ["supplier_name", R.prop($supplier, "name")], ["status", PurchaseOrders.SENT], ["items_subtotal", R.at($totals, "items_subtotal")], ["supplier_discount", R.at($totals, "supplier_discount")], ["shipping_cost", R.at($totals, "shipping_cost")], ["tax", R.at($totals, "tax")], ["tax_rate", R.at($totals, "tax_rate")], ["total", R.at($totals, "total")], ["payment_method", "آجل"], ["payment_terms_days", 30], ["ordered_at", R.call(F.now(), "toDateString", [])], ["expected_delivery_at", R.call(R.call(F.now(), "addDays", [$lead]), "toDateString", [])], ["notes", F.__("التسليم مع شهادة التحليل (COA) وصحيفة بيانات السلامة (SDS).")])));
L6: for (const [, v6] of R.each($items)) {
$line = v6;
(await R.call(R.call($po, "items", []), "create", [$line]));
R.setProp(this, "onOrder", R.put(R.cp(this.onOrder), [R.prop($branch, "id"), R.at($line, "product_id")], true));
}
(await PurchaseUnits.unhide(this.bid, F.array_column(R.cp($items), "purchase_unit")));
$split = (F.mt_rand(0, 7) === 0);
(await this.at(R.call(R.call(F.now(), "addDays", [$lead]), "setTime", [10, 0]), "استلام بضاعة", (async () => (await this.receive($po, $split)))));
  }

  async pay($invoice: any, $attempt: any): Promise<any> {
let $amount: any; $attempt = R.int($attempt); 
$invoice = (await R.call($invoice, "fresh", []));
$amount = F.round((await R.call($invoice, "outstanding", [])), 3);
if ((R.cmp($amount, 0) <= 0)) {
return null;
}
if ((R.cmp((R.num((await Ledger.balance(this.bid, "bank"))) - R.num($amount)), DemoChemicalsYear.BANK_FLOOR) < 0)) {
if ((R.cmp($attempt, 15) < 0)) {
(await this.at(R.call(F.now(), "addDays", [4]), "سداد مورّد مؤجّل", (async () => (await this.pay($invoice, R.add($attempt, 1))))));
}
return null;
}
(await Ledger.post(this.bid, (R.s(F.__("سداد سند مورّد: ")) + R.s(R.prop($invoice, "supplier_ref"))), R.l(R.m(["account", "payable"], ["debit", $amount], ["memo", R.prop((await R.prop($invoice, "supplier")), "name")]), R.m(["account", "bank"], ["credit", $amount])), F.now(), "سداد مورّد", null, R.prop(this.accountant, "id"), $invoice));
(await R.call($invoice, "update", [R.m(["paid", F.round(R.add(R.num(R.prop($invoice, "paid")), $amount), 3)])]));
(await R.call($invoice, "syncStatus", []));
  }

  async plan($opening: any): Promise<any> {
R.setProp(this, "bank", (await Bank.current(this.bid))); let $from: any, $i: any, $asset: any, $month: any, $m: any, $type: any, $side: any, $min: any, $max: any, $day: any, $when: any, $amount: any, $k: any, $back: any, $period: any, $count: any, $days: any; 
$from = R.call(this.from, "copy", []);
(await this.at(R.call(R.call($from, "copy", []), "setTime", [7, 0]), "رصيد افتتاحي", (async () => (await this.open($opening)))));
L7: for (const [k7, v7] of R.each(DemoChemicalsYear.ASSETS)) {
$i = k7;
$asset = v7;
(await this.at(R.call(R.call(R.call($from, "copy", []), "addDays", [(1 + (R.num($i) * 4))]), "setTime", [11, 0]), "أصل ثابت", (($i: any, $asset: any): any => (async () => (await (this.buyAsset as any)($i, ...R.vals($asset)))))($i, $asset)));
}
L8: for (($month = R.call(R.call($from, "copy", []), "startOfMonth", [])); R.t(R.call($month, "lte", [this.today])); R.call($month, "addMonth", [])) {
$m = R.call($month, "copy", []);
L9: for (const [, v9] of R.each(DemoChemicalsYear.MONTHLY)) {
$type = R.at(v9, 0); $side = R.at(v9, 1); $min = R.at(v9, 2); $max = R.at(v9, 3); $day = R.at(v9, 4);
$when = R.call(R.call(R.call($m, "copy", []), "addDays", [(R.num($day) - 1)]), "setTime", [10, 30]);
if (R.t(R.call($when, "lt", [$from]))) {
continue L9;
}
$amount = F.round(R.div(R.num(F.mt_rand((R.num($min) * 100), (R.num($max) * 100))), 100), 3);
(await this.at($when, ("مصروف " + R.s($type)), (($type: any, $side: any, $amount: any, $m: any): any => (async () => (await this.expense($type, $side, $amount, $m))))($type, $side, $amount, $m)));
}
if (R.t(R.call(R.call(R.call($m, "copy", []), "endOfMonth", []), "lt", [this.today]))) {
(await this.at(R.call(R.call(R.call($m, "copy", []), "endOfMonth", []), "setTime", [20, 0]), "إهلاك", (($m: any): any => (async () => (await this.depreciate($m))))($m)));
}
L10: for (const [k10, v10] of R.each(R.l(8, 22))) {
$k = k10;
$day = v10;
(await this.at(R.call(R.call(R.call($m, "copy", []), "addDays", [(R.num($day) - 1)]), "setTime", [15, 0]), "تسوية مخزون", (($k: any): any => (async () => (await this.adjust($k))))($k)));
}
}
L11: for (($back = F.min(6, R.int(R.at(this.size, "months")))); (R.cmp($back, 1) >= 0); (($back = R.num($back) + -1) - -1)) {
$period = R.call(R.call(R.call(this.today, "copy", []), "startOfMonth", []), "subMonths", [$back]);
if (R.t(R.call($period, "lt", [R.call(R.call($from, "copy", []), "startOfMonth", [])]))) {
continue L11;
}
(await this.at(R.call(R.call(R.call(R.call($period, "copy", []), "endOfMonth", []), "addDay", []), "setTime", [9, 0]), "رواتب", (($period: any): any => (async () => { (await R.fn(this.payroll)($period)); }))($period)));
}
L12: for (($day = R.call(R.call($from, "copy", []), "addDays", [3])); R.t(R.call($day, "lte", [this.today])); R.call($day, "addWeek", [])) {
(await this.at(R.call(R.call($day, "copy", []), "setTime", [9, 30]), "طلب توريد", (async () => (await this.reorder()))));
}
L13: for (($day = (await R.call(R.call($from, "copy", []), "next", [Carbon.THURSDAY]))); R.t(R.call($day, "lte", [this.today])); R.call($day, "addWeek", [])) {
(await this.at(R.call(R.call($day, "copy", []), "setTime", [18, 30]), "إيداع الصندوق", (async () => (await this.deposit()))));
}
$count = R.int(R.at(this.size, "orders"));
$days = F.max(1, R.int(R.call($from, "diffInDays", [this.today])));
L14: for (($i = 0); (R.cmp($i, $count) < 0); (($i = R.num($i) + 1) - 1)) {
$when = R.call(R.call(R.call($from, "copy", []), "addDays", [(1 + F.intdiv((R.num($i) * (R.num($days) - 1)), $count))]), "setTime", [(8 + (R.int($i) % R.int(11))), (R.int((R.num($i) * 17)) % R.int(60))]);
(await this.at($when, "بيع الصندوق", (($i: any): any => (async () => (await this.sell($i))))($i)));
}
  }

  async receive($po: any, $half: any): Promise<any> {
let $lines: any, $note: any, $item: any; $half = R.t($half); 
$po = (await R.call($po, "fresh", ["items"]));
$lines = R.call(R.call(R.call((await R.prop($po, "items")), "mapWithKeys", [(($item: any): any => R.m([R.prop($item, "id"), (R.t($half) ? F.max(1, F.intdiv(R.int(R.prop($item, "remaining")), 2)) : R.int(R.prop($item, "remaining")))]))]), "filter", []), "all", []);
$note = (await GoodsReceipts.record($po, $lines, R.m(["received_at", R.call(F.now(), "toDateString", [])], ["receiver", R.prop(this.keeper, "name")]), this.keeper));
(await GoodsReceipts.approve($note, this.owner));
if (R.t($half)) {
(await this.at(R.call(R.call(F.now(), "addDays", [4]), "setTime", [10, 0]), "استلام بقيّة الشحنة", (async () => (await this.receive($po, false)))));
return null;
}
L15: for (const [, v15] of R.each((await R.prop($po, "items")))) {
$item = v15;
R.unset(this.onOrder, [R.prop($po, "branch_id"), R.prop($item, "product_id")]);
}
(await this.at(R.call(R.call(F.now(), "addDays", [2]), "setTime", [12, 0]), "سند مورّد", (async () => (await this.bill($po)))));
  }

  async reorder($only: any = null): Promise<any> {
let $k: any, $branch: any, $shelf: any, $due: any, $near: any, $p: any, _t1: any, $point: any, $target: any, $have: any, $supplier: any, $lines: any; 
L16: for (const [k16, v16] of R.each(this.branches)) {
$k = k16;
$branch = v16;
if ((($only != null) && ($k !== 0))) {
continue L16;
}
$shelf = (await R.call(BranchStock.query().where("branch_id", R.prop($branch, "id")), "pluck", ["quantity", "product_id"]));
$due = R.l();
$near = R.l();
L17: for (const [, v17] of R.each(this.products)) {
$p = v17;
if ((R.at(R.at(this.onOrder, R.prop($branch, "id")), R.prop($p, "id")) != null)) {
continue L17;
}
(_t1 = this.levels($p, $k), $point = R.at(_t1, 0), $target = R.at(_t1, 1), _t1);
$have = (await this.available($k, R.prop($p, "id"), R.int((R.at($shelf, R.prop($p, "id")) ?? 0))));
$supplier = R.call(this.chem, "supplierIndex", [$p]);
if (((R.cmp($have, $point) <= 0) && (($only == null) || F.in_array(R.prop($p, "id"), $only, true)))) {
$due = R.put($due, [$supplier, R.NEXT], R.l($p, (R.num($target) - R.num($have))));
} else if ((R.cmp($have, R.int((R.num($point) * 1.6))) <= 0)) {
$near = R.put($near, [$supplier, R.NEXT], R.l($p, (R.num($target) - R.num($have))));
}
}
L18: for (const [k18, v18] of R.each($due)) {
$supplier = k18;
$lines = v18;
(await this.order($branch, R.at(this.suppliers, $supplier), F.array_merge($lines, (R.at($near, $supplier) ?? R.l()))));
}
}
  }

  async run(): Promise<any> {
let $frozen: any, $guard: any, $was: any, $n: any, _t1: any, $when: any, $label: any, $event: any, $e: any; 
$frozen = Carbon.getTestNow();
R.setProp(this, "running", true);
$guard = (await R.call(F.auth(), "guard", []));
$was = R.call($guard, "user", []);
R.call($guard, "setUser", [this.owner]);
try {
L19: for (($n = 1); !R.t(R.call(this.queue, "isEmpty", [])); (($n = R.num($n) + 1) - 1)) {
(_t1 = R.call(this.queue, "extract", []), $when = R.at(_t1, 0), $label = R.at(_t1, 1), $event = R.at(_t1, 2), _t1);
Carbon.setTestNow($when);
if (((R.int($n) % R.int(150)) === 0)) {
(await this.teachPlanner());
}
try {
(await DB.transaction((($event: any): any => ((): any => $event()))($event)));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\QueryException")) {
$e = err;
R.raise($e);
} else if (R.isA(err, "RuntimeException")) {
$e = err;
R.setProp(this, "skipped", R.put(R.cp(this.skipped), [R.NEXT], ((((R.s(R.call($when, "format", ["Y-m-d"])) + " ") + R.s($label)) + ": ") + R.s(R.call($e, "getMessage", [])))));
} else throw err
}
}
L20: for (const [, v20] of R.each(this.p$afterwards)) {
$event = v20;
(await $event());
}
} finally {
R.setProp(this, "running", false);
Carbon.setTestNow($frozen);
(R.t($was) ? R.call($guard, "setUser", [$was]) : R.call($guard, "forgetUser", []));
}
return (DemoChemicalsYear._lastSkipped = this.skipped);
  }

  async sell($i: any): Promise<any> {
let $k: any, $branch: any, $shelf: any, $lines: any, $want: any, $tries: any, $p: any, $big: any, $qty: any, $subtotal: any, $tax: any, $total: any, $method: any, $customer: any, $cashier: any, $numbers: any, $order: any, $cost: any; $i = R.int($i); 
$k = (((R.int($i) % R.int(5)) < 3) ? 0 : 1);
$branch = R.at(this.branches, $k);
$shelf = (await R.call(BranchStock.query().where("branch_id", R.prop($branch, "id")), "pluck", ["quantity", "product_id"]));
$lines = R.l();
$want = R.add(1, F.mt_rand(0, 2));
L21: for (($tries = 0); ((R.cmp(F.count(R.cp($lines)), $want) < 0) && (R.cmp($tries, 12) < 0)); (($tries = R.num($tries) + 1) - 1)) {
$p = R.at(this.products, F.mt_rand(0, (F.count(this.products) - 1)));
$big = R.call(this.chem, "isBulk", [$p]);
if ((R.t($big) && (R.cmp(F.mt_rand(0, 2), 0) > 0))) {
continue L21;
}
$qty = (R.t($big) ? F.mt_rand(1, 2) : F.mt_rand(2, 14));
if (((R.at($lines, R.prop($p, "id")) != null) || (R.cmp((await this.available($k, R.prop($p, "id"), R.int((R.at($shelf, R.prop($p, "id")) ?? 0)))), $qty) < 0))) {
continue L21;
}
$lines = R.put($lines, [R.prop($p, "id")], R.l($p, $qty));
}
if (R.same($lines, R.l())) {
R.raise(new RuntimeException(F.__("لا صنفَ على الرفّ لهذا البيع")));
}
$subtotal = F.round(F.array_sum(F.array_map((($l: any): any => (R.num(R.prop(R.at($l, 0), "price")) * R.num(R.at($l, 1)))), R.cp($lines))), 3);
$tax = F.round((R.num($subtotal) * 0.05), 3);
$total = F.round(R.add($subtotal, $tax), 3);
$method = R.at(R.l(PaymentMethods.CASH, PaymentMethods.CARD, PaymentMethods.CASH, PaymentMethods.TRANSFER, PaymentMethods.CARD), (R.int($i) % R.int(5)));
$customer = (((R.int($i) % R.int(3)) === 0) ? (await this.customerFor($i)) : null);
$cashier = (await this.cashierAt($branch));
$numbers = new OrderNumbers(this.bid);
$order = (await R.call($numbers, "createNumbered", [R.m(["business_id", this.bid], ["customer_name", (R.prop($customer, "name") ?? "عميل نقدي")], ["customer_id", R.prop($customer, "id")], ["employee_name", R.prop($cashier, "name")], ["user_id", R.prop($cashier, "id")], ["sent_by_user_id", R.prop($cashier, "id")], ["branch_id", R.prop($branch, "id")], ["branch", R.prop($branch, "name")], ["channel", SalesChannel.POS], ["bank_account_id", (F.in_array($method, Bank.METHODS, true) ? (await Bank.depositFor(this.bid, null)) : null)], ["payment_method", $method], ["payment_status", "مدفوع"], ["subtotal", $subtotal], ["discount", 0], ["tax", $tax], ["delivery_fee", 0], ["total", $total], ["ordered_at", F.now()], ["status", OrderStatus.COMPLETED]), (await R.call($numbers, "salePrefix", []))]));
L22: for (const [, v22] of R.each($lines)) {
$p = R.at(v22, 0); $qty = R.at(v22, 1);
$cost = F.round(R.num((await R.call(Product.query().whereKey(R.prop($p, "id")), "value", ["cost"]))), 3);
(await R.call(R.call($order, "items", []), "create", [R.m(["product_id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["price", R.num(R.prop($p, "price"))], R.spread(Boutiques.itemColumns(null, $cost)), ["quantity", $qty], ["total", F.round((R.num(R.prop($p, "price")) * R.num($qty)), 3)])]));
}
(await StockLedger.move(this.bid, R.prop($branch, "id"), F.array_map((($l: any): any => (-R.num(R.at($l, 1)))), R.cp($lines)), "بيع", R.prop($cashier, "name")));
(await Transaction.query().create(R.m(["business_id", this.bid], ["order_id", R.prop($order, "id")], ["reference", R.prop($order, "number")], ["description", ("مبيعات نقطة البيع — " + R.s(R.prop($order, "customer_name")))], ["kind", Transaction.SALE], ["method", $method], ["bank_account_id", R.prop($order, "bank_account_id")], ["type", "دخل"], ["amount", $total], ["tax_amount", $tax], ["employee_name", R.prop($cashier, "name")], ["occurred_at", F.now()])));
(await Books.recordSale((await R.call($order, "fresh", []))));
  }

  async teachPlanner(): Promise<any> {

if ((DB.getDriverName() === "pgsql")) {
(await DB.statement("ANALYZE journal_entries, journal_lines, goods_receipt_notes, supplier_invoices, branch_stocks, products"));
}
  }
}
R.register(DemoChemicalsYear)
