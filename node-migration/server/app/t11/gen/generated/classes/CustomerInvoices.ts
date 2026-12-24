// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Addon } from './Addon.js'
import { Product } from './Product.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Currency } from './Currency.js'
import { Vat } from './Vat.js'
import { Baisa } from './Baisa.js'
import { VatLines } from './VatLines.js'
import { InvoiceStock } from './InvoiceStock.js'
import { StockLedger } from './StockLedger.js'
import { Money } from './Money.js'
import { Activity } from './Activity.js'
import { Snapshot } from './Snapshot.js'
import { BoutiqueInvoiceDues } from './BoutiqueInvoiceDues.js'
import { BoutiqueInvoicePieces } from './BoutiqueInvoicePieces.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { Business } from './Business.js'
import { Loyalty } from './Loyalty.js'
import { PointTransaction } from './PointTransaction.js'
import { Customer } from './Customer.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { R, F, RuntimeException, Carbon, BigInteger, ValidationException, DB } from '../../runtime/index.js'
import { BooksPeriod, Ledger } from '../../native/ledger.js'

export class CustomerInvoices {
  static fqcn = "App\\Support\\CustomerInvoices"
  static get NOTE_ORDER_CANCELLED(): any { return R.once(this, 'NOTE_ORDER_CANCELLED', () => "إلغاء طلب") }
  static get NOTE_MANUAL(): any { return R.once(this, 'NOTE_MANUAL', () => "يدوي") }
  static get SOURCE(): any { return R.once(this, 'SOURCE', () => "فاتورة عميل") }
  static get SOURCE_CREDIT(): any { return R.once(this, 'SOURCE_CREDIT', () => "إشعار دائن") }
  static get SOURCE_DEBIT(): any { return R.once(this, 'SOURCE_DEBIT', () => "إشعار مدين") }

  static async addonsFromCatalog($businessId: any, $lines: any, $strict: any = true): Promise<any> {
let $ids: any, $addons: any, $out: any, $line: any, $addon: any; $businessId = R.int($businessId); $strict = R.t($strict); 
$ids = R.call(R.call(R.call(R.call((await R.call(F.collect($lines), "pluck", ["addon_id"])), "filter", []), "map", [(($id: any): any => R.int($id))]), "unique", []), "values", []);
if (R.t(R.call($ids, "isEmpty", []))) {
return $lines;
}
$addons = R.call((await R.call(R.call(R.call(Addon.query().where("business_id", $businessId), "where", ["active", true]), "whereIn", ["id", $ids]), "get", [R.l("id", "name", "price")])), "keyBy", ["id"]);
$out = R.l();
L1: for (const [, v1] of R.each($lines)) {
$line = v1;
if (!R.t(R.at($line, "addon_id"))) {
$out = R.put($out, [R.NEXT], R.cp($line));
continue L1;
}
$addon = (await R.call($addons, "get", [R.int(R.at($line, "addon_id"))]));
if (!R.t($addon)) {
if (R.t($strict)) {
R.raise(new RuntimeException(F.__("هذه الإضافة ليست من إضافات متجرك النشطة.")));
}
continue L1;
}
$out = R.put($out, [R.NEXT], R.cp(F.array_merge($line, R.m(["addon_id", R.int(R.prop($addon, "id"))], ["product_id", null], ["description", R.s(R.prop($addon, "name"))], ["unit_price", F.round(R.num(R.prop($addon, "price")), 3)]))));
}
return $out;
  }

  static async assertLinesBelong($businessId: any, $lines: any): Promise<any> {
let $line: any, $ok: any; $businessId = R.int($businessId); 
L2: for (const [, v2] of R.each($lines)) {
$line = v2;
if ((!!R.t(R.at($line, "product_id")) && !!R.t(R.at($line, "addon_id")))) {
R.raise(new RuntimeException(F.__("البند منتجٌ أو إضافة — لا الاثنان معًا.")));
}
if (!!R.t(R.at($line, "product_id"))) {
$ok = (await R.call(R.call(Product.query().where("business_id", $businessId), "whereKey", [R.at($line, "product_id")]), "exists", []));
if (!R.t($ok)) {
R.raise(new RuntimeException(F.__("هذا الصنف ليس من أصناف متجرك.")));
}
}
if (!!R.t(R.at($line, "addon_id"))) {
$ok = (await R.call(R.call(Addon.query().where("business_id", $businessId), "whereKey", [R.at($line, "addon_id")]), "exists", []));
if (!R.t($ok)) {
R.raise(new RuntimeException(F.__("هذه الإضافة ليست من إضافات متجرك.")));
}
}
}
  }

