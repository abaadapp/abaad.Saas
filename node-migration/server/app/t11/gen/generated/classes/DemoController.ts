// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { DemoGuard } from './DemoGuard.js'
import { DemoStore } from './DemoStore.js'
import { Refusal } from './Refusal.js'
import { R, F, Schema, DB, Inertia } from '../../runtime/index.js'

export class DemoController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\DemoController"
  static sig: Record<string, string[]> = {"index":[],"store":["*request"],"reseed":["*request","#id"],"destroy":["#id"]}

  async counts($business: any): Promise<any> {
let $tables: any, $out: any, $label: any, $table: any; 
$tables = R.m(["المنتجات", "products"], ["العملاء", "customers"], ["المبيعات", "orders"], ["المورّدون", "suppliers"], ["المشتريات", "purchase_orders"], ["القيود", "journal_entries"], ["المصروفات", "expenses"], ["الموظفون", "users"]);
$out = R.l();
L1: for (const [k1, v1] of R.each($tables)) {
$label = k1;
$table = v1;
$out = R.put($out, [R.NEXT], R.m(["label", $label], ["value", (R.t((await Schema.hasTable($table))) ? (await R.call(R.call(DB.table($table), "where", ["business_id", R.prop($business, "id")]), "count", [])) : 0)]));
}
return $out;
  }

  async demo($id: any): Promise<any> {
$id = R.int($id); 
return DemoGuard.assertDemo((await Business.query().find($id)));
  }

  async destroy($id: any): Promise<any> {
let $business: any, $name: any, $e: any; $id = R.int($id); 
try {
$business = (await this.demo($id));
$name = R.prop($business, "name");
(await DemoStore.destroy($business));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "RuntimeException")) {
$e = err;
return R.call(F.back(), "withErrors", [R.m(["store", Refusal.message($e)])]);
} else throw err
}
return R.call(F.back(), "with", ["success", F.__("حُذف المتجر التجريبيّ «:name» وكلّ بياناته.", R.m(["name", $name]))]);
  }

  async index(): Promise<any> {

return Inertia.render("Platform/Demo/Index", R.m(["stores", R.call((await R.call((await DemoStore.all()), "map", [(async ($b: any) => R.m(["id", R.prop($b, "id")], ["name", R.prop($b, "name")], ["status", R.prop($b, "status")], ["type", R.prop($b, "type")], ["registered", R.call(R.prop($b, "starts_at"), "format", ["Y-m-d"], true)], ["counts", (await this.counts($b))], ["login", (await this.login($b))]))])), "all", [])], ["sizes", F.array_keys(DemoStore.SIZES)], ["profiles", F.array_keys(DemoStore.PROFILES)], ["sizeDetail", R.call(R.call(F.collect(DemoStore.SIZES), "map", [(($s: any): any => R.m(["products", R.at($s, "products")], ["customers", R.at($s, "customers")], ["orders", R.at($s, "orders")], ["months", R.at($s, "months")]))]), "all", [])], ["credentials", R.m(["password", DemoStore.PASSWORD])], ["realCount", (await R.call(R.call(Business.query(), "real", []), "count", []))]));
  }

  async login($business: any): Promise<any> {
let $users: any; 
$users = (await R.call(R.call(R.call($business, "users", []), "orderBy", ["id"]), "get", [R.l("email", "role")]));
return R.m(["owner", R.prop(R.call($users, "firstWhere", ["role", "admin"]), "email")], ["cashier", R.prop(R.call($users, "firstWhere", ["role", "cashier"]), "email")]);
  }

  async reseed($request: any, $id: any): Promise<any> {
let $data: any, $business: any, $e: any; $id = R.int($id); 
$data = (await R.call($request, "validate", [R.m(["size", R.l("required", "string", ("in:" + F.implode(",", F.array_keys(DemoStore.SIZES))))])]));
try {
$business = (await DemoStore.reseed((await this.demo($id)), R.at($data, "size")));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "RuntimeException")) {
$e = err;
return R.call(F.back(), "withErrors", [R.m(["size", Refusal.message($e)])]);
} else throw err
}
return R.call(F.back(), "with", ["success", F.__("أُعيد بناء بيانات «:name».", R.m(["name", R.prop($business, "name")]))]);
  }

  async store($request: any): Promise<any> {
let $data: any, $business: any, $e: any; 
$data = (await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:120")], ["size", R.l("required", "string", ("in:" + F.implode(",", F.array_keys(DemoStore.SIZES))))], ["profile", R.l("nullable", "string", ("in:" + F.implode(",", F.array_keys(DemoStore.PROFILES))))])]));
try {
$business = (await DemoStore.create(R.at($data, "name"), R.at($data, "size"), (R.at($data, "profile") ?? "ورود")));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "RuntimeException")) {
$e = err;
return R.call(F.back(), "withErrors", [R.m(["name", Refusal.message($e)])]);
} else throw err
}
return R.call(F.back(), "with", ["success", F.__("أُنشئ المتجر التجريبيّ «:name».", R.m(["name", R.prop($business, "name")]))]);
  }
}
R.register(DemoController)
