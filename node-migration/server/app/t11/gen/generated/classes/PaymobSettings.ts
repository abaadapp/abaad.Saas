// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PaymentGateway } from './PaymentGateway.js'
import { R, F } from '../../runtime/index.js'

export class PaymobSettings {
  static fqcn = "App\\Support\\Store\\PaymobSettings"

  static async row($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await R.call(R.call(PaymentGateway.query().where("business_id", $businessId), "where", ["provider", PaymentGateway.PAYMOB]), "first", []));
  }

  static async state($businessId: any): Promise<any> {
let $row: any, $touched: any; $businessId = R.int($businessId); 
$row = (await PaymobSettings.row($businessId));
if (($row == null)) {
return "off";
}
if (R.t(R.call($row, "ready", []))) {
return "ready";
}
$touched = (((((((R.t(R.prop($row, "active")) || F.filled(R.prop($row, "public_key"))) || F.filled(R.prop($row, "secret_key"))) || F.filled(R.prop($row, "hmac_secret"))) || F.filled(R.prop($row, "api_key"))) || F.filled(R.prop($row, "card_integration_id"))) || F.filled(R.prop($row, "omannet_integration_id"))) || F.filled(R.prop($row, "apple_pay_integration_id")));
return (R.t($touched) ? "partial" : "off");
  }

  static webhook(): any {

return (F.rtrim(R.s(F.config("app.url")), "/") + "/webhooks/paymob");
  }
}
R.register(PaymobSettings)
