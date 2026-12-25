// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, Cache } from '../../runtime/index.js'

export class LiveStamp {
  static fqcn = "App\\Support\\LiveStamp"
  static get PREFIX(): any { return R.once(this, 'PREFIX', () => "live-stamp:") }
  static get _dirty(): any { return R.sget(this, 'dirty', () => R.l()) }
  static set _dirty(v: any) { R.sset(this, 'dirty', v) }

  static async current($businessId: any): Promise<any> {
let $values: any; $businessId = R.int($businessId); 
try {
$values = (await Cache.many(R.l((R.s(LiveStamp.PREFIX) + R.s($businessId)), (R.s(LiveStamp.PREFIX) + "0"))));
} catch (err: any) {
R.fatal(err);
{
return "0.0";
}
}
return ((R.s((R.at($values, (R.s(LiveStamp.PREFIX) + R.s($businessId))) ?? "0")) + ".") + R.s((R.at($values, (R.s(LiveStamp.PREFIX) + "0")) ?? "0")));
  }

  static async payload($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return R.m(["v", (await LiveStamp.current($businessId))], ["at", R.call(F.now(), "format", ["H:i:s"])], ["now", R.call(F.now(), "toIso8601String", [])], ["midnight", R.call(R.call(R.call(F.now(), "addDay", []), "startOfDay", []), "toIso8601String", [])]);
  }

  static pending($businessId: any): any {
$businessId = R.int($businessId); 
return ((R.at(LiveStamp._dirty, $businessId) != null) || (R.at(LiveStamp._dirty, 0) != null));
  }
}
R.register(LiveStamp)
