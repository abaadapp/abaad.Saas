// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BoutiqueInvoiceLine } from './BoutiqueInvoiceLine.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Cheques } from './Cheques.js'
import { Boutique } from './Boutique.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { Baisa } from './Baisa.js'
import { BoutiqueMoney } from './BoutiqueMoney.js'
import { Business } from './Business.js'
import { Boutiques } from './Boutiques.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { CustomerInvoiceItem } from './CustomerInvoiceItem.js'
import { Product } from './Product.js'
import { ProductVariant } from './ProductVariant.js'
import { BoutiqueHolds } from './BoutiqueHolds.js'
import { R, F, Carbon, Schema, DB } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class BoutiqueInvoiceDues {
  static fqcn = "App\\Support\\BoutiqueInvoiceDues"
  static get AT_ISSUE(): any { return R.once(this, 'AT_ISSUE', () => "issue") }
  static get PIECE_ACCRUAL(): any { return R.once(this, 'PIECE_ACCRUAL', () => "تكلفة قطع فاتورة بوتيك") }
  static get ACCRUAL(): any { return R.once(this, 'ACCRUAL', () => "استحقاق فاتورة بوتيك") }

  static async accrue($line: any, $invoice: any): Promise<any> {
let $net: any, $piece: any, $at: any, $decision: any, $debit: any; 
$net = F.round(R.num(R.prop($line, "net")), 3);
if ((!R.same(F.config("boutiques.recognise"), BoutiqueInvoiceDues.AT_ISSUE) || (R.cmp($net, 0) <= 0))) {
return null;
}
$piece = R.same(R.prop($line, "kind"), BoutiqueInvoiceLine.PIECE);
$at = Carbon.parse(R.prop($invoice, "issued_at"));
$decision = (R.t($piece) ? null : (await BoutiqueInvoiceDues.debitFor($line, $at)));
$debit = (R.t($piece) ? "cogs" : (R.at($decision, "account") ?? null));
if (($debit == null)) {
return null;
}
(await Ledger.post(R.int(R.prop($line, "business_id")), (R.s((R.t($piece) ? F.__("تكلفة قطعة بوتيك — فاتورة ") : F.__("استحقاق بوتيك — فاتورة "))) + R.s(R.prop($invoice, "number"))), R.l(R.m(["account", $debit], ["debit", $net], ["memo", (((R.s(R.prop($line, "boutique_name")) + " — ") + R.s(R.prop($line, "name"))) + R.s((R.t($piece) ? (" / " + R.s(R.prop($line, "parent_name"))) : "")))]), R.m(["account", "boutique_payable"], ["credit", $net])), $at, (R.t($piece) ? BoutiqueInvoiceDues.PIECE_ACCRUAL : BoutiqueInvoiceDues.ACCRUAL), R.prop($line, "branch_id"), R.call(F.auth(), "id", []), $line));
(await R.call($line, "update", [R.add(R.m(["accrued_on", R.call($at, "toDateString", [])]), (R.t((await Schema.hasColumn("boutique_invoice_lines", "accrued_class"))) ? R.m(["accrued_class", (R.at($decision, "class") ?? null)]) : R.l()))]));
  }

  static async collected($invoiceId: any): Promise<any> {
$invoiceId = R.int($invoiceId); 
return (await R.call(R.call(CustomerInvoice.query().whereKey($invoiceId), "whereRaw", [BoutiqueInvoiceDues.collectedSql()]), "exists", []));
  }

  static collectedSql(): any {
let $cleared: any; 
$cleared = Cheques.CLEARED;
return ((((((((("(customer_invoices.status = '" + R.s(CustomerInvoice.ISSUED)) + "' AND customer_invoices.total") + " - (SELECT COALESCE(SUM(a.amount), 0) FROM customer_payment_allocations a") + " JOIN customer_payments p ON p.id = a.customer_payment_id") + " WHERE a.customer_invoice_id = customer_invoices.id AND p.cancelled_at IS NULL") + ("" + " AND (p.cheque_status IS NULL OR p.cheque_status = '" + R.s($cleared) + "'))")) + " - ") + R.s(CustomerInvoice.creditedSql())) + " <= 0.0005)");
  }

  static async debitFor($line: any, $at: any): Promise<any> {

return (await BoutiqueSaleAccrual.decide((await R.call(R.call(Boutique.query().where("business_id", R.int(R.prop($line, "business_id"))), "whereKey", [R.prop($line, "boutique_id")]), "first", [R.l("id", "accrual_class", "sold_in_name")])), $at));
  }

  static inclusive($item: any): any {

return ((R.num(R.prop($item, "tax_amount")) > 0) && R.same(Baisa.of(R.num(R.prop($item, "line_total"))), F.max(0, (R.num(BoutiqueMoney.gross(R.prop($item, "quantity"), R.prop($item, "unit_price"))) - R.num(Baisa.of(R.num(R.prop($item, "discount"))))))));
  }

  static async snapshot($invoice: any): Promise<any> {
let $items: any, $products: any, $owners: any, $variants: any, $now: any, $rule: any, $n: any, $item: any, $owner: any, $product: any, $variant: any, $rateH: any, $agreed: any, $split: any, $line: any; 
if (R.t((await R.call($invoice, "coversOrders", [])))) {
return null;
}
if ((!R.t(Boutiques.hosts((await Business.query().find(R.prop($invoice, "business_id"))))) || !R.t((await BoutiqueSwitches.on(R.int(R.prop($invoice, "business_id")), BoutiqueSwitches.INVOICE_DUES))))) {
return null;
}
$items = (await R.call(R.call(R.call(R.call(R.call(CustomerInvoiceItem.query().where("customer_invoice_id", R.prop($invoice, "id")), "whereNotNull", ["product_id"]), "whereNull", ["order_item_id"]), "orderBy", ["sort_order"]), "orderBy", ["id"]), "get", []));
if (R.t(R.call($items, "isEmpty", []))) {
return null;
}
$products = R.call((await R.call(R.call(R.call(R.call(Product.query().withTrashed(), "where", ["business_id", R.prop($invoice, "business_id")]), "whereIn", ["id", R.call((await R.call($items, "pluck", ["product_id"])), "unique", [])]), "whereNotNull", ["boutique_id"]), "get", [])), "keyBy", ["id"]);
if (R.t(R.call($products, "isEmpty", []))) {
return null;
}
$owners = (await Boutiques.attribute(R.int(R.prop($invoice, "business_id")), R.call((await R.call($items, "map", [(async ($i: any) => { let _t1c1: any; return R.m(["product", (await R.call($products, "get", [R.prop($i, "product_id")]))], ["variant", (R.t(_t1c1 = R.int((R.at(R.at(R.prop($i, "details"), "variant"), "id") ?? 0))) ? _t1c1 : null)]) })])), "all", [])));
$variants = (await R.call(R.call(ProductVariant.query().where("business_id", R.prop($invoice, "business_id")), "whereIn", ["id", R.call(R.call(R.call($items, "map", [(($i: any): any => R.int((R.at(R.at(R.prop($i, "details"), "variant"), "id") ?? 0)))]), "filter", []), "unique", [])]), "pluck", ["price", "id"]));
$now = F.now();
$rule = (await BoutiqueMoney.rule(R.int(R.prop($invoice, "business_id")), $now));
L1: for (const [k1, v1] of R.each(R.call($items, "values", []))) {
$n = k1;
$item = v1;
if ((($owner = (R.at($owners, $n) ?? null)) == null)) {
continue L1;
}
$product = (await R.call($products, "get", [R.prop($item, "product_id")]));
$variant = R.int((R.at(R.at(R.prop($item, "details"), "variant"), "id") ?? 0));
$rateH = BoutiqueMoney.rate(R.at($owner, "rate"));
$agreed = (R.at($owner, "agreed") ?? null);
$split = BoutiqueMoney.split(BoutiqueMoney.gross(R.prop($item, "quantity"), R.prop($item, "unit_price")), $rateH, BoutiqueInvoiceDues.vatInside($item, $rule), (($agreed == null) ? null : BoutiqueMoney.gross(R.prop($item, "quantity"), $agreed)));
$line = (await BoutiqueInvoiceLine.query().create(R.add(R.m(["business_id", R.prop($invoice, "business_id")], ["boutique_id", R.at($owner, "id")], ["boutique_name", R.at($owner, "name")], ["customer_invoice_id", R.prop($invoice, "id")], ["customer_invoice_item_id", R.prop($item, "id")], ["branch_id", R.prop($invoice, "branch_id")], ["product_id", R.prop($item, "product_id")], ["name", R.s(R.prop($item, "description"))], ["quantity", R.prop($item, "quantity")], ["unit_price", R.prop($item, "unit_price")], ["list_price", (R.t(R.call($variants, "has", [$variant])) ? F.round(R.num(R.at($variants, $variant)), 3) : R.call($product, "sellingPrice", []))], ["gross", Baisa.toMoney(R.at($split, "gross"))], ["discount", R.prop($item, "discount")], ["tax_rate", R.prop($item, "tax_rate")], ["tax_inclusive", BoutiqueInvoiceDues.inclusive($item)], ["tax_amount", R.prop($item, "tax_amount")], ["rule", $rule], ["base", Baisa.toMoney(R.at($split, "base"))], ["rate", R.div(R.num($rateH), 100)], ["commission", Baisa.toMoney(R.at($split, "commission"))], ["net", Baisa.toMoney(R.at($split, "net"))], ["issued_at", $now]), (($agreed == null) ? R.l() : R.m(["agreed_price", $agreed], ["price_agreement_id", (R.at($owner, "agreement") ?? null)])))));
(await BoutiqueInvoiceDues.accrue($line, $invoice));
}
  }

  static async sync($invoiceId: any, $payment: any = null): Promise<any> {
let $open: any, $lines: any, $covered: any, $orders: any; $invoiceId = R.int($invoiceId); 
$open = ((): any => R.call(R.call(BoutiqueInvoiceLine.query().where("customer_invoice_id", $invoiceId), "whereNull", ["boutique_settlement_id"]), "whereNull", ["voided_at"]));
$lines = (await R.call(R.call(BoutiqueInvoiceLine.query().where("customer_invoice_id", $invoiceId), "whereNull", ["voided_at"]), "exists", []));
$covered = R.call(R.call(DB.table("customer_invoice_orders"), "where", ["customer_invoice_id", $invoiceId]), "select", ["order_id"]);
$orders = (R.t((await R.call(R.call(R.call(DB.table("order_items"), "whereIn", ["order_id", $covered]), "whereNotNull", ["boutique_policy"]), "exists", []))) || R.t((await R.call(R.call(R.call(DB.table("boutique_component_dues"), "whereIn", ["order_id", $covered]), "where", ["waits", true]), "exists", []))));
if ((!R.t($lines) && !R.t($orders))) {
return null;
}
(await DB.transaction((async () => { let $done: any; (await R.call(R.call(Business.query().whereKey((await R.call(CustomerInvoice.query().whereKey($invoiceId), "value", ["business_id"]))), "lockForUpdate", []), "first", []));
$done = (await BoutiqueInvoiceDues.collected($invoiceId));
if (R.t($orders)) {
(await BoutiqueHolds.syncOrders($invoiceId, $done, $payment));
}
(await R.call((await R.call(R.call((await $open()), "lockForUpdate", []), "get", [])), "each", [(async ($line: any) => { if (R.same($done, (R.prop($line, "collected_at") != null))) {
return null;
}
(await R.call($line, "update", [R.m(["collected_at", (R.t($done) ? F.now() : null)])])); })]));
(await BoutiqueHolds.sync($invoiceId, $done, $payment)); })));
  }

  static async syncPayment($payment: any): Promise<any> {

(await R.call(R.call(R.call((await R.call(R.call($payment, "allocations", []), "pluck", ["customer_invoice_id"])), "unique", []), "sort", []), "each", [(async ($id: any) => (await BoutiqueInvoiceDues.sync(R.int($id), $payment)))]));
  }

  static vatInside($item: any, $rule: any): any {
$rule = R.s($rule); 
return ((R.same($rule, BoutiqueMoney.BEFORE_VAT) && R.t(BoutiqueInvoiceDues.inclusive($item))) ? BoutiqueMoney.rate(R.prop($item, "tax_rate")) : 0);
  }
}
R.register(BoutiqueInvoiceDues)
