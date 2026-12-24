// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { R } from '../../runtime/index.js'

export class IssueWhatsAppOrderPayment extends R.Job {
  static own = ["sessionId"]
  static fqcn = "App\\Jobs\\IssueWhatsAppOrderPayment"
  tries: any = 1
  sessionId: any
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

  constructor($sessionId: any) {
super()
void $sessionId; $sessionId = R.int($sessionId); this.sessionId = $sessionId; 
this.afterCommit();
  }

  async handle(): Promise<any> {

(await WhatsAppOrders.issue(this.sessionId));
  }
}
R.register(IssueWhatsAppOrderPayment)
