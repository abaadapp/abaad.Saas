// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Boutiques } from './Boutiques.js'
import { R, F } from '../../runtime/index.js'

export class BoutiqueAccess {
  static fqcn = "App\\Support\\BoutiqueAccess"

  static async hidesSales($user: any, $business: any): Promise<any> {

return (R.t((await BoutiqueAccess.productsOnly($user))) && R.t((await Boutiques.holds($business))));
  }

  static async productsOnly($user: any): Promise<any> {

return (($user != null) && !R.t((await R.call(F.collect(R.l("orders", "inventory", "expenses", "finance", "reports")), "contains", [(async ($section: any) => { $section = R.s($section); return (await R.call($user, "allows", [$section])) })]))));
  }
}
R.register(BoutiqueAccess)
