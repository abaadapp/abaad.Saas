// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class SendWebsiteLeadWhatsAppAlert extends R.Job {
  static own = ["leadId","noteId"]
  static fqcn = "App\\Jobs\\SendWebsiteLeadWhatsAppAlert"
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
$leadId = R.int($leadId); $noteId = R.int($noteId); this.leadId = $leadId; this.noteId = $noteId; 
this.afterCommit();
this.onQueue(R.s(F.config("whatsapp.queue", "whatsapp")));
  }
}
R.register(SendWebsiteLeadWhatsAppAlert)
