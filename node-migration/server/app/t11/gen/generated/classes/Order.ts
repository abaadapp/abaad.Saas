// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { R, F } from '../../runtime/index.js'

export class Order extends R.Model {
  static fqcn = "App\\Models\\Order"
  static meta = {"table":"orders","key":"id","incrementing":true,"timestamps":true,"stamps":["created_at","updated_at"],"casts":{"id":"int","document_snapshot":"array","subtotal":"decimal:3","discount":"decimal:3","tax":"decimal:3","delivery_fee":"decimal:3","total":"decimal:3","is_held":"boolean","coupon_discount":"decimal:3","loyalty_review":"array","loyalty_basis":"array","ordered_at":"datetime","left_shop_at":"datetime","scheduled_for":"datetime","hide_sender":"boolean","is_gift":"boolean","review_request_sent_at":"datetime","status_notice_at":"datetime","scheduled_until":"datetime","terms_accepted_at":"datetime","confirmed_at":"datetime"},"defaults":{"vat_rounding":"line"},"softDeletes":false,"morph":"App\\Models\\Order","foreign":"order_id","fillable":[],"with":[],"appends":[],"events":true}
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => OrderStatus.CANCELLED) }

  static boot$() {

R.on(this, 'saving', (($order: any): any => { if ((((R.prop($order, "left_shop_at") == null) && R.t(R.call($order, "isDirty", ["status"]))) && R.t(OrderStatus.leftShop(R.prop($order, "status"))))) {
R.setProp($order, "left_shop_at", F.now());
} }));
  }

  branch(): any {

return R.call(this, "belongsTo", ["App\\Models\\Branch"]);
  }

  business(): any {

return R.call(this, "belongsTo", ["App\\Models\\Business"]);
  }

  customer(): any {

return R.call(this, "belongsTo", ["App\\Models\\Customer"]);
  }

  customerInvoices(): any {

return R.call(this, "belongsToMany", ["App\\Models\\CustomerInvoice", "customer_invoice_orders"]);
  }

  items(): any {

return R.call(R.call(this, "hasMany", ["App\\Models\\OrderItem"]), "orderBy", ["id"]);
  }

  scopeAwaitingPreparation($query: any): any {

return R.call(R.call($query, "toPrepare", []), "whereNotIn", ["status", OrderStatus.CLOSED]);
  }

  scopeOverdue($query: any): any {

return R.call(R.call($query, "awaitingPreparation", []), "where", ["scheduled_for", "<", F.now()]);
  }

  scopeSold($query: any): any {

return R.call(R.call($query, "where", ["is_held", false]), "where", ["status", "!=", Order.CANCELLED]);
  }

  scopeToPrepare($query: any): any {

return R.call(R.call($query, "where", ["is_held", false]), "where", [(($w: any): any => R.call(R.call($w, "whereNotNull", ["scheduled_for"]), "orWhereNotNull", ["fulfillment_type"]))]);
  }
}
R.register(Order)
