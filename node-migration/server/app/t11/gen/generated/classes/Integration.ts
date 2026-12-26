// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class Integration {
  static fqcn = "App\\Support\\Integration"

  static step($key: any, $label: any, $done: any, $detail: any = null, $fix: any = null, $theirs: any = false): any {
$key = R.s($key); $label = R.s($label); $done = R.t($done); if ($detail != null) $detail = R.s($detail); if ($fix != null) $fix = R.s($fix); $theirs = R.t($theirs); 
return R.m(["key", $key], ["label", F.__($label)], ["done", $done], ["detail", (R.t($done) ? $detail : null)], ["fix", (R.t($done) ? null : (($fix == null) ? null : F.__($fix)))], ["theirs", $theirs]);
  }
}
R.register(Integration)