  static async attributes($businessId: any, $customer: any, $data: any, $totals: any): Promise<any> {
let $terms: any, $issuedAt: any, _t1: any, _t2: any; $businessId = R.int($businessId); 
$terms = (R.at($data, "payment_terms_days") ?? R.prop($customer, "payment_terms_days"));
$issuedAt = ((R.at($data, "issued_at") != null) ? Carbon.parse(R.at($data, "issued_at")) : F.now());
return R.m(["business_id", $businessId], ["customer_id", R.prop($customer, "id")], ["branch_id", (R.at($data, "branch_id") ?? null)], ["number", null], ["status", CustomerInvoice.DRAFT], ["issued_at", R.call($issuedAt, "toDateString", [])], ["due_at", (R.at($data, "due_at") ?? (($terms != null) ? R.call(R.call(R.call($issuedAt, "copy", []), "addDays", [R.int($terms)]), "toDateString", []) : null))], ["payment_terms_days", $terms], ["currency", (await R.call(R.call(Currency.query().where("business_id", $businessId), "where", ["is_base", true]), "value", ["code"]))], ["subtotal", R.at($totals, "subtotal")], ["discount_total", R.at($totals, "discount")], ["tax_total", R.at($totals, "tax")], ["total", R.at($totals, "total")], ["customer_name", (R.t(_t1 = R.prop($customer, "legal_name")) ? _t1 : R.prop($customer, "name"))], ["customer_tax_number", R.prop($customer, "tax_number")], ["customer_cr", R.prop($customer, "commercial_registration")], ["customer_address", (R.t(_t2 = R.prop($customer, "billing_address")) ? _t2 : R.prop($customer, "address"))], ["po_number", (R.at($data, "po_number") ?? null)], ["contract_number", (R.at($data, "contract_number") ?? null)], ["external_reference", (R.at($data, "external_reference") ?? null)], ["department", (R.at($data, "department") ?? R.prop($customer, "department"))], ["cost_center", (R.at($data, "cost_center") ?? null)], ["attention_to", (R.at($data, "attention_to") ?? R.prop($customer, "contact_person"))], ["notes", (R.at($data, "notes") ?? null)], ["internal_notes", (R.at($data, "internal_notes") ?? null)]);
  }

