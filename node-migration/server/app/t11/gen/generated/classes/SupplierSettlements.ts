// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SupplierSettlement } from './SupplierSettlement.js'
import { Contention } from './Contention.js'
import { R, F, Carbon, RuntimeException } from '../../runtime/index.js'

export class SupplierSettlements {
  static fqcn = "App\\Support\\SupplierSettlements"
  static get OPEN(): any { return R.once(this, 'OPEN', () => "مفتوحة") }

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
}
R.register(SupplierSettlements)
