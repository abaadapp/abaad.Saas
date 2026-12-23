// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { R } from '../../runtime/index.js'

export class Commerce {
  static fqcn = "App\\Support\\Website\\Commerce"

  static async checkout($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
if ((R.call((await Business.query().find($businessId)), "storefrontTheme", [], true) != null)) {
return true;
}
return false;
  }
}
R.register(Commerce)