  static async compute($businessId: any, $lines: any, $taxRate: any = null, $inclusive: any = null): Promise<any> {
let $rate: any, $items: any, $subtotalB: any, $discountB: any, $taxB: any, $sort: any, $line: any, $qty: any, $price: any, $lineDiscount: any, $grossB: any, $gross: any, $lineDiscountB: any, $netB: any, $net: any, $lineRate: any, $lineTaxB: any, $lineTax: any; void $gross; $businessId = R.int($businessId); if ($taxRate != null) $taxRate = R.num($taxRate); if ($inclusive != null) $inclusive = R.t($inclusive); 
$rate = ($taxRate ?? (await Vat.rate($businessId)));
$inclusive ??= (await Vat.inclusive($businessId));
$items = R.l();
$subtotalB = 0;
$discountB = 0;
$taxB = 0;
$sort = 0;
L3: for (const [, v3] of R.each($lines)) {
$line = v3;
$qty = F.round(R.num((R.at($line, "quantity") ?? 1)), 3);
$price = F.round(R.num((R.at($line, "unit_price") ?? 0)), 3);
$lineDiscount = F.round(R.num((R.at($line, "discount") ?? 0)), 3);
if ((R.cmp($qty, 0) <= 0)) {
continue L3;
}
$grossB = R.call(Baisa.halfUp(R.call(BigInteger.of(Baisa.of($qty)), "multipliedBy", [Baisa.of($price)]), BigInteger.of(1000)), "toInt", []);
$gross = Baisa.toMoney($grossB);
$lineDiscountB = F.min(Baisa.of($lineDiscount), $grossB);
$lineDiscount = Baisa.toMoney($lineDiscountB);
$netB = (R.num($grossB) - R.num($lineDiscountB));
$net = Baisa.toMoney($netB);
$lineRate = (F.array_key_exists("tax_rate", $line) ? R.num(R.at($line, "tax_rate")) : $rate);
$lineTaxB = VatLines.lineTax($netB, R.num($lineRate), $inclusive);
$lineTax = Baisa.toMoney($lineTaxB);
$subtotalB = R.add($subtotalB, $grossB);
$discountB = R.add($discountB, $lineDiscountB);
$taxB = R.add($taxB, $lineTaxB);
$items = R.put($items, [R.NEXT], R.cp(R.add(R.m(["product_id", (R.at($line, "product_id") ?? null)], ["addon_id", (!!R.t(R.at($line, "addon_id")) ? R.int(R.at($line, "addon_id")) : null)], ["order_item_id", (R.at($line, "order_item_id") ?? null)], ["description", R.s((R.at($line, "description") ?? ""))], ["quantity", $qty], ["unit_price", $price], ["discount", $lineDiscount], ["loyalty_discount", F.round(F.min(F.max(0, R.num((R.at($line, "loyalty_discount") ?? 0))), $lineDiscount), 3)], ["tax_rate", $lineRate], ["tax_amount", $lineTax], ["line_total", (R.t($inclusive) ? $net : Baisa.toMoney(R.add($netB, $lineTaxB)))], ["sort_order", (($sort = R.num($sort) + 1) - 1)], ["details", (!!R.t(R.at($line, "details")) ? R.at($line, "details") : null)]), F.array_filter(R.m(["group", (R.at($line, "group") ?? null)], ["parent", (R.at($line, "parent") ?? null)]), (($v: any): any => ($v != null))))));
}
$subtotalB = R.cp((R.t($inclusive) ? (R.num($subtotalB) - R.num($taxB)) : $subtotalB));
return R.m(["items", R.cp($items)], ["subtotal", Baisa.toMoney(R.cp($subtotalB))], ["discount", Baisa.toMoney(R.cp($discountB))], ["tax", Baisa.toMoney(R.cp($taxB))], ["total", Baisa.toMoney(R.add((R.num($subtotalB) - R.num($discountB)), $taxB))]);
  }

  static coveredByPoints($invoice: any): any {

return (((R.int(R.prop($invoice, "loyalty_points")) > 0) && (R.num(R.prop($invoice, "loyalty_discount")) > 0)) && (F.abs(F.round(R.num(R.prop($invoice, "total")), 3)) < 0.0005));
  }

