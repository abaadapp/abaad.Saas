// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Demo } from './Demo.js'
import { Business } from './Business.js'
import { Permissions } from './Permissions.js'
import { R, F } from '../../runtime/index.js'

export class AutomationsController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Admin\\AutomationsController"
  static sig: Record<string, string[]> = {"index":[],"store":["*request"],"update":["*request","automation"],"status":["*request","automation"],"destroy":["automation"]}

  async business(): Promise<any> {
let $business: any; 
$business = (await Business.query().findOrFail((R.prop(R.call(F.auth(), "user", []), "business_id") ?? (await Demo.bid()))));
F.abort_unless((await this.open($business)), 404);
return $business;
  }

  mayManage(): any {

return Permissions.isOwner(R.call(F.auth(), "user", []));
  }

  open($business: any): any {
void $business; 

  }
}
R.register(AutomationsController)
