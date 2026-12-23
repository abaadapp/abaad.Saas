// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ItemAddons } from './ItemAddons.js'
import { Business } from './Business.js'
import { Snapshot } from './Snapshot.js'
import { Money } from './Money.js'
import { Customer } from './Customer.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { FlowerOrder } from './FlowerOrder.js'
import { GiftOrders } from './GiftOrders.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { CustomArrangement } from './CustomArrangement.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { R, F } from '../../runtime/index.js'

export class DocumentPaper {
  static fqcn = "App\\Support\\DocumentPaper"

  static async addons($item: any, $cur: any): Promise<any> {
let $x: any; 
$x = (await ItemAddons.of($item));
return R.m(["mode", R.at($x, "mode")], ["rows", F.array_map((($r: any): any => R.m(["name", R.at($r, "name")], ["qty", DocumentPaper.qty(R.at($r, "qty"))], ["unit", DocumentPaper.money(R.at($r, "unit"), $cur)], ["total", DocumentPaper.money(R.at($r, "total"), $cur)])), R.at($x, "rows"))], ["names", R.at($x, "names")], ["total", DocumentPaper.money(R.at($x, "total"), $cur)]);
  }

  static async business($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await Business.query().find($businessId));
  }

  static async currency($businessId: any, $document: any = null): Promise<any> {
let $snap: any; 
$snap = Snapshot.currency((await Snapshot.of($document, R.int($businessId))));
return (!R.same($snap, R.l()) ? $snap : (await Money.of(R.int($businessId))));
  }

  static async customerPhone($order: any): Promise<any> {
let _t1: any; 
if (!R.t(R.prop($order, "customer_id"))) {
return null;
}
return (R.t(_t1 = R.prop(F.optional((await Customer.query().find(R.prop($order, "customer_id")))), "phone")) ? _t1 : null);
  }

  static async forSale($order: any, $extra: any = R.l()): Promise<any> {
let $notesOn: any, $cur: any, $pay: any, $vatBase: any, $vatRate: any, $totals: any, $loyalty: any, _t1: any, _t2: any, _t3: any, _t4: any, _t5: any, _t6: any, _t7: any, _t8: any; 
$notesOn = (await NotesAndEdits.on(R.int(R.prop($order, "business_id"))));
$cur = (await DocumentPaper.currency(R.prop($order, "business_id"), $order));
$pay = (await DocumentPaper.payment($order));
$vatBase = (R.num(R.prop($order, "subtotal")) - R.num(R.prop($order, "discount")));
$vatRate = ((R.cmp($vatBase, 0) > 0) ? F.round((R.div(R.num(R.prop($order, "tax")), R.num($vatBase)) * 100), 2) : 0);
$totals = R.l(R.m(["label", "المجموع الفرعي"], ["value", DocumentPaper.money(R.prop($order, "subtotal"), $cur)]));
$loyalty = R.call($order, "loyaltyDiscount", []);
if ((F.round((R.num(R.prop($order, "discount")) - R.num($loyalty)), 3) > 0)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "الخصم"], ["value", ("− " + R.s(DocumentPaper.money((R.num(R.prop($order, "discount")) - R.num($loyalty)), $cur)))]));
}
if ((R.cmp($loyalty, 0) > 0)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "خصم نقاط الولاء"], ["value", ("− " + R.s(DocumentPaper.money($loyalty, $cur)))], ["hint", ((R.s(R.int(R.prop($order, "redeemed_points"))) + " ") + R.s(F.__("نقطة")))]));
}
if ((R.num(R.prop($order, "tax")) > 0)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "ضريبة القيمة المضافة"], ["hint", ((R.cmp($vatRate, 0) > 0) ? (("(" + F.rtrim(F.rtrim(F.number_format($vatRate, 2, ".", ""), "0"), ".")) + "%)") : null)], ["value", DocumentPaper.money(R.prop($order, "tax"), $cur)]));
}
if ((R.num(R.prop($order, "delivery_fee")) > 0)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "رسوم التوصيل"], ["value", DocumentPaper.money(R.prop($order, "delivery_fee"), $cur)]));
}
$totals = R.put($totals, [R.NEXT], R.m(["label", "الإجمالي"], ["value", DocumentPaper.money(R.prop($order, "total"), $cur)], ["grand", true]));
if (R.t(R.at($pay, "partial"))) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "المسدَّد"], ["value", DocumentPaper.money(R.at($pay, "paid"), $cur)]));
$totals = R.put($totals, [R.NEXT], R.m(["label", "الباقي"], ["value", DocumentPaper.money(R.at($pay, "outstanding"), $cur)], ["due", true]));
}
return R.m(["title", (R.at($extra, "title") ?? F.__("فاتورة"))], ["number", R.prop($order, "number")], ["status", (F.in_array(R.s(R.prop($order, "status")), R.l("مكتمل", ""), true) ? "" : R.s(R.prop($order, "status")))], ["date", R.call(F.optional(R.prop($order, "ordered_at")), "format", ["Y-m-d H:i"])], ["branch", (await R.prop($order, "branch"))], ["employee", R.prop($order, "employee_name")], ["meta", F.array_values(F.array_filter(R.l(R.m(["label", "وسيلة الدفع"], ["value", F.__(R.s((R.t(_t1 = R.prop($order, "payment_method")) ? _t1 : "نقدي")))]), R.m(["label", "شروط الدفع"], ["value", R.at($pay, "terms")]), R.m(["label", "تاريخ الاستحقاق"], ["value", R.at($pay, "due_at")]), R.m(["label", "نوع التسليم"], ["value", (_t2 = R.s(R.prop($order, "fulfillment_type")), (R.same(_t2, FlowerOrder.DELIVERY)) ? F.__("توصيل") : (R.same(_t2, FlowerOrder.PICKUP)) ? F.__("استلام من المحل") : "")]), R.m(["label", "موعد التسليم"], ["value", (R.t(_t3 = R.call(F.optional(R.prop($order, "scheduled_for")), "format", ["Y-m-d H:i"])) ? _t3 : "")]), R.m(["label", "المناسبة"], ["value", R.s((GiftOrders.occasionLabel($order) ?? ""))])), (($r: any): any => F.filled(R.at($r, "value")))))], ["parties", F.array_values(F.array_filter(R.l(R.m(["cap", "العميل"], ["lines", F.array_values(F.array_filter(R.l((R.t(_t4 = R.prop($order, "customer_name")) ? _t4 : F.__("عميل نقدي")), (await DocumentPaper.customerPhone($order)), (F.filled((R.at($extra, "customerTax") ?? null)) ? ((R.s(F.__("الرقم الضريبي")) + ": ") + R.s(R.at($extra, "customerTax"))) : null))))]), R.m(["cap", "المستلِم"], ["lines", F.array_values(F.array_filter(R.l((R.t(_t5 = R.prop($order, "recipient_name")) ? _t5 : null), (R.t(_t6 = R.prop($order, "delivery_address")) ? _t6 : null))))])), (($p: any): any => (F.count(F.array_filter(R.at($p, "lines"))) > 0))))], ["items", R.call((await R.call((await DocumentPaper.items($order)), "map", [(async ($i: any) => { let _t1c1: any; return R.m(["name", R.prop($i, "name")], ["note", (await GiftCardProduct.paperNote($i, $order))], ["note_cap", (R.t($notesOn) ? "ملاحظة المنتج" : null)], ["custom", (R.t(R.call($i, "isCustom", [])) ? CustomArrangement.paperLines(R.prop($i, "custom_details")) : R.l())], ["qty", DocumentPaper.qty(R.prop($i, "quantity"))], ["unit", DocumentPaper.money(R.prop($i, "price"), $cur)], ["total", DocumentPaper.money((R.t(_t1c1 = R.prop($i, "total")) ? _t1c1 : (R.num(R.prop($i, "price")) * R.num(R.prop($i, "quantity")))), $cur)], ["addons", (await DocumentPaper.addons($i, $cur))]) })])), "all", [])], ["totals", R.cp($totals)], ["notes", R.s((R.t(_t7 = (await R.prop($order, "notes"))) ? _t7 : ""))], ["order_notes", (R.t($notesOn) ? R.s((R.t(_t8 = (await R.prop($order, "notes"))) ? _t8 : "")) : "")]);
  }

  static async items($order: any): Promise<any> {
let $items: any; 
$items = (await R.prop($order, "items"));
if ((R.t(R.prop($order, "exists")) && R.isA($items, "Illuminate\\Database\\Eloquent\\Collection"))) {
(await R.call($items, "loadMissing", ["addons"]));
}
return $items;
  }

  static money($value: any, $cur: any): any {

return Money.format(R.num($value), $cur);
  }

  static async payment($order: any): Promise<any> {
let $invoice: any, $paid: any, $outstanding: any, _t1: any; 
$invoice = (!R.t(R.prop($order, "exists")) ? null : (R.t(R.call($order, "relationLoaded", ["customerInvoices"])) ? R.call((await R.prop($order, "customerInvoices")), "firstWhere", ["status", "!=", CustomerInvoice.CANCELLED]) : (await R.call(R.call(R.call($order, "customerInvoices", []), "where", ["status", "!=", CustomerInvoice.CANCELLED]), "first", []))));
if (($invoice == null)) {
return R.m(["paid", R.num(R.prop($order, "total"))], ["outstanding", 0], ["partial", false], ["terms", ""], ["due_at", ""]);
}
$paid = (await R.call($invoice, "paidTotal", []));
$outstanding = (await R.call($invoice, "outstanding", []));
return R.m(["paid", $paid], ["outstanding", $outstanding], ["partial", ((R.cmp($outstanding, 0) > 0) || ((R.cmp($paid, 0) > 0) && (R.cmp($paid, R.num(R.prop($invoice, "total"))) < 0)))], ["terms", DocumentPaper.terms(R.prop($invoice, "payment_terms_days"))], ["due_at", (R.t(_t1 = R.call(F.optional(R.prop($invoice, "due_at")), "format", ["Y-m-d"])) ? _t1 : "")]);
  }

  static qty($value: any): any {
let $n: any; 
$n = R.num($value);
return (R.eq($n, R.int($n)) ? R.s(R.int($n)) : F.rtrim(F.rtrim(F.number_format($n, 3, ".", ""), "0"), "."));
  }

  static terms($days: any): any {

if ((($days == null) || ($days === ""))) {
return "";
}
return ((R.int($days) === 0) ? F.__("مستحق فورًا") : F.__("صافي :n يومًا", R.m(["n", R.int($days)])));
  }
}
R.register(DocumentPaper)
