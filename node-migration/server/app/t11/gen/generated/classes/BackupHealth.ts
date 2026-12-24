// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, CarbonImmutable } from '../../runtime/index.js'

export class BackupHealth {
  static fqcn = "App\\Support\\BackupHealth"
  static get STALE_HOURS(): any { return R.once(this, 'STALE_HOURS', () => 36) }

  static documents($path: any = null): any {
let $line: any, $status: any, $m: any; if ($path != null) $path = R.s($path); 
$path ??= BackupHealth.path();
if ((!R.t(F.is_file($path)) || !R.t(F.is_readable($path)))) {
return null;
}
L1: for (const [, v1] of R.each(F.preg_split("/\\R/", F.trim(R.s(F.file_get_contents($path)))))) {
$line = v1;
if (!F.str_starts_with($line, "DOCS ")) {
continue L1;
}
$status = F.substr($line, 5);
if (F.str_starts_with($status, "OK ")) {
return null;
}
F.preg_match("/(\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d):\\d\\d$/", $status, (m: any) => ($m = m));
return R.m(["state", (F.str_starts_with($status, "INCONSISTENT ") ? "inconsistent" : "failed")], ["at", (R.at($m, 1) ?? null)]);
}
return null;
  }

  static path(): any {

return R.s(F.config("backup_status.path", F.storage_path("app/backup-status.txt")));
  }

  static problem($now: any = null, $path: any = null): any {
let $lines: any, $status: any, $lastOk: any, $line: any, $m: any, $at: any, $failed: any; if ($path != null) $path = R.s($path); 
$path ??= BackupHealth.path();
if ((!R.t(F.is_file($path)) || !R.t(F.is_readable($path)))) {
return null;
}
$now ??= CarbonImmutable.now("UTC");
$lines = F.preg_split("/\\R/", F.trim(R.s(F.file_get_contents($path))));
$status = (R.at($lines, 0) ?? "");
$lastOk = null;
L2: for (const [, v2] of R.each($lines)) {
$line = v2;
if (F.str_starts_with($line, "LAST_OK ")) {
$lastOk = F.trim(F.substr($line, 8));
}
}
if ((($lastOk == null) && R.t(F.preg_match("/^OK .* (\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d)$/", $status, (m: any) => ($m = m))))) {
$lastOk = R.at($m, 1);
}
try {
$at = (R.t($lastOk) ? CarbonImmutable.parse($lastOk, "UTC") : null);
} catch (err: any) {
R.fatal(err);
{
$at = null;
}
}
if ((($at != null) && R.t(R.call($at, "greaterThan", [R.call($now, "subHours", [BackupHealth.STALE_HOURS])])))) {
return null;
}
$failed = F.str_starts_with($status, "FAIL ");
return R.m(["reason", (R.t($failed) ? "failed" : "stale")], ["last_ok", R.call($at, "format", ["Y-m-d H:i"], true)], ["detail", (R.t($failed) ? (R.at(F.explode(" ", $status), 1) ?? "") : "")]);
  }
}
R.register(BackupHealth)
