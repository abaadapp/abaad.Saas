// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { SupplierBillMode } from './SupplierBillMode.js'
import { Expense } from './Expense.js'
import { SupplierBillNature } from './SupplierBillNature.js'
import { SupplierSettlement } from './SupplierSettlement.js'
import { SupplierSettlements } from './SupplierSettlements.js'
import { Books } from './Books.js'
import { Activity } from './Activity.js'
import { Permissions } from './Permissions.js'
import { OverlapRefused } from './OverlapRefused.js'
import { R, F, Carbon } from '../../runtime/index.js'

export class SupplierBillOverlap {
  static fqcn = "App\\Support\\SupplierBillOverlap"
  static get EXACT(): any { return R.once(this, 'EXACT', () => R.l("single", "sum", "settlement", "unsorted")) }
  static get LIMIT(): any { return R.once(this, 'LIMIT', () => 20) }
  static get PURCHASE_WORDS(): any { return R.once(this, 'PURCHASE_WORDS', () => "/مشتريات|مشترى|بضاع|مور[ّ]?د|purchase|supplier/iu") }
  static get GRACE_DAYS(): any { return R.once(this, 'GRACE_DAYS', () => 7) }

  static acknowledgement($ids: any, $reason: any, $by: any, $ack: any): any {
$reason = R.s($reason); 
return R.m(["invoices", $ids], ["reason", $reason], ["by", R.prop($by, "id")], ["at", R.call(F.now(), "toIso8601String", [])], ["note", R.prop($ack, "reason")]);
  }

  static baisa($v: any): any {

return R.int(F.round((R.num($v) * 1000)));
  }

