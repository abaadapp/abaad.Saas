// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CrmNote } from './CrmNote.js'
import { CrmLead } from './CrmLead.js'
import { CrmWebsiteInquiryRead } from './CrmWebsiteInquiryRead.js'
import { R, F, DB } from '../../runtime/index.js'

export class CrmWebsiteInquiries {
  static fqcn = "App\\Support\\CrmWebsiteInquiries"
  static get AUTHOR(): any { return R.once(this, 'AUTHOR', () => "الموقع الإلكتروني") }
  static get HEADER(): any { return R.once(this, 'HEADER', () => "طلب تواصل من الموقع الإلكتروني") }
  static get LABELS(): any { return R.once(this, 'LABELS', () => R.m(["name", "الاسم"], ["business_name", "اسم النشاط"], ["phone", "الهاتف"], ["email", "البريد"], ["activity", "نوع النشاط"], ["locale", "لغة الصفحة"])) }
  static get MESSAGE_LABEL(): any { return R.once(this, 'MESSAGE_LABEL', () => "الرسالة:") }
  static get UNREAD_AFTER_KEY(): any { return R.once(this, 'UNREAD_AFTER_KEY', () => "crm_website_inquiries_unread_after_note_id") }

  static async badge($user: any): Promise<any> {

if (!R.t(CrmWebsiteInquiries.canSee($user))) {
return 0;
}
return (await R.call(R.call(R.call((await CrmWebsiteInquiries.inquiryNotes()), "whereRaw", ["crm_notes.id > coalesce((select r.last_read_note_id from crm_website_inquiry_reads r\n                    where r.lead_id = crm_notes.lead_id and r.user_id = ?), 0)", R.l(R.prop($user, "id"))]), "distinct", []), "count", ["crm_notes.lead_id"]));
  }

  static canSee($user: any): any {

return R.call($user, "usesCrm", []);
  }

  static async inquiryNotes(): Promise<any> {

return R.call(R.call(R.call(R.call(CrmNote.query(), "whereNull", ["crm_notes.user_id"]), "where", ["crm_notes.user_name", CrmWebsiteInquiries.AUTHOR]), "where", ["crm_notes.body", "like", CrmWebsiteInquiries.inquiryShape()]), "where", ["crm_notes.id", ">", (await CrmWebsiteInquiries.unreadAfter())]);
  }

  static inquiryShape(): any {
let $shape: any, $label: any; 
$shape = CrmWebsiteInquiries.HEADER;
L1: for (const [, v1] of R.each(CrmWebsiteInquiries.LABELS)) {
$label = v1;
$shape = R.s($shape) + (("\n" + R.s($label)) + ": _%");
}
return (((R.s($shape) + "\n") + R.s(CrmWebsiteInquiries.MESSAGE_LABEL)) + "\n_%");
  }

  static parse($body: any): any {
let $lines: any, $found: any, $message: any, $byLabel: any, $i: any, _t1: any, $label: any, $value: any, $field: any; $body = R.s($body); 
$lines = F.explode("\n", F.str_replace(R.l("\r\n", "\r"), "\n", $body));
if (!R.same(F.trim((R.at($lines, 0) ?? "")), CrmWebsiteInquiries.HEADER)) {
return null;
}
$found = R.cp(F.array_fill_keys(F.array_keys(CrmWebsiteInquiries.LABELS), null));
$message = null;
$byLabel = F.array_flip(CrmWebsiteInquiries.LABELS);
L2: for (($i = 1); (R.cmp($i, F.count($lines)) < 0); (($i = R.num($i) + 1) - 1)) {
if (R.same(F.trim(R.at($lines, $i)), CrmWebsiteInquiries.MESSAGE_LABEL)) {
$message = F.trim(F.implode("\n", F.array_slice($lines, R.add($i, 1))));
break L2;
}
(_t1 = F.array_pad(F.explode(": ", R.at($lines, $i), 2), 2, null), $label = R.at(_t1, 0), $value = R.at(_t1, 1), _t1);
$field = (R.at($byLabel, F.trim(R.s($label))) ?? null);
if ((((($field != null) && (R.at($found, $field) == null)) && ($value != null)) && (F.trim($value) !== ""))) {
$found = R.put($found, [$field], R.cp(F.trim($value)));
}
}
L3: for (const [, v3] of R.each(R.l("activity", "locale"))) {
$field = v3;
if ((R.at($found, $field) != null)) {
$found = R.put($found, [$field], R.cp(F.__(R.at($found, $field))));
}
}
return R.m(["name", R.at($found, "name")], ["businessName", R.at($found, "business_name")], ["phone", R.at($found, "phone")], ["email", R.at($found, "email")], ["activity", R.at($found, "activity")], ["locale", R.at($found, "locale")], ["message", (($message === "") ? null : $message)]);
  }

