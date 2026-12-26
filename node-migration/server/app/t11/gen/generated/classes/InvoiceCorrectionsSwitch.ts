// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { ActivityLog } from './ActivityLog.js'
import { R, F } from '../../runtime/index.js'

export class InvoiceCorrectionsSwitch {
  static fqcn = "App\\Support\\InvoiceCorrectionsSwitch"
  static get TURNED_ON(): any { return R.once(this, 'TURNED_ON', () => "شغّل تعديل فواتير العملاء وتصحيحها") }
  static get KEY(): any { return R.once(this, 'KEY', () => "customer_invoice_corrections") }

  static async row(): Promise<any> {

return (await R.call(R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", InvoiceCorrectionsSwitch.KEY]), "orderByDesc", ["id"]), "first", [R.l("id", "value", "updated_at")]));
  }

  static async state(): Promise<any> {
let $readable: any, $row: any, $e: any, $history: any, $log: any, $to: any; 
$readable = true;
$row = null;
try {
$row = (await InvoiceCorrectionsSwitch.row());
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
$readable = false;
}
}
$history = R.l();
if (R.t($row)) {
L1: for (const [, v1] of R.each((await R.call(R.call(R.call(R.call(R.call(ActivityLog.query().where("subject_type", "App\\Models\\Setting"), "where", ["subject_id", R.prop($row, "id")]), "where", ["action", "settings"]), "orderByDesc", ["id"]), "limit", [5]), "get", [R.l("user_name", "description", "created_at")])))) {
$log = v1;
$to = F.str_starts_with(R.s(R.prop($log, "description")), InvoiceCorrectionsSwitch.TURNED_ON);
$history = R.put($history, [R.NEXT], R.m(["at", R.call(R.prop($log, "created_at"), "toIso8601String", [])], ["by", R.s(R.prop($log, "user_name"))], ["from", !R.t($to)], ["to", $to]));
}
}
return R.m(["on", (R.t($readable) && (R.prop($row, "value") !== "0"))], ["readable", $readable], ["changed_at", R.call(R.prop($row, "updated_at"), "toIso8601String", [], true)], ["history", R.cp($history)]);
  }
}
R.register(InvoiceCorrectionsSwitch)