  static async bills($businessId: any, $start: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(SupplierInvoice.query().where("business_id", $businessId), "where", ["approval_status", SupplierInvoices.APPROVED]), "whereNotNull", ["approved_at"]), "where", ["issued_at", ">=", R.call($start, "toDateString", [])]), "where", ["issued_at", "<", R.call(R.call(R.call($start, "copy", []), "addMonth", []), "toDateString", [])]), "with", ["supplier:id,name"]), "orderBy", ["issued_at"]), "orderBy", ["id"]), "get", []));
  }

  static async blocks($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return !R.same((await SupplierBillMode.of($businessId)), SupplierBillMode.LEGACY);
  }

  static async clearBill($bill: any, $by: any, $ack: any = null): Promise<any> {
let $hit: any, $expense: any, $new: any; 
L1: while ((($hit = (await SupplierBillOverlap.coveredBy($bill))) != null)) {
$expense = R.at($hit, "expense");
(await SupplierBillOverlap.settle(R.at($hit, "strict"), F.__("المصروف :r بمبلغ :a سُجّل من قبل ويطابق سندات هذا الشهر — المتابعة تخصم الثمن وتحتسبه مرتين.", R.m(["r", (R.prop($expense, "reference") ?? ("#" + R.s(R.prop($expense, "id"))))], ["a", F.number_format(R.num(R.prop($expense, "amount")), 3)])), $by, $ack));
$new = R.cp(SupplierBillOverlap.acknowledgement(R.at($hit, "ids"), R.at($hit, "reason"), $by, $ack));
if (F.in_array((R.at(R.prop($expense, "overlap_ack"), "reason") ?? null), SupplierBillOverlap.EXACT, true)) {
$new = R.put($new, ["invoices"], R.cp(F.array_values(F.array_unique(R.m(R.spread(R.at(R.prop($expense, "overlap_ack"), "invoices")), R.spread(R.at($new, "invoices")))))));
}
(await R.call($expense, "update", [R.m(["overlap_ack", R.cp($new)])]));
(await SupplierBillOverlap.log(((("سند المورّد " + R.s(R.prop($bill, "supplier_ref"))) + " مع المصروف ") + R.s(R.prop($expense, "reference"))), R.cp($new), $expense));
}
  }

  static async clearExpense($businessId: any, $type: any, $amount: any, $spentAt: any, $by: any, $ack: any = null): Promise<any> {
let $hit: any; $businessId = R.int($businessId); $type = R.s($type); $amount = R.num($amount); 
$hit = (await SupplierBillOverlap.suspects($businessId, $type, $amount, $spentAt));
if (($hit == null)) {
return null;
}
(await SupplierBillOverlap.settle(R.at($hit, "strict"), SupplierBillOverlap.expenseMessage($hit), $by, $ack));
return SupplierBillOverlap.acknowledgement(R.at($hit, "ids"), R.at($hit, "reason"), $by, $ack);
  }

  static async coveredBy($bill: any): Promise<any> {
let $businessId: any, $start: any, $next: any, $until: any, $expenses: any, $bills: any, $expense: any, $type: any, $purchases: any, $hit: any, $on: any; 
$businessId = R.int(R.prop($bill, "business_id"));
$start = R.call(Carbon.parse(R.prop($bill, "issued_at")), "startOfMonth", []);
$next = R.call(R.call($start, "copy", []), "addMonth", []);
$until = R.call(R.call($next, "copy", []), "addMonth", []);
$expenses = R.call((await R.call(R.call(R.call(R.call(Expense.query().where("business_id", $businessId), "notPayroll", []), "where", [(($q: any): any => R.call(R.call($q, "where", [(($w: any): any => R.call(R.call($w, "where", ["spent_at", ">=", R.call($start, "toDateString", [])]), "where", ["spent_at", "<", R.call($until, "toDateString", [])]))]), "orWhere", [(($w: any): any => R.call(R.call(R.call($w, "where", ["spent_at", ">=", R.call($until, "toDateString", [])]), "where", ["created_at", ">=", $start]), "where", ["created_at", "<", $until]))]))]), "orderBy", ["id"]), "get", [])), "reject", [(($e: any): any => (F.in_array((R.at(R.prop($e, "overlap_ack"), "reason") ?? null), SupplierBillOverlap.EXACT, true) && F.in_array(R.int(R.prop($bill, "id")), (R.at(R.prop($e, "overlap_ack"), "invoices") ?? R.l()), true)))]);
if (R.t(R.call($expenses, "isEmpty", []))) {
return null;
}
$bills = (await SupplierBillOverlap.bills($businessId, $start));
if (!R.t(R.call($bills, "contains", ["id", R.prop($bill, "id")]))) {
R.call($bills, "push", [$bill]);
}
L2: for (const [, v2] of R.each($expenses)) {
$expense = v2;
$type = R.s(R.prop($expense, "type"));
$purchases = (await SupplierBillOverlap.isPurchases($type, $businessId));
$hit = (await SupplierBillOverlap.exact($businessId, SupplierBillOverlap.baisa(R.prop($expense, "amount")), $type, $purchases, $start, $bills));
if ((($hit == null) || !R.t(R.call(R.at($hit, 1), "contains", ["id", R.prop($bill, "id")])))) {
continue L2;
}
$on = Carbon.parse(R.prop($expense, "spent_at"));
if (R.t(R.call($on, "gte", [$until]))) {
$on = Carbon.parse(R.prop($expense, "created_at"));
}
if ((R.t(R.call($on, "gte", [$next])) && !R.t(SupplierBillOverlap.reaches(R.at($hit, 0), $purchases, $on)))) {
continue L2;
}
return R.m(["expense", $expense], ["reason", R.at($hit, 0)], ["strict", ((R.t($purchases) || (R.at($hit, 0) === "single")) && R.t((await SupplierBillOverlap.blocks($businessId))))], ["ids", R.call(R.call(R.call(R.at($hit, 1), "map", [(($i: any): any => R.int(R.prop($i, "id")))]), "values", []), "all", [])]);
}
return null;
  }

  static async exact($businessId: any, $a: any, $type: any, $purchases: any, $start: any, $bills: any): Promise<any> {
let $single: any, $groups: any, $g: any, $s: any, $row: any, $in: any, $same: any; $businessId = R.int($businessId); $a = R.int($a); $type = R.s($type); $purchases = R.t($purchases); 
$single = (await R.call($bills, "filter", [(async ($i: any) => ((await F.in_array($a, R.l(SupplierBillOverlap.baisa(R.prop($i, "total")), SupplierBillOverlap.baisa(R.prop($i, "subtotal"))), true)) && (R.t($purchases) || (R.same(R.prop($i, "purchase_nature"), SupplierBillNature.OPERATING) && R.same(F.trim(R.s(R.prop($i, "expense_type"))), F.trim($type))))))]));
if (R.t(R.call($single, "isNotEmpty", []))) {
return R.l("single", $single);
}
$groups = R.call(R.call(F.collect(R.l($bills)), "merge", [R.call(R.call($bills, "groupBy", ["supplier_id"]), "values", [])]), "merge", [R.call(R.call($bills, "groupBy", [(($i: any): any => R.s(R.prop($i, "purchase_nature")))]), "values", [])]);
L3: for (const [, v3] of R.each($groups)) {
$g = v3;
if (((R.cmp((await R.call($g, "count", [])), 2) >= 0) && (await F.in_array($a, R.l((await SupplierBillOverlap.total($g)), (await SupplierBillOverlap.total($g, "subtotal"))), true)))) {
return R.l("sum", $g);
}
}
L4: for (const [, v4] of R.each((await R.call(R.call(R.call(SupplierSettlement.query().where("business_id", $businessId), "where", ["month", R.call($start, "format", ["Y-m"])]), "orderBy", ["id"]), "get", [])))) {
$s = v4;
$row = (await SupplierSettlements.row($s));
$in = R.call($bills, "where", ["settlement_id", R.prop($s, "id")]);
if ((R.t(R.call($in, "isNotEmpty", [])) && (await F.in_array($a, R.l(SupplierBillOverlap.baisa(R.at($row, "total")), SupplierBillOverlap.baisa(R.at($row, "paid")), SupplierBillOverlap.baisa(R.at($row, "due"))), true)))) {
return R.l("settlement", $in);
}
}
if ((!R.t($purchases) && ((await Books.expenseAccount($type, $businessId)) === "other_expenses"))) {
$same = (await R.call($bills, "filter", [(async ($i: any) => (await F.in_array($a, R.l(SupplierBillOverlap.baisa(R.prop($i, "total")), SupplierBillOverlap.baisa(R.prop($i, "subtotal"))), true)))]));
if (R.t(R.call($same, "isNotEmpty", []))) {
return R.l("unsorted", $same);
}
}
return null;
  }

  static expenseMessage($hit: any): any {

return (R.t(R.at($hit, "strict")) ? F.__("هذا المبلغ يطابق سندات موردين سُجّلت — تسجيله يخصم الثمن ويحتسبه مرتين.") : F.__("يبدو أن هذا المصروف يغطي سندات موردين سُجّلت وظهرت في المصروفات الشهرية — تسجيله قد يحتسب الثمن مرتين."));
  }

  static async isPurchases($type: any, $businessId: any): Promise<any> {
let $account: any; $type = R.s($type); $businessId = R.int($businessId); 
$account = (await Books.expenseAccount($type, $businessId));
return (($account === "direct_purchases") || (($account === "other_expenses") && (F.preg_match(SupplierBillOverlap.PURCHASE_WORDS, $type) === 1)));
  }

  static async log($what: any, $ack: any, $expense: any): Promise<any> {
$what = R.s($what); 
(await Activity.log("created", (((("سجّل " + R.s($what)) + " رغم تنبيه أنه قد يغطي سندات موردين (معرّفات: ") + F.implode("، ", F.array_slice(R.at($ack, "invoices"), 0, SupplierBillOverlap.LIMIT))) + ")"), R.m(["subject_id", R.prop($expense, "id")], ["subject_type", "expense"])));
  }

  static reaches($reason: any, $purchases: any, $spentAt: any): any {
$reason = R.s($reason); $purchases = R.t($purchases); 
return (F.in_array($reason, R.l("single", "unsorted"), true) ? (R.cmp(R.prop($spentAt, "day"), SupplierBillOverlap.GRACE_DAYS) <= 0) : $purchases);
  }

  static async settle($strict: any, $message: any, $by: any, $ack: any): Promise<any> {
$strict = R.t($strict); $message = R.s($message); 
if ((R.t($strict) && !R.t((await R.call($by, "may", [Permissions.INVOICE_OVERRIDE], true))))) {
R.raise(new OverlapRefused(((R.s($message) + " ") + R.s(F.__("إن كانا عمليتين مختلفتين فاطلب تسجيله ممن يملك صلاحية تجاوز عدم المطابقة.")))));
}
if (!R.t(R.prop($ack, "given"))) {
R.raise(new OverlapRefused($message));
}
if ((R.t($strict) && (R.prop($ack, "reason") == null))) {
R.raise(new OverlapRefused(((R.s($message) + " ") + R.s(F.__("اكتب سبب المتابعة — يُحفظ في السجل.")))));
}
  }

  static async suspects($businessId: any, $type: any, $amount: any, $spentAt: any): Promise<any> {
let $a: any, $purchases: any, $month: any, $before: any, $bills: any, $hit: any, $previous: any, _t1: any, $reason: any; $businessId = R.int($businessId); $type = R.s($type); $amount = R.num($amount); 
$a = SupplierBillOverlap.baisa($amount);
if ((R.cmp($a, 0) <= 0)) {
return null;
}
$purchases = (await SupplierBillOverlap.isPurchases($type, $businessId));
$month = R.call(R.call($spentAt, "copy", []), "startOfMonth", []);
$before = R.call(R.call($month, "copy", []), "subMonth", []);
$bills = (await SupplierBillOverlap.bills($businessId, $month));
$hit = (await SupplierBillOverlap.exact($businessId, $a, $type, $purchases, $month, $bills));
if (($hit == null)) {
$previous = (await SupplierBillOverlap.exact($businessId, $a, $type, $purchases, $before, (await SupplierBillOverlap.bills($businessId, $before))));
$hit = ((($previous != null) && R.t(SupplierBillOverlap.reaches(R.at($previous, 0), $purchases, $spentAt))) ? $previous : null);
}
if ((((($hit == null) && R.t($purchases)) && R.t(R.call($bills, "isNotEmpty", []))) && (R.cmp($a, (await SupplierBillOverlap.total($bills))) <= 0))) {
$hit = R.l("purchases_type", $bills);
}
if (($hit == null)) {
return null;
}
(_t1 = $hit, $reason = R.at(_t1, 0), $bills = R.at(_t1, 1), _t1);
return R.m(["reason", $reason], ["strict", (((R.t($purchases) || ($reason === "single")) && F.in_array($reason, SupplierBillOverlap.EXACT, true)) && R.t((await SupplierBillOverlap.blocks($businessId))))], ["ids", R.call(R.call(R.call($bills, "map", [(($i: any): any => R.int(R.prop($i, "id")))]), "values", []), "all", [])], ["invoices", R.call(R.call((await R.call(R.call($bills, "take", [SupplierBillOverlap.LIMIT]), "map", [(async ($i: any) => R.m(["id", R.int(R.prop($i, "id"))], ["reference", R.s(R.prop($i, "supplier_ref"))], ["supplier", R.prop((await R.prop($i, "supplier")), "name")], ["issued_at", R.call(R.prop($i, "issued_at"), "format", ["Y-m-d"], true)], ["nature", R.prop($i, "purchase_nature")], ["total", R.num(R.prop($i, "total"))], ["remaining", (await R.call($i, "outstanding", []))], ["url", F.route("admin.purchases.invoices.show", R.prop($i, "id"))]))])), "values", []), "all", [])]);
  }

  static async total($bills: any, $of: any = "total"): Promise<any> {
$of = R.s($of); 
return (await R.call($bills, "sum", [(async ($i: any) => SupplierBillOverlap.baisa((await R.propd($i, $of))))]));
  }
}
R.register(SupplierBillOverlap)
