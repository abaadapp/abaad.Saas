// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class Paper {
  static fqcn = "App\\Support\\Paper"

  static async crNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.trim(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "cr_number"]), "value", ["value"]))));
  }

  static dirOf($text: any, $neutral: any = null): any {
let _t1: any, $ch: any, $c: any; if ($text != null) $text = R.s($text); if ($neutral != null) $neutral = R.s($neutral); 
L1: for (const [, v1] of R.each((R.t(_t1 = F.preg_split("//u", R.s($text), (-1), 1)) ? _t1 : R.l()))) {
$ch = v1;
$c = F.mb_ord($ch, "UTF-8");
if (($c === false)) {
continue L1;
}
if ((((R.cmp($c, 1632) >= 0) && (R.cmp($c, 1641) <= 0)) || ((R.cmp($c, 1776) >= 0) && (R.cmp($c, 1785) <= 0)))) {
continue L1;
}
if (((((R.cmp($c, 1424) >= 0) && (R.cmp($c, 2303) <= 0)) || ((R.cmp($c, 64285) >= 0) && (R.cmp($c, 65023) <= 0))) || ((R.cmp($c, 65136) >= 0) && (R.cmp($c, 65279) <= 0)))) {
return "rtl";
}
if (((((R.cmp($c, 65) >= 0) && (R.cmp($c, 90) <= 0)) || ((R.cmp($c, 97) >= 0) && (R.cmp($c, 122) <= 0))) || ((R.cmp($c, 192) >= 0) && (R.cmp($c, 591) <= 0)))) {
return "ltr";
}
}
return ($neutral ?? (R.t(Paper.rtl()) ? "rtl" : "ltr"));
  }

  static rtl(): any {

return (R.call(F.app(), "getLocale", []) !== "en");
  }

  static async vatNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return F.trim(R.s((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", "vat_number"]), "value", ["value"]))));
  }
}
R.register(Paper)
