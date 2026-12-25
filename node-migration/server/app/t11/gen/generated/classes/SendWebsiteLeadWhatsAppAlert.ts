// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CrmLead } from './CrmLead.js'
import { CrmWebsiteInquiries } from './CrmWebsiteInquiries.js'
import { CrmNote } from './CrmNote.js'
import { WebsiteLeadWhatsAppAlert } from './WebsiteLeadWhatsAppAlert.js'
import { MetaWhatsAppClient } from './MetaWhatsAppClient.js'
import { R, F, Log, Cache } from '../../runtime/index.js'

export class SendWebsiteLeadWhatsAppAlert extends R.Job {
  static own = ["leadId","noteId"]
  static fqcn = "App\\Jobs\\SendWebsiteLeadWhatsAppAlert"
  static get CLAIM_DAYS(): any { return R.once(this, 'CLAIM_DAYS', () => 7) }
  tries: any = 3
  backoff: any = R.l(60, 300)
  leadId: any
  noteId: any
  job: any
  connection: any
  queue: any
  messageGroup: any
  deduplicator: any
  debounceOwner: any
  p$delay: any
  p$afterCommit: any
  middleware: any
  chained: any
  chainConnection: any
  chainQueue: any
  chainCatchCallbacks: any

  constructor($leadId: any, $noteId: any) {
super()
void $leadId; void $noteId; $leadId = R.int($leadId); $noteId = R.int($noteId); this.leadId = $leadId; this.noteId = $noteId; 
this.afterCommit();
this.onQueue(R.s(F.config("whatsapp.queue", "whatsapp")));
  }

  static claimKey($noteId: any): any {
$noteId = R.int($noteId); 
return ("website-lead-alert:" + R.s($noteId));
  }

  failed($e: any): any {

Log.error("website lead alert: job failed", R.m(["lead", this.leadId], ["note", this.noteId], ["error", F.class_basename($e)]));
  }

  async handle(): Promise<any> {
let $lead: any, $note: any, $ready: any, $variables: any, $key: any, $result: any, $context: any; 
$lead = (await CrmLead.query().find(this.leadId));
$note = (await R.call(R.call(R.call(R.call(CrmNote.query().where("id", this.noteId), "where", ["lead_id", this.leadId]), "whereNull", ["user_id"]), "where", ["user_name", CrmWebsiteInquiries.AUTHOR]), "first", []));
if ((!R.t($lead) || !R.t($note))) {
WebsiteLeadWhatsAppAlert.skipped(this.leadId, this.noteId, "inquiry_missing");
return null;
}
$ready = (await WebsiteLeadWhatsAppAlert.ready());
if ((R.at($ready, "skip") != null)) {
WebsiteLeadWhatsAppAlert.skipped(R.prop($lead, "id"), R.prop($note, "id"), R.at($ready, "skip"));
return null;
}
$variables = WebsiteLeadWhatsAppAlert.variables($lead, $note);
if (($variables == null)) {
WebsiteLeadWhatsAppAlert.skipped(R.prop($lead, "id"), R.prop($note, "id"), "inquiry_unreadable");
return null;
}
$key = SendWebsiteLeadWhatsAppAlert.claimKey(R.prop($note, "id"));
if (!R.t((await Cache.add($key, "sending", R.call(F.now(), "addDays", [SendWebsiteLeadWhatsAppAlert.CLAIM_DAYS]))))) {
return null;
}
$result = (await MetaWhatsAppClient.sendTemplate(R.at($ready, "line"), R.at($ready, "to"), WebsiteLeadWhatsAppAlert.TEMPLATE, WebsiteLeadWhatsAppAlert.LANGUAGE, $variables));
if (R.t(R.at($result, "ok"))) {
(await Cache.put($key, "sent", R.call(F.now(), "addDays", [SendWebsiteLeadWhatsAppAlert.CLAIM_DAYS])));
Log.info("website lead alert: sent", R.m(["lead", R.prop($lead, "id")], ["note", R.prop($note, "id")]));
return null;
}
$context = R.m(["lead", R.prop($lead, "id")], ["note", R.prop($note, "id")], ["code", R.s(R.at($result, "code"))]);
if ((R.t(R.at($result, "retryable")) && (R.cmp(this.attempts(), this.tries) < 0))) {
(await Cache.forget($key));
(await Log.warning("website lead alert: will retry", $context));
(await this.release((R.at(this.backoff, (R.num(this.attempts()) - 1)) ?? 300)));
return null;
}
(await Cache.put($key, "failed", R.call(F.now(), "addDays", [SendWebsiteLeadWhatsAppAlert.CLAIM_DAYS])));
(await Log.warning("website lead alert: failed", $context));
  }
}
R.register(SendWebsiteLeadWhatsAppAlert)
