// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, InvalidArgumentException, Carbon } from '../../runtime/index.js'

export class Period {
  static fqcn = "App\\Support\\Archive\\Period"
  static get WEEKLY(): any { return R.once(this, 'WEEKLY', () => "weekly") }
  static get TYPES(): any { return R.once(this, 'TYPES', () => R.l(Period.WEEKLY, Period.MONTHLY)) }
  static get MONTHLY(): any { return R.once(this, 'MONTHLY', () => "monthly") }
  type: any
  p$start: any

  constructor($type: any, $start: any) {
void $start; $type = R.s($type); this.type = $type; this.p$start = $start; 
if (!F.in_array($type, Period.TYPES, true)) {
R.raise(new InvalidArgumentException(("" + "نوعُ أرشيفٍ لا وجود له: " + R.s($type))));
}
  }

  async end(): Promise<any> {

return R.call((await this.next()), "subSecond", []);
  }

  async endDate(): Promise<any> {

return R.call(R.call((await this.next()), "subDay", []), "startOfDay", []);
  }

  key(): any {

return (R.same(this.type, Period.WEEKLY) ? R.call(this.p$start, "isoFormat", ["GGGG-[W]WW"]) : R.call(this.p$start, "format", ["Y-m"]));
  }

  async label(): Promise<any> {
let $from: any, $to: any; 
if (R.same(this.type, Period.MONTHLY)) {
return R.call(this.p$start, "translatedFormat", ["F Y"]);
}
$from = this.p$start;
$to = (await this.endDate());
if (!R.same(R.prop($from, "year"), R.prop($to, "year"))) {
return ((R.s(R.call($from, "translatedFormat", ["j F Y"])) + " – ") + R.s(R.call($to, "translatedFormat", ["j F Y"])));
}
if (!R.same(R.prop($from, "month"), R.prop($to, "month"))) {
return ((R.s(R.call($from, "translatedFormat", ["j F"])) + " – ") + R.s(R.call($to, "translatedFormat", ["j F Y"])));
}
return ((R.s(R.call($from, "translatedFormat", ["j"])) + " – ") + R.s(R.call($to, "translatedFormat", ["j F Y"])));
  }

  async next(): Promise<any> {

return (R.same(this.type, Period.WEEKLY) ? R.call((await this.start()), "addWeek", []) : R.call((await this.start()), "addMonth", []));
  }

  start(): any {

return R.call(this.p$start, "copy", []);
  }

  static stored($type: any, $start: any): any {
let $at: any; $type = R.s($type); 
$at = (R.isA($start, "Illuminate\\Support\\Carbon") ? R.call($start, "copy", []) : Carbon.parse($start));
return new Period($type, R.call(R.call($at, "setTimezone", [Period.timezone()]), "startOfDay", []));
  }

  static timezone(): any {

return R.s(F.config("app.timezone", "UTC"));
  }
}
R.register(Period)
