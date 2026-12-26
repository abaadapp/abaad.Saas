// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramEvent } from './InstagramEvent.js'
import { InstagramAutomations } from './InstagramAutomations.js'
import { R } from '../../runtime/index.js'

export class AnswerInstagramEvent extends R.Job {
  static own = ["eventId"]
  static fqcn = "App\\Jobs\\AnswerInstagramEvent"
  tries: any = 1
  timeout: any = 60
  eventId: any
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

  constructor($eventId: any) {
super()
void $eventId; $eventId = R.int($eventId); this.eventId = $eventId; 

  }

  async handle(): Promise<any> {
let $event: any; 
$event = (await InstagramEvent.query().find(this.eventId));
if (($event != null)) {
(await InstagramAutomations.answer($event));
}
  }
}
R.register(AnswerInstagramEvent)
