// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerPaymentLink } from './CustomerPaymentLink.js'
import { Amount } from './Amount.js'
import { R, F, DB } from '../../runtime/index.js'

export class PaymobRefunds {
  static fqcn = "App\\Support\\PaymobRefunds"

  static flagged($meta: any): any {

return (F.filled((R.at($meta, "provider_refund") ?? null)) || !R.same(R.arr((R.at($meta, "provider_refunds") ?? R.l())), R.l()));
  }

  static async linkCases($businessId: any, $limit: any = null): Promise<any> {
$businessId = R.int($businessId); if ($limit != null) $limit = R.int($limit); 
return R.call(R.call(R.call(R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(DB.table("customer_payment_links as l"), "join", ["customer_payments as p", (($j: any): any => R.call(R.call($j, "on", ["p.id", "=", "l.customer_payment_id"]), "on", ["p.business_id", "=", "l.business_id"]))]), "leftJoin", ["customer_invoices as i", (($j: any): any => R.call(R.call($j, "on", ["i.id", "=", "l.customer_invoice_id"]), "on", ["i.business_id", "=", "l.business_id"]))]), "leftJoin", ["customers as c", (($j: any): any => R.call(R.call($j, "on", ["c.id", "=", "l.customer_id"]), "on", ["c.business_id", "=", "l.business_id"]))]), "where", ["l.business_id", $businessId]), "where", ["l.status", CustomerPaymentLink.PAID]), "where", ["l.is_live", true]), "whereNull", ["p.cancelled_at"]), "whereNotNull", ["l.meta"]), "orderByDesc", ["l.paid_at"]), "orderByDesc", ["l.id"]), "get", [R.l("l.id", "l.amount", "l.currency", "l.meta", "l.customer_invoice_id", "i.number as invoice", "i.branch_id", "c.name as customer", "p.number as payment")])), "map", [(async ($r: any) => { let _t1c1: any, $meta: any; $meta = (F.is_string(R.prop($r, "meta")) ? (R.t(_t1c1 = F.json_decode(R.prop($r, "meta"), true)) ? _t1c1 : R.l()) : R.arr(R.prop($r, "meta")));
return (R.t(PaymobRefunds.flagged($meta)) ? R.m(["id", R.int(R.prop($r, "id"))], ["invoice_id", ((R.prop($r, "customer_invoice_id") != null) ? R.int(R.prop($r, "customer_invoice_id")) : null)], ["invoice", (await R.prop($r, "invoice"))], ["customer", (await R.prop($r, "customer"))], ["payment", (await R.prop($r, "payment"))], ["branch_id", ((R.prop($r, "branch_id") != null) ? R.int(R.prop($r, "branch_id")) : null)], ["amount", F.round(R.num(R.prop($r, "amount")), 3)], ["refunded", PaymobRefunds.refunded(R.num(R.prop($r, "amount")), R.s(R.prop($r, "currency")), $meta)]) : null); })])), "filter", []), "when", [($limit != null), (($c: any): any => R.call($c, "take", [$limit]))]), "values", []), "all", []);
  }

  static refunded($amount: any, $currency: any, $meta: any): any {
let $cents: any; $amount = R.num($amount); $currency = R.s($currency); 
if (((R.at($meta, "provider_refund") ?? null) === "voided")) {
return F.round($amount, 3);
}
$cents = F.array_sum(F.array_map("intval", R.arr((R.at($meta, "provider_refunds") ?? R.l()))));
if ((R.cmp($cents, 0) > 0)) {
return F.round(F.min($amount, Amount.fromMinor($cents, $currency)), 3);
}
return (F.filled((R.at($meta, "provider_refund") ?? null)) ? null : 0);
  }
}
R.register(PaymobRefunds)
