// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { Business } from './Business.js'
import { Sectors } from './Sectors.js'
import { Activity } from './Activity.js'
import { R, F, ValidationException, DB } from '../../runtime/index.js'

export class BusinessController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\BusinessController"
  static sig: Record<string, string[]> = {"index":["*request"],"store":["*request"],"update":["*request","id"],"classify":["*request","#id"],"destroy":["id"],"purge":["*request","id"],"purgeStatus":["*request","id"],"purgeDownload":["*request","runId"],"activate":["id"],"account":["*request","id"]}

  async classify($request: any, $id: any): Promise<any> {
let $business: any, $data: any, $ids: any; $id = R.int($id); 
$business = (await R.call(Business.query().with("plan"), "findOrFail", [$id]));
$data = (await R.call($request, "validate", [R.m(["type", R.l("required", "string", "max:100")], ["sector_ids", R.l("required", "array", "min:1", "max:10")], ["sector_ids.*", R.l("integer", "distinct", "exists:sectors,id")]), R.l(), R.m(["type", F.__("نوع النشاط")], ["sector_ids", F.__("القطاع")])]));
$ids = F.array_map("intval", R.at($data, "sector_ids"));
if ((R.t((await R.prop($business, "plan"))) && !F.in_array(R.int(R.prop((await R.prop($business, "plan")), "sector_id")), $ids, true))) {
R.raise(ValidationException.withMessages(R.m(["sector_ids", F.__("باقة الشركة «:p» من قطاعٍ لم تختره — أبقِه أو غيّر باقتها أوّلًا.", R.m(["p", R.prop((await R.prop($business, "plan")), "name")]))])));
}
(await DB.transaction((async () => { (await R.call($business, "update", [R.m(["type", F.trim(R.at($data, "type"))], ["sector_id", (await Sectors.primary($ids, R.prop($business, "plan_id")))])]));
(await Sectors.sync($business, $ids));
(await Activity.log("updated", (("عدّل قطاع «" + R.s(R.prop($business, "name"))) + "» ونوع نشاطها — الباقة والمزايا كما هي"), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"]))); })));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("حُفظ القطاع ونوع النشاط")], ["type", "success"])]);
  }
}
R.register(BusinessController)
