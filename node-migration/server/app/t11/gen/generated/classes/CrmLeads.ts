// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CrmLead } from './CrmLead.js'
import { Activity } from './Activity.js'
import { Crm } from './Crm.js'
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Contention } from './Contention.js'
import { CrmStageEvent } from './CrmStageEvent.js'
import { R, F, InvalidArgumentException, DB } from '../../runtime/index.js'

export class CrmLeads {
  static fqcn = "App\\Support\\CrmLeads"

  static async convert($lead: any, $business: any, $actor: any): Promise<any> {
let $taken: any; 
$taken = (await R.call(R.call(CrmLead.query().where("converted_business_id", R.prop($business, "id")), "where", ["id", "!=", R.prop($lead, "id")]), "first", []));
if (R.t($taken)) {
R.raise(new InvalidArgumentException(("هذا المتجر مرتبطٌ بعميلٍ محتمَلٍ آخر: " + R.s((await R.call($taken, "displayName", []))))));
}
(await R.call(R.call($lead, "forceFill", [R.m(["converted_business_id", R.prop($business, "id")], ["converted_at", F.now()])]), "save", []));
(await Activity.log("created", ((("حوّل العميل المحتمل " + R.s((await R.call($lead, "displayName", [])))) + " إلى المتجر ") + R.s(R.prop($business, "name")))));
return (await CrmLeads.moveStage($lead, Crm.WON, $actor, R.prop($business, "name")));
  }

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

  static async moveStage($lead: any, $stage: any, $actor: any, $reason: any = null): Promise<any> {
let $from: any; $stage = R.s($stage); if ($reason != null) $reason = R.s($reason); 
if (!F.in_array($stage, Crm.STAGES, true)) {
R.raise(new InvalidArgumentException(("مرحلةٌ لا يعرفها المسار: " + R.s($stage))));
}
if (R.same(R.prop($lead, "stage"), $stage)) {
return $lead;
}
$from = R.s(R.prop($lead, "stage"));
(await DB.transaction((async () => { (await R.call(R.call($lead, "forceFill", [R.m(["stage", $stage], ["status", Crm.statusFor($stage)], ["last_contact_at", (R.prop($lead, "last_contact_at") ?? F.now())])]), "save", []));
(await CrmStageEvent.query().create(R.m(["lead_id", R.prop($lead, "id")], ["from_stage", $from], ["to_stage", $stage], ["user_id", R.prop($actor, "id")], ["user_name", R.prop($actor, "name")], ["reason", (R.t($reason) ? F.mb_substr($reason, 0, 300) : null)], ["created_at", F.now()]))); })));
(await Activity.log("status", ((("نقل العميل المحتمل " + R.s((await R.call($lead, "displayName", [])))) + " إلى مرحلة ") + R.s(Crm.stageLabel($stage)))));
return (await R.call($lead, "refresh", []));
  }
}
R.register(CrmLeads)
