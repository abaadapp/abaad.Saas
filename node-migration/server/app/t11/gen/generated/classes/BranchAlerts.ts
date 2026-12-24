// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BranchSupplyRequest } from './BranchSupplyRequest.js'
import { Permissions } from './Permissions.js'
import { BranchTransfer } from './BranchTransfer.js'
import { BranchReports } from './BranchReports.js'
import { BranchTransfers } from './BranchTransfers.js'
import { Branch } from './Branch.js'
import { R, F } from '../../runtime/index.js'

export class BranchAlerts {
  static fqcn = "App\\Support\\BranchAlerts"
  static get REPEATED(): any { return R.once(this, 'REPEATED', () => 2) }

  static async for($user: any, $limit: any): Promise<any> {
let $bid: any, $out: any, $r: any, $open: any, $t: any, _t1: any, _t2: any, $key: any, $item: any, $branch: any, $gaps: any, $branchId: any, $rows: any, $names: any, $count: any, $stock: any; $limit = R.int($limit); 
$bid = R.int(R.prop($user, "business_id"));
$out = R.l();
L1: for (const [, v1] of R.each((await R.call(R.call(R.call(R.call(BranchSupplyRequest.query().where("business_id", $bid), "where", ["status", BranchSupplyRequest.PENDING]), "orderBy", ["id"]), "limit", [$limit]), "get", [])))) {
$r = v1;
$out = R.put($out, [("branch-supply-" + R.s(R.prop($r, "id")))], R.m(["text", F.__("طلب تزويد ينتظر الموافقة: :n — :b", R.m(["n", R.prop($r, "number")], ["b", R.prop($r, "branch_name")]))], ["time", R.call(F.optional(R.prop($r, "created_at")), "format", ["Y-m-d"])], ["section", "inventory"], ["action", Permissions.TRANSFER_APPROVE], ["icon", "package-plus"], ["color", "warning"], ["url", F.route("admin.inventory.supply.show", R.prop($r, "id"))]));
}
$open = (await R.call(R.call(R.call(R.call(BranchTransfer.query().where("business_id", $bid), "whereIn", ["status", BranchTransfer.OPEN]), "orderBy", ["id"]), "limit", [(R.num($limit) * 4)]), "get", []));
L2: for (const [, v2] of R.each($open)) {
$t = v2;
(_t1 = (_t2 = R.prop($t, "status"), (R.same(_t2, BranchTransfer.PENDING)) ? R.l("branch-approve-", R.m(["text", F.__("طلب نقل ينتظر الموافقة: :n (:from ← :to)", BranchAlerts.names($t))], ["action", Permissions.TRANSFER_APPROVE], ["branch", R.prop($t, "from_branch_id")], ["icon", "clipboard-check"], ["color", "warning"])) : (R.same(_t2, BranchTransfer.APPROVED) || R.same(_t2, BranchTransfer.PREPARING)) ? R.l("branch-dispatch-", R.m(["text", F.__("سند نقل ينتظر الإرسال: :n (:from ← :to)", BranchAlerts.names($t))], ["action", Permissions.TRANSFER_DISPATCH], ["branch", R.prop($t, "from_branch_id")], ["icon", "truck"], ["color", "info"])) : (R.same(_t2, BranchTransfer.IN_TRANSIT)) ? ((R.t(R.prop($t, "dispatched_at")) && R.t(R.call(R.prop($t, "dispatched_at"), "lt", [R.call(F.now(), "subDays", [BranchReports.LATE_DAYS])]))) ? R.l("branch-late-", R.m(["text", F.__("سند مرسل لم يُؤكَّد استلامه منذ :d يوم: :n (:from ← :to)", R.add(BranchAlerts.names($t), R.m(["d", R.int(R.call(R.prop($t, "dispatched_at"), "diffInDays", [F.now()]))])))], ["action", Permissions.TRANSFER_RECEIVE], ["branch", R.prop($t, "to_branch_id")], ["icon", "clock"], ["color", "danger"])) : R.l(null, null)) : (R.same(_t2, BranchTransfer.DISCREPANCY)) ? R.l("branch-gap-", R.m(["text", F.__("فرق بين المرسل والمستلم بانتظار المعالجة: :n (:from ← :to)", BranchAlerts.names($t))], ["action", Permissions.TRANSFER_RESOLVE], ["branch", null], ["icon", "alert-triangle"], ["color", "danger"])) : R.l(null, null)), $key = R.at(_t1, 0), $item = R.at(_t1, 1), _t1);
if (($key == null)) {
continue L2;
}
$branch = R.at($item, "branch");
R.unset($item, ["branch"]);
if (!R.t((($branch == null) ? (await BranchTransfers.covers($user, R.prop($t, "from_branch_id"), R.prop($t, "to_branch_id"))) : (await BranchTransfers.covers($user, $branch))))) {
continue L2;
}
$out = R.put($out, [(R.s($key) + R.s(R.prop($t, "id")))], R.cp(R.add($item, R.m(["time", R.call(F.optional(R.prop($t, "updated_at")), "format", ["Y-m-d"])], ["section", "inventory"], ["url", F.route("admin.inventory.transfers.show", R.prop($t, "id"))]))));
}
L3: for (const [, v3] of R.each((await R.call(R.call(R.call(R.call(R.call(R.call(BranchTransfer.query().where("business_id", $bid), "where", ["status", BranchTransfer.REJECTED]), "where", ["requested_by", R.prop($user, "id")]), "where", ["closed_at", ">=", R.call(F.now(), "subDays", [7])]), "orderByDesc", ["id"]), "limit", [$limit]), "get", [])))) {
$t = v3;
$out = R.put($out, [("branch-rejected-" + R.s(R.prop($t, "id")))], R.m(["text", F.__("رُفض طلب النقل :n: :reason", R.m(["n", R.prop($t, "number")], ["reason", R.s(R.prop($t, "decision_reason"))]))], ["time", R.call(F.optional(R.prop($t, "closed_at")), "format", ["Y-m-d"])], ["section", "inventory"], ["icon", "x-circle"], ["color", "danger"], ["url", F.route("admin.inventory.transfers.show", R.prop($t, "id"))]));
}
if (R.t((await R.call($user, "may", [Permissions.TRANSFER_RESOLVE])))) {
$gaps = R.call((await R.call(R.call(R.call(R.call(BranchTransfer.query().where("business_id", $bid), "whereNotNull", ["received_at"]), "where", ["received_at", ">=", R.call(F.now(), "subDays", [30])]), "whereHas", ["lines", (($q: any): any => R.call($q, "whereColumn", ["received_qty", "<", "sent_qty"]))]), "get", [R.l("id", "to_branch_id", "to_branch_name")])), "groupBy", ["to_branch_id"]);
L4: for (const [k4, v4] of R.each($gaps)) {
$branchId = k4;
$rows = v4;
if (((R.cmp((await R.call($rows, "count", [])), BranchAlerts.REPEATED) >= 0) && R.t((await BranchTransfers.covers($user, R.int($branchId)))))) {
$out = R.put($out, [("branch-repeat-" + R.s($branchId))], R.m(["text", F.__("فروقات متكررة في استلام :b: :n سندات خلال 30 يومًا", R.m(["b", R.prop((await R.call($rows, "first", [])), "to_branch_name")], ["n", (await R.call($rows, "count", []))]))], ["time", F.__("تنبيه فروع")], ["section", "inventory"], ["icon", "alert-octagon"], ["color", "danger"], ["url", F.route("admin.inventory.transfers", R.m(["branch", $branchId]))]));
}
}
}
$names = (await R.call(Branch.query().where("business_id", $bid), "pluck", ["name", "id"]));
if ((R.cmp((await R.call($names, "count", [])), 2) < 0)) {
return $out;
}
$count = 0;
L5: for (const [k5, v5] of R.each((await BranchReports.stockByBranch($bid)))) {
$branchId = k5;
$stock = v5;
if (!R.t((await BranchTransfers.covers($user, $branchId)))) {
continue L5;
}
L6: for (const [, v6] of R.each(R.at($stock, "low_items"))) {
$item = R.cp(v6);
if ((R.cmp($count, $limit) >= 0)) {
break L5;
}
$out = R.put($out, [((("branch-low-" + R.s($branchId)) + "-") + R.s(R.at($item, "id")))], R.m(["text", F.__("مخزون منخفض في :b: :name (:qty من :alert)", R.m(["b", (R.at($names, $branchId) ?? "—")], ["name", R.at($item, "name")], ["qty", R.at($item, "quantity")], ["alert", R.at($item, "alert")]))], ["time", F.__("تنبيه فروع")], ["section", "inventory"], ["icon", "alert-triangle"], ["color", ((R.cmp(R.at($item, "quantity"), 0) <= 0) ? "danger" : "warning")], ["url", F.route("admin.inventory.index")]));
(($count = R.num($count) + 1) - 1);
}
}
return $out;
  }

  static names($t: any): any {

return R.m(["n", R.prop($t, "number")], ["from", R.prop($t, "from_branch_name")], ["to", R.prop($t, "to_branch_name")]);
  }
}
R.register(BranchAlerts)
