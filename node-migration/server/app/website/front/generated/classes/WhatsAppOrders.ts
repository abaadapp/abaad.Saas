// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { WhatsAppConnections } from './WhatsAppConnections.js'
import { WhatsAppFeature } from './WhatsAppFeature.js'
import { WhatsAppMode } from './WhatsAppMode.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { PaymentLinks } from './PaymentLinks.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOrders {
  static fqcn = "App\\Support\\WhatsAppOrders"
  static get SETTING(): any { return R.once(this, 'SETTING', () => "whatsapp_orders_enabled") }

  static async active($business: any): Promise<any> {

return (((($business != null) && R.t(WhatsAppOrders.allowed(R.int(R.prop($business, "id"))))) && R.t((await WhatsAppOrders.enabled(R.int(R.prop($business, "id")))))) && !F.in_array(false, (await WhatsAppOrders.readiness($business)), true));
  }

  static allowed($businessId: any): any {
$businessId = R.int($businessId); 
return F.in_array($businessId, F.array_map("intval", R.arr(F.config("whatsapp.guided_orders_businesses", R.l()))), true);
  }

  static async enabled($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return ((await R.call(R.call(Setting.query().where("business_id", $businessId), "where", ["key", WhatsAppOrders.SETTING]), "value", ["value"])) === "1");
  }

  static async readiness($business: any): Promise<any> {
let $bid: any, $line: any; 
$bid = R.int(R.prop($business, "id"));
$line = (await WhatsAppConnections.resolve($business));
return R.m(["number", (((((await WhatsAppFeature.blockReason($business)) == null) && R.same((await WhatsAppFeature.effectiveMode($business)), WhatsAppMode.BUSINESS_OWN)) && ($line != null)) && R.same(R.prop($line, "owner_type"), WhatsAppMode.OWNER_BUSINESS))], ["inbox", (await WhatsAppInbox.available($business))], ["preparation", (await CustomerInvoicePreparations.on($bid))], ["payment_links", (await PaymentLinks.ready($bid))]);
  }

  static async view($business: any): Promise<any> {

if (!R.t(WhatsAppOrders.allowed(R.int(R.prop($business, "id"))))) {
return null;
}
return R.m(["enabled", (await WhatsAppOrders.enabled(R.int(R.prop($business, "id"))))], ["active", (await WhatsAppOrders.active($business))], ["checks", (await WhatsAppOrders.readiness($business))]);
  }
}
R.register(WhatsAppOrders)
