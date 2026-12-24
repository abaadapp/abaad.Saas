// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { R, F } from '../../runtime/index.js'

export class CrmController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\CrmController"
  static sig: Record<string, string[]> = {"dashboard":["*request"],"index":["*request"],"pipeline":["*request"],"show":["*request","#id"],"tasks":["*request"],"reports":[],"store":["*request"],"update":["*request","#id"],"stage":["*request","#id"],"lose":["*request","#id"],"reopen":["*request","#id"],"assign":["*request","#id"],"note":["*request","#id"],"convert":["*request","#id"],"storeTask":["*request","#id"],"updateTask":["*request","#taskId"]}

  static businessUrl($businessId: any): any {
$businessId = R.int($businessId); 
return (R.t(R.call(R.call(F.auth(), "user", []), "isSuperAdmin", [], true)) ? F.route("super-admin.businesses.show", $businessId) : null);
  }
}
R.register(CrmController)
