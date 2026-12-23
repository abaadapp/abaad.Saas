// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Season } from './Season.js'
import { SeasonCycle } from './SeasonCycle.js'
import { R, F } from '../../runtime/index.js'

export class Seasons {
  static fqcn = "App\\Support\\Seasons"

  static async forWebsite($businessId: any, $today: any = null): Promise<any> {
$businessId = R.int($businessId); 
return (await Seasons.live($businessId, $today, (($q: any): any => R.call($q, "where", ["show_on_website", true]))));
  }

  static async live($businessId: any, $today: any, $filter: any): Promise<any> {
let $day: any; $businessId = R.int($businessId); 
$day = R.call(R.call(($today ?? F.today()), "copy", []), "startOfDay", []);
return R.call(R.call(R.call((await R.call(R.call(R.call(R.call(R.call(R.call(Season.query().where("business_id", $businessId), "live", [$day]), "tap", [$filter]), "orderBy", ["starts_at"]), "orderBy", ["id"]), "with", [R.m(["products", (($q: any): any => R.call($q, "select", ["products.id"]))])]), "get", [])), "filter", [(($s: any): any => R.call($s, "isLive", [$day]))]), "sortBy", [(($s: any): any => R.prop(R.at(R.call($s, "cycle", [$day]), "starts_at"), "timestamp"))]), "values", []);
  }

  static status($season: any, $today: any = null): any {
let $day: any, $cycle: any; 
if (!R.t(R.prop($season, "active"))) {
return Season.INACTIVE;
}
$day = R.call(($today ?? F.today()), "startOfDay", []);
$cycle = SeasonCycle.current($season, $day);
if (R.t(R.call($day, "lt", [R.at($cycle, "starts_at")]))) {
return Season.UPCOMING;
}
if (R.t(R.call($day, "gt", [R.at($cycle, "ends_at")]))) {
return Season.ENDED;
}
return Season.ACTIVE;
  }
}
R.register(Seasons)
