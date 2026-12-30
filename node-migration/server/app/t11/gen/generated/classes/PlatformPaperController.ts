// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { SignupRequests } from './SignupRequests.js'
import { Agreement } from './Agreement.js'
import { SignupRequest } from './SignupRequest.js'
import { SignupDocuments } from './SignupDocuments.js'
import { R, F } from '../../runtime/index.js'

export class PlatformPaperController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\PlatformPaperController"
  static sig: Record<string, string[]> = {"previewPaper":["*request"],"design":[],"saveDesign":["*request"],"designPreview":["*request"],"invoicePaper":["number"]}

  async guard($do: any): Promise<any> {
let $e: any; 
try {
return R.call(F.response(), "json", [(await R.fn($do)())]);
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["message", R.call($e, "getMessage", [])], ["errors", R.call($e, "errors", [])]), 422]);
} else if (R.isA(err, "DomainException")) {
$e = err;
return R.call(F.response(), "json", [R.m(["message", R.call($e, "getMessage", [])], ["errors", R.m(["_", R.l(R.call($e, "getMessage", []))])]), 422]);
} else throw err
}
  }

  async previewPaper($request: any): Promise<any> {

return (await this.guard((async () => { let $payload: any, $request_id: any, $out: any, $q: any; $payload = (await SignupRequests.clean(R.arr((await R.call($request, "input", ["payload", R.l()])))));
if (R.t((R.at(R.at($payload, "agreement"), "custom") ?? false))) {
Agreement.validate(R.arr((R.at(R.at($payload, "agreement"), "features") ?? R.l())), R.arr((R.at(R.at($payload, "agreement"), "limits") ?? R.l())), "agreement");
}
$request_id = R.int((await R.call($request, "input", ["request_id", 0])));
$out = (await SignupDocuments.preview($payload, null, (R.t($request_id) ? (await SignupRequest.query().find($request_id)) : null)));
$q = R.at($out, "quote");
return R.m(["html", R.at($out, "html")], ["size", "A4"], ["totals", R.m(["subtotal", R.at($q, "subtotal")], ["discount", R.at(R.at($q, "discount"), "amount")], ["tax", R.at(R.at($q, "tax"), "amount")], ["total", R.at($q, "total")], ["renewal", R.at($q, "renewal")], ["currency", R.at($q, "currency")])]); })));
  }
}
R.register(PlatformPaperController)
