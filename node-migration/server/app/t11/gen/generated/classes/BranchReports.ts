// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BranchStock } from './BranchStock.js'
import { Product } from './Product.js'
import { Branch } from './Branch.js'
import { R, F } from '../../runtime/index.js'

export class BranchReports {
  static fqcn = "App\\Support\\BranchReports"
  static get LATE_DAYS(): any { return R.once(this, 'LATE_DAYS', () => 2) }

  static async stockByBranch($bid: any): Promise<any> {
let $books: any, $products: any, $branches: any, $out: any, $branchId: any, $p: any, $qty: any, $row: any; $bid = R.int($bid); 
$books = (await BranchStock.books($bid));
$products = (await R.call(R.call(Product.query().where("business_id", $bid), "where", ["tracks_stock", true]), "get", [R.l("id", "name", "cost", "alert_qty", "boutique_id")]));
$branches = (await R.call(Branch.query().where("business_id", $bid), "pluck", ["id"]));
$out = R.l();
L1: for (const [, v1] of R.each($branches)) {
$branchId = v1;
$out = R.put($out, [R.int($branchId)], R.m(["quantity", 0], ["value", 0], ["low", 0], ["low_items", R.l()]));
}
L2: for (const [, v2] of R.each($products)) {
$p = v2;
L3: for (const [, v3] of R.each($branches)) {
$branchId = v3;
$qty = R.int((R.at(R.at($books, R.prop($p, "id")), $branchId) ?? 0));
($row = R.ref($out, R.int($branchId)));
$row = R.put($row, ["quantity"], R.add(R.at($row, "quantity"), $qty));
if (!R.t(R.prop($p, "boutique_id"))) {
$row = R.put($row, ["value"], R.cp(F.round(R.add(R.at($row, "value"), (R.num(R.prop($p, "cost")) * R.num($qty))), 3)));
}
if ((R.cmp($qty, R.int(R.prop($p, "alert_qty"))) < 0)) {
$row = R.put($row, ["low"], R.num(R.at($row, "low")) + 1);
$row = R.put($row, ["low_items", R.NEXT], R.m(["id", R.int(R.prop($p, "id"))], ["name", R.prop($p, "name")], ["quantity", $qty], ["alert", R.int(R.prop($p, "alert_qty"))]));
}
$row = undefined;
}
}
return $out;
  }
}
R.register(BranchReports)
