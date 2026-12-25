// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { InstagramAutomations } from './InstagramAutomations.js'
import { R, Command } from '../../runtime/index.js'

export class AnswerPendingInstagramEvents extends Command {
  static fqcn = "App\\Console\\Commands\\AnswerPendingInstagramEvents"
  signature: any = "instagram:answer-pending"
  description: any = "Answer Instagram comments and messages left waiting by a stopped worker or a full hourly limit"

  async handle(): Promise<any> {
let $r: any; 
$r = (await InstagramAutomations.sweep());
this.info(("" + "answered=" + R.s(R.at($r, "answered")) + " left=" + R.s(R.at($r, "left"))));
return AnswerPendingInstagramEvents.SUCCESS;
  }
}
R.register(AnswerPendingInstagramEvents)
