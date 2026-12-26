// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Quotation } from './Quotation.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { Activity } from './Activity.js'
import { BusinessTypes } from './BusinessTypes.js'
import { DocumentSequence } from './DocumentSequence.js'
import { Project } from './Project.js'
import { Vat } from './Vat.js'
import { Product } from './Product.js'
import { Currency } from './Currency.js'
import { QuotationItem } from './QuotationItem.js'
import { R, F, RuntimeException, DB, Carbon } from '../../runtime/index.js'

export class Quotations {
  static fqcn = "App\\Support\\Quotations"
  static get DEFAULT_VALIDITY(): any { return R.once(this, 'DEFAULT_VALIDITY', () => 15) }
  static get PREFIX(): any { return R.once(this, 'PREFIX', () => "QT-") }

  static async convert($quotation: any, $userId: any = null): Promise<any> {
if ($userId != null) $userId = R.int($userId); 
return (await DB.transaction((async () => { let $locked: any, $customer: any, $lines: any, $invoice: any; $locked = (await R.call(R.call(Quotation.query().whereKey(R.prop($quotation, "id")), "lockForUpdate", []), "firstOrFail", []));
if (((R.prop($locked, "customer_invoice_id") != null) || R.same(R.prop($locked, "status"), Quotation.INVOICED))) {
R.raise(new RuntimeException(F.__("حُوّل هذا العرض إلى فاتورة من قبل.")));
}
if (R.same(R.prop($locked, "status"), Quotation.REJECTED)) {
R.raise(new RuntimeException(F.__("لا يُحوَّل عرضٌ مرفوض إلى فاتورة.")));
}
$customer = (await R.prop($locked, "customer"));
if (($customer == null)) {
R.raise(new RuntimeException(F.__("عميلُ هذا العرض حُذف — لا تُكتب فاتورةٌ بلا جهة.")));
}
$lines = R.call(R.call((await R.prop($locked, "items")), "map", [(($i: any): any => R.m(["product_id", R.prop($i, "product_id")], ["description", ((F.filled(R.prop($i, "unit")) && !F.str_contains(R.s(R.prop($i, "description")), R.s(R.prop($i, "unit")))) ? (((R.s(R.prop($i, "description")) + " (") + R.s(R.prop($i, "unit"))) + ")") : R.prop($i, "description"))], ["quantity", R.num(R.prop($i, "quantity"))], ["unit_price", R.num(R.prop($i, "unit_price"))], ["discount", R.num(R.prop($i, "discount"))], ["tax_rate", R.num(R.prop($i, "tax_rate"))]))]), "all", []);
$invoice = (await CustomerInvoices.create(R.int(R.prop($locked, "business_id")), $customer, R.m(["external_reference", R.prop($locked, "number")], ["attention_to", R.prop($locked, "attention_to")], ["notes", (await R.prop($locked, "notes"))]), $lines, $userId));
if ((R.prop($locked, "project_id") != null)) {
(await R.call($invoice, "update", [R.m(["project_id", R.prop($locked, "project_id")])]));
}
(await R.call($locked, "update", [R.m(["status", Quotation.INVOICED], ["customer_invoice_id", R.prop($invoice, "id")], ["decided_at", (R.prop($locked, "decided_at") ?? F.now())])]));
(await Activity.log("updated", (("حوّل عرض السعر " + R.s(R.prop($locked, "number"))) + " إلى فاتورة مسودّة"), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "quotation"], ["business_id", R.int(R.prop($locked, "business_id"))])));
return $invoice; })));
  }

  static hosted($business: any): any {

return (($business != null) && F.in_array(R.prop($business, "type"), BusinessTypes.B2B, true));
  }

  static async mark($quotation: any, $status: any): Promise<any> {
let $allowed: any; $status = R.s($status); 
$allowed = R.m([Quotation.SENT, R.l(Quotation.DRAFT)], [Quotation.ACCEPTED, R.l(Quotation.DRAFT, Quotation.SENT)], [Quotation.REJECTED, R.l(Quotation.DRAFT, Quotation.SENT)], [Quotation.DRAFT, R.l(Quotation.REJECTED)]);
if (!F.in_array(R.prop($quotation, "status"), (R.at($allowed, $status) ?? R.l()), true)) {
R.raise(new RuntimeException(F.__("لا يُنقل عرض السعر من «:from» إلى «:to».", R.m(["from", F.__(R.prop($quotation, "status"))], ["to", F.__($status)]))));
}
(await R.call($quotation, "update", [R.m(["status", $status], ["decided_at", (F.in_array($status, R.l(Quotation.ACCEPTED, Quotation.REJECTED), true) ? F.now() : null)])]));
(await Activity.log("status", ((("عرض السعر " + R.s(R.prop($quotation, "number"))) + ": ") + R.s($status)), R.m(["subject_id", R.prop($quotation, "id")], ["subject_type", "quotation"], ["business_id", R.int(R.prop($quotation, "business_id"))])));
return $quotation;
  }

  static async nextNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DocumentSequence.next($businessId, "App\\Models\\Quotation", Quotations.PREFIX));
  }

  static async project($businessId: any, $id: any): Promise<any> {
$businessId = R.int($businessId); 
if (F.blank($id)) {
return null;
}
return ((await R.call(R.call(Project.query().where("business_id", $businessId), "whereKey", [R.int($id)]), "first", [])) ?? R.raise(new RuntimeException(F.__("هذا المشروع ليس من مشاريع متجرك."))));
  }

  static async save($businessId: any, $quotation: any, $customer: any, $data: any, $lines: any, $userId: any = null): Promise<any> {
let $project: any, $rateOf: any, $products: any, $k: any, $line: any, $totals: any; $businessId = R.int($businessId); $lines = R.cp($lines); if ($userId != null) $userId = R.int($userId); 
if (!R.same(R.int(R.prop($customer, "business_id")), $businessId)) {
R.raise(new RuntimeException(F.__("هذا العميل ليس من عملاء متجرك.")));
}
if ((($quotation != null) && (!R.same(R.int(R.prop($quotation, "business_id")), $businessId) || !R.t(R.call($quotation, "isOpen", []))))) {
R.raise(new RuntimeException(F.__("لا يُعدَّل عرض سعرٍ بُتّ فيه.")));
}
$project = (await Quotations.project($businessId, (R.at($data, "project_id") ?? null)));
$lines = R.cp(F.array_values(F.array_filter(F.array_map((($l: any): any => F.array_diff_key($l, R.m(["addon_id", 1], ["order_item_id", 1]))), R.cp($lines)), (($l: any): any => (F.round(R.num((R.at($l, "quantity") ?? 0)), 3) > 0)))));
if (R.same($lines, R.l())) {
R.raise(new RuntimeException(F.__("أضف بندًا واحدًا على الأقل.")));
}
(await CustomerInvoices.assertLinesBelong($businessId, R.cp($lines)));
$rateOf = (await Vat.rateForEach($businessId));
$products = R.call((await R.call(R.call(Product.query().where("business_id", $businessId), "whereIn", ["id", F.array_filter(F.array_column(R.cp($lines), "product_id"))]), "get", [])), "keyBy", ["id"]);
L1: for (const [k1, v1] of R.each($lines)) {
$k = k1;
$line = v1;
R.unset($lines, [$k, "tax_rate"]);
if ((!!R.t(R.at($line, "product_id")) && R.t(R.call($products, "has", [R.int(R.at($line, "product_id"))])))) {
$lines = R.put($lines, [$k, "tax_rate"], R.cp($rateOf((await R.call($products, "get", [R.int(R.at($line, "product_id"))])))));
}
}
$totals = (await CustomerInvoices.compute($businessId, R.cp($lines)));
return (await DB.transaction((($lines: any): any => (($quotation$0: any): any => (async () => { let $issuedAt: any, _t1c1: any, $attributes: any, $verb: any, $i: any, $item: any; let $quotation: any = R.cp($quotation$0); $issuedAt = ((R.at($data, "issued_at") != null) ? Carbon.parse(R.at($data, "issued_at")) : F.today());
$attributes = R.m(["customer_id", R.prop($customer, "id")], ["project_id", R.prop($project, "id")], ["issued_at", R.call($issuedAt, "toDateString", [])], ["valid_until", (!!R.t(R.at($data, "valid_until")) ? R.call(Carbon.parse(R.at($data, "valid_until")), "toDateString", []) : R.call(R.call(R.call($issuedAt, "copy", []), "addDays", [Quotations.DEFAULT_VALIDITY]), "toDateString", []))], ["subtotal", R.at($totals, "subtotal")], ["discount_total", R.at($totals, "discount")], ["tax_total", R.at($totals, "tax")], ["total", R.at($totals, "total")], ["customer_name", (R.t(_t1c1 = R.prop($customer, "legal_name")) ? _t1c1 : R.prop($customer, "name"))], ["attention_to", (R.at($data, "attention_to") ?? R.prop($customer, "contact_person"))], ["subject", (R.at($data, "subject") ?? null)], ["notes", (R.at($data, "notes") ?? null)], ["terms", (R.at($data, "terms") ?? null)]);
if (($quotation == null)) {
$quotation = (await Quotation.query().create(R.add($attributes, R.m(["business_id", $businessId], ["number", (await Quotations.nextNumber($businessId))], ["status", Quotation.DRAFT], ["currency", (await R.call(R.call(Currency.query().where("business_id", $businessId), "where", ["is_base", true]), "value", ["code"]))], ["created_by", $userId]))));
$verb = "أنشأ عرض سعر ";
} else {
(await R.call($quotation, "update", [$attributes]));
(await R.call(R.call($quotation, "items", []), "delete", []));
$verb = "عدّل عرض السعر ";
}
L2: for (const [k2, v2] of R.each(R.at($totals, "items"))) {
$i = k2;
$item = v2;
(await QuotationItem.query().create(R.m(["quotation_id", R.prop($quotation, "id")], ["product_id", R.at($item, "product_id")], ["description", ((R.at($item, "description") !== "") ? R.at($item, "description") : F.__("بند"))], ["quantity", R.at($item, "quantity")], ["unit", Quotations.unit((R.at(R.at($lines, $i), "unit") ?? null))], ["unit_price", R.at($item, "unit_price")], ["discount", R.at($item, "discount")], ["tax_rate", R.at($item, "tax_rate")], ["tax_amount", R.at($item, "tax_amount")], ["line_total", R.at($item, "line_total")], ["sort_order", R.at($item, "sort_order")])));
}
(await Activity.log("created", (((R.s($verb) + R.s(R.prop($quotation, "number"))) + " — ") + R.s(R.prop($customer, "name"))), R.m(["subject_id", R.prop($quotation, "id")], ["subject_type", "quotation"], ["business_id", $businessId])));
return (await R.call($quotation, "fresh", ["items"])); }))(R.cp($quotation)))(R.cp($lines))));
  }

  static unit($unit: any): any {

$unit = F.trim(R.s($unit));
return (($unit === "") ? null : F.mb_substr($unit, 0, 30));
  }
}
R.register(Quotations)
