// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { TillHealth } from './TillHealth.js'
import { PosPeripheral } from './PosPeripheral.js'
import { PosDevice } from './PosDevice.js'
import { PrintJob } from './PrintJob.js'
import { PrintJobs } from './PrintJobs.js'
import { R, F, Command, DB } from '../../runtime/index.js'

export class PrintingAudit extends Command {
  static fqcn = "App\\Console\\Commands\\PrintingAudit"
  static get ADVICE(): any { return R.once(this, 'ADVICE', () => R.m([TillHealth.PRINTER_ON_REVOKED_TILL, "يُسأل التاجر: إن كان هذا الجهاز بديلَ الصندوق الملغى فليُفعَّل بخيار «يحلّ محلّ» ذلك الصندوق فيعود بطابعته. وإلّا فلا شيء. لا يُنقل شيء آليًّا."], [TillHealth.STALE_TILL_HOLDS_PRINTER, "يُسأل التاجر: إن كان الجهاز الأحدث بديلًا فليُفعَّل بخيار «يحلّ محلّ». وإن كانا صندوقين فلا شيء."], [TillHealth.AMBIGUOUS_RECEIPT, "يحدّد التاجر «طابعة الإيصال» من الإعدادات. يُطبع حتى ذلك على الأقدم كما كان."], [TillHealth.SAME_NAME_PRINTER, "يتحقّق التاجر: إن كانتا الطابعة نفسها فليحذف المكرّرة أو يعطّلها. وإن كانتا طابعتين فليغيّر اسم إحداهما."], [TillHealth.RECEIPT_DISABLED, "يفعّل التاجر طابعة الإيصال أو يحدّد غيرها."], [TillHealth.INVALID_ADDRESS, "يصحّح التاجر العنوان (عنوان محلّي فقط، والمنفذ في حقله) ثم «اختبار الطابعة» من الجهاز نفسه."], [TillHealth.DUPLICATE_PRINTER, "يحذف التاجر المكرّرة أو يعطّلها بعد التأكّد أيّها تعمل."], [TillHealth.AUTO_PRINT_ELSEWHERE, "تُنقل «طباعة تلقائية بعد البيع» إلى طابعة الإيصال."], ["claim_expired", "تُفتح لوحة التجهيز: الورقة «لم تُطبع» — تُعاد أو يُؤكَّد خروجها بيد."], ["pending_stale", "يُعيَّن صندوقٌ بطابعة لفواتير العملاء في الفرع، ثم تُعاد الورقة من اللوحة."])) }
  signature: any = "pos:printing-audit\n        {--business= : متجرٌ واحد بمعرّفه}\n        {--detail : الصناديقُ ورموزُها لكلّ متجر}\n        {--json : الناتجُ JSON}"
  description: any = "تدقيق صناديق نقاط البيع وطابعاتها في كل المتاجر — قراءة فقط"

