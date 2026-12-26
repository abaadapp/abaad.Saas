// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { WhatsAppConnection } from './WhatsAppConnection.js'
import { WhatsAppCoexistence } from './WhatsAppCoexistence.js'
import { R, F } from '../../runtime/index.js'

export class RequestWhatsAppCoexistenceSync extends R.Job {
  static own = ["connectionId"]
  static fqcn = "App\\Jobs\\RequestWhatsAppCoexistenceSync"
  tries: any = 8
  backoff: any = R.l(60, 300, 900, 1800, 3600, 7200, 14400)
  connectionId: any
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

  constructor($connectionId: any) {
super()
void $connectionId; $connectionId = R.int($connectionId); this.connectionId = $connectionId; 
this.afterCommit();
  }

  async handle(): Promise<any> {
let $connection: any, $type: any, $outcome: any; 
$connection = (await WhatsAppConnection.query().find(this.connectionId));
if ((!R.t(WhatsAppCoexistence.applies($connection)) || R.same(R.prop($connection, "status"), WhatsAppConnection.INACTIVE))) {
return null;
}
L1: for (const [, v1] of R.each(WhatsAppCoexistence.SYNC_ORDER)) {
$type = v1;
$outcome = (await WhatsAppCoexistence.request($connection, $type));
if (R.same($outcome, WhatsAppCoexistence.EXPIRED)) {
return null;
}
if ((R.same($outcome, WhatsAppCoexistence.FAILED) || R.same($outcome, WhatsAppCoexistence.BUSY))) {
if ((R.cmp(this.attempts(), this.tries) < 0)) {
(await this.release(R.at(this.backoff, F.min((R.num(this.attempts()) - 1), (F.count(this.backoff) - 1)))));
}
return null;
}
}
  }
}
R.register(RequestWhatsAppCoexistenceSync)
