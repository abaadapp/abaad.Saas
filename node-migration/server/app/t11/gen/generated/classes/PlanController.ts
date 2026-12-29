// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlanFeatures } from './PlanFeatures.js'
import { Business } from './Business.js'
import { Sectors } from './Sectors.js'
import { Plan } from './Plan.js'
import { Activity } from './Activity.js'
import { PricingPolicy } from './PricingPolicy.js'
import { R, F, Rule, ValidationException, DB } from '../../runtime/index.js'

export class PlanController extends Controller {
  static fqcn = "App\\Http\\Controllers\\SuperAdmin\\PlanController"
  static sig: Record<string, string[]> = {"store":["*request"],"update":["*request","id"]}

  static async narrows($plan: any, $change: any): Promise<any> {
let $lost: any, $cap: any; 
$lost = ((await F.array_key_exists("capabilities", $change)) && !R.same(F.array_diff((R.prop($plan, "capabilities") ?? PlanFeatures.baseKeys()), R.at($change, "capabilities")), R.l()));
L1: for (const [, v1] of R.each(R.l("max_branches", "max_employees", "max_products"))) {
$cap = v1;
if ((((await F.array_key_exists($cap, $change)) && R.t(R.at($change, $cap))) && (!R.t((await R.propd($plan, $cap))) || (R.int(R.at($change, $cap)) < R.int((await R.propd($plan, $cap))))))) {
$lost = true;
}
}
return (!R.t($lost) ? 0 : (await R.call(R.call(R.call(R.call(Business.query(), "real", []), "where", ["plan_id", R.prop($plan, "id")]), "whereNotExists", [(($q: any): any => R.call(R.call(R.call(R.call(R.call($q, "selectRaw", ["1"]), "from", ["subscription_agreements as a"]), "whereColumn", ["a.business_id", "businesses.id"]), "where", ["a.reference_plan_id", R.prop($plan, "id")]), "where", ["a.strict_integrations", true]))]), "count", [])));
  }

