// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Search } from './Search.js'
import { BoutiqueAccess } from './BoutiqueAccess.js'
import { ActivityLog } from './ActivityLog.js'
import { Pagination } from './Pagination.js'
import { R, F, Inertia } from '../../runtime/index.js'

export class ActivityController extends Controller {
  static fqcn = "App\\Http\\Controllers\\ActivityController"
  static sig: Record<string, string[]> = {"superIndex":["*request"],"adminIndex":["*request"]}

  static async shape($q: any, $request: any): Promise<any> {
let $s: any, $like: any, $hidden: any, $a: any; 
if (R.t(($s = Search.term($request)))) {
$like = Search.like();
$hidden = (R.t((await BoutiqueAccess.read(R.call(F.auth(), "user", [])))) ? R.l() : BoutiqueAccess.ACTIVITY_SUBJECTS);
R.call($q, "where", [(($w: any): any => R.call(R.call($w, "where", [(($d: any): any => R.call(R.call($d, "where", ["description", $like, ("" + "%" + R.s($s) + "%")]), "when", [!R.same($hidden, R.l()), (($x: any): any => R.call($x, "where", [(($y: any): any => R.call(R.call($y, "whereNull", ["subject_type"]), "orWhereNotIn", ["subject_type", $hidden]))]))]))]), "orWhere", ["user_name", $like, ("" + "%" + R.s($s) + "%")]))]);
}
if (R.t(($a = R.call($request, "query", ["action"])))) {
(await R.call($q, "where", ["action", $a]));
}
return (await R.call(R.call((await R.call(R.call($q, "latest", ["id"]), "paginate", [15])), "withQueryString", []), "through", [(async ($l: any) => R.m(["user", R.prop($l, "user_name")], ["action", R.prop($l, "action")], ["description", (await BoutiqueAccess.activity(R.prop($l, "subject_type"), R.prop($l, "description"), R.call(F.auth(), "user", [])))], ["via", R.prop($l, "impersonator_name")], ["icon", R.prop($l, "icon")], ["color", R.prop($l, "color")], ["ip", R.prop($l, "ip")], ["time", R.call(F.optional(R.prop($l, "created_at")), "format", ["Y-m-d H:i"])], ["ago", R.call(F.optional(R.prop($l, "created_at")), "diffForHumans", [], true)]))]));
  }

  async superIndex($request: any): Promise<any> {
let $logs: any; 
$logs = (await ActivityController.shape(ActivityLog.query(), $request));
return Inertia.render("Platform/Activity", R.m(["logs", R.call($logs, "items", [])], ["pagination", Pagination.meta($logs)], ["filters", R.call($request, "only", ["q", "action"])]));
  }
}
R.register(ActivityController)
