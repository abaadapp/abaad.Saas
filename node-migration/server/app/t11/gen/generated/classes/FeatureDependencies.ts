// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PlanFeatures } from './PlanFeatures.js'
import { Modules } from './Modules.js'
import { Catalog } from './Catalog.js'
import { R, F } from '../../runtime/index.js'

export class FeatureDependencies {
  static fqcn = "App\\Support\\Agreements\\FeatureDependencies"
  static get NEEDS(): any { return R.once(this, 'NEEDS', () => R.m(["website", R.l("module_preparation")], ["enterprise_replenishment", R.l("enterprise_transfers")], ["reports_advanced", R.l("module_reports")], ["enterprise_branch_analytics", R.l("module_reports")], ["enterprise_weekly_report", R.l("module_reports")])) }

  static async broken($open: any, $touched: any = R.l()): Promise<any> {
let $out: any, $feature: any, $needs: any, $need: any; 
$out = R.l();
L1: for (const [k1, v1] of R.each(FeatureDependencies.NEEDS)) {
$feature = k1;
$needs = v1;
L2: for (const [, v2] of R.each($needs)) {
$need = v2;
if ((!R.t((await R.fn($open)($feature))) || R.t((await R.fn($open)($need))))) {
continue L2;
}
if (F.in_array($need, $touched, true)) {
$out = R.put($out, [$need], R.cp(F.__("«:a» تعتمد على «:b» — أغلقها أوّلًا أو أبقِ «:b» مفتوحة.", R.m(["a", FeatureDependencies.label($feature)], ["b", FeatureDependencies.label($need)]))));
} else {
$out = R.put($out, [$feature], R.cp(F.__("«:a» تحتاج «:b» — افتحها معها.", R.m(["a", FeatureDependencies.label($feature)], ["b", FeatureDependencies.label($need)]))));
}
}
}
return $out;
  }

  static describe($key: any): any {
$key = R.s($key); 
return R.m(["needs", F.array_map(((...a: any[]) => (FeatureDependencies.label as any)(...a)), (R.at(FeatureDependencies.NEEDS, $key) ?? R.l()))], ["needed_by", F.array_values(F.array_map(((...a: any[]) => (FeatureDependencies.label as any)(...a)), F.array_keys(F.array_filter(FeatureDependencies.NEEDS, (($n: any): any => F.in_array($key, $n, true))))))]);
  }

  static label($key: any): any {
$key = R.s($key); 
return F.__((R.at(R.at(PlanFeatures.CAPABILITIES, $key), "label") ?? (R.at(R.at(Modules.MODULES, $key), "label") ?? (R.at(Catalog.CAPABILITIES, $key) ?? $key))));
  }
}
R.register(FeatureDependencies)
