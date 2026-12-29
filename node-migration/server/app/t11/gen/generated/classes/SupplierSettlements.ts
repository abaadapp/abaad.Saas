// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierInvoices } from './SupplierInvoices.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { SupplierSettlement } from './SupplierSettlement.js'
import { Contention } from './Contention.js'
import { R, F, Carbon, RuntimeException } from '../../runtime/index.js'

export class SupplierSettlements {
  static fqcn = "App\\Support\\SupplierSettlements"
  static get OPEN(): any { return R.once(this, 'OPEN', () => "مفتوحة") }
  static get TZ(): any { return R.once(this, 'TZ', () => "Asia/Muscat") }
  static get APPROVED(): any { return R.once(this, 'APPROVED', () => "معتمدة") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغاة") }
  static get PAID(): any { return R.once(this, 'PAID', () => "مسدّدة") }
  static get PARTLY_PAID(): any { return R.once(this, 'PARTLY_PAID', () => "مسدّدة جزئيًا") }

  static isReady($s: any): any {

return R.call(F.now(), "gte", [SupplierSettlements.readyAt(R.prop($s, "month"))]);
  }

  static async members($s: any, $lock: any = false): Promise<any> {
let $q: any; $lock = R.t($lock); 
$q = R.call(R.call(R.call(SupplierInvoice.query().where("business_id", R.prop($s, "business_id")), "where", ["settlement_id", R.prop($s, "id")]), "where", ["approval_status", SupplierInvoices.APPROVED]), "orderBy", ["id"]);
return (await R.call((R.t($lock) ? R.call($q, "lockForUpdate", []) : R.call($q, "with", [R.l("supplier", "branch")])), "get", []));
  }

  static async openFor($invoice: any): Promise<any> {
let $bid: any, $month: any, $try: any, $latest: any, $made: any; 
$bid = R.int(R.prop($invoice, "business_id"));
$month = R.call(Carbon.parse(R.prop($invoice, "issued_at")), "format", ["Y-m"]);
L1: for (($try = 0); (R.cmp($try, 3) < 0); (($try = R.num($try) + 1) - 1)) {
$latest = (await R.call(R.call(R.call(R.call(SupplierSettlement.query().where("business_id", $bid), "where", ["month", $month]), "orderByDesc", ["sequence"]), "lockForUpdate", []), "first", []));
if ((($latest != null) && R.same(R.prop($latest, "status"), SupplierSettlements.OPEN))) {
return $latest;
}
$made = (await Contention.attempt((($latest: any): any => (async () => (await SupplierSettlement.query().create(R.m(["business_id", $bid], ["month", $month], ["sequence", (R.t($latest) ? (R.int(R.prop($latest, "sequence")) + 1) : 1)], ["status", SupplierSettlements.OPEN])))))($latest)));
if (($made != null)) {
return $made;
}
}
R.raise(new RuntimeException(F.__("تعذّر فتح تسوية هذا الشهر — أعد المحاولة.")));
  }

  static readyAt($month: any): any {
$month = R.s($month); 
return R.call(Carbon.createFromFormat("Y-m-d H:i:s", (R.s($month) + "-01 00:00:00"), SupplierSettlements.TZ), "addMonth", []);
  }

  static async row($s: any): Promise<any> {
let $t: any, $ready: any; 
$t = (await SupplierSettlements.totals($s));
$ready = SupplierSettlements.isReady($s);
return R.m(["id", R.int(R.prop($s, "id"))], ["month", R.s(R.prop($s, "month"))], ["sequence", R.int(R.prop($s, "sequence"))], ["supplementary", (R.int(R.prop($s, "sequence")) > 1)], ["status", (await SupplierSettlements.state($s, $t))], ["stored_status", R.s(R.prop($s, "status"))], ["ready", $ready], ["ready_at", R.call(SupplierSettlements.readyAt(R.prop($s, "month")), "toIso8601String", [])], ["needs_approval", ((R.same(R.prop($s, "status"), SupplierSettlements.OPEN) && R.t($ready)) && (R.cmp(R.at($t, "count"), 0) > 0))], ["count", R.at($t, "count")], ["total", R.at($t, "total")], ["paid", R.at($t, "paid")], ["due", R.at($t, "due")], ["approved_at", R.call(R.prop($s, "approved_at"), "toIso8601String", [], true)], ["approved_total", ((R.prop($s, "approved_total") != null) ? R.num(R.prop($s, "approved_total")) : null)], ["approved_count", R.prop($s, "approved_count")]);
  }

  static async state($s: any, $totals: any = null): Promise<any> {
let $t: any; 
if (!R.same(R.prop($s, "status"), SupplierSettlements.APPROVED)) {
return SupplierSettlements.OPEN;
}
$t = ($totals ?? (await SupplierSettlements.totals($s)));
return (((R.at($t, "count") === 0)) ? SupplierSettlements.CANCELLED : ((R.cmp(R.at($t, "due"), 0.0005) <= 0)) ? SupplierSettlements.PAID : ((R.cmp(R.at($t, "paid"), 0) > 0)) ? SupplierSettlements.PARTLY_PAID : SupplierSettlements.APPROVED);
  }

  static async totals($s: any): Promise<any> {
let $m: any; 
$m = (await SupplierSettlements.members($s));
return R.m(["count", (await R.call($m, "count", []))], ["total", F.round(R.num((await R.call($m, "sum", [(($i: any): any => R.num(R.prop($i, "total")))]))), 3)], ["paid", F.round(R.num((await R.call($m, "sum", [(($i: any): any => F.min(R.num(R.prop($i, "paid")), R.num(R.prop($i, "total"))))]))), 3)], ["due", F.round(R.num((await R.call($m, "sum", [(async ($i: any) => (await R.call($i, "outstanding", [])))]))), 3)]);
  }
}
R.register(SupplierSettlements)
