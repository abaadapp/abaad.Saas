// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { TillHealth } from './TillHealth.js'
import { PrintingAudit } from './PrintingAudit.js'
import { R, F, Command, Cache, Log } from '../../runtime/index.js'

export class PrintingWatch extends Command {
  static fqcn = "App\\Console\\Commands\\PrintingWatch"
  static get KEY(): any { return R.once(this, 'KEY', () => "pos:printing-watch:confirmed") }
  signature: any = "pos:printing-watch"
  description: any = "المراقبة اليومية لصحة الصناديق وطابعاتها — مطفأة إلا بموافقة المالك"

  static fingerprint($report: any): any {
let $confirmed: any, $bid: any, $tills: any, $till: any, $codes: any, $code: any, $kind: any, $queue: any; 
$confirmed = R.l();
L1: for (const [k1, v1] of R.each(R.at($report, "detail"))) {
$bid = k1;
$tills = v1;
L2: for (const [k2, v2] of R.each($tills)) {
$till = k2;
$codes = v2;
L3: for (const [, v3] of R.each($codes)) {
$code = v3;
if (R.same(R.at(TillHealth.LEVELS, $code), TillHealth.CONFIRMED)) {
$confirmed = R.put($confirmed, [R.NEXT], ((((R.s($bid) + ":") + R.s($till)) + ":") + R.s($code)));
}
}
}
}
L4: for (const [k4, v4] of R.each(R.at($report, "queue"))) {
$kind = k4;
$queue = v4;
if ((R.cmp(R.at($queue, "jobs"), 0) > 0)) {
$confirmed = R.put($confirmed, [R.NEXT], ((("queue:" + R.s($kind)) + ":") + R.s(R.at($queue, "jobs"))));
}
}
F.sort($confirmed);
return F.hash("sha256", F.implode("|", R.cp($confirmed)));
  }

  async handle(): Promise<any> {
let $store: any, $report: any, $now: any, $cache: any; 
if (!R.t(F.config("pos.daily_printing_audit"))) {
this.line(F.__("المراقبة اليومية مطفأة (POS_PRINTING_AUDIT_ENABLED). لم يُقرأ شيء."));
return PrintingWatch.SUCCESS;
}
$store = R.s(F.config("pos.printing_watch_store", "file"));
if ((F.config(("" + "cache.stores." + R.s($store) + ".driver")) === "database")) {
this.error(F.__("مخزن المراقبة «:store» في القاعدة — اختر مخزنًا غيرها (POS_PRINTING_WATCH_STORE).", R.m(["store", $store])));
return PrintingWatch.FAILURE;
}
$report = (await PrintingAudit.readOnly((async () => (await PrintingAudit.collect()))));
$now = PrintingWatch.fingerprint($report);
$cache = Cache.store($store);
if (R.same((await R.call($cache, "get", [PrintingWatch.KEY])), $now)) {
return PrintingWatch.SUCCESS;
}
R.call($cache, "forever", [PrintingWatch.KEY, $now]);
Log.warning("pos.printing-health changed", R.m(["confirmed_tills_by_code", R.call(R.call(R.call(F.collect(R.at($report, "issues")), "filter", [(($i: any): any => R.same(R.at($i, "level"), TillHealth.CONFIRMED))]), "map", [(($i: any): any => R.at($i, "tills"))]), "all", [])], ["suspected_tills_by_code", R.call(R.call(R.call(F.collect(R.at($report, "issues")), "filter", [(($i: any): any => R.same(R.at($i, "level"), TillHealth.SUSPECTED))]), "map", [(($i: any): any => R.at($i, "tills"))]), "all", [])], ["stuck_jobs", R.call(R.call(F.collect(R.at($report, "queue")), "map", [(($q: any): any => R.at($q, "jobs"))]), "all", [])], ["businesses_confirmed", R.at(R.at(R.at($report, "classification"), "businesses"), TillHealth.CONFIRMED)]));
this.line("changed");
return PrintingWatch.SUCCESS;
  }
}
R.register(PrintingWatch)
