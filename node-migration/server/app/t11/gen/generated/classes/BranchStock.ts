// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Contention } from './Contention.js'
import { Branch } from './Branch.js'
import { R, F, DB } from '../../runtime/index.js'

export class BranchStock extends R.Model {
  static fqcn = "App\\Models\\BranchStock"
  static meta = {"table":"branch_stocks","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\BranchStock","foreign":"branch_stock_id","fillable":[],"with":[],"appends":[],"events":false}

  static async adjust($businessId: any, $branchId: any, $productId: any, $delta: any): Promise<any> {
let $apply: any, $created: any; $businessId = R.int($businessId); if ($branchId != null) $branchId = R.int($branchId); $productId = R.int($productId); $delta = R.int($delta); 
if ((!R.t($branchId) || ($delta === 0))) {
return null;
}
$apply = (async () => (await R.call(R.call(BranchStock.query().where("branch_id", $branchId), "where", ["product_id", $productId]), "update", [R.m(["quantity", DB.raw(("quantity + " + R.s($delta)))], ["updated_at", F.now()])])));
if (R.t((await $apply()))) {
return null;
}
$created = (await Contention.attempt((async () => (await BranchStock.query().create(R.m(["business_id", $businessId], ["branch_id", $branchId], ["product_id", $productId], ["quantity", $delta]))))));
if (($created == null)) {
(await $apply());
}
  }

  static async draw($branchId: any, $productId: any, $amount: any): Promise<any> {
$branchId = R.int($branchId); $productId = R.int($productId); $amount = R.int($amount); 
if ((R.cmp($amount, 0) <= 0)) {
return true;
}
return (R.cmp((await R.call(R.call(R.call(BranchStock.query().where("branch_id", $branchId), "where", ["product_id", $productId]), "where", ["quantity", ">=", $amount]), "update", [R.m(["quantity", DB.raw(("quantity - " + R.s($amount)))], ["updated_at", F.now()])])), 0) > 0);
  }

  static async ensureAllocated($businessId: any, $productId: any, $quantity: any): Promise<any> {
let $mainBranch: any; $businessId = R.int($businessId); $productId = R.int($productId); $quantity = R.int($quantity); 
if (R.t((await R.call(BranchStock.query().where("product_id", $productId), "exists", [])))) {
return null;
}
$mainBranch = (await R.call(R.call(Branch.query().where("business_id", $businessId), "orderBy", ["id"]), "value", ["id"]));
if (!R.t($mainBranch)) {
return null;
}
(await Contention.attempt((async () => (await BranchStock.query().create(R.m(["business_id", $businessId], ["branch_id", $mainBranch], ["product_id", $productId], ["quantity", $quantity]))))));
  }
}
R.register(BranchStock)
