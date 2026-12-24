// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Crm } from './Crm.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { CrmLead } from './CrmLead.js'
import { Contention } from './Contention.js'
import { CrmStageEvent } from './CrmStageEvent.js'
import { Activity } from './Activity.js'
import { R, F, InvalidArgumentException } from '../../runtime/index.js'

export class CrmLeads {
  static fqcn = "App\\Support\\CrmLeads"

  static async findOrCreateByPhone($rawPhone: any, $source: any = Crm.SOURCE_MANUAL, $name: any = null, $extra: any = R.l()): Promise<any> {
let $normalized: any, $existing: any, $lead: any; $rawPhone = R.s($rawPhone); $source = R.s($source); if ($name != null) $name = R.s($name); 
$normalized = WhatsAppPhone.normalize($rawPhone);
if (($normalized == null)) {
R.raise(new InvalidArgumentException(("رقمٌ لا يصلح للتطبيع: " + R.s($rawPhone))));
}
$existing = (await R.call(CrmLead.query().where("phone", $normalized), "first", []));
if (R.t($existing)) {
return R.m(["lead", $existing], ["created", false]);
}
$lead = (await Contention.attempt((async () => (await CrmLead.query().create(R.m(["phone", $normalized], ["phone_raw", F.mb_substr(F.trim($rawPhone), 0, 40)], ["name", (R.t($name) ? F.mb_substr(F.trim($name), 0, 150) : null)], ["source", (F.in_array($source, Crm.SOURCES, true) ? $source : Crm.SOURCE_MANUAL)], ["status", Crm.ACTIVE], ["stage", Crm.NEW], ["first_contact_at", F.now()], ["last_contact_at", F.now()], R.spread($extra)))))));
if (!R.t($lead)) {
return R.m(["lead", (await R.call(CrmLead.query().where("phone", $normalized), "firstOrFail", []))], ["created", false]);
}
(await CrmStageEvent.query().create(R.m(["lead_id", R.prop($lead, "id")], ["from_stage", null], ["to_stage", Crm.NEW], ["user_id", R.call(F.auth(), "id", [])], ["user_name", (R.prop(R.call(F.auth(), "user", []), "name") ?? F.__("النظام"))], ["created_at", F.now()])));
(await Activity.log("created", ("أضاف عميلًا محتملًا " + R.s((await R.call($lead, "displayName", []))))));
return R.m(["lead", $lead], ["created", true]);
  }
}
R.register(CrmLeads)
