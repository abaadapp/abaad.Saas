// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SignupRequestSend } from './SignupRequestSend.js'
import { SignupRequest } from './SignupRequest.js'
import { R, F, Cache } from '../../runtime/index.js'

export class SignupQuoteWhatsApp {
  static fqcn = "App\\Support\\Signup\\SignupQuoteWhatsApp"

  static async applyStatus($status: any): Promise<any> {
let $id: any, $state: any, $rank: any, $row: any, $waiting: any, $held: any, $stamp: any; 
$id = R.s((R.at($status, "id") ?? ""));
$state = R.s((R.at($status, "status") ?? ""));
$rank = R.m(["queued", 0], ["sent", 1], ["delivered", 2], ["read", 3]);
if ((($id === "") || !F.in_array($state, R.l("sent", "delivered", "read", "failed"), true))) {
return null;
}
$row = (await R.call(SignupRequestSend.query().where("provider_message_id", $id), "first", []));
if (!R.t($row)) {
$waiting = (await R.call(R.call(R.call(SignupRequestSend.query().where("status", "queued"), "whereNull", ["provider_message_id"]), "where", ["created_at", ">=", R.call(F.now(), "subMinutes", [10])]), "exists", []));
if (R.t($waiting)) {
$held = R.cp(R.arr((await Cache.get(SignupQuoteWhatsApp.statusKey($id), R.l()))));
$held = R.put($held, [R.NEXT], R.m(["id", $id], ["status", $state], ["errors", (R.at($status, "errors") ?? null)]));
(await Cache.put(SignupQuoteWhatsApp.statusKey($id), R.cp($held), R.call(F.now(), "addMinutes", [10])));
}
return null;
}
$stamp = R.at(R.m(["sent", "sent_at"], ["delivered", "delivered_at"], ["read", "read_at"], ["failed", "failed_at"]), $state);
if (($state === "failed")) {
(await R.call($row, "update", [R.m(["status", "failed"], ["failed_at", F.now()], ["error", F.mb_substr(R.s((R.at(R.arr((R.at(R.at($status, "errors"), 0) ?? R.l())), "title") ?? "failed")), 0, 255)])]));
} else if ((R.cmp((R.at($rank, $state) ?? (-1)), (R.at($rank, R.prop($row, "status")) ?? (-1))) > 0)) {
(await R.call($row, "update", [R.m(["status", $state], [$stamp, F.now()])]));
} else {
return null;
}
(await SignupQuoteWhatsApp.lift($row));
  }

  static async lift($row: any): Promise<any> {
let $latest: any; 
$latest = (await R.call(R.call(SignupRequestSend.query().where("signup_request_id", R.prop($row, "signup_request_id")), "latest", ["id"]), "first", []));
if ((R.t($latest) && R.same(R.prop($latest, "id"), R.prop($row, "id")))) {
(await R.call(SignupRequest.query().whereKey(R.prop($row, "signup_request_id")), "update", [R.m(["send_status", R.prop((await R.call($row, "fresh", [])), "status")])]));
}
  }

  static statusKey($id: any): any {
$id = R.s($id); 
return ("signup-quote-status:" + R.s(F.hash("sha256", $id)));
  }
}
R.register(SignupQuoteWhatsApp)
