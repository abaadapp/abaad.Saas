// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Carbon } from '../../runtime/index.js'
import { Hijri } from '../../native/hijri.js'

export class SeasonCycle {
  static fqcn = "App\\Support\\SeasonCycle"
  static get HIJRI(): any { return R.once(this, 'HIJRI', () => "hijri") }

  static anchor($season: any): any {

return R.m(["starts_at", R.call(R.call(R.prop($season, "starts_at"), "copy", []), "startOfDay", [])], ["ends_at", R.call(R.call(R.prop($season, "ends_at"), "copy", []), "startOfDay", [])], ["key", R.call(R.prop($season, "starts_at"), "toDateString", [])], ["cycle", R.s(R.prop(R.prop($season, "starts_at"), "year"))], ["overridden", false]);
  }

  static current($season: any, $today: any = null): any {
let $day: any, $windows: any, $w: any; 
$day = R.call(R.call(($today ?? F.today()), "copy", []), "startOfDay", []);
if (!R.t(R.prop($season, "repeats"))) {
return SeasonCycle.anchor($season);
}
$windows = SeasonCycle.windows($season, $day);
L1: for (const [, v1] of R.each($windows)) {
$w = v1;
if (R.t(R.call($day, "betweenIncluded", [R.at($w, "starts_at"), R.at($w, "ends_at")]))) {
return $w;
}
}
L2: for (const [, v2] of R.each($windows)) {
$w = v2;
if (R.t(R.call(R.at($w, "starts_at"), "gt", [$day]))) {
return $w;
}
}
return SeasonCycle.anchor($season);
  }

  static forCycle($season: any, $cycle: any): any {
let $fix: any, $s: any, $e: any, $window: any, _t1: any; $cycle = R.s($cycle); 
$fix = (R.at((R.prop($season, "cycle_overrides") ?? R.l()), $cycle) ?? null);
if ((F.is_array($fix) && (R.at($fix, "starts_at") != null && R.at($fix, "ends_at") != null))) {
$s = R.call(Carbon.parse(R.at($fix, "starts_at")), "startOfDay", []);
$e = R.call(Carbon.parse(R.at($fix, "ends_at")), "startOfDay", []);
if (R.t(R.call($e, "gte", [$s]))) {
return R.m(["starts_at", $s], ["ends_at", $e], ["key", R.call($s, "toDateString", [])], ["cycle", $cycle], ["overridden", true]);
}
}
$window = (R.t(SeasonCycle.isHijri($season)) ? SeasonCycle.hijriWindow($season, R.int($cycle)) : SeasonCycle.gregorianWindow($season, R.int($cycle)));
if (($window == null)) {
return null;
}
(_t1 = $window, $s = R.at(_t1, 0), $e = R.at(_t1, 1), _t1);
return R.m(["starts_at", $s], ["ends_at", $e], ["key", R.call($s, "toDateString", [])], ["cycle", $cycle], ["overridden", false]);
  }

  static gregorianDay($year: any, $month: any, $day: any): any {
let $last: any; $year = R.int($year); $month = R.int($month); $day = R.int($day); 
$last = R.int(R.prop(R.call(Carbon.create($year, $month, 1), "endOfMonth", []), "day"));
return R.call(Carbon.create($year, $month, F.min($day, $last)), "startOfDay", []);
  }

  static gregorianWindow($season: any, $year: any): any {
let $a: any, $b: any, $start: any, $crosses: any, $end: any; $year = R.int($year); 
$a = R.prop($season, "starts_at");
$b = R.prop($season, "ends_at");
$start = SeasonCycle.gregorianDay($year, R.prop($a, "month"), R.prop($a, "day"));
$crosses = (R.cmp(R.l(R.prop($b, "month"), R.prop($b, "day")), R.l(R.prop($a, "month"), R.prop($a, "day"))) < 0);
$end = SeasonCycle.gregorianDay(R.add($year, (R.t($crosses) ? 1 : 0)), R.prop($b, "month"), R.prop($b, "day"));
return R.l($start, $end);
  }

  static hijriWindow($season: any, $year: any): any {
let $a: any, $b: any, $start: any, $crosses: any, $end: any; $year = R.int($year); 
if (!R.t(Hijri.available())) {
return null;
}
$a = Hijri.fromGregorian(R.prop($season, "starts_at"));
$b = Hijri.fromGregorian(R.prop($season, "ends_at"));
$start = Hijri.toGregorian($year, R.at($a, "month"), R.at($a, "day"));
$crosses = (R.cmp(R.l(R.at($b, "month"), R.at($b, "day")), R.l(R.at($a, "month"), R.at($a, "day"))) < 0);
$end = Hijri.toGregorian(R.add($year, (R.t($crosses) ? 1 : 0)), R.at($b, "month"), R.at($b, "day"));
return R.l($start, $end);
  }

  static hijriYearsAround($day: any): any {
let $h: any; 
$h = R.at(Hijri.fromGregorian($day), "year");
return R.l((R.num($h) - 1), $h, R.add($h, 1));
  }

  static isHijri($season: any): any {

return (R.t(R.prop($season, "repeats")) && R.same(R.prop($season, "calendar"), SeasonCycle.HIJRI));
  }

  static windows($season: any, $day: any): any {
let $years: any, $out: any, $year: any, $w: any; 
$years = (R.t(SeasonCycle.isHijri($season)) ? SeasonCycle.hijriYearsAround($day) : R.l((R.num(R.prop($day, "year")) - 1), R.prop($day, "year"), R.add(R.prop($day, "year"), 1)));
$out = R.l();
L3: for (const [, v3] of R.each($years)) {
$year = v3;
$w = SeasonCycle.forCycle($season, R.s($year));
if (($w != null)) {
$out = R.put($out, [R.NEXT], R.cp($w));
}
}
F.usort($out, (($a: any, $b: any): any => R.cmp(R.prop(R.at($a, "starts_at"), "timestamp"), R.prop(R.at($b, "starts_at"), "timestamp"))));
return $out;
  }
}
R.register(SeasonCycle)
