// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { SupplierBillNature } from './SupplierBillNature.js'
import { SupplierBillOverlap } from './SupplierBillOverlap.js'
import { Permissions } from './Permissions.js'
import { Activity } from './Activity.js'
import { Vat } from './Vat.js'
import { GoodsReceipts } from './GoodsReceipts.js'
import { Books } from './Books.js'
import { SupplierBillMode } from './SupplierBillMode.js'
import { SupplierSettlements } from './SupplierSettlements.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { R, F, RuntimeException, Carbon, DB } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class SupplierInvoices {
  static fqcn = "App\\Support\\SupplierInvoices"
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "معتمد") }
  static get REJECTED(): any { return R.once(this, 'REJECTED', () => "مرفوض") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }
  static get TOLERANCE(): any { return R.once(this, 'TOLERANCE', () => 0.0005) }
  static get BLOCKED(): any { return R.once(this, 'BLOCKED', () => "ممنوع") }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "بانتظار الاعتماد") }
  static get MATCHED(): any { return R.once(this, 'MATCHED', () => "مطابق") }
  static get WARNING(): any { return R.once(this, 'WARNING', () => "تنبيه") }

  static async approve($invoice: any, $by: any = null, $overrideReason: any = null, $ack: any = null): Promise<any> {
if ($overrideReason != null) $overrideReason = R.s($overrideReason); 
return (await DB.transaction((async () => { let $locked: any, $total: any, $nature: any, $match: any, $reason: any, $tax: any, $registered: any, $cost: any, $waiting: any, $clear: any, $lines: any, $mode: any; (await R.call(R.call(Business.query().whereKey(R.prop($invoice, "business_id")), "lockForUpdate", []), "firstOrFail", []));
$locked = (await R.call(R.call(SupplierInvoice.query().where("business_id", R.prop($invoice, "business_id")), "lockForUpdate", []), "findOrFail", [R.prop($invoice, "id")]));
if (R.same(R.prop($locked, "approval_status"), SupplierInvoices.APPROVED)) {
R.raise(new RuntimeException(F.__("هذا السند معتمدٌ مسبقًا")));
}
if (F.in_array(R.prop($locked, "approval_status"), R.l(SupplierInvoices.REJECTED, SupplierInvoices.CANCELLED), true)) {
R.raise(new RuntimeException(F.__("هذا السند مرفوضٌ أو ملغًى — لا يُعتمد")));
}
$total = F.round((R.num(R.prop($locked, "subtotal")) + R.num(R.prop($locked, "tax"))), 3);
if ((R.cmp(F.abs((R.num($total) - R.num(R.prop($locked, "total")))), SupplierInvoices.TOLERANCE) > 0)) {
R.raise(new RuntimeException(F.__("إجمالي السند لا يساوي مجموعه — لا يُعتمد")));
}
if ((R.cmp($total, 0) <= 0)) {
R.raise(new RuntimeException(F.__("السند بلا مبلغ لا يُعتمد")));
}
$nature = R.prop($locked, "purchase_nature");
(await SupplierBillNature.assertValid(R.int(R.prop($locked, "business_id")), R.m(["purchase_nature", $nature], ["expense_type", R.prop($locked, "expense_type")], ["purchase_order_id", R.prop($locked, "purchase_order_id")], ["product_id", R.prop($locked, "product_id")], ["branch_id", R.prop($locked, "branch_id")])));
(await SupplierBillOverlap.clearBill($locked, $by, $ack));
$match = (await SupplierInvoices.match($locked));
if (R.same(R.at($match, "status"), SupplierInvoices.BLOCKED)) {
$reason = F.trim(R.s($overrideReason));
if (($reason === "")) {
R.raise(new RuntimeException(F.__("السند لا يطابق أمره: :why — اكتب سبب التجاوز إن أردت اعتماده.", R.m(["why", F.implode("، ", R.at($match, "notes"))]))));
}
if (!R.t((await R.call($by, "may", [Permissions.INVOICE_OVERRIDE], true)))) {
R.raise(new RuntimeException(F.__("تجاوزُ عدم المطابقة ليس من صلاحياتك — اطلبه ممّن يملكه.")));
}
(await R.call($locked, "update", [R.m(["override_by", R.prop($by, "id")], ["override_at", F.now()], ["override_reason", $reason])]));
(await Activity.log("updated", ((("تجاوز عدم مطابقة السند " + R.s(R.prop($locked, "supplier_ref"))) + " — ") + R.s($reason)), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "supplier_invoice"])));
}
$tax = F.round(R.num(R.prop($locked, "tax")), 3);
$registered = (await Vat.enabled(R.prop($locked, "business_id")));
$cost = (R.t($registered) ? F.round((R.num($total) - R.num($tax)), 3) : $total);
$waiting = (R.t(R.prop($locked, "purchase_order_id")) ? F.max(0, (await GoodsReceipts.holdingBalance(R.int(R.prop($locked, "business_id")), R.int(R.prop($locked, "purchase_order_id"))))) : 0);
$clear = F.round(F.min($cost, $waiting), 3);
$lines = R.l();
if ((R.same($nature, SupplierBillNature.OPERATING) || R.same($nature, SupplierBillNature.DIRECT_NONSTOCK))) {
$lines = R.put($lines, [R.NEXT], R.m(["account", (R.same($nature, SupplierBillNature.OPERATING) ? (await Books.expenseAccount(R.prop($locked, "expense_type"), R.int(R.prop($locked, "business_id")))) : "direct_purchases")], ["debit", $cost], ["memo", R.prop((await R.prop($locked, "supplier")), "name")]));
} else {
if ((R.cmp($clear, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "goods_received_not_invoiced"], ["debit", $clear], ["memo", R.prop((await R.prop($locked, "supplier")), "name")]));
}
if ((F.round((R.num($cost) - R.num($clear)), 3) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "inventory"], ["debit", F.round((R.num($cost) - R.num($clear)), 3)], ["memo", R.prop((await R.prop($locked, "supplier")), "name")]));
}
}
if ((R.t($registered) && (R.cmp($tax, 0) > 0))) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "tax_input"], ["debit", $tax]));
}
$lines = R.put($lines, [R.NEXT], R.m(["account", "payable"], ["credit", $total]));
(await Ledger.post(R.prop($locked, "business_id"), (R.s(F.__("سند مورّد: ")) + R.s(R.prop($locked, "supplier_ref"))), R.cp($lines), Carbon.parse(R.prop($locked, "issued_at")), "سند مورّد", (R.t(R.prop($locked, "branch_id")) ? R.int(R.prop($locked, "branch_id")) : null), R.prop($by, "id"), $locked));
$mode = (await SupplierBillMode.chosen(R.int(R.prop($locked, "business_id"))));
(await R.call($locked, "update", [R.m(["settlement_mode", $mode], ["settlement_id", (R.same($mode, SupplierBillMode.MONTHLY) ? R.prop((await SupplierSettlements.openFor($locked)), "id") : null)], ["approval_status", SupplierInvoices.APPROVED], ["approved_at", F.now()], ["approved_by", R.prop($by, "id")], ["match_status", R.at($match, "status")], ["match_notes", F.implode("\n", R.at($match, "notes"))])]));
(await R.call($locked, "syncStatus", []));
(await Activity.log("updated", ((("اعتمد سند المورّد " + R.s(R.prop($locked, "supplier_ref"))) + " بقيمة ") + R.s($total)), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "supplier_invoice"])));
return (await R.call($locked, "fresh", [])); })));
  }

  static async create($businessId: any, $data: any, $by: any = null): Promise<any> {
let $subtotal: any, $tax: any, $total: any; $businessId = R.int($businessId); 
$subtotal = F.round(R.num((R.at($data, "subtotal") ?? 0)), 3);
$tax = F.round(R.num((R.at($data, "tax") ?? 0)), 3);
$total = F.round(R.add($subtotal, $tax), 3);
if ((R.cmp($total, 0) <= 0)) {
R.raise(new RuntimeException(F.__("السند بلا مبلغ لا يُسجَّل")));
}
return (await DB.transaction((async () => { let $invoice: any, $match: any; $invoice = (await SupplierInvoice.query().create(R.m(["business_id", $businessId], ["supplier_id", R.at($data, "supplier_id")], ["purchase_order_id", (R.at($data, "purchase_order_id") ?? null)], ["supplier_ref", R.at($data, "supplier_ref")], ["issued_at", R.at($data, "issued_at")], ["due_at", (R.at($data, "due_at") ?? null)], ["subtotal", $subtotal], ["tax", $tax], ["total", $total], ["notes", (R.at($data, "notes") ?? null)], ["attachment", (R.at($data, "attachment") ?? null)], ["attachment_name", (R.at($data, "attachment_name") ?? null)], ["purchase_nature", (R.at($data, "purchase_nature") ?? null)], ["branch_id", (R.at($data, "branch_id") ?? null)], ["expense_type", (R.same((R.at($data, "purchase_nature") ?? null), SupplierBillNature.OPERATING) ? (R.at($data, "expense_type") ?? null) : null)], ["product_id", (R.at($data, "product_id") ?? null)], ["approval_status", SupplierInvoices.PENDING], ["submitted_by", R.prop($by, "id")])));
$match = (await SupplierInvoices.match($invoice));
(await R.call($invoice, "update", [R.m(["match_status", R.at($match, "status")], ["match_notes", F.implode("\n", R.at($match, "notes"))])]));
(await Activity.log("created", (((("سجّل سند مورّد " + R.s(R.prop($invoice, "supplier_ref"))) + " بقيمة ") + R.s($total)) + " — بانتظار الاعتماد"), R.m(["subject_id", R.prop($invoice, "id")], ["subject_type", "supplier_invoice"])));
return (await R.call($invoice, "fresh", [])); })));
  }

  static async match($invoice: any): Promise<any> {
let $notes: any, $blocked: any, $po: any, $poTotal: any, $invTotal: any, $diff: any, $ordered: any, $received: any; 
$notes = R.l();
$blocked = false;
$po = (R.t(R.prop($invoice, "purchase_order_id")) ? (await R.call(PurchaseOrder.query().where("business_id", R.prop($invoice, "business_id")), "find", [R.prop($invoice, "purchase_order_id")])) : null);
if ((!R.t($po) && R.same(R.prop($invoice, "purchase_nature"), SupplierBillNature.STOCK))) {
return R.m(["status", SupplierInvoices.BLOCKED], ["notes", R.l(F.__("مشتريات مخزونية لم يُعتمد لها استلام بعد"))]);
}
if (!R.t($po)) {
return R.m(["status", SupplierInvoices.MATCHED], ["notes", R.l()]);
}
if (!R.same(R.int(R.prop($po, "supplier_id")), R.int(R.prop($invoice, "supplier_id")))) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("السند لمورّدٍ غير مورّد أمر الشراء")));
$blocked = true;
}
$poTotal = F.round(R.num(R.prop($po, "total")), 3);
$invTotal = F.round(R.num(R.prop($invoice, "total")), 3);
$diff = F.round((R.num($invTotal) - R.num($poTotal)), 3);
if ((R.cmp($diff, SupplierInvoices.TOLERANCE) > 0)) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("فاتورة المورد أعلى من أمر الشراء بـ :v", R.m(["v", F.number_format($diff, 3)]))));
$blocked = true;
} else if ((R.cmp($diff, (-R.num(SupplierInvoices.TOLERANCE))) < 0)) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("فاتورة المورد أقلّ من أمر الشراء بـ :v", R.m(["v", F.number_format(F.abs($diff), 3)]))));
}
$ordered = R.num((await R.call(R.call($po, "items", []), "sum", ["quantity"])));
$received = R.num((await R.call(R.call($po, "items", []), "sum", ["received_quantity"])));
if (((R.cmp($ordered, 0) > 0) && (R.cmp(R.add($received, SupplierInvoices.TOLERANCE), $ordered) < 0))) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("تم استلام :got من :want وحدة فقط", R.m(["got", F.rtrim(F.rtrim(F.number_format($received, 3), "0"), ".")], ["want", F.rtrim(F.rtrim(F.number_format($ordered, 3), "0"), ".")]))));
if ((R.cmp($diff, (-R.num(SupplierInvoices.TOLERANCE))) >= 0)) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("والسند بقيمة أمر الشراء كاملًا")));
$blocked = true;
}
}
if (((R.cmp($ordered, 0) > 0) && (R.cmp($received, 0) <= 0))) {
$notes = R.put($notes, [R.NEXT], R.cp(F.__("لم يُعتمد أيُّ استلامٍ على هذا الأمر بعد")));
$blocked = true;
}
return R.m(["status", (R.t($blocked) ? SupplierInvoices.BLOCKED : (R.same($notes, R.l()) ? SupplierInvoices.MATCHED : SupplierInvoices.WARNING))], ["notes", R.cp($notes)]);
  }
}
R.register(SupplierInvoices)
