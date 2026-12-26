// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, CarbonImmutable } from '../../runtime/index.js'

export class ShopClock {
  static fqcn = "App\\Support\\Store\\ShopClock"
  static get DAYS(): any { return R.once(this, 'DAYS', () => R.m(["ar", R.l("الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت")], ["en", R.l("Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday")])) }
  static get MONTHS(): any { return R.once(this, 'MONTHS', () => R.m(["ar", R.m([1, "يناير"], [R.NEXT, "فبراير"], [R.NEXT, "مارس"], [R.NEXT, "أبريل"], [R.NEXT, "مايو"], [R.NEXT, "يونيو"], [R.NEXT, "يوليو"], [R.NEXT, "أغسطس"], [R.NEXT, "سبتمبر"], [R.NEXT, "أكتوبر"], [R.NEXT, "نوفمبر"], [R.NEXT, "ديسمبر"])], ["en", R.m([1, "January"], [R.NEXT, "February"], [R.NEXT, "March"], [R.NEXT, "April"], [R.NEXT, "May"], [R.NEXT, "June"], [R.NEXT, "July"], [R.NEXT, "August"], [R.NEXT, "September"], [R.NEXT, "October"], [R.NEXT, "November"], [R.NEXT, "December"])])) }

  static clock($h: any, $m: any, $lang: any): any {
let $pm: any, $twelve: any, $suffix: any; $h = R.int($h); $m = R.int($m); $lang = R.s($lang); 
$pm = (R.cmp($h, 12) >= 0);
$twelve = (((R.int($h) % R.int(12)) === 0) ? 12 : (R.int($h) % R.int(12)));
$suffix = ((ShopClock.lang($lang) === "en") ? (R.t($pm) ? "PM" : "AM") : (R.t($pm) ? "م" : "ص"));
return ((((R.s($twelve) + ":") + R.s(F.str_pad(R.s($m), 2, "0", 0))) + " ") + R.s($suffix));
  }

  static date($ymd: any): any {
$ymd = R.s($ymd); 
return CarbonImmutable.createFromFormat("!Y-m-d", $ymd, ShopClock.zone());
  }

  static day($at: any, $lang: any): any {
let $text: any; $lang = R.s($lang); 
$lang = ShopClock.lang($lang);
$at = R.call(CarbonImmutable.instance($at), "setTimezone", [ShopClock.zone()]);
$text = ((((R.s(R.at(R.at(ShopClock.DAYS, $lang), R.prop($at, "dayOfWeek"))) + " ") + R.s(R.prop($at, "day"))) + " ") + R.s(R.at(R.at(ShopClock.MONTHS, $lang), R.prop($at, "month"))));
return (!R.same(R.prop($at, "year"), R.prop(ShopClock.now(), "year")) ? ((R.s($text) + " ") + R.s(R.prop($at, "year"))) : $text);
  }

  static async hm($hhmm: any, $lang: any): Promise<any> {
let _t1: any, $h: any, $m: any; $hhmm = R.s($hhmm); $lang = R.s($lang); 
(_t1 = F.array_map("intval", R.add(F.explode(":", $hhmm), R.l(0, 0))), $h = R.at(_t1, 0), $m = R.at(_t1, 1), _t1);
return (await ShopClock.clock($h, $m, $lang));
  }

  static lang($lang: any): any {
$lang = R.s($lang); 
return (($lang === "en") ? "en" : "ar");
  }

  static now(): any {

return CarbonImmutable.now(ShopClock.zone());
  }

  static async range($from: any, $to: any, $lang: any): Promise<any> {
$from = R.s($from); $to = R.s($to); $lang = R.s($lang); 
return ((R.s((await ShopClock.hm($from, $lang))) + " – ") + R.s((await ShopClock.hm($to, $lang))));
  }

  static time($at: any, $lang: any): any {
$lang = R.s($lang); 
$at = R.call(CarbonImmutable.instance($at), "setTimezone", [ShopClock.zone()]);
return ShopClock.clock(R.prop($at, "hour"), R.prop($at, "minute"), $lang);
  }

  static zone(): any {

return R.s(F.config("app.timezone", "Asia/Muscat"));
  }
}
R.register(ShopClock)
