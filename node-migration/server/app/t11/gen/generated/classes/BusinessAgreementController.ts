// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { AgreementEditor } from './AgreementEditor.js'
import { R, F } from '../../runtime/index.js'

export class BusinessAgreementController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\BusinessAgreementController"
  static sig: Record<string, string[]> = {"preview":["*request","#id"],"update":["*request","#id"]}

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

  async input($request: any): Promise<any> {
let $data: any, $out: any; 
$data = (await R.call($request, "validate", [R.m(["features", R.l("nullable", "array")], ["features.*", R.l("in:on,off,plan")], ["limits", R.l("nullable", "array")], ["limits.*.mode", R.l("required", "in:plan,custom,unlimited")], ["limits.*.value", R.l("nullable", "integer", "min:0", "max:1000000")], ["renewal_price", R.l("nullable", "numeric", "min:0", "max:1000000")])]));
$out = R.m(["features", (R.at($data, "features") ?? R.l())], ["limits", (R.at($data, "limits") ?? R.l())]);
if (R.t(R.call($request, "has", ["renewal_price"]))) {
$out = R.put($out, ["renewal_price"], R.cp((await R.call($request, "input", ["renewal_price"]))));
}
return $out;
  }

  async preview($request: any, $id: any): Promise<any> {
let $business: any, $input: any; $id = R.int($id); 
$business = (await R.call(Business.query().with("plan"), "findOrFail", [$id]));
$input = (await this.input($request));
return (await this.guard((async () => (await AgreementEditor.preview($business, $input)))));
  }

  async update($request: any, $id: any): Promise<any> {
let $business: any, $input: any, $meta: any; $id = R.int($id); 
$business = (await R.call(Business.query().with("plan"), "findOrFail", [$id]));
$input = (await this.input($request));
$meta = (await R.call($request, "validate", [R.m(["reason", R.l("required", "string", "min:5", "max:255")], ["version", R.l("required", "integer", "min:0")])]));
return (await this.guard((async () => { (await AgreementEditor.apply($business, $input, R.at($meta, "reason"), R.call($request, "user", []), R.int(R.at($meta, "version"))));
return R.m(["agreement", (await AgreementEditor.state((await R.call($business, "fresh", ["plan"]))))]); })));
  }
}
R.register(BusinessAgreementController)
