// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { SubscriptionAgreement } from './SubscriptionAgreement.js'
import { Agreement } from './Agreement.js'
import { Entitlements } from './Entitlements.js'
import { Activity } from './Activity.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Modules } from './Modules.js'
import { FeatureDependencies } from './FeatureDependencies.js'
import { PlanFeatures } from './PlanFeatures.js'
import { PlanLimits } from './PlanLimits.js'
import { Billing } from './Billing.js'
import { Catalog } from './Catalog.js'
import { SubscriptionAgreementVersion } from './SubscriptionAgreementVersion.js'
import { BusinessAddon } from './BusinessAddon.js'
import { R, F, ValidationException, DomainException, DB } from '../../runtime/index.js'

export class AgreementEditor {
  static fqcn = "App\\Support\\Agreements\\AgreementEditor"
  static get LIMIT_LABELS(): any { return R.once(this, 'LIMIT_LABELS', () => R.m(["branches", "الفروع"], ["employees", "المستخدمون"], ["products", "المنتجات"])) }

  static async apply($business: any, $input: any, $reason: any, $by: any, $expectedVersion: any = null): Promise<any> {
$reason = R.s($reason); if ($expectedVersion != null) $expectedVersion = R.int($expectedVersion); 
if ((F.mb_strlen(F.trim($reason)) < 5)) {
R.raise(ValidationException.withMessages(R.m(["reason", F.__("اكتب سبب التعديل.")])));
}
return (await DB.transaction((($business$0: any): any => (async () => { let $row: any, $plan: any, $terms: any, _t1c1: any; let $business: any = R.cp($business$0); $business = (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "firstOrFail", []));
$row = (await R.call(R.call(SubscriptionAgreement.query().where("business_id", R.prop($business, "id")), "lockForUpdate", []), "first", []));
Agreement.flush();
if ((($expectedVersion != null) && !R.same(R.int((R.prop($row, "version") ?? 0)), $expectedVersion))) {
R.raise(new DomainException(F.__("عُدِّل هذا الاتفاق للتوّ — أعد فتحه وعاين التعديل من جديد.")));
}
$plan = (await AgreementEditor.compute($business, $row, $input));
if (R.same(R.at($plan, "changes"), R.l())) {
R.raise(new DomainException(F.__("لا تعديلَ يُحفظ.")));
}
$terms = R.cp(R.arr((R.prop($row, "terms") ?? R.l())));
$terms = R.put($terms, ["sources"], R.cp(R.at($plan, "sources")));
$terms = R.put($terms, ["limit_sources"], R.cp(R.at($plan, "limit_sources")));
$terms = R.put($terms, ["frozen"], R.cp((($row == null) ? false : AgreementEditor.frozen($row))));
if (($row == null)) {
$row = (await SubscriptionAgreement.query().create(R.m(["business_id", R.prop($business, "id")], ["reference_plan_id", R.prop($business, "plan_id")], ["features", R.at($plan, "features")], ["limits", R.at($plan, "limits")], ["strict_integrations", false], ["renewal_price", R.at($plan, "renewal_price")], ["cycle", (R.t(R.at($plan, "renewal_touched")) ? "monthly" : null)], ["reason", F.mb_substr(F.trim($reason), 0, 255)], ["created_by", R.prop($by, "id")], ["updated_by", R.prop($by, "id")], ["version", 1], ["terms", R.cp($terms)])));
} else {
(await R.call($row, "update", [R.m(["reference_plan_id", R.prop($business, "plan_id")], ["features", R.at($plan, "features")], ["limits", R.at($plan, "limits")], ["renewal_price", R.at($plan, "renewal_price")], ["cycle", (R.t(_t1c1 = R.prop($row, "cycle")) ? _t1c1 : (R.t(R.at($plan, "renewal_touched")) ? "monthly" : null))], ["version", (R.int(R.prop($row, "version")) + 1)], ["updated_by", R.prop($by, "id")], ["terms", R.cp($terms)])]));
}
(await AgreementEditor.record($row, "edit", $reason, R.at($plan, "changes"), $by));
Agreement.flush();
Entitlements.flush();
(await Activity.log("updated", ((((((("عدّل اتفاق اشتراك «" + R.s(R.prop($business, "name"))) + "» (نسخة ") + R.s(R.prop($row, "version"))) + "): ") + F.implode("، ", F.array_map((($c: any): any => R.at($c, "label")), R.at($plan, "changes")))) + " — ") + F.mb_substr(F.trim($reason), 0, 150)), R.m(["business_id", null], ["subject_id", R.prop($business, "id")], ["subject_type", "business"])));
return (await R.call($row, "fresh", [])); }))(R.cp($business))));
  }

  static async catalogPrice($business: any, $cycle: any): Promise<any> {
$cycle = R.s($cycle); 
try {
return (await PricingPolicy.planPrice($business, $cycle));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
return null;
} else throw err
}
  }

  static async compute($business: any, $row: any, $input: any): Promise<any> {
let $policy: any, $frozen: any, $features: any, $sources: any, $limits: any, $limitSources: any, $changes: any, $warnings: any, $key: any, $_: any, $cap: any, $errors: any, $want: any, $was: any, $now: any, _t1: any, $before: any, $wasSetting: any, _t2: any, $after: any, _t3: any, $paid: any, $mode: any, $value: any, $wasCustom: any, $wasMode: any, $wasValue: any, $capBefore: any, $extra: any, $planCap: any, $capAfter: any, _t4: any, _t5: any, $used: any, $renewal: any, $touched: any, $raw: any, _t6: any, $cycle: any, $pending: any, $e: any, $field: any, $messages: any, $edited: any, $open: any, $message: any; void $_; 
$policy = PricingPolicy.of($business);
$frozen = (($row == null) ? false : AgreementEditor.frozen($row));
$features = R.cp(R.arr((R.prop($row, "features") ?? R.l())));
$sources = R.arr((R.at(R.prop($row, "terms"), "sources") ?? R.l()));
$limits = R.cp(R.arr((R.prop($row, "limits") ?? R.l())));
$limitSources = R.cp(R.arr((R.at(R.prop($row, "terms"), "limit_sources") ?? R.l())));
$changes = R.l();
$warnings = R.l();
if (((($row != null) && R.t($frozen)) && !R.same(R.int(R.prop($row, "reference_plan_id")), R.int(R.prop($business, "plan_id"))))) {
L1: for (const [k1, v1] of R.each($features)) {
$key = k1;
$_ = v1;
if (R.same((R.at($sources, $key) ?? Agreement.CUSTOM), Agreement.PLAN)) {
$features = R.put($features, [$key], R.cp((await Agreement.planGives((await R.prop($business, "plan")), $key, $policy))));
}
}
L2: for (const [, v2] of R.each(Agreement.LIMIT_KEYS)) {
$key = v2;
if (R.same((R.at($limitSources, $key) ?? Agreement.CUSTOM), Agreement.PLAN)) {
$cap = (await AgreementEditor.planCap((await R.prop($business, "plan")), $key));
$limits = R.put($limits, [$key], R.cp((R.t($cap) ? R.m(["mode", Agreement.CUSTOM], ["value", $cap]) : R.m(["mode", Agreement.UNLIMITED]))));
}
}
}
$errors = R.l();
L3: for (const [k3, v3] of R.each(R.arr((R.at($input, "features") ?? R.l())))) {
$key = k3;
$want = v3;
if ((R.t(Modules.is(R.s($key))) && F.in_array($want, R.l("on", "off", "plan"), true))) {
$was = ((R.at($features, $key) ?? true) !== false);
$now = ($want !== "off");
if (!R.same($was, $now)) {
if (R.t($now)) {
R.unset($features, [$key]); R.unset($sources, [$key]);
} else {
(_t1 = R.l(false, Agreement.CUSTOM), $features = R.put($features, [$key], R.at(_t1, 0)), $sources = R.put($sources, [$key], R.at(_t1, 1)), _t1);
}
$changes = R.put($changes, [R.NEXT], R.m(["kind", "feature"], ["key", $key], ["label", FeatureDependencies.label($key)], ["from", (R.t($was) ? "plan" : "off")], ["to", (R.t($now) ? "plan" : "off")], ["open_before", $was], ["open_after", $now]));
}
continue L3;
}
if ((!F.in_array($key, Agreement.customizable(), true) || !F.in_array($want, R.l("on", "off", "plan"), true))) {
$errors = R.put($errors, [("" + "features." + R.s($key))], R.cp(F.__("«:k» ليست ميزةً قابلةً للتخصيص.", R.m(["k", $key]))));
continue L3;
}
$before = (await PlanFeatures.allows($business, $key));
$wasSetting = ((!F.array_key_exists($key, R.cp($features)) || R.same((R.at($sources, $key) ?? Agreement.CUSTOM), Agreement.PLAN)) ? "plan" : (R.t(R.at($features, $key)) ? "on" : "off"));
if (R.same($want, $wasSetting)) {
continue L3;
}
if (($want === "plan")) {
if (R.t($frozen)) {
(_t2 = R.l((await Agreement.planGives((await R.prop($business, "plan")), $key, $policy)), Agreement.PLAN), $features = R.put($features, [$key], R.at(_t2, 0)), $sources = R.put($sources, [$key], R.at(_t2, 1)), _t2);
} else {
R.unset($features, [$key]); R.unset($sources, [$key]);
}
$after = (await AgreementEditor.planAlone($business, $key, $policy));
} else {
(_t3 = R.l(($want === "on"), Agreement.CUSTOM), $features = R.put($features, [$key], R.at(_t3, 0)), $sources = R.put($sources, [$key], R.at(_t3, 1)), _t3);
$after = ($want === "on");
}
$paid = (await Entitlements.active($business, $key));
if ((!R.t($after) && R.t($paid))) {
$warnings = R.put($warnings, [R.NEXT], R.cp(F.__("«:f» ستبقى مفتوحة: للشركة استحقاقُ إضافةٍ ساري يفتحها — الحقُّ المدفوع أو الممنوح لا يُسحب من هنا.", R.m(["f", AgreementEditor.label($key)]))));
$after = true;
}
$changes = R.put($changes, [R.NEXT], R.m(["kind", "feature"], ["key", $key], ["label", AgreementEditor.label($key)], ["from", $wasSetting], ["to", $want], ["open_before", $before], ["open_after", $after]));
}
L4: for (const [k4, v4] of R.each(R.arr((R.at($input, "limits") ?? R.l())))) {
$key = k4;
$want = v4;
if ((!F.in_array($key, Agreement.LIMIT_KEYS, true) || !F.is_array($want))) {
$errors = R.put($errors, [("" + "limits." + R.s($key))], R.cp(F.__("حدٌّ غيرُ معروف.")));
continue L4;
}
$mode = (R.at($want, "mode") ?? null);
$value = (((R.at($want, "value") != null) && (R.at($want, "value") !== "")) ? R.int(R.at($want, "value")) : null);
if (!F.in_array($mode, R.l(Agreement.PLAN, Agreement.CUSTOM, Agreement.UNLIMITED), true)) {
$errors = R.put($errors, [("" + "limits." + R.s($key))], R.cp(F.__("اختر: حسب الباقة أو مخصّص أو غير محدود.")));
continue L4;
}
if ((R.same($mode, Agreement.CUSTOM) && ((($value == null) || (R.cmp($value, 0) < 0)) || (R.cmp($value, 1000000) > 0)))) {
$errors = R.put($errors, [("" + "limits." + R.s($key))], R.cp(F.__("اكتب عددًا صحيحًا من صفرٍ فأكثر.")));
continue L4;
}
$wasCustom = ((R.at($limits, $key) != null) && R.same((R.at($limitSources, $key) ?? Agreement.CUSTOM), Agreement.CUSTOM));
$wasMode = (!R.t($wasCustom) ? Agreement.PLAN : R.at(R.at($limits, $key), "mode"));
$wasValue = ((R.t($wasCustom) && R.same($wasMode, Agreement.CUSTOM)) ? R.int(R.at(R.at($limits, $key), "value")) : null);
if ((R.same($mode, $wasMode) && (!R.same($mode, Agreement.CUSTOM) || R.same($value, $wasValue)))) {
continue L4;
}
$capBefore = (await PlanLimits.cap($business, $key));
$extra = (($key === "branches") ? (await Entitlements.extraBranches($business)) : 0);
if (R.same($mode, Agreement.PLAN)) {
$planCap = (await AgreementEditor.planCap((await R.prop($business, "plan")), $key));
if (R.t($frozen)) {
$limits = R.put($limits, [$key], R.cp((R.t($planCap) ? R.m(["mode", Agreement.CUSTOM], ["value", $planCap]) : R.m(["mode", Agreement.UNLIMITED]))));
$limitSources = R.put($limitSources, [$key], R.cp(Agreement.PLAN));
} else {
R.unset($limits, [$key]); R.unset($limitSources, [$key]);
}
$capAfter = (R.t($planCap) ? R.add($planCap, $extra) : null);
} else if (R.same($mode, Agreement.UNLIMITED)) {
(_t4 = R.l(R.m(["mode", Agreement.UNLIMITED]), Agreement.CUSTOM, null), $limits = R.put($limits, [$key], R.at(_t4, 0)), $limitSources = R.put($limitSources, [$key], R.at(_t4, 1)), $capAfter = R.at(_t4, 2), _t4);
} else {
(_t5 = R.l(R.m(["mode", Agreement.CUSTOM], ["value", $value]), Agreement.CUSTOM, R.add($value, $extra)), $limits = R.put($limits, [$key], R.at(_t5, 0)), $limitSources = R.put($limitSources, [$key], R.at(_t5, 1)), $capAfter = R.at(_t5, 2), _t5);
}
$used = (await PlanLimits.used(R.prop($business, "id"), $key));
if ((($capAfter != null) && (R.cmp($used, $capAfter) > 0))) {
$warnings = R.put($warnings, [R.NEXT], R.cp(F.__("«:l»: المستعمَلُ الآن :u يزيد عن الحدّ الجديد :c — لا يُحذف شيءٌ قائم، وتُمنع الإضافةُ الجديدة حتى ينزل العدد.", R.m(["l", F.__(R.at(AgreementEditor.LIMIT_LABELS, $key))], ["u", $used], ["c", $capAfter]))));
}
$changes = R.put($changes, [R.NEXT], R.m(["kind", "limit"], ["key", $key], ["label", F.__(R.at(AgreementEditor.LIMIT_LABELS, $key))], ["from", $capBefore], ["to", $capAfter], ["used", $used]));
}
$renewal = ((R.prop($row, "renewal_price") != null) ? R.num(R.prop($row, "renewal_price")) : null);
$touched = false;
if (F.array_key_exists("renewal_price", $input)) {
$raw = R.at($input, "renewal_price");
$want = ((($raw == null) || ($raw === "")) ? null : F.round(R.num($raw), 3));
if ((($want != null) && (((R.cmp($want, 0) < 0) || (R.cmp($want, 1000000) > 0)) || !F.is_numeric($raw)))) {
$errors = R.put($errors, ["renewal_price"], R.cp(F.__("السعر لا يكون سالبًا.")));
} else if (!R.same($want, $renewal)) {
$cycle = (R.t(_t6 = R.prop($row, "cycle")) ? _t6 : "monthly");
$changes = R.put($changes, [R.NEXT], R.m(["kind", "renewal"], ["key", "renewal_price"], ["label", F.__("سعر تجديد الباقة")], ["from", ($renewal ?? (await AgreementEditor.catalogPrice($business, $cycle)))], ["to", ($want ?? (await AgreementEditor.catalogPrice($business, $cycle)))], ["cycle", $cycle]));
$renewal = $want;
$touched = true;
if (R.t(($pending = (await Billing.pendingRenewal($business))))) {
$warnings = R.put($warnings, [R.NEXT], R.cp(F.__("فاتورةُ التجديد :n صدرت بمبلغها ولا تتغيّر — السعرُ الجديد يسري على التجديد الذي بعدها.", R.m(["n", (R.prop((await R.prop($pending, "invoice")), "number") ?? "—")]))));
}
}
}
if (R.same($errors, R.l())) {
try {
Agreement.validate(F.array_filter(R.cp($features), "is_bool"), F.array_filter(R.cp($limits), (($r: any): any => !R.same((R.at($r, "mode") ?? null), Agreement.PLAN))), "agreement");
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Validation\\ValidationException")) {
$e = err;
L5: for (const [k5, v5] of R.each(R.call($e, "errors", []))) {
$field = k5;
$messages = v5;
$errors = R.put($errors, [F.preg_replace("/^agreement\\./", "", $field)], R.cp(R.at($messages, 0)));
}
} else throw err
}
}
if ((R.same($errors, R.l()) && !R.same(($edited = F.array_values(F.array_map((($c: any): any => R.at($c, "key")), F.array_filter(R.cp($changes), (($c: any): any => (R.at($c, "kind") === "feature")))))), R.l()))) {
$open = (($features: any): any => (async ($key: any) => { $key = R.s($key); return (R.t(Modules.is($key)) ? ((R.at($features, $key) ?? true) !== false) : (R.t((R.t(F.is_bool((R.at($features, $key) ?? null))) ? R.at($features, $key) : (await AgreementEditor.planAlone($business, $key, $policy)))) || R.t((await Entitlements.active($business, $key))))) }))(R.cp($features));
L6: for (const [k6, v6] of R.each((await FeatureDependencies.broken($open, $edited)))) {
$key = k6;
$message = v6;
if (F.in_array($key, $edited, true)) {
$errors = R.put($errors, [("" + "features." + R.s($key))], R.cp($message));
}
}
}
if (!R.same($errors, R.l())) {
R.raise(ValidationException.withMessages(R.cp($errors)));
}
return R.m(["features", R.cp($features)], ["sources", $sources], ["limits", R.cp($limits)], ["limit_sources", R.cp($limitSources)], ["renewal_price", $renewal], ["renewal_touched", $touched], ["changes", R.cp($changes)], ["warnings", R.cp($warnings)]);
  }

  static frozen($row: any): any {

return (($row != null) && R.t((R.at(R.prop($row, "terms"), "frozen") ?? (R.prop($row, "signup_request_id") != null))));
  }

  static label($key: any): any {
$key = R.s($key); 
return F.__((R.at(R.at(PlanFeatures.CAPABILITIES, $key), "label") ?? (R.at(Catalog.CAPABILITIES, $key) ?? $key)));
  }

  static async planAlone($business: any, $key: any, $policy: any): Promise<any> {
$key = R.s($key); $policy = R.s($policy); 
if (R.t(AgreementEditor.frozen((await Agreement.of($business))))) {
return (await Agreement.planGives((await R.prop($business, "plan")), $key, $policy));
}
if ((R.same($policy, PricingPolicy.ADDONS) && F.in_array($key, Catalog.FEATURE_KEYS, true))) {
return (await Entitlements.included((await R.prop($business, "plan")), $key));
}
return (R.same($key, Catalog.POS) ? true : PlanFeatures.allowedBy((await R.prop($business, "plan")), $key));
  }

  static async planCap($plan: any, $key: any): Promise<any> {
let $cap: any; $key = R.s($key); 
$cap = (await R.propd($plan, R.at(R.m(["branches", "max_branches"], ["employees", "max_employees"], ["products", "max_products"]), $key)));
return (R.t($cap) ? R.int($cap) : null);
  }

  static async preview($business: any, $input: any): Promise<any> {
let $row: any, $plan: any; 
$row = (await Agreement.of($business));
$plan = (await AgreementEditor.compute($business, $row, $input));
return R.m(["changes", R.at($plan, "changes")], ["warnings", R.at($plan, "warnings")], ["version", R.int((R.prop($row, "version") ?? 0))]);
  }

  static async record($row: any, $source: any, $reason: any, $changes: any, $by: any): Promise<any> {
let _t1: any; $source = R.s($source); if ($reason != null) $reason = R.s($reason); 
return (await SubscriptionAgreementVersion.query().create(R.m(["business_id", R.prop($row, "business_id")], ["agreement_id", R.prop($row, "id")], ["version", R.int((R.t(_t1 = R.prop($row, "version")) ? _t1 : 1))], ["state", R.m(["reference_plan_id", R.prop($row, "reference_plan_id")], ["features", (R.prop($row, "features") ?? R.l())], ["limits", (R.prop($row, "limits") ?? R.l())], ["sources", (R.at(R.prop($row, "terms"), "sources") ?? R.l())], ["limit_sources", (R.at(R.prop($row, "terms"), "limit_sources") ?? R.l())], ["renewal_price", ((R.prop($row, "renewal_price") != null) ? R.num(R.prop($row, "renewal_price")) : null)], ["cycle", R.prop($row, "cycle")], ["agreed_total", ((R.prop($row, "agreed_total") != null) ? R.num(R.prop($row, "agreed_total")) : null)], ["strict_integrations", R.t(R.prop($row, "strict_integrations"))])], ["changes", $changes], ["source", $source], ["reason", (($reason != null) ? F.mb_substr(F.trim($reason), 0, 255) : null)], ["changed_by", R.prop($by, "id")], ["changed_by_name", R.prop($by, "name")], ["created_at", F.now()])));
  }

  static async safePrice($business: any, $cycle: any): Promise<any> {
$cycle = R.s($cycle); 
try {
return (await Billing.price($business, $cycle));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
return null;
} else throw err
}
  }

  static async state($business: any): Promise<any> {
let $row: any, $policy: any, $addons: any, $features: any, $key: any, $agreed: any, $held: any, $sources: any, $a: any, $modules: any, $limits: any, $custom: any, _t1: any, $cycle: any, $pending: any; 
$row = (await Agreement.of($business));
$policy = PricingPolicy.of($business);
$addons = (await Entitlements.rows($business));
$features = R.l();
L7: for (const [, v7] of R.each(Agreement.customizable())) {
$key = v7;
$agreed = (await Agreement.feature($business, $key));
$held = (await R.call($addons, "filter", [(($key: any): any => (async ($a: any) => R.same(R.prop((await R.prop($a, "addon")), "capability"), $key)))($key)]));
$sources = R.l();
if (($agreed === true)) {
$sources = R.put($sources, [R.NEXT], R.cp(Agreement.sourceOf($row, "sources", $key)));
} else if (((($agreed == null) && R.t((await PlanFeatures.allows($business, $key)))) && R.t(R.call($held, "isEmpty", [])))) {
$sources = R.put($sources, [R.NEXT], R.cp(Agreement.PLAN));
} else if (((($agreed == null) && R.t(R.call($held, "isNotEmpty", []))) && R.t((await AgreementEditor.planAlone($business, $key, $policy))))) {
$sources = R.put($sources, [R.NEXT], R.cp(Agreement.PLAN));
}
L8: for (const [, v8] of R.each($held)) {
$a = v8;
$sources = R.put($sources, [R.NEXT], R.cp((R.same(R.prop($a, "source"), BusinessAddon.GRANT) ? "grant" : "purchased")));
}
$features = R.put($features, [R.NEXT], R.cp(R.add(R.m(["key", $key], ["label", AgreementEditor.label($key)], ["hint", ((R.at(R.at(PlanFeatures.CAPABILITIES, $key), "hint") != null) ? F.__(R.at(R.at(PlanFeatures.CAPABILITIES, $key), "hint")) : null)], ["open", (await PlanFeatures.allows($business, $key))], ["sources", F.array_values(F.array_unique(R.cp($sources)))], ["setting", ((($agreed == null) || R.same(Agreement.sourceOf($row, "sources", $key), Agreement.PLAN)) ? "plan" : (R.t($agreed) ? "on" : "off"))], ["plan_gives", (await AgreementEditor.planAlone($business, $key, $policy))], ["paid_until", (R.t(R.call($held, "isNotEmpty", [])) ? R.call((await R.call($held, "max", ["ends_at"])), "format", ["Y-m-d"], true) : null)]), FeatureDependencies.describe($key))));
}
$modules = (await F.array_map((async ($key: any) => { $key = R.s($key); return R.add(R.m(["key", $key], ["label", F.__(R.at(R.at(Modules.MODULES, $key), "label"))], ["hint", F.__(R.at(R.at(Modules.MODULES, $key), "hint"))], ["open", (await Modules.open($business, $key))], ["setting", (R.t((await Modules.open($business, $key))) ? "plan" : "off")]), FeatureDependencies.describe($key)) }), Modules.keys()));
$limits = R.l();
L9: for (const [, v9] of R.each(Agreement.LIMIT_KEYS)) {
$key = v9;
$agreed = (await Agreement.limit($business, $key));
$custom = (($agreed != null) && R.same(Agreement.sourceOf($row, "limit_sources", $key), Agreement.CUSTOM));
$limits = R.put($limits, [R.NEXT], R.m(["key", $key], ["label", F.__(R.at(AgreementEditor.LIMIT_LABELS, $key))], ["cap", (await PlanLimits.cap($business, $key))], ["used", (await PlanLimits.used(R.prop($business, "id"), $key))], ["mode", (!R.t($custom) ? Agreement.PLAN : (R.t(R.at($agreed, "unlimited")) ? Agreement.UNLIMITED : Agreement.CUSTOM))], ["value", ((R.t($custom) && !R.t(R.at($agreed, "unlimited"))) ? R.at($agreed, "cap") : null)], ["plan_cap", (await AgreementEditor.planCap((await R.prop($business, "plan")), $key))], ["extra", (($key === "branches") ? (await Entitlements.extraBranches($business)) : 0)], ["source", (R.t($custom) ? Agreement.CUSTOM : Agreement.PLAN)]));
}
$cycle = (R.t(_t1 = R.prop($row, "cycle")) ? _t1 : "monthly");
$pending = (await Billing.pendingRenewal($business));
return R.m(["exists", ($row != null)], ["version", R.int((R.prop($row, "version") ?? 0))], ["frozen", AgreementEditor.frozen($row)], ["strict_integrations", R.t(R.prop($row, "strict_integrations"))], ["reference_plan", (R.t((await R.prop($business, "plan"))) ? R.m(["id", R.prop((await R.prop($business, "plan")), "id")], ["name", R.prop((await R.prop($business, "plan")), "name")]) : null)], ["features", R.cp($features)], ["modules", $modules], ["core", F.array_map((($l: any): any => { $l = R.s($l); return F.__($l) }), Modules.CORE)], ["limits", R.cp($limits)], ["renewal", R.m(["cycle", $cycle], ["agreed", ((R.prop($row, "renewal_price") != null) ? R.num(R.prop($row, "renewal_price")) : null)], ["catalog", (await AgreementEditor.catalogPrice($business, $cycle))], ["next", (await AgreementEditor.safePrice($business, $cycle))], ["addons", R.call(R.call((await R.call((await R.call($addons, "filter", [(async ($a: any) => (R.t((await R.prop($a, "renews"))) && (R.num(R.prop($a, "unit_price")) > 0)))])), "map", [(async ($a: any) => R.m(["name", R.prop((await R.prop($a, "addon")), "name")], ["amount", F.round((R.num(R.prop($a, "unit_price")) * R.int(R.prop($a, "quantity"))), 3)], ["ends_at", R.call(R.prop($a, "ends_at"), "format", ["Y-m-d"], true)]))])), "values", []), "all", [])], ["pending_invoice", R.prop((await R.prop($pending, "invoice")), "number")])], ["agreed", (R.t($row) ? R.m(["total", ((R.prop($row, "agreed_total") != null) ? R.num(R.prop($row, "agreed_total")) : null)], ["plan_price", ((R.prop($row, "plan_price") != null) ? R.num(R.prop($row, "plan_price")) : null)], ["document", (R.at(R.prop($row, "terms"), "document") ?? null)], ["reason", R.prop($row, "reason")], ["mode", (R.at(R.prop($row, "terms"), "mode") ?? null)], ["quote", (R.at(R.prop($row, "terms"), "quote") ?? null)]) : null)], ["history", (R.t($row) ? R.call(R.call((await R.call(R.call(R.call(SubscriptionAgreementVersion.query().where("agreement_id", R.prop($row, "id")), "orderByDesc", ["version"]), "limit", [50]), "get", [])), "map", [(($v: any): any => R.m(["version", R.prop($v, "version")], ["source", R.prop($v, "source")], ["reason", R.prop($v, "reason")], ["by", R.prop($v, "changed_by_name")], ["at", R.call(R.prop($v, "created_at"), "format", ["Y-m-d H:i"], true)], ["changes", (R.prop($v, "changes") ?? R.l())]))]), "all", []) : R.l())]);
  }
}
R.register(AgreementEditor)
