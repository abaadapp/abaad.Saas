// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { R, F, DB } from '../../runtime/index.js'

export class PurchaseOrders {
  static fqcn = "App\\Support\\PurchaseOrders"
  static get SENT(): any { return R.once(this, 'SENT', () => "مُرسل") }

  static async nextNumber($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DB.transaction((async () => { let $last: any, $highest: any, $n: any; (await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "first", []));
$last = (await R.call(R.call(R.call(PurchaseOrder.query().where("business_id", $businessId), "where", ["number", "like", "PO-%"]), "orderByDesc", ["id"]), "value", ["number"]));
$highest = R.int((await R.call(R.call((await R.call(R.call(PurchaseOrder.query().where("business_id", $businessId), "where", ["number", "like", "PO-%"]), "pluck", ["number"])), "map", [(($number: any): any => R.int(F.substr($number, 3)))]), "max", [])));
$n = R.add(F.max($highest, (R.t($last) ? R.int(F.substr($last, 3)) : 0)), 1);
return ("PO-" + R.s(F.str_pad(R.s($n), 6, "0", 0))); })));
  }
}
R.register(PurchaseOrders)