  static async collect($only: any = null): Promise<any> {
let $allDevices: any, $allPeripherals: any, $businesses: any, $summary: any, $blank: any, $classification: any, $issues: any, $detail: any, $legitimate: any, $bid: any, $devices: any, $ids: any, $peripherals: any, $printers: any, $activePrinters: any, $found: any, $till: any, $list: any, $code: any, $worst: any, $d: any, $levels: any, $level: any; if ($only != null) $only = R.int($only); 
$allDevices = R.call((await R.call(R.call(R.call(DB.table("pos_devices"), "when", [$only, (($q: any): any => R.call($q, "where", ["business_id", $only]))]), "orderBy", ["id"]), "get", [R.l("id", "business_id", "branch_id", "name", "status", "activated_at", "last_seen_at")])), "groupBy", [(($d: any): any => R.int(R.prop($d, "business_id")))]);
$allPeripherals = R.call((await R.call(R.call(R.call(R.call(DB.table("pos_peripherals"), "when", [$only, (($q: any): any => R.call($q, "where", ["business_id", $only]))]), "whereNotNull", ["pos_device_id"]), "orderBy", ["id"]), "get", [R.l("id", "business_id", "pos_device_id", "name", "type", "connection", "address", "port", "active", "auto_print", "is_receipt_printer")])), "groupBy", [(($p: any): any => R.int(R.prop($p, "business_id")))]);
$businesses = R.call(R.call(R.call($allDevices, "keys", []), "sort", []), "values", []);
$summary = R.m(["businesses_with_tills", (await R.call($businesses, "count", []))], ["active_tills", 0], ["revoked_tills", 0], ["printers_active", 0]);
$blank = R.m([TillHealth.CONFIRMED, 0], [TillHealth.SUSPECTED, 0], ["healthy", 0]);
$classification = R.m(["tills", $blank], ["businesses", $blank]);
$issues = R.l();
$detail = R.l();
$legitimate = R.m(["businesses_without_any_printer", 0], ["active_tills_without_printer_unflagged", 0]);
L1: for (const [, v1] of R.each($businesses)) {
$bid = v1;
$devices = (await R.call($allDevices, "get", [$bid]));
$ids = R.call(R.call((await R.call($devices, "pluck", ["id"])), "map", [(($id: any): any => R.int($id))]), "flip", []);
$peripherals = R.call(R.call(F.collect((await R.call($allPeripherals, "get", [$bid, R.l()]))), "filter", [(($ids: any): any => (($p: any): any => R.call($ids, "has", [R.int(R.prop($p, "pos_device_id"))])))($ids)]), "values", []);
$printers = R.call($peripherals, "where", ["type", PosPeripheral.PRINTER]);
$activePrinters = R.call($printers, "filter", [(($p: any): any => R.t(R.prop($p, "active")))]);
$summary = R.put($summary, ["active_tills"], R.add(R.at($summary, "active_tills"), (await R.call(R.call($devices, "where", ["status", PosDevice.ACTIVE]), "count", []))));
$summary = R.put($summary, ["revoked_tills"], R.add(R.at($summary, "revoked_tills"), (await R.call(R.call($devices, "where", ["status", "!=", PosDevice.ACTIVE]), "count", []))));
$summary = R.put($summary, ["printers_active"], R.add(R.at($summary, "printers_active"), (await R.call($activePrinters, "count", []))));
if (R.t(R.call($printers, "isEmpty", []))) {
$legitimate = R.put($legitimate, ["businesses_without_any_printer"], R.num(R.at($legitimate, "businesses_without_any_printer")) + 1);
}
$found = (await TillHealth.assess($devices, $peripherals));
L2: for (const [k2, v2] of R.each($found)) {
$till = k2;
$list = v2;
L3: for (const [, v3] of R.each(R.call((await R.call(F.collect($list), "pluck", ["code"])), "unique", []))) {
$code = v3;
$issues = R.put($issues, [$code, "level"], R.cp(R.at(TillHealth.LEVELS, $code)));
$issues = R.put($issues, [$code, "tills"], R.cp(R.add((R.at(R.at($issues, $code), "tills") ?? 0), 1)));
$issues = R.put($issues, [$code, "business_ids", $bid], true);
$detail = R.put($detail, [$bid, $till, R.NEXT], R.cp($code));
}
}
$worst = "healthy";
L4: for (const [, v4] of R.each(R.call($devices, "where", ["status", PosDevice.ACTIVE]))) {
$d = v4;
$levels = (await R.call(F.collect((R.at($found, R.int(R.prop($d, "id"))) ?? R.l())), "pluck", ["level"]));
$level = (R.t(R.call($levels, "contains", [TillHealth.CONFIRMED])) ? TillHealth.CONFIRMED : (R.t(R.call($levels, "isNotEmpty", [])) ? TillHealth.SUSPECTED : "healthy"));
$classification = R.put($classification, ["tills", $level], R.num(R.at(R.at($classification, "tills"), $level)) + 1);
if ((R.same($level, TillHealth.CONFIRMED) || (R.same($level, TillHealth.SUSPECTED) && ($worst === "healthy")))) {
$worst = $level;
}
}
$classification = R.put($classification, ["businesses", $worst], R.num(R.at(R.at($classification, "businesses"), $worst)) + 1);
if (R.t(R.call($printers, "isNotEmpty", []))) {
$legitimate = R.put($legitimate, ["active_tills_without_printer_unflagged"], R.add(R.at($legitimate, "active_tills_without_printer_unflagged"), (await R.call(R.call(R.call($devices, "where", ["status", PosDevice.ACTIVE]), "filter", [(($found: any, $activePrinters: any): any => (($d: any): any => (!(R.at($found, R.int(R.prop($d, "id"))) != null) && R.t(R.call(R.call($activePrinters, "where", ["pos_device_id", R.prop($d, "id")]), "isEmpty", [])))))($found, $activePrinters)]), "count", []))));
}
}
$issues = R.cp(R.call(R.call(R.call(F.collect(R.cp($issues)), "map", [(($i: any, $code: any): any => R.m(["level", R.at($i, "level")], ["tills", R.at($i, "tills")], ["businesses", F.count(R.at($i, "business_ids"))], ["advice", (R.at(PrintingAudit.ADVICE, $code) ?? "")]))]), "sortKeys", []), "all", []));
return R.m(["summary", R.cp($summary)], ["classification", R.cp($classification)], ["issues", R.cp($issues)], ["queue", (await PrintingAudit.queue($only))], ["legitimate", R.cp($legitimate)], ["detail", R.cp($detail)]);
  }

  static async queue($only: any): Promise<any> {
let $base: any, $claimed: any, $pending: any; if ($only != null) $only = R.int($only); 
$base = ((): any => R.call(DB.table("print_jobs"), "when", [$only, (($q: any): any => R.call($q, "where", ["business_id", $only]))]));
$claimed = R.call(R.call($base(), "where", ["status", PrintJob.CLAIMED]), "where", ["claim_expires_at", "<", F.now()]);
$pending = R.call(R.call($base(), "where", ["status", PrintJob.PENDING]), "where", ["updated_at", "<", R.call(F.now(), "subHours", [PrintJobs.PENDING_HOURS])]);
return R.m(["claim_expired", R.m(["jobs", (await R.call(R.clone($claimed), "count", []))], ["businesses", (await R.call(R.call(R.clone($claimed), "distinct", []), "count", ["business_id"]))], ["advice", R.at(PrintingAudit.ADVICE, "claim_expired")])], ["pending_stale", R.m(["jobs", (await R.call(R.clone($pending), "count", []))], ["businesses", (await R.call(R.call(R.clone($pending), "distinct", []), "count", ["business_id"]))], ["advice", R.at(PrintingAudit.ADVICE, "pending_stale")])]);
  }

  static readOnly($work: any): any {

return DB.transaction(async () => { await DB.statement("SET TRANSACTION READ ONLY"); await DB.statement("SET LOCAL statement_timeout = 30000"); return $work() })
  }
}
R.register(PrintingAudit)
