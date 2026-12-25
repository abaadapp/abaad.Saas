// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlatformDocument } from './PlatformDocument.js'
import { AddonOrder } from './AddonOrder.js'
import { R, F } from '../../runtime/index.js'

export class UnifiedAgreement {
  static fqcn = "App\\Support\\Agreements\\UnifiedAgreement"

  static async addendumOf($invoice: any): Promise<any> {
let $doc: any, $ids: any; 
$doc = (await R.call(R.call(R.call(R.call(PlatformDocument.query().where("invoice_id", R.prop($invoice, "id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "first", []));
if (($doc != null)) {
return $doc;
}
$ids = R.call(R.call(R.call((await R.call((await UnifiedAgreement.newOrders($invoice)), "pluck", ["id"])), "sort", []), "values", []), "all", []);
return (R.same($ids, R.l()) ? null : (await R.call((await R.call(R.call(R.call(R.call(PlatformDocument.query().where("client_business_id", R.prop($invoice, "business_id")), "where", ["kind", PlatformDocument.KIND_ADDENDUM]), "where", ["status", "<>", PlatformDocument.CANCELLED]), "latest", ["id"]), "get", [])), "first", [(($d: any): any => R.same(R.call(R.call(R.call(R.call(F.collect(R.arr(R.prop($d, "order_ids"))), "map", [(($i: any): any => R.int($i))]), "sort", []), "values", []), "all", []), $ids))])));
  }

  static async newOrders($invoice: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(R.call(AddonOrder.query().with("addon"), "where", ["invoice_id", R.prop($invoice, "id")]), "where", ["kind", "new"]), "where", ["status", "<>", "cancelled"]), "orderBy", ["id"]), "get", []));
  }
}
R.register(UnifiedAgreement)