  static async unreadAfter(): Promise<any> {

return R.int((await R.call(R.call(R.call(DB.table("settings"), "whereNull", ["business_id"]), "where", ["key", CrmWebsiteInquiries.UNREAD_AFTER_KEY]), "value", ["value"])));
  }

  static async unreadLeads($user: any, $limit: any): Promise<any> {
let $latest: any, $ids: any, $unread: any, $order: any; $limit = R.int($limit); 
if (!R.t(CrmWebsiteInquiries.canSee($user))) {
return R.l();
}
$latest = (await R.call(R.call(R.call(R.call(R.call((await CrmWebsiteInquiries.inquiryNotes()), "groupBy", ["crm_notes.lead_id"]), "selectRaw", ["crm_notes.lead_id as lead_id, max(crm_notes.id) as latest"]), "orderByRaw", ["max(crm_notes.id) desc"]), "limit", [F.max((R.num($limit) * 5), 30)]), "pluck", ["latest", "lead_id"]));
$ids = R.call(R.call(R.call($latest, "keys", []), "map", [(($id: any): any => R.int($id))]), "all", []);
$unread = F.array_keys(F.array_filter((await CrmWebsiteInquiries.unreadMap($ids, $user))));
$order = F.array_flip($unread);
return R.call((await R.call(R.call(R.call(R.call((await R.call(R.call(R.call(CrmLead.query().with(R.l("assignee:id,name")), "withMin", [R.m(["tasks as next_task_due", (($q: any): any => R.call($q, "where", ["status", "open"]))]), "due_at"]), "whereIn", ["id", $unread]), "get", [])), "sortBy", [(($l: any): any => R.at($order, R.prop($l, "id")))]), "take", [$limit]), "values", []), "each", [(($l: any): any => R.call($l, "setAttribute", ["latest_inquiry_note", R.int(R.at($latest, R.prop($l, "id")))]))])), "all", []);
  }

  static async unreadMap($leadIds: any, $user: any): Promise<any> {
let $latest: any, $read: any, $out: any, $leadId: any, $noteId: any; 
if (R.same($leadIds, R.l())) {
return R.l();
}
$latest = (await R.call(R.call(R.call(R.call((await CrmWebsiteInquiries.inquiryNotes()), "whereIn", ["crm_notes.lead_id", $leadIds]), "groupBy", ["crm_notes.lead_id"]), "selectRaw", ["crm_notes.lead_id as lead_id, max(crm_notes.id) as latest"]), "pluck", ["latest", "lead_id"]));
$read = (await R.call(R.call(CrmWebsiteInquiryRead.query().where("user_id", R.prop($user, "id")), "whereIn", ["lead_id", $leadIds]), "pluck", ["last_read_note_id", "lead_id"]));
$out = R.cp(F.array_fill_keys($leadIds, false));
L4: for (const [k4, v4] of R.each($latest)) {
$leadId = k4;
$noteId = v4;
$out = R.put($out, [R.int($leadId)], R.cp((R.int($noteId) > R.int((R.at($read, $leadId) ?? 0)))));
}
return $out;
  }
}
R.register(CrmWebsiteInquiries)
