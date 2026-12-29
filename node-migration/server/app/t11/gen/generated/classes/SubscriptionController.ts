// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Plan } from './Plan.js'
import { R, F } from '../../runtime/index.js'

export class SubscriptionController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\SubscriptionController"
  static sig: Record<string, string[]> = {"update":["*request","id"],"destroy":["id"]}

  static async planOptions(): Promise<any> {

return R.call(R.call((await R.call(Plan.query().orderBy("id"), "get", [])), "map", [(($p: any): any => R.m(["label", R.prop($p, "name")], ["value", R.prop($p, "id")], ["monthly", R.num(R.prop($p, "monthly_price"))], ["semiannual", R.at(Plan.cyclePrices(R.prop($p, "monthly_price"), R.prop($p, "semiannual_price"), R.prop($p, "yearly_price")), "semiannual")], ["yearly", R.num(R.prop($p, "yearly_price"))], ["features", F.array_values((R.prop($p, "features") ?? R.l()))], ["max_branches", R.prop($p, "max_branches")], ["max_employees", R.prop($p, "max_employees")], ["max_products", R.prop($p, "max_products")], ["sector_id", R.prop($p, "sector_id")]))]), "all", []);
  }
}
R.register(SubscriptionController)