  async store($request: any): Promise<any> {
let $data: any, $sector: any; 
$data = (await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:100")], ["name_en", R.l("nullable", "string", "max:100")], ["monthly_price", R.l("required", "numeric", "min:0")], ["semiannual_price", R.l("nullable", "numeric", "min:0", "decimal:0,3")], ["yearly_price", R.l("required", "numeric", "min:0")], ["for_new_subscriptions", R.l("sometimes", "boolean")], ["for_combined", R.l("sometimes", "boolean")], ["color", R.l("nullable", "string", "max:30")], ["features", R.l("nullable", "string")], ["is_popular", R.l("nullable", "boolean")], ["capabilities", R.l("sometimes", "array")], ["capabilities.*", R.l("string", Rule.in(PlanFeatures.keys()))], ["max_branches", R.l("nullable", "integer", "min:1")], ["max_employees", R.l("nullable", "integer", "min:1")], ["max_products", R.l("nullable", "integer", "min:1")], ["sector_id", R.l("nullable", "integer", "exists:sectors,id")]), R.l(), R.m(["sector_id", F.__("القطاع")])]));
$sector = (R.at($data, "sector_id") ?? R.prop((await Sectors.only()), "id"));
if (!R.t($sector)) {
return R.call(R.call(F.back(), "withInput", []), "withErrors", [R.m(["sector_id", F.__("اختر قطاع الباقة.")])]);
}
(await Plan.query().create(R.m(["sector_id", $sector], ["name", R.at($data, "name")], ["name_en", (F.filled((R.at($data, "name_en") ?? null)) ? F.trim(R.at($data, "name_en")) : null)], ["max_branches", (R.at($data, "max_branches") ?? null)], ["max_employees", (R.at($data, "max_employees") ?? null)], ["max_products", (R.at($data, "max_products") ?? null)], ["monthly_price", R.at($data, "monthly_price")], ["semiannual_price", (R.at($data, "semiannual_price") ?? null)], ["yearly_price", R.at($data, "yearly_price")], ["for_new_subscriptions", (R.at($data, "for_new_subscriptions") ?? true)], ["for_combined", (R.at($data, "for_combined") ?? false)], ["color", (R.at($data, "color") ?? "primary")], ["is_popular", R.call($request, "boolean", ["is_popular"])], ["features", F.array_values(F.array_filter(F.array_map("trim", F.explode("\n", R.s((R.at($data, "features") ?? ""))))))], ["capabilities", (F.array_key_exists("capabilities", $data) ? F.array_values(R.at($data, "capabilities")) : null)])));
(await Activity.log("created", ("أضاف باقة جديدة: " + R.s(R.at($data, "name")))));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("تمت إضافة الباقة بنجاح")], ["type", "success"])]);
  }

  async update($request: any, $id: any): Promise<any> {
let $plan: any, $data: any, $capabilities: any, $limits: any, $hit: any, $offer: any, $new: any, $change: any; 
$plan = (await Plan.query().findOrFail($id));
$data = (await R.call($request, "validate", [R.m(["name", R.l("required", "string", "max:100")], ["name_en", R.l("nullable", "string", "max:100")], ["monthly_price", R.l("required", "numeric", "min:0")], ["semiannual_price", R.l("nullable", "numeric", "min:0", "decimal:0,3")], ["yearly_price", R.l("required", "numeric", "min:0")], ["for_new_subscriptions", R.l("sometimes", "boolean")], ["for_combined", R.l("sometimes", "boolean")], ["color", R.l("nullable", "string", "max:30")], ["features", R.l("nullable", "string")], ["is_popular", R.l("nullable", "boolean")], ["capabilities", R.l("sometimes", "array")], ["capabilities.*", R.l("string", Rule.in(PlanFeatures.keys()))], ["apply_price_to_existing", R.l("sometimes", "boolean")], ["confirm_existing", R.l("sometimes", "boolean")], ["max_branches", R.l("nullable", "integer", "min:1")], ["max_employees", R.l("nullable", "integer", "min:1")], ["max_products", R.l("nullable", "integer", "min:1")])]));
$capabilities = (F.array_key_exists("capabilities", $data) ? R.m(["capabilities", F.array_values(R.at($data, "capabilities"))]) : R.l());
$limits = R.call(R.call(R.call(F.collect(R.l("max_branches", "max_employees", "max_products")), "filter", [(($k: any): any => F.array_key_exists($k, $data))]), "mapWithKeys", [(($k: any): any => R.m([$k, R.at($data, $k)]))]), "all", []);
if ((!R.t(R.call($request, "boolean", ["confirm_existing"])) && (R.cmp(($hit = (await PlanController.narrows($plan, R.add($capabilities, $limits)))), 0) > 0))) {
R.raise(ValidationException.withMessages(R.m(["confirm_existing", F.__("هذا التعديل يُنقص ما تفتحه الباقة لـ:n شركةٍ عليها الآن بلا اتفاقٍ يحميها. أكّد أنّك تريده لها أيضًا، أو أنشئ باقةً أخرى للجديد وأوقف عرض هذه.", R.m(["n", $hit]))])));
}
$offer = R.call(R.call(R.call(F.collect(R.l("semiannual_price", "for_new_subscriptions", "for_combined")), "filter", [(($k: any): any => F.array_key_exists($k, $data))]), "mapWithKeys", [(($k: any): any => R.m([$k, R.at($data, $k)]))]), "all", []);
$new = (R.at((await R.call($request, "validate", [R.m(["new_price", R.l("sometimes", "nullable", "array")], ["new_price.monthly", R.l("required_with:new_price", "numeric", "min:0.001", "decimal:0,3")], ["new_price.semiannual", R.l("nullable", "numeric", "min:0.001", "decimal:0,3")], ["new_price.yearly", R.l("required_with:new_price", "numeric", "min:0.001", "decimal:0,3")])])), "new_price") ?? null);
$change = (async () => (await R.call($plan, "update", [R.add(R.add(R.add($capabilities, $limits), $offer), R.m(["name", R.at($data, "name")], ["name_en", (F.filled((R.at($data, "name_en") ?? null)) ? F.trim(R.at($data, "name_en")) : null)], ["monthly_price", R.at($data, "monthly_price")], ["yearly_price", R.at($data, "yearly_price")], ["color", (R.at($data, "color") ?? R.prop($plan, "color"))], ["is_popular", R.call($request, "boolean", ["is_popular"])], ["features", F.array_values(F.array_filter(F.array_map("trim", F.explode("\n", R.s((R.at($data, "features") ?? ""))))))]))])));
(await DB.transaction((async () => { (await PricingPolicy.repricing($plan, R.call($request, "boolean", ["apply_price_to_existing"]), $change));
if (R.t($new)) {
(await PricingPolicy.setPlanPrice((await R.call($plan, "fresh", [])), PricingPolicy.ADDONS, R.num(R.at($new, "monthly")), R.num(R.at($new, "yearly")), ((R.at($new, "semiannual") != null) ? R.num(R.at($new, "semiannual")) : null), R.call($request, "boolean", ["apply_price_to_existing"])));
} })));
(await Activity.log("updated", (("عدّل الباقة: " + R.s(R.prop($plan, "name"))) + R.s((R.t(R.call($request, "boolean", ["apply_price_to_existing"])) ? " — وسعرُها على المشتركين الحاليّين عند تجديدهم" : ""))), R.m(["subject_id", R.prop($plan, "id")])));
return R.call(F.back(), "with", ["toast", R.m(["msg", F.__("تم حفظ تعديلات الباقة بنجاح")], ["type", "success"])]);
  }
}
R.register(PlanController)
