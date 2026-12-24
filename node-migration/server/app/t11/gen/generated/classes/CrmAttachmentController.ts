// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { CrmLead } from './CrmLead.js'
import { CrmAttachment } from './CrmAttachment.js'
import { R, F, Storage } from '../../runtime/index.js'

export class CrmAttachmentController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\CrmAttachmentController"
  static sig: Record<string, string[]> = {"__invoke":["*request","#lead","#attachment"]}

  async __invoke($request: any, $lead: any, $attachment: any): Promise<any> {
let $thread: any, $file: any; $lead = R.int($lead); $attachment = R.int($attachment); 
F.abort_unless(R.call(R.call($request, "user", []), "usesCrm", [], true), 404);
$thread = (await CrmLead.query().findOrFail($lead));
$file = (await R.call(R.call(CrmAttachment.query().whereKey($attachment), "whereHas", ["message", (($m: any): any => R.call($m, "where", ["lead_id", R.prop($thread, "id")]))]), "firstOrFail", []));
F.abort_unless((await R.call(Storage.disk(R.prop($file, "disk")), "exists", [R.prop($file, "path")])), 404);
return R.call(Storage.disk(R.prop($file, "disk")), "download", [R.prop($file, "path"), R.prop($file, "name")]);
  }
}
R.register(CrmAttachmentController)
