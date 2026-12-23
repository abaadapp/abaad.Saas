// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOptOut } from './WhatsAppOptOut.js'
import { Contention } from './Contention.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Activity } from './Activity.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppOptOuts {
  static fqcn = "App\\Support\\WhatsAppOptOuts"

  static async add($businessId: any, $phone: any, $source: any): Promise<any> {
let $row: any; $businessId = R.int($businessId); $phone = R.s($phone); $source = R.s($source); 
$row = (await Contention.attempt((async () => (await WhatsAppOptOut.query().create(R.m(["business_id", $businessId], ["phone", F.mb_substr($phone, 0, 20)], ["source", $source]))))));
return R.isA($row, "App\\Models\\WhatsAppOptOut");
  }

  static async byStaff($business: any, $raw: any): Promise<any> {
let $phone: any; $raw = R.s($raw); 
$phone = WhatsAppPhone.normalize($raw);
if (($phone == null)) {
return R.m(["ok", false], ["message", F.__("اكتب رقم هاتف صالحًا.")]);
}
if (R.t((await WhatsAppOptOuts.add(R.int(R.prop($business, "id")), $phone, WhatsAppOptOut.STAFF)))) {
(await Activity.log("settings", "حملات واتساب: أُضيف رقم إلى من طلبوا الإيقاف", R.m(["subject_type", "App\\Models\\WhatsAppOptOut"])));
}
return R.m(["ok", true], ["message", null]);
  }
}
R.register(WhatsAppOptOuts)
