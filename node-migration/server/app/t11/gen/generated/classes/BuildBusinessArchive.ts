// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BusinessArchive } from './BusinessArchive.js'
import { Builder } from './Builder.js'
import { R, F } from '../../runtime/index.js'

export class BuildBusinessArchive extends R.Job {
  static own = ["archiveId"]
  static fqcn = "App\\Jobs\\BuildBusinessArchive"
  tries: any = 2
  backoff: any = R.l(120)
  timeout: any = 3600
  uniqueFor: any = 3900
  archiveId: any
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

  constructor($archiveId: any) {
super()
void $archiveId; $archiveId = R.int($archiveId); this.archiveId = $archiveId; 
this.afterCommit();
  }

  async failed($e: any): Promise<any> {
let $archive: any; void $e; 
$archive = (await BusinessArchive.query().find(this.archiveId));
if ((!R.t($archive) || R.same(R.prop($archive, "status"), BusinessArchive.READY))) {
return null;
}
(await R.call($archive, "update", [R.m(["status", BusinessArchive.FAILED], ["failure_reason", F.__("توقّف إنشاء الأرشيف قبل أن يكتمل — حاول مرّةً أخرى.")], ["completed_at", F.now()])]));
  }

  async handle(): Promise<any> {
let $archive: any; 
$archive = (await BusinessArchive.query().find(this.archiveId));
if ((!R.t($archive) || !F.in_array(R.prop($archive, "status"), R.l(BusinessArchive.PENDING, BusinessArchive.PROCESSING, BusinessArchive.FAILED), true))) {
return null;
}
(await R.call(new Builder($archive), "run", []));
  }
}
R.register(BuildBusinessArchive)