  static async create($businessId: any, $customer: any, $data: any, $lines: any, $userId: any = null): Promise<any> {
$businessId = R.int($businessId); if ($userId != null) $userId = R.int($userId); 
if (!R.same(R.int(R.prop($customer, "business_id")), $businessId)) {
R.raise(new RuntimeException(F.__("هذا العميل ليس من عملاء متجرك.")));
}
(await CustomerInvoices.assertLinesBelong($businessId, $lines));
return (await DB.transaction((($lines$0: any): any => (async () => { let $loyalty: any, $requested: any, $agreed: any, $fresh: any, $quote: any, $now: any, $currency: any, $totals: any, $invoice: any; let $lines: any = R.cp($lines$0); (await StockLedger.lockShelves($businessId, (await InvoiceStock.shelvesOf($businessId, $lines))));
$loyalty = R.m(["points", 0], ["discount", 0]);
$requested = R.int((R.at($data, "redeem_points") ?? 0));
$agreed = (((R.at($data, "redeem_discount") != null) && (R.at($data, "redeem_discount") !== "")) ? F.round(R.num(R.at($data, "redeem_discount")), 3) : null);
if ((R.cmp($requested, 0) > 0)) {
$fresh = ((await R.call($customer, "fresh", [])) ?? $customer);
$quote = (await CustomerInvoices.loyaltyQuote($businessId, $fresh, $lines, $requested));
if ((!R.same(R.at($quote, "points"), $requested) || (($agreed != null) && (F.abs((R.num(R.at($quote, "discount")) - R.num($agreed))) > 0.0005)))) {
$now = (await CustomerInvoices.loyaltyQuote($businessId, $fresh, $lines));
$currency = (await Money.of($businessId));
R.raise(ValidationException.withMessages(R.m(["redeem_points", ((R.cmp(R.at($now, "max_points"), 0) > 0) ? F.__("تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، والخصم المتاح :discount مقابل :points نقطة. اختر من جديد قبل الحفظ.", R.m(["balance", R.int(R.at($now, "balance"))], ["discount", Money.format(R.at($now, "max_discount"), $currency)], ["points", R.at($now, "max_points")])) : F.__("تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط على هذه الفاتورة. احفظها بلا خصم.", R.m(["balance", R.int(R.at($now, "balance"))])))])));
}
$loyalty = $quote;
$lines = CustomerInvoices.withLoyalty($lines, R.at($quote, "discount"));
}
$totals = (await CustomerInvoices.compute($businessId, $lines));
$invoice = (await CustomerInvoice.query().create(R.add((await CustomerInvoices.attributes($businessId, $customer, $data, $totals)), R.m(["created_by", $userId], ["loyalty_points", R.at($loyalty, "points")], ["loyalty_discount", R.at($loyalty, "discount")]))));
(await CustomerInvoices.writeItems($invoice, R.at($totals, "items")));
(await Activity.log("created", ("أنشأ مسودّة فاتورة عميل — " + R.s(R.prop($customer, "name"))), R.m(["subject_id", R.prop($invoice, "id")], ["subject_type", "customer_invoice"], ["business_id", $businessId])));
return (await R.call($invoice, "fresh", ["items"])); }))(R.cp($lines))));
  }

  static async issue($invoice: any, $userId: any = null, $stockDecision: any = null): Promise<any> {
if ($userId != null) $userId = R.int($userId); 
return (await DB.transaction((async () => { let $shelves: any, $locked: any, _t1c1: any, $invoiceId: any; $shelves = (await InvoiceStock.lockForIssue($invoice));
$locked = (await CustomerInvoices.lockInOrder($invoice));
if (R.same(R.prop($locked, "status"), CustomerInvoice.CANCELLED)) {
R.raise(new RuntimeException(F.__("لا تُصدَر فاتورةٌ ملغاة.")));
}
if (R.same(R.prop($locked, "status"), CustomerInvoice.ISSUED)) {
return $locked;
}
(await InvoiceStock.resolve($locked, $stockDecision));
if (((R.num(R.prop($locked, "total")) <= 0) && !R.t(CustomerInvoices.coveredByPoints($locked)))) {
R.raise(new RuntimeException(F.__("لا تُصدَر فاتورةٌ بلا مبلغ.")));
}
(await CustomerInvoices.spendPoints($locked));
(await R.call($locked, "update", [R.m(["number", (R.t(_t1c1 = R.prop($locked, "number")) ? _t1c1 : (await CustomerInvoices.nextNumber(R.int(R.prop($locked, "business_id")))))], ["status", CustomerInvoice.ISSUED], ["issued_by_at", F.now()], [Snapshot.COLUMN, (await Snapshot.capture(R.int(R.prop($locked, "business_id"))))])]));
(await CustomerInvoices.post($locked, $userId));
(await BoutiqueInvoiceDues.snapshot($locked));
(await BoutiqueInvoicePieces.snapshot($locked));
(await BoutiqueInvoiceDues.sync(R.int(R.prop($locked, "id"))));
(await InvoiceStock.issued($locked, $shelves, $userId));
(await Activity.log("updated", ((("أصدر فاتورة عميل " + R.s(R.prop($locked, "number"))) + " بمبلغ ") + R.s(R.prop($locked, "total"))), R.m(["subject_id", R.prop($locked, "id")], ["subject_type", "customer_invoice"], ["business_id", R.int(R.prop($locked, "business_id"))])));
if ((R.num(R.prop($locked, "total")) <= 0)) {
$invoiceId = R.int(R.prop($locked, "id"));
(await DB.afterCommit((async () => (await CustomerInvoicePreparations.afterIssuedPaid($invoiceId, $userId)))));
}
return (await R.call($locked, "fresh", [])); })));
  }

