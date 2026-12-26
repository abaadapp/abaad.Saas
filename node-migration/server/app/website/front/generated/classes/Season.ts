// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SeasonCycle } from './SeasonCycle.js'
import { Seasons } from './Seasons.js'
import { R, F } from '../../runtime/index.js'

export class Season extends R.Model {
  static fqcn = "App\\Models\\Season"
  static meta = {"table":"seasons","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","starts_at":"date","ends_at":"date","active":"boolean","show_in_pos":"boolean","show_on_website":"boolean","repeats":"boolean","cycle_overrides":"array"},"defaults":{},"softDeletes":false,"morph":"App\\Models\\Season","foreign":"season_id","fillable":[],"with":[],"appends":[],"events":false}
  static get ACTIVE(): any { return R.once(this, 'ACTIVE', () => "active") }
  static get INACTIVE(): any { return R.once(this, 'INACTIVE', () => "inactive") }
  static get UPCOMING(): any { return R.once(this, 'UPCOMING', () => "upcoming") }
  static get ENDED(): any { return R.once(this, 'ENDED', () => "ended") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  cycle($today: any = null): any {

return SeasonCycle.current(this, $today);
  }

  isLive($today: any = null): any {

return R.same(R.call(this, "status", [$today]), Season.ACTIVE);
  }

  products(): any {

return R.call(R.call(this, "belongsToMany", ["App\\Models\\Product", "season_product"]), "withTimestamps", []);
  }

  scopeLive($query: any, $today: any = null): any {
let $day: any; 
$day = R.call(($today ?? F.today()), "toDateString", []);
return R.call(R.call($query, "where", ["active", true]), "where", [(($q: any): any => R.call(R.call($q, "where", ["repeats", true]), "orWhere", [(($w: any): any => R.call(R.call($w, "whereDate", ["starts_at", "<=", $day]), "whereDate", ["ends_at", ">=", $day]))]))]);
  }

  status($today: any = null): any {

return Seasons.status(this, $today);
  }
}
R.register(Season)
