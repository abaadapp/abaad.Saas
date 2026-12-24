// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { WhatsAppClientLinks } from './WhatsAppClientLinks.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppClientLinkController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\WhatsAppClientLinkController"
  static sig: Record<string, string[]> = {"store":["*request","#id"],"destroy":["*request","#id"]}

  async destroy($request: any, $id: any): Promise<any> {
let $revoked: any; $id = R.int($id); 
$revoked = (await WhatsAppClientLinks.revoke((await Business.query().findOrFail($id)), R.call($request, "user", [])));
return R.call(F.back(), "with", ["toast", R.m(["msg", (R.t($revoked) ? F.__("أُلغي الرابط — لم يعد يعمل") : F.__("لا رابط مفتوح لهذا المتجر"))], ["type", (R.t($revoked) ? "success" : "info")])]);
  }

  async store($request: any, $id: any): Promise<any> {
let $business: any, $result: any; $id = R.int($id); 
$business = (await Business.query().findOrFail($id));
$result = (await WhatsAppClientLinks.create($business, R.call($request, "user", [])));
if (!R.t(R.at($result, "ok"))) {
return R.call(F.back(), "withErrors", [R.m(["client_link", R.at($result, "message")])]);
}
return R.call(R.call(F.back(), "with", ["whatsappClientLink", R.m(["url", R.at($result, "url")], ["message", (await WhatsAppClientLinks.message(R.at($result, "link"), R.at($result, "url")))])]), "with", ["toast", R.m(["msg", F.__("أُنشئ الرابط — انسخه الآن، فلن يظهر مرّة أخرى.")], ["type", "success"])]);
  }
}
R.register(WhatsAppClientLinkController)
