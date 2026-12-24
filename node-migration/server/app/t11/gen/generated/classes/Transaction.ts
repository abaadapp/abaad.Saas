// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { Order } from './Order.js'
import { R, F } from '../../runtime/index.js'

export class Transaction extends R.Model {
  static fqcn = "App\\Models\\Transaction"
  static meta = {"table":"transactions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","amount":"decimal:3","occurred_at":"datetime","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\Transaction","foreign":"transaction_id","fillable":[],"with":[],"appends":[],"events":false}
  static get SALE_KINDS(): any { return R.once(this, 'SALE_KINDS', () => R.l(Transaction.SALE, Transaction.WEB_SALE)) }
  static get SALE(): any { return R.once(this, 'SALE', () => "sale") }
  static get WEB_SALE(): any { return R.once(this, 'WEB_SALE', () => "web_sale") }
  static get SUPPLIER_PAYMENT(): any { return R.once(this, 'SUPPLIER_PAYMENT', () => "supplier_payment") }
  static get ORDER_BALANCE(): any { return R.once(this, 'ORDER_BALANCE', () => "order_balance") }
  static get CUSTOMER_COLLECTION(): any { return R.once(this, 'CUSTOMER_COLLECTION', () => "customer_collection") }
  static get ORDER_REFUND(): any { return R.once(this, 'ORDER_REFUND', () => "order_refund") }
  static get BOUTIQUE_SHEET(): any { return R.once(this, 'BOUTIQUE_SHEET', () => "boutique_sheet") }
  static get BOUTIQUE_PIECES(): any { return R.once(this, 'BOUTIQUE_PIECES', () => "boutique_pieces") }
  static get BOUTIQUE_REFUND(): any { return R.once(this, 'BOUTIQUE_REFUND', () => "boutique_refund") }
  static get BOUTIQUE_CLAIM(): any { return R.once(this, 'BOUTIQUE_CLAIM', () => "boutique_claim") }
  static get BOUTIQUE_HELD(): any { return R.once(this, 'BOUTIQUE_HELD', () => "boutique_held") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customerPayment(): any {

return R.call(this, "belongsTo", ["App\\Models\\CustomerPayment"]);
  }

  static async nextReference($businessId: any): Promise<any> {
let $last: any, $n: any; $businessId = R.int($businessId); 
(await R.call(R.call(Business.query().whereKey($businessId), "lockForUpdate", []), "first", []));
$last = (await R.call(R.call(R.call(R.call(Transaction.query().withTrashed(), "where", ["business_id", $businessId]), "where", ["reference", "like", "TRX-%"]), "orderByDesc", ["id"]), "value", ["reference"]));
$n = (R.t($last) ? R.int(F.substr($last, 4)) : 0);
return ("TRX-" + R.s(F.str_pad(R.s(R.add($n, 1)), 6, "0", 0)));
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }

  scopeNotCancelled($query: any): any {

return R.call(R.call(R.call($query, "whereDoesntHave", ["order", (($q: any): any => R.call($q, "where", ["status", Order.CANCELLED]))]), "whereDoesntHave", ["customerPayment", (($q: any): any => R.call($q, "whereNotNull", ["cancelled_at"]))]), "where", [(($w: any): any => R.call(R.call(R.call($w, "where", ["kind", "!=", Transaction.SUPPLIER_PAYMENT]), "orWhereNull", ["kind"]), "orWhereNotExists", [(($r: any): any => R.call(R.call(R.call($r, "selectRaw", ["1"]), "from", ["journal_entries as rev"]), "whereColumn", ["rev.reverses_id", (R.s(R.call(R.call($w, "getModel", []), "getTable", [])) + ".journal_entry_id")]))]))]);
  }

  scopeSales($query: any): any {

return R.call(R.call($query, "whereIn", ["kind", Transaction.SALE_KINDS]), "notCancelled", []);
  }
}
R.register(Transaction)
