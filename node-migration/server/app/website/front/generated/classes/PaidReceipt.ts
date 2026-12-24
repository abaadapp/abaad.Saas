// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { MarketingSettings } from './MarketingSettings.js'
import { OrderStatus } from './OrderStatus.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { R } from '../../runtime/index.js'

export class PaidReceipt {
  static fqcn = "App\\Support\\Store\\PaidReceipt"
  static get KEY(): any { return R.once(this, 'KEY', () => "store_paid_receipt") }

  static async enabled($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((R.at((await MarketingSettings.group($businessId, "website")), PaidReceipt.KEY) ?? "0") === "1");
  }

  static async offered($order: any): Promise<any> {

return (R.t((await PaidReceipt.enabled(R.int(R.prop($order, "business_id"))))) && R.t((await PaidReceipt.settled($order))));
  }

  static async settled($order: any): Promise<any> {

if (R.same(R.prop($order, "status"), OrderStatus.CANCELLED)) {
return false;
}
return (await R.call(R.call(R.call(R.call(R.call(R.call(StorePaymentIntent.query().where("business_id", R.prop($order, "business_id")), "where", ["order_id", R.prop($order, "id")]), "where", ["status", StorePaymentIntent.PAID]), "whereNotNull", ["provider_transaction_id"]), "whereNull", ["refund_status"]), "whereNull", ["refunded_at"]), "exists", []));
  }
}
R.register(PaidReceipt)
