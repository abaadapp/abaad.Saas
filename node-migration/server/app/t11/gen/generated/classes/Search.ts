// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, DB } from '../../runtime/index.js'

export class Search {
  static fqcn = "App\\Support\\Search"

  static like($connection: any = null): any {
if ($connection != null) $connection = R.s($connection); 
return Search.operatorFor(R.call(DB.connection($connection), "getDriverName", []));
  }

  static operatorFor($driver: any): any {
$driver = R.s($driver); 
return (($driver === "pgsql") ? "ilike" : "like");
  }

  static term($request: any, $key: any = "q"): any {
$key = R.s($key); 
return F.trim(F.str_replace("%", "", R.s(R.call($request, "query", [$key]))));
  }
}
R.register(Search)
