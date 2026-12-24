// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, RuntimeException, DB } from '../../runtime/index.js'

export class DemoGuard {
  static fqcn = "App\\Support\\DemoGuard"

  static assertDemo($business: any): any {

if (!R.t($business)) {
R.raise(new RuntimeException(F.__("لا متجر تجريبيّ — أنشئه أوّلًا.")));
}
if (!R.t(R.prop($business, "is_demo"))) {
R.raise(new RuntimeException(F.__("المتجر «:name» ليس تجريبيًّا. البيانات الوهميّة لا تُكتب في حساب تاجر.", R.m(["name", R.prop($business, "name")]))));
}
return $business;
  }

  static async assertWipeable($business: any): Promise<any> {
let $id: any, $kept: any; 
$id = R.int(R.prop($business, "id"));
$kept = (R.t((await R.call(F.collect(R.l("whatsapp_billing_trials", "whatsapp_billings", "whatsapp_billing_events", "whatsapp_message_prices")), "contains", [(async ($table: any) => { $table = R.s($table); return (await R.call(R.call(DB.table($table), "where", ["business_id", $id]), "exists", [])) })]))) || R.t((await R.call(R.call(R.call(DB.table("whatsapp_messages"), "where", ["business_id", $id]), "whereNotNull", ["provider_message_id"]), "exists", []))));
if (R.t($kept)) {
R.raise(new RuntimeException(F.__("على المتجر «:name» سجلات واتساب (جهة الرسوم أو تجربتها أو رسائل خرجت إلى Meta) — لا يُعاد بناؤه ولا يُحذف، فهي دليل ما دُفع.", R.m(["name", R.prop($business, "name")]))));
}
  }
}
R.register(DemoGuard)