  static ledgerLines($businessId: any): any {
let $sources: any; $businessId = R.int($businessId); 
$sources = R.l(CustomerInvoices.SOURCE, CustomerInvoices.SOURCE_CREDIT, CustomerInvoices.SOURCE_DEBIT);
return R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("journal_lines"), "join", ["journal_entries as je", "je.id", "=", "journal_lines.journal_entry_id"]), "join", ["accounts as a", "a.id", "=", "journal_lines.account_id"]), "leftJoin", ["journal_entries as orig", "orig.id", "=", "je.reverses_id"]), "where", ["je.business_id", $businessId]), "where", ["a.business_id", $businessId]), "where", ["je.posted", true]), "where", [(($q: any): any => R.call(R.call($q, "where", [(($own: any): any => R.call(R.call($own, "whereNull", ["je.reverses_id"]), "whereIn", ["je.source", $sources]))]), "orWhereIn", ["orig.source", $sources]))]);
  }

  static async lockInOrder($invoice: any): Promise<any> {

(await R.call(R.call(Business.query().whereKey(R.prop($invoice, "business_id")), "lockForUpdate", []), "first", []));
return (await R.call(R.call(CustomerInvoice.query().where("business_id", R.prop($invoice, "business_id")), "lockForUpdate", []), "findOrFail", [R.prop($invoice, "id")]));
  }

  static loyaltyBase($lines: any): any {
let $base: any, $other: any, $line: any, $qty: any, $gross: any; 
$base = 0;
$other = 0;
L4: for (const [, v4] of R.each($lines)) {
$line = v4;
$qty = F.round(R.num((R.at($line, "quantity") ?? 1)), 3);
if ((R.cmp($qty, 0) <= 0)) {
continue L4;
}
$gross = F.round((R.num($qty) * F.round(R.num((R.at($line, "unit_price") ?? 0)), 3)), 3);
$base = F.round(R.add($base, $gross), 3);
$other = F.round(R.add($other, F.min(F.max(0, F.round(R.num((R.at($line, "discount") ?? 0)), 3)), $gross)), 3);
}
return R.l($base, $other);
  }

  static async loyaltyQuote($businessId: any, $customer: any, $lines: any, $requested: any = null): Promise<any> {
let _t1: any, $base: any, $other: any; $businessId = R.int($businessId); if ($requested != null) $requested = R.int($requested); 
(_t1 = CustomerInvoices.loyaltyBase($lines), $base = R.at(_t1, 0), $other = R.at(_t1, 1), _t1);
return (await Loyalty.quote((await Loyalty.rules($businessId)), R.prop($customer, "points"), $base, $other, $requested));
  }

  static async nextNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await CustomerInvoices.sequence($businessId, "App\\Models\\CustomerInvoice", "CINV-"));
  }

  static async pointsSpent($invoice: any): Promise<any> {

return R.int(F.abs(R.int((await R.call(R.call(R.call(PointTransaction.query().where("business_id", R.prop($invoice, "business_id")), "where", ["customer_invoice_id", R.prop($invoice, "id")]), "where", ["source_key", CustomerInvoices.redeemKey($invoice)]), "value", ["points"])))));
  }

  static async post($invoice: any, $userId: any): Promise<any> {
if ($userId != null) $userId = R.int($userId); 
if (R.t((await R.call($invoice, "coversOrders", [])))) {
return null;
}
(await CustomerInvoices.postEntry($invoice, $userId));
  }

  static async postEntry($invoice: any, $userId: any, $date: any = null, $description: any = null): Promise<any> {
let $net: any, $tax: any, $lines: any; if ($userId != null) $userId = R.int($userId); if ($description != null) $description = R.s($description); 
$net = F.round((R.num(R.prop($invoice, "subtotal")) - R.num(R.prop($invoice, "discount_total"))), 3);
$tax = F.round(R.num(R.prop($invoice, "tax_total")), 3);
if ((((F.round(R.num(R.prop($invoice, "total")), 3) <= 0) && (R.cmp($net, 0) <= 0)) && (R.cmp($tax, 0) <= 0))) {
(await BooksPeriod.assertOpen(R.int(R.prop($invoice, "business_id")), Carbon.parse(($date ?? R.prop($invoice, "issued_at")))));
return null;
}
$lines = R.l(R.m(["account", "receivable"], ["debit", F.round(R.num(R.prop($invoice, "total")), 3)]));
if ((R.cmp($net, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "sales"], ["credit", $net]));
}
if ((R.cmp($tax, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", "tax_payable"], ["credit", $tax]));
}
return (await Ledger.post(R.int(R.prop($invoice, "business_id")), ($description ?? (R.s(F.__("فاتورة عميل ")) + R.s(R.prop($invoice, "number")))), R.cp($lines), ($date ?? Carbon.parse(R.prop($invoice, "issued_at"))), CustomerInvoices.SOURCE, R.prop($invoice, "branch_id"), $userId, $invoice));
  }

  static redeemKey($invoice: any): any {

return (("cinv:" + R.s(R.prop($invoice, "id"))) + ":redeem");
  }

  static async sequence($businessId: any, $model: any, $prefix: any): Promise<any> {
$businessId = R.int($businessId); $model = R.s($model); $prefix = R.s($prefix); 
return (await DB.transaction((async () => { let $highest: any; (await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "first", []));
$highest = R.int((await R.call(R.call((await R.call(R.call((await R.dyn($model, "where", ["business_id", $businessId])), "where", ["number", "like", (R.s($prefix) + "%")]), "get", [R.l("number")])), "map", [(($r: any): any => R.int(F.substr(R.s(R.prop($r, "number")), F.strlen($prefix))))]), "max", [])));
return (R.s($prefix) + R.s(F.str_pad(R.s(R.add($highest, 1)), 6, "0", 0))); })));
  }

  static async spendPoints($invoice: any): Promise<any> {
let $points: any, $customer: any, $base: any, $other: any, $shares: any, $item: any, $gross: any, $rules: any, $refuse: any, $quote: any, _t1: any; 
$points = R.int(R.prop($invoice, "loyalty_points"));
if (((R.cmp($points, 0) <= 0) || (R.cmp((await CustomerInvoices.pointsSpent($invoice)), 0) > 0))) {
return null;
}
(await R.call(R.call(Business.query().whereKey(R.prop($invoice, "business_id")), "lockForUpdate", []), "first", []));
$customer = (await R.call(R.call(R.call(Customer.query().where("business_id", R.prop($invoice, "business_id")), "whereKey", [R.prop($invoice, "customer_id")]), "lockForUpdate", []), "first", []));
if (!R.t($customer)) {
R.raise(new RuntimeException(F.__("تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — ألغِ المسودّة وأنشئ فاتورةً جديدة.")));
}
$base = 0;
$other = 0;
$shares = 0;
L5: for (const [, v5] of R.each((await R.call(R.call($invoice, "items", []), "get", [])))) {
$item = v5;
$gross = F.round((R.num(R.prop($item, "quantity")) * R.num(R.prop($item, "unit_price"))), 3);
$base = F.round(R.add($base, $gross), 3);
$other = F.round((R.num(R.add($other, R.num(R.prop($item, "discount")))) - R.num(R.prop($item, "loyalty_discount"))), 3);
$shares = F.round(R.add($shares, R.num(R.prop($item, "loyalty_discount"))), 3);
}
if ((F.abs((R.num($shares) - R.num(R.prop($invoice, "loyalty_discount")))) > 0.0005)) {
R.raise(new RuntimeException(F.__("تغيّرت بنود المسودّة بعد اختيار النقاط فلم تعد تحمل خصمها — ألغِ المسودّة وأنشئ فاتورةً جديدة.")));
}
$rules = (await Loyalty.rules(R.int(R.prop($invoice, "business_id"))));
$refuse = (($base: any, $other: any): any => (async () => { let $balance: any, $now: any; $balance = R.int(R.prop((await R.call($customer, "fresh", [])), "points"));
$now = (await Loyalty.quote($rules, $balance, $base, $other, null));
return new RuntimeException(((R.cmp(R.at($now, "points"), 0) > 0) ? F.__("تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، والخصم المتاح الآن :discount مقابل :points نقطة. ألغِ المسودّة وأنشئ فاتورةً جديدة.", R.m(["balance", $balance], ["discount", Money.format(R.at($now, "discount"), (await Money.of(R.int(R.prop($invoice, "business_id")))))], ["points", R.at($now, "points")])) : F.__("تغيّر رصيد نقاط العميل أو قواعد الاستبدال منذ كُتبت المسودّة — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط عليها الآن. ألغِ المسودّة وأنشئ فاتورةً جديدة.", R.m(["balance", $balance])))); }))($base, $other);
$quote = (await Loyalty.quote($rules, R.int(R.prop($customer, "points")), $base, $other, $points));
if ((!R.same(R.at($quote, "points"), $points) || (F.abs((R.num(R.at($quote, "discount")) - R.num(R.prop($invoice, "loyalty_discount")))) > 0.0005))) {
R.raise((await $refuse()));
}
try {
(await Loyalty.spend($customer, $points, ("استبدال على فاتورة عميل " + R.s((R.t(_t1 = R.prop($invoice, "number")) ? _t1 : ("#" + R.s(R.prop($invoice, "id")))))), R.m(["customer_invoice_id", R.prop($invoice, "id")], ["source_key", CustomerInvoices.redeemKey($invoice)])));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
R.raise((await $refuse()));
} else throw err
}
  }

  static withLoyalty($lines: any, $discount: any): any {
let $nets: any, $i: any, $line: any, $qty: any, $grossB: any, $ownB: any, $d: any, $cents: any, $sum: any, $shares: any, $share: any; $lines = R.cp($lines); $discount = R.num($discount); 
$discount = F.round($discount, 3);
if ((R.cmp($discount, 0) <= 0)) {
return $lines;
}
$nets = R.l();
L6: for (const [k6, v6] of R.each($lines)) {
$i = k6;
$line = v6;
$qty = F.round(R.num((R.at($line, "quantity") ?? 1)), 3);
if ((R.cmp($qty, 0) <= 0)) {
continue L6;
}
$grossB = R.call(Baisa.halfUp(R.call(BigInteger.of(Baisa.of($qty)), "multipliedBy", [Baisa.of(R.num((R.at($line, "unit_price") ?? 0)))]), BigInteger.of(1000)), "toInt", []);
$ownB = F.min(Baisa.of(R.num((R.at($line, "discount") ?? 0))), $grossB);
if (((R.num($grossB) - R.num($ownB)) > 0)) {
$nets = R.put($nets, [$i], R.m(["own", $ownB], ["net", (R.num($grossB) - R.num($ownB))]));
}
}
$d = Baisa.of($discount);
$cents = F.array_map((($n: any): any => R.at($n, "net")), R.cp($nets));
$sum = F.array_sum($cents);
if ((R.cmp($sum, $d) < 0)) {
R.raise(ValidationException.withMessages(R.m(["redeem_points", F.__("خصم النقاط أكبر من قيمة البنود.")])));
}
$shares = Baisa.spread($d, $cents);
L7: for (const [k7, v7] of R.each($shares)) {
$i = k7;
$share = v7;
$lines = R.put($lines, [$i, "discount"], R.cp(Baisa.toMoney(R.add(R.at(R.at($nets, $i), "own"), $share))));
$lines = R.put($lines, [$i, "loyalty_discount"], R.cp(R.div(R.num($share), 1000)));
}
return $lines;
  }

  static async writeItems($invoice: any, $items: any): Promise<any> {
let $written: any, $item: any, $group: any, $parent: any, $row: any; 
$written = R.l();
L8: for (const [, v8] of R.each($items)) {
$item = R.cp(v8);
$group = (R.at($item, "group") ?? null);
$parent = (R.at($item, "parent") ?? null);
R.unset($item, ["group"]); R.unset($item, ["parent"]);
$row = (await CustomerInvoiceItem.query().create(R.add($item, R.m(["customer_invoice_id", R.prop($invoice, "id")], ["parent_item_id", (($parent != null) ? (R.at($written, $parent) ?? null) : null)]))));
if (($group != null)) {
$written = R.put($written, [$group], R.cp(R.prop($row, "id")));
}
}
  }
}
R.register(CustomerInvoices)
