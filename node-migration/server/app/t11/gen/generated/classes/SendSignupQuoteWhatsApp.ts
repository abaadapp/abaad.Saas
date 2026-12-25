// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { SignupRequestSend } from './SignupRequestSend.js'
import { SignupQuoteWhatsApp } from './SignupQuoteWhatsApp.js'
import { R, F, Cache, Log } from '../../runtime/index.js'

export class SendSignupQuoteWhatsApp extends R.Job {
  static own = ["sendId","language"]
  static fqcn = "App\\Jobs\\SendSignupQuoteWhatsApp"
  static get CLAIM_HOURS(): any { return R.once(this, 'CLAIM_HOURS', () => 24) }
  tries: any = 3
  backoff: any = R.l(30, 120)
  sendId: any
  language: any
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

  constructor($sendId: any, $language: any = "ar") {
super()
void $sendId; void $language; $sendId = R.int($sendId); $language = R.s($language); this.sendId = $sendId; this.language = $language; 
this.afterCommit();
this.onQueue(R.s(F.config("whatsapp.queue", "whatsapp")));
  }

  static claimKey($sendId: any): any {
$sendId = R.int($sendId); 
return ("signup-quote-send:" + R.s($sendId));
  }

  async handle(): Promise<any> {
let $row: any, $key: any, $result: any, _t1: any; 
$row = (await SignupRequestSend.query().find(this.sendId));
if (((!R.t($row) || (R.prop($row, "status") !== "queued")) || (R.prop($row, "provider_message_id") != null))) {
return null;
}
$key = SendSignupQuoteWhatsApp.claimKey(R.prop($row, "id"));
if (!R.t((await Cache.add($key, "sending", R.call(F.now(), "addHours", [SendSignupQuoteWhatsApp.CLAIM_HOURS]))))) {
(await SignupQuoteWhatsApp.mark($row, "failed", F.__("انقطع الإرسال قبل تأكيده — قد تكون الرسالةُ خرجت؛ تحقّق من المحادثة قبل إعادة الإرسال.")));
return null;
}
$result = (await SignupQuoteWhatsApp.deliver($row, this.language));
if (R.t(R.at($result, "ok"))) {
(await Cache.put($key, "sent", R.call(F.now(), "addHours", [SendSignupQuoteWhatsApp.CLAIM_HOURS])));
return null;
}
if ((R.t(R.at($result, "retryable")) && (R.cmp(this.attempts(), this.tries) < 0))) {
(await Cache.forget($key));
(await this.release((R.at(this.backoff, (R.num(this.attempts()) - 1)) ?? 120)));
return null;
}
if (R.t(R.at($result, "retryable"))) {
(await SignupQuoteWhatsApp.mark((await R.call($row, "fresh", [])), "failed", (R.t(_t1 = R.prop((await R.call($row, "fresh", [])), "error")) ? _t1 : F.__("تعذّر الإرسال بعد عدّة محاولات."))));
}
Log.warning("signup quote whatsapp: not sent", R.m(["send", R.prop($row, "id")], ["status", R.prop((await R.call($row, "fresh", [])), "status")]));
  }
}
R.register(SendSignupQuoteWhatsApp)
