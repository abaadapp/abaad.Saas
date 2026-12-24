// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformInvoiceSend } from './PlatformInvoiceSend.js'
import { R, F } from '../../runtime/index.js'

export class InvoiceSends {
  static fqcn = "App\\Support\\Platform\\InvoiceSends"

  static async applyStatus($status: any): Promise<any> {
let $id: any, $state: any, $rank: any, $row: any; 
$id = R.s((R.at($status, "id") ?? ""));
$state = R.s((R.at($status, "status") ?? ""));
$rank = R.m(["queued", 0], ["sent", 1], ["delivered", 2], ["read", 3]);
if ((($id === "") || !F.in_array($state, R.l("sent", "delivered", "read", "failed"), true))) {
return null;
}
$row = (await R.call(PlatformInvoiceSend.query().where("provider_message_id", $id), "first", []));
if (!R.t($row)) {
return null;
}
if (($state === "failed")) {
(await R.call($row, "update", [R.m(["status", "failed"], ["failed_at", F.now()], ["error", F.mb_substr(R.s((R.at(R.arr((R.at(R.at($status, "errors"), 0) ?? R.l())), "title") ?? "failed")), 0, 255)])]));
} else if ((R.cmp((R.at($rank, $state) ?? (-1)), (R.at($rank, R.prop($row, "status")) ?? (-1))) > 0)) {
(await R.call($row, "update", [R.m(["status", $state], [(R.s($state) + "_at"), F.now()])]));
}
  }
}
R.register(InvoiceSends)
