// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class DocumentForms {
  static fqcn = "App\\Support\\DocumentForms"
  static get INPUTS(): any { return R.once(this, 'INPUTS', () => R.l("field", "checks", "table", "yesno")) }

  static asksClient($form: any): any {
let $part: any; 
L1: for (const [, v1] of R.each(DocumentForms.inputs($form, "client"))) {
$part = v1;
if ((R.at($part, "kind") === "field")) {
return true;
}
}
return false;
  }

  static inputs($form: any, $by: any): any {
let $out: any, $section: any, $part: any; $by = R.s($by); 
$out = R.l();
L2: for (const [, v2] of R.each((R.at($form, "sections") ?? R.l()))) {
$section = v2;
if (!!R.t(R.at($section, "after"))) {
continue L2;
}
L3: for (const [, v3] of R.each((R.at($section, "parts") ?? R.l()))) {
$part = v3;
if ((F.in_array((R.at($part, "kind") ?? ""), DocumentForms.INPUTS, true) && R.same((R.at($part, "by") ?? ""), $by))) {
$out = R.put($out, [R.NEXT], R.cp($part));
}
}
}
return $out;
  }

  static showsAmount($form: any): any {
let $section: any, $part: any; 
L4: for (const [, v4] of R.each((R.at($form, "sections") ?? R.l()))) {
$section = v4;
L5: for (const [, v5] of R.each((R.at($section, "parts") ?? R.l()))) {
$part = v5;
if (((R.at($part, "kind") ?? "") === "amount")) {
return true;
}
}
}
return false;
  }
}
R.register(DocumentForms)
