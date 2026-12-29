// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlanFeatures } from './PlanFeatures.js'
import { Catalog } from './Catalog.js'
import { PricingPolicy } from './PricingPolicy.js'
import { SubscriptionAgreement } from './SubscriptionAgreement.js'
import { Entitlements } from './Entitlements.js'
import { Modules } from './Modules.js'
import { R, F, PhpWeakMap, ValidationException } from '../../runtime/index.js'

export class Agreement {
  static fqcn = "App\\Support\\Agreements\\Agreement"
  static get LIMIT_KEYS(): any { return R.once(this, 'LIMIT_KEYS', () => R.l("branches", "employees", "products")) }
  static get PLAN(): any { return R.once(this, 'PLAN', () => "plan") }
  static get CUSTOM(): any { return R.once(this, 'CUSTOM', () => "custom") }
  static get UNLIMITED(): any { return R.once(this, 'UNLIMITED', () => "unlimited") }
  static get _epoch(): any { return R.sget(this, 'epoch', () => 0) }
  static set _epoch(v: any) { R.sset(this, 'epoch', v) }
  static get _memo(): any { return R.sget(this, 'memo', () => null) }
  static set _memo(v: any) { R.sset(this, 'memo', v) }

  static async closed($business: any, $module: any): Promise<any> {
$module = R.s($module); 
return ((R.at(R.prop((await Agreement.of($business)), "features"), $module) ?? true) === false);
  }

  static customizable(): any {

return F.array_values(F.array_unique(R.m(R.spread(PlanFeatures.keys()), [R.NEXT, Catalog.POS])));
  }

  static async feature($business: any, $key: any): Promise<any> {
let $row: any, $features: any; $key = R.s($key); 
$row = (await Agreement.of($business));
$features = R.prop($row, "features");
if (((!F.is_array($features) || !F.array_key_exists($key, $features)) || !R.t(F.is_bool(R.at($features, $key))))) {
return null;
}
if ((R.same(Agreement.sourceOf($row, "sources", $key), Agreement.PLAN) && !R.same(R.int(R.prop($row, "reference_plan_id")), R.int(R.prop($business, "plan_id"))))) {
return (await Agreement.planGives((await R.prop($business, "plan")), $key, PricingPolicy.of($business)));
}
return R.at($features, $key);
  }

  static flush(): any {

Agreement._epoch = R.num(Agreement._epoch) + 1;
  }

  static async limit($business: any, $key: any): Promise<any> {
let $agreement: any, $row: any, _t1: any; $key = R.s($key); 
$agreement = (await Agreement.of($business));
$row = (R.at(R.prop($agreement, "limits"), $key) ?? null);
if (((($agreement != null) && R.same(Agreement.sourceOf($agreement, "limit_sources", $key), Agreement.PLAN)) && !R.same(R.int(R.prop($agreement, "reference_plan_id")), R.int(R.prop($business, "plan_id"))))) {
return null;
}
return (_t1 = (R.at($row, "mode") ?? Agreement.PLAN), (R.same(_t1, Agreement.UNLIMITED)) ? R.m(["unlimited", true], ["cap", null]) : (R.same(_t1, Agreement.CUSTOM)) ? ((((R.at($row, "value") != null) && R.t(F.is_int(R.at($row, "value")))) && (R.cmp(R.at($row, "value"), 0) >= 0)) ? R.m(["unlimited", false], ["cap", R.at($row, "value")]) : null) : null);
  }

  static async of($business: any): Promise<any> {
let _t1: any, $hit: any, _t2: any; 
if ((($business == null) || !R.t(R.prop($business, "exists")))) {
return null;
}
(Agreement._memo ?? (_t1 = new PhpWeakMap(), Agreement._memo = _t1, _t1));
$hit = (R.at(Agreement._memo, $business) ?? null);
if ((($hit == null) || !R.same(R.at($hit, "epoch"), Agreement._epoch))) {
$hit = R.cp((_t2 = R.m(["epoch", Agreement._epoch], ["row", (await R.call(SubscriptionAgreement.query().where("business_id", R.prop($business, "id")), "first", []))]), Agreement._memo = R.put(Agreement._memo, [$business], _t2), _t2));
}
return R.at($hit, "row");
  }

  static async planGives($plan: any, $key: any, $policy: any): Promise<any> {
$key = R.s($key); $policy = R.s($policy); 
if (R.same($key, Catalog.POS)) {
if ((($plan == null) || R.t(R.call($plan, "isBasic", [])))) {
return false;
}
return (R.same($policy, PricingPolicy.ADDONS) ? (await Entitlements.included($plan, Catalog.POS)) : true);
}
if ((R.same($policy, PricingPolicy.ADDONS) && F.in_array($key, Catalog.FEATURE_KEYS, true))) {
return (await Entitlements.included($plan, $key));
}
return PlanFeatures.allowedBy($plan, $key);
  }

