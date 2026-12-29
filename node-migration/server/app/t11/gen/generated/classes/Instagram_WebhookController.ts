// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { InstagramWebhooks } from './InstagramWebhooks.js'
import { InstagramDataDeletion } from './InstagramDataDeletion.js'
import { InstagramPlatform } from './InstagramPlatform.js'
import { R, F, Log } from '../../runtime/index.js'

export class Instagram_WebhookController extends Controller {
  static fqcn = "App\\Http\\Controllers\\Instagram\\WebhookController"
  static sig: Record<string, string[]> = {"verify":["*request"],"handle":["*request"],"deauthorize":["*request"],"deletion":["*request"],"status":["code"]}

  async deauthorize($request: any): Promise<any> {
let $data: any; 
$data = InstagramWebhooks.signedRequest((await R.call($request, "input", ["signed_request"])));
if (($data == null)) {
return R.call(F.response(), "json", [R.m(["error", "invalid signed_request"]), 400]);
}
(await InstagramWebhooks.deauthorize(R.s((R.at($data, "user_id") ?? ""))));
return R.call(F.response(), "json", [R.m(["ok", true])]);
  }

  async deletion($request: any): Promise<any> {
let $data: any, $row: any; 
$data = InstagramWebhooks.signedRequest((await R.call($request, "input", ["signed_request"])));
if (($data == null)) {
return R.call(F.response(), "json", [R.m(["error", "invalid signed_request"]), 400]);
}
$row = (await InstagramWebhooks.delete(R.s((R.at($data, "user_id") ?? ""))));
Log.info("instagram.data_deletion", R.m(["code", R.prop($row, "confirmation_code")], ["found", (R.prop($row, "business_id") != null)]));
return R.call(F.response(), "json", [R.m(["url", F.route("instagram.deletion.status", R.prop($row, "confirmation_code"))], ["confirmation_code", R.prop($row, "confirmation_code")])]);
  }

  async handle($request: any): Promise<any> {
let $raw: any, $e: any; 
$raw = R.call($request, "getContent", []);
if (!R.t(InstagramWebhooks.signatureValid((await R.call($request, "header", ["X-Hub-Signature-256"])), $raw))) {
return F.response("", 403);
}
try {
(await InstagramWebhooks.store(R.arr(F.json_decode($raw, true))));
} catch (err: any) {
R.fatal(err);
{
$e = err;
F.report($e);
if (R.t(InstagramWebhooks.passing($e))) {
return F.response("", 503);
}
}
}
return F.response("", 200);
  }

  async status($code: any): Promise<any> {
let $row: any; $code = R.s($code); 
$row = (await R.call(InstagramDataDeletion.query().where("confirmation_code", $code), "first", []));
F.abort_if(($row == null), 404);
return R.call(F.response(), "view", ["instagram.deletion", R.m(["row", $row])]);
  }

  async verify($request: any): Promise<any> {
let $ok: any; 
$ok = ((R.call($request, "query", ["hub_mode"]) === "subscribe") && R.t(F.hash_equals(InstagramPlatform.verifyToken(), R.s(R.call($request, "query", ["hub_verify_token"])))));
return (R.t($ok) ? (await R.call(F.response(R.s(R.call($request, "query", ["hub_challenge"])), 200), "header", ["Content-Type", "text/plain"])) : F.response("", 403));
  }
}
R.register(Instagram_WebhookController)
