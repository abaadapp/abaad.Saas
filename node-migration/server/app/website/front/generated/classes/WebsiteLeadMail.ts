// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R } from '../../runtime/index.js'

export class WebsiteLeadMail extends R.Job {
  static own = ["leadId","inquiry"]
  static fqcn = "App\\Mail\\WebsiteLeadMail"
  tries: any = 3
  leadId: any
  inquiry: any
  connection: any
  p$queue: any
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

  constructor($leadId: any, $inquiry: any) {
super()
$leadId = R.int($leadId); this.leadId = $leadId; this.inquiry = $inquiry; 

  }
}
R.register(WebsiteLeadMail)
