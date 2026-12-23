// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Published } from './Published.js'
import { R, F, Arr } from '../../runtime/index.js'

export class PublishedSiteController extends Controller {
  static fqcn = "App\\Http\\Controllers\\PublishedSiteController"
  static sig: Record<string, string[]> = {"__invoke":["host"]}

  async __invoke($host: any): Promise<any> {
let $found: any, _t1: any; $host = R.s($host); 
$found = (await Published.forHost($host));
return (_t1 = R.at($found, "state"), (R.same(_t1, Published.NOT_FOUND)) ? R.call(F.response(), "json", [R.m(["error", "not_found"]), 404]) : (R.same(_t1, Published.NOT_PUBLISHED)) ? R.call(F.response(), "json", [R.m(["error", "not_published"]), 404]) : (R.same(_t1, Published.MAINTENANCE)) ? R.call(F.response(), "json", [Arr.except($found, R.l("state", "business_id")), 503]) : (await R.call(R.call(F.response(), "json", [R.m(["published_at", R.at($found, "published_at")], ["version", R.at($found, "version")], ["site", R.at($found, "site")])]), "header", ["Cache-Control", "public, max-age=60"])));
  }
}
R.register(PublishedSiteController)
