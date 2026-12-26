// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Review } from './Review.js'
import { R, F } from '../../runtime/index.js'

export class ProductReviews {
  static fqcn = "App\\Support\\Store\\ProductReviews"
  static get SHOWN(): any { return R.once(this, 'SHOWN', () => 10) }

  static async for($businessId: any, $productId: any): Promise<any> {
let $case: any, $row: any, $count: any, $distribution: any, $n: any, $list: any; $businessId = R.int($businessId); $productId = R.int($productId); 
$case = (($n: any): any => { $n = R.int($n); return ("" + "sum(case when rating = " + R.s($n) + " then 1 else 0 end) as r" + R.s($n)) });
$row = (await R.call(R.call(R.call(R.call(Review.query(), "forProductPage", [$businessId, $productId]), "selectRaw", [("count(*) as total, avg(rating) as average, " + F.implode(", ", F.array_map($case, R.l(5, 4, 3, 2, 1))))]), "toBase", []), "first", []));
$count = R.int((R.prop($row, "total") ?? 0));
$distribution = R.l();
L1: for (const [, v1] of R.each(R.l(5, 4, 3, 2, 1))) {
$n = v1;
$distribution = R.put($distribution, [$n], R.int(((await R.propd($row, ("r" + R.s($n)))) ?? 0)));
}
$list = (($count === 0) ? R.l() : R.call((await R.call((await R.call(R.call(R.call(R.call(R.call(R.call(R.call(R.call(Review.query(), "forProductPage", [$businessId, $productId]), "whereNotNull", ["comment"]), "where", ["comment", "!=", ""]), "with", ["customer:id,name"]), "latest", []), "latest", ["id"]), "take", [ProductReviews.SHOWN]), "get", [])), "map", [(async ($r: any) => R.m(["id", R.int(R.prop($r, "id"))], ["name", (await R.call($r, "displayName", []))], ["rating", F.max(1, F.min(5, R.int(R.prop($r, "rating"))))], ["comment", R.s(R.prop($r, "comment"))], ["date", R.call(F.optional(R.prop($r, "created_at")), "format", ["Y-m-d"])], ["verified", R.call($r, "verifiedPurchase", [])], ["reply", (F.filled(R.prop($r, "reply")) ? R.m(["text", R.s(R.prop($r, "reply"))], ["date", R.call(F.optional(R.prop($r, "replied_at")), "format", ["Y-m-d"])]) : null)]))])), "all", []));
return R.m(["average", (R.t($count) ? F.round(R.num(R.prop($row, "average")), 1) : 0)], ["count", $count], ["distribution", R.cp($distribution)], ["list", $list]);
  }
}
R.register(ProductReviews)
