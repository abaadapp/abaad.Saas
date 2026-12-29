// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { Plan } from './Plan.js'
import { Demo } from './Demo.js'
import { Money } from './Money.js'
import { Setting } from './Setting.js'
import { R, F } from '../../runtime/index.js'

export class CrmKnowledge {
  static fqcn = "App\\Support\\CrmKnowledge"

  static async build(): Promise<any> {
let $lines: any, $trial: any, $plans: any, $plan: any; 
$lines = R.l("== معرفةٌ معتمَدة عن أبعاد — لا تُقل ما ليس فيها ==");
$trial = (await CrmKnowledge.trialDays());
$lines = R.put($lines, [R.NEXT], R.cp((($trial != null) ? (("مدّة التجربة المجّانية: " + R.s($trial)) + " يومًا.") : "مدّة التجربة: غير محدّدة في النظام — لا تَعِد بمدّة.")));
$plans = (await CrmKnowledge.plans());
if (R.same($plans, R.l())) {
$lines = R.put($lines, [R.NEXT], "لا باقات مسجّلة في النظام — لا تذكر سعرًا بحال، واعرض أن يتواصل معه أحد الفريق.");
} else {
$lines = R.put($lines, [R.NEXT], "الباقات وأسعارها الآن:");
L1: for (const [, v1] of R.each($plans)) {
$plan = v1;
$lines = R.put($lines, [R.NEXT], ((((((((((((((((((((("- " + R.s(R.at($plan, "name"))) + " · ") + "شهريًّا") + ": ") + R.s(R.at($plan, "monthly"))) + " · ") + "سنويًّا") + ": ") + R.s(R.at($plan, "yearly"))) + " · ") + "الفروع") + ": ") + R.s(R.at($plan, "max_branches"))) + " · ") + "الموظفون") + ": ") + R.s(R.at($plan, "max_employees"))) + " · ") + "المنتجات") + ": ") + R.s(R.at($plan, "max_products"))));
}
}
$lines = R.put($lines, [R.NEXT], ("أقسام النظام: " + F.implode("، ", CrmKnowledge.capabilities())));
return F.implode("\n", R.cp($lines));
  }

  static capabilities(): any {

return F.array_values(F.array_unique(F.array_filter(Permissions.sectionLabels())));
  }

  static limit($value: any): any {

if ((($value == null) || ($value === ""))) {
return "غير محدّد";
}
return ((R.int($value) < 0) ? "بلا حدّ" : R.s(R.int($value)));
  }

  static async plans(): Promise<any> {

return R.call((await R.call((await R.call(R.call(R.call(Plan.query(), "offered", []), "orderBy", ["monthly_price"]), "get", [])), "map", [(async ($p: any) => R.m(["name", R.prop($p, "name")], ["monthly", (await CrmKnowledge.price(R.prop($p, "monthly_price")))], ["yearly", (await CrmKnowledge.price(R.prop($p, "yearly_price")))], ["max_branches", CrmKnowledge.limit(R.prop($p, "max_branches"))], ["max_employees", CrmKnowledge.limit(R.prop($p, "max_employees"))], ["max_products", CrmKnowledge.limit(R.prop($p, "max_products"))], ["features", F.array_values(F.array_filter(R.arr((R.prop($p, "features") ?? R.l()))))]))])), "all", []);
  }

  static async price($value: any): Promise<any> {

if (((($value == null) || ($value === "")) || (R.num($value) <= 0))) {
return "غير معلن";
}
return Money.format(R.num($value), (await Demo.baseCurrency()));
  }

  static async text(): Promise<any> {
let $locale: any; 
$locale = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", ["ar"]);
try {
return (await CrmKnowledge.build());
} finally {
R.call(F.app(), "setLocale", [$locale]);
}
  }

  static async trialDays(): Promise<any> {
let $value: any; 
$value = (await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", "trial_days"]), "value", ["value"]));
return (F.filled($value) ? R.int($value) : null);
  }
}
R.register(CrmKnowledge)
