// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppPhone } from './WhatsAppPhone.js'
import { Crm } from './Crm.js'
import { CrmLeads } from './CrmLeads.js'
import { SupportMessage } from './SupportMessage.js'
import { CrmMessage } from './CrmMessage.js'
import { Support } from './Support.js'
import { Activity } from './Activity.js'
import { R, F } from '../../runtime/index.js'

export class ConversationHandover {
  static fqcn = "App\\Support\\ConversationHandover"

  static refuse($reason: any): any {
$reason = R.s($reason); 
return R.m(["ok", false], ["lead", null], ["moved", 0], ["reason", $reason]);
  }

  static async toSales($conversation: any): Promise<any> {
let $phone: any, $result: any, $lead: any, $moved: any, $messages: any, $message: any, $window: any; 
if ((R.prop($conversation, "channel") !== "whatsapp")) {
return ConversationHandover.refuse(F.__("لا يُنقل إلّا خيطُ واتساب — تذكرةُ اللوحة لا رقمَ لها ولا نافذةَ ردّ."));
}
$phone = WhatsAppPhone.normalize(R.s(R.prop($conversation, "contact_phone")));
if (($phone == null)) {
return ConversationHandover.refuse(F.__("لا رقمَ صالحًا على هذا الخيط — فلا عميلَ يُفتح به."));
}
$result = (await CrmLeads.findOrCreateByPhone($phone, Crm.SOURCE_WHATSAPP, null));
$lead = R.at($result, "lead");
$moved = 0;
$messages = (await R.call(R.call(R.call(R.call(SupportMessage.query().where("conversation_id", R.prop($conversation, "id")), "where", ["is_internal", false]), "whereNull", ["event"]), "orderBy", ["id"]), "get", []));
L1: for (const [, v1] of R.each($messages)) {
$message = v1;
if ((F.filled(R.prop($message, "external_message_id")) && R.t((await R.call(CrmMessage.query().where("external_message_id", R.prop($message, "external_message_id")), "exists", []))))) {
continue L1;
}
(await CrmMessage.query().create(R.m(["lead_id", R.prop($lead, "id")], ["direction", ((R.prop($message, "sender_scope") === "business") ? CrmMessage.IN : CrmMessage.OUT)], ["body", R.s(R.prop($message, "body"))], ["external_message_id", R.prop($message, "external_message_id")], ["created_at", R.prop($message, "created_at")], ["updated_at", R.prop($message, "created_at")])));
(($moved = R.num($moved) + 1) - 1);
}
$window = (R.prop($conversation, "whatsapp_window_at") ?? R.prop(R.call(R.call($messages, "where", ["sender_scope", "business"]), "last", []), "created_at"));
(await R.call(R.call($lead, "forceFill", [F.array_filter(R.m(["whatsapp_window_at", $window], ["last_contact_at", $window]))]), "save", []));
(await R.call(R.call($conversation, "forceFill", [R.m(["status", "closed"], ["closed_at", F.now()])]), "save", []));
(await Support.say($conversation, null, "system", null, true, "moved_to_crm", R.m(["lead_id", R.prop($lead, "id")])));
(await Activity.log("settings", ((("نُقل خيطُ دعمٍ إلى دفتر المبيعات: " + R.s(R.prop($conversation, "reference"))) + " ← عميل #") + R.s(R.prop($lead, "id")))));
return R.m(["ok", true], ["lead", $lead], ["moved", $moved], ["reason", null]);
  }
}
R.register(ConversationHandover)
