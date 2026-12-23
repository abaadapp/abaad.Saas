// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class Transaction extends R.Model {
  static fqcn = "App\\Models\\Transaction"
  static meta = {"table":"transactions","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","amount":"decimal:3","occurred_at":"datetime","deleted_at":"datetime"},"defaults":{},"softDeletes":true,"morph":"App\\Models\\Transaction","foreign":"transaction_id","fillable":[],"with":[],"appends":[],"events":false}
  static get WEB_SALE(): any { return R.once(this, 'WEB_SALE', () => "web_sale") }
  static get ORDER_REFUND(): any { return R.once(this, 'ORDER_REFUND', () => "order_refund") }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  order(): any {

return R.call(this, "belongsTo", ["App\\Models\\Order"]);
  }
}
R.register(Transaction)
