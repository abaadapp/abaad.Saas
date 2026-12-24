// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SupportConversation } from './SupportConversation.js'
import { Support } from './Support.js'
import { SupportAttachment } from './SupportAttachment.js'
import { R, F, Storage } from '../../runtime/index.js'

export class SupportAttachmentController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SupportAttachmentController"
  static sig: Record<string, string[]> = {"__invoke":["*request","#conversation","#attachment"]}

  async __invoke($request: any, $conversation: any, $attachment: any): Promise<any> {
let $user: any, $thread: any, $file: any; $conversation = R.int($conversation); $attachment = R.int($attachment); 
$user = R.call($request, "user", []);
$thread = (await SupportConversation.query().findOrFail($conversation));
if (!R.t(R.call($user, "isSuperAdmin", []))) {
F.abort_unless((await R.call(R.call(Support.visibleTo($user), "whereKey", [R.prop($thread, "id")]), "exists", [])), 404);
}
$file = (await R.call(R.call(SupportAttachment.query().whereKey($attachment), "whereHas", ["message", (($m: any): any => R.call(R.call($m, "where", ["conversation_id", R.prop($thread, "id")]), "when", [!R.t(R.call($user, "isSuperAdmin", [])), (($q: any): any => R.call($q, "where", ["is_internal", false]))]))]), "firstOrFail", []));
F.abort_unless((await R.call(Storage.disk(R.prop($file, "disk")), "exists", [R.prop($file, "path")])), 404);
return R.call(Storage.disk(R.prop($file, "disk")), "download", [R.prop($file, "path"), R.prop($file, "name")]);
  }
}
R.register(SupportAttachmentController)
