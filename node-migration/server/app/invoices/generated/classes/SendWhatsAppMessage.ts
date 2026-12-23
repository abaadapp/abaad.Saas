// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R } from '../../render/runtime.js'

export class SendWhatsAppMessage {
  static fqcn = 'App\\Jobs\\SendWhatsAppMessage'
  tries: any = 3
  backoff: any = R.l(60, 300, 900)
  messageId: any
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
}
R.register(SendWhatsAppMessage)
