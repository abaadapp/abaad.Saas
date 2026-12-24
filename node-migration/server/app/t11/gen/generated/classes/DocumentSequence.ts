// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { R, F, DB } from '../../runtime/index.js'

export class DocumentSequence {
  static fqcn = "App\\Support\\DocumentSequence"

  static async next($businessId: any, $model: any, $prefix: any, $pad: any = 6): Promise<any> {
$businessId = R.int($businessId); $model = R.s($model); $prefix = R.s($prefix); $pad = R.int($pad); 
return (await DB.transaction((async () => { let $highest: any; (await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "first", []));
$highest = R.int((await R.call(R.call((await R.call(R.call((await R.dyn($model, "where", ["business_id", $businessId])), "where", ["number", "like", (R.s($prefix) + "%")]), "get", [R.l("number")])), "map", [(($r: any): any => R.int(F.substr(R.s(R.prop($r, "number")), F.strlen($prefix))))]), "max", [])));
return (R.s($prefix) + R.s(F.str_pad(R.s(R.add($highest, 1)), $pad, "0", 0))); })));
  }
}
R.register(DocumentSequence)