  static async resolve($plan: any, $policy: any, $customFeatures: any = R.l(), $customLimits: any = R.l()): Promise<any> {
let $limitSources: any, $limits: any, $sources: any, $features: any, $key: any, _t1: any, _t2: any, _t3: any, $columns: any, $row: any, $mode: any, _t4: any, _t5: any, $cap: any; $policy = R.s($policy); 
$features = R.cp(($sources = R.cp(($limits = R.cp(($limitSources = R.l()))))));
L1: for (const [, v1] of R.each(Agreement.customizable())) {
$key = v1;
if ((F.array_key_exists($key, $customFeatures) && R.t(F.is_bool(R.at($customFeatures, $key))))) {
(_t1 = R.l(R.at($customFeatures, $key), Agreement.CUSTOM), $features = R.put($features, [$key], R.at(_t1, 0)), $sources = R.put($sources, [$key], R.at(_t1, 1)), _t1);
} else {
(_t2 = R.l((await Agreement.planGives($plan, $key, $policy)), Agreement.PLAN), $features = R.put($features, [$key], R.at(_t2, 0)), $sources = R.put($sources, [$key], R.at(_t2, 1)), _t2);
}
}
L2: for (const [, v2] of R.each(Modules.keys())) {
$key = v2;
if (((R.at($customFeatures, $key) ?? null) === false)) {
(_t3 = R.l(false, Agreement.CUSTOM), $features = R.put($features, [$key], R.at(_t3, 0)), $sources = R.put($sources, [$key], R.at(_t3, 1)), _t3);
}
}
$columns = R.m(["branches", "max_branches"], ["employees", "max_employees"], ["products", "max_products"]);
L3: for (const [, v3] of R.each(Agreement.LIMIT_KEYS)) {
$key = v3;
$row = (R.at($customLimits, $key) ?? null);
$mode = (F.is_array($row) ? (R.at($row, "mode") ?? Agreement.PLAN) : Agreement.PLAN);
if (R.same($mode, Agreement.UNLIMITED)) {
(_t4 = R.l(R.m(["mode", Agreement.UNLIMITED]), Agreement.CUSTOM), $limits = R.put($limits, [$key], R.at(_t4, 0)), $limitSources = R.put($limitSources, [$key], R.at(_t4, 1)), _t4);
} else if (R.same($mode, Agreement.CUSTOM)) {
(_t5 = R.l(R.m(["mode", Agreement.CUSTOM], ["value", R.int(R.at($row, "value"))]), Agreement.CUSTOM), $limits = R.put($limits, [$key], R.at(_t5, 0)), $limitSources = R.put($limitSources, [$key], R.at(_t5, 1)), _t5);
} else {
$cap = (await R.propd($plan, R.at($columns, $key)));
$limits = R.put($limits, [$key], R.cp((R.t($cap) ? R.m(["mode", Agreement.CUSTOM], ["value", R.int($cap)]) : R.m(["mode", Agreement.UNLIMITED]))));
$limitSources = R.put($limitSources, [$key], R.cp(Agreement.PLAN));
}
}
return R.m(["features", $features], ["sources", $sources], ["limits", R.cp($limits)], ["limit_sources", R.cp($limitSources)]);
  }

  static sourceOf($row: any, $map: any, $key: any): any {
$map = R.s($map); $key = R.s($key); 
return (R.same((R.at(R.at(R.prop($row, "terms"), $map), $key) ?? Agreement.CUSTOM), Agreement.PLAN) ? Agreement.PLAN : Agreement.CUSTOM);
  }

  static async strictIntegrations($business: any): Promise<any> {

return R.t(R.prop((await Agreement.of($business)), "strict_integrations"));
  }

  static validate($features: any, $limits: any, $field: any = "agreement"): any {
let $errors: any, $key: any, $value: any, $row: any, $mode: any, $branches: any, $single: any; $field = R.s($field); 
$errors = R.l();
L4: for (const [k4, v4] of R.each($features)) {
$key = k4;
$value = v4;
if (!F.in_array($key, Agreement.writable(), true)) {
$errors = R.put($errors, [("" + R.s($field) + ".features." + R.s($key))], R.cp(F.__("«:k» ليست ميزةً قابلةً للتخصيص.", R.m(["k", $key]))));
} else if (!R.t(F.is_bool($value))) {
$errors = R.put($errors, [("" + R.s($field) + ".features." + R.s($key))], R.cp(F.__("قيمةُ الميزة نعم أو لا.")));
}
}
L5: for (const [k5, v5] of R.each($limits)) {
$key = k5;
$row = v5;
if (!F.in_array($key, Agreement.LIMIT_KEYS, true)) {
$errors = R.put($errors, [("" + R.s($field) + ".limits." + R.s($key))], R.cp(F.__("حدٌّ غيرُ معروف.")));
continue L5;
}
$mode = (F.is_array($row) ? (R.at($row, "mode") ?? null) : null);
if (!F.in_array($mode, R.l(Agreement.PLAN, Agreement.CUSTOM, Agreement.UNLIMITED), true)) {
$errors = R.put($errors, [("" + R.s($field) + ".limits." + R.s($key))], R.cp(F.__("اختر: حسب الباقة أو مخصّص أو غير محدود.")));
} else if ((R.same($mode, Agreement.CUSTOM) && (((!(R.at($row, "value") != null) || !R.t(F.is_int(R.at($row, "value")))) || (R.cmp(R.at($row, "value"), 0) < 0)) || (R.cmp(R.at($row, "value"), 1000000) > 0)))) {
$errors = R.put($errors, [("" + R.s($field) + ".limits." + R.s($key))], R.cp(F.__("اكتب عددًا صحيحًا من صفرٍ فأكثر.")));
}
}
$branches = (R.at($limits, "branches") ?? null);
$single = ((F.is_array($branches) && R.same((R.at($branches, "mode") ?? null), Agreement.CUSTOM)) && (R.cmp((R.at($branches, "value") ?? 2), 1) <= 0));
L6: for (const [, v6] of R.each(PlanFeatures.ENTERPRISE)) {
$key = v6;
if ((R.t($single) && ((R.at($features, $key) ?? false) === true))) {
$errors = R.put($errors, [("" + R.s($field) + ".features." + R.s($key))], R.cp(F.__("هذه الميزةُ تحتاج أكثر من فرعٍ واحد — ارفع حدّ الفروع أو أغلقها.")));
}
}
if (!R.same($errors, R.l())) {
R.raise(ValidationException.withMessages(R.cp($errors)));
}
  }

  static writable(): any {

return R.m(R.spread(Agreement.customizable()), R.spread(Modules.keys()));
  }
}
R.register(Agreement)
