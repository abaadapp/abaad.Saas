// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Modules } from './Modules.js'
import { Agreement } from './Agreement.js'
import { FeatureDependencies } from './FeatureDependencies.js'
import { Plan } from './Plan.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Sectors } from './Sectors.js'
import { Catalog } from './Catalog.js'
import { Business } from './Business.js'
import { SubscriptionAddon } from './SubscriptionAddon.js'
import { IntegrationApps } from './IntegrationApps.js'
import { AddonOrders } from './AddonOrders.js'
import { PlatformBilling } from './PlatformBilling.js'
import { PlanFeatures } from './PlanFeatures.js'
import { R, F, ValidationException, DomainException } from '../../runtime/index.js'

export class SignupQuote {
  static fqcn = "App\\Support\\Signup\\SignupQuote"
  static get PERCENT(): any { return R.once(this, 'PERCENT', () => "percent") }
  static get FIXED(): any { return R.once(this, 'FIXED', () => "fixed") }
  static get MAX_CUSTOM_LINES(): any { return R.once(this, 'MAX_CUSTOM_LINES', () => 10) }

  static async assertCoherent($resolved: any, $bought: any): Promise<any> {
let $open: any, $touched: any, $broken: any; 
$open = (($key: any): any => { $key = R.s($key); return (R.t((R.at(R.at($resolved, "features"), $key) ?? Modules.is($key))) || F.in_array($key, $bought, true)) });
$touched = F.array_keys(F.array_filter(R.at($resolved, "sources"), (($s: any): any => R.same($s, Agreement.CUSTOM))));
$broken = F.array_intersect_key((await FeatureDependencies.broken($open, $touched)), F.array_flip(R.m(R.spread($touched), R.spread($bought))));
if (!R.same($broken, R.l())) {
R.raise(ValidationException.withMessages(F.array_combine(F.array_map((($k: any): any => ("" + "agreement.features." + R.s($k))), F.array_keys($broken)), F.array_values($broken))));
}
  }

  static baisa($v: any): any {

return R.int(F.round((R.num($v) * 1000)));
  }

  static async build($payload: any, $policy: any = null): Promise<any> {
let $sub: any, $mode: any, $pricing: any, $agreement: any, $custom: any, $cycle: any, $plan: any, $sectorIds: any, $probe: any, $planPrice: any, $lines: any, $planRenewal: any, $recurring: any, $subtotal: any, $seen: any, $oneTime: any, $usage: any, $renewalAddons: any, $setupLines: any, $row: any, $addon: any, $given: any, $explicit: any, $mode_: any, $qty: any, $unit: any, _t1: any, $total: any, $addonSetup: any, $usageRate: any, _t2: any, $setup: any, $customLines: any, $customRenewal: any, $customOneTime: any, $customRenewalRows: any, $i: any, $c: any, $line: any, $discount: any, $discountType: any, $discountValue: any, $final: any, $d: any, $finalB: any, $pct: any, $net: any, $rate: any, $tax: any, $resolved: any, $bought: any, $addonsRenewal: any, $renewal: any; if ($policy != null) $policy = R.s($policy); 
$sub = R.arr((R.at($payload, "subscription") ?? R.l()));
$mode = (R.at($sub, "mode") ?? "trial");
$pricing = R.arr((R.at($payload, "pricing") ?? R.l()));
$agreement = R.arr((R.at($payload, "agreement") ?? R.l()));
$custom = R.t((R.at($agreement, "custom") ?? false));
$cycle = (R.at($sub, "cycle") ?? null);
$plan = (!!R.t(R.at($sub, "plan_id")) ? (await Plan.query().find(R.at($sub, "plan_id"))) : null);
$policy = (F.in_array($policy, PricingPolicy.POLICIES, true) ? $policy : (await PricingPolicy.forNewMerchant()));
if (F.in_array($mode, R.l("trial", "grant"), true)) {
return (await SignupQuote.empty($plan, $mode, $cycle, $agreement, $policy, Sectors.chosen(R.arr((R.at($payload, "business") ?? R.l())))));
}
if (!R.t($plan)) {
R.raise(new DomainException(F.__("اختر الباقة.")));
}
$sectorIds = Sectors.chosen(R.arr((R.at($payload, "business") ?? R.l())));
(await Sectors.assertOffered($sectorIds, $plan));
if (!F.in_array($cycle, Catalog.CYCLES, true)) {
R.raise(new DomainException(F.__("اختر مدّة الاشتراك.")));
}
$policy = (F.in_array($policy, PricingPolicy.POLICIES, true) ? $policy : (await PricingPolicy.forNewMerchant()));
$probe = new Business(R.m(["pricing_policy", $policy]));
if ((((R.at($pricing, "plan_price") != null) && (R.at($pricing, "plan_price") !== "")) && (R.at($pricing, "plan_price") != null))) {
$planPrice = SignupQuote.baisa(R.at($pricing, "plan_price"));
if ((R.cmp($planPrice, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
} else {
try {
$planPrice = SignupQuote.baisa((await PricingPolicy.planPriceFor($probe, $plan, $cycle)));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
R.raise(new DomainException(F.__("لم يُعتمد سعرُ هذه الباقة بعد — اكتب السعر المتَّفق عليه.")));
} else throw err
}
}
$lines = R.l(R.m(["type", "plan"], ["code", ("plan:" + R.s(R.prop($plan, "id")))], ["name", R.call($plan, "nameIn", [R.call(F.app(), "getLocale", [])])], ["cycle", $cycle], ["quantity", 1], ["unit", SignupQuote.omr($planPrice)], ["total", SignupQuote.omr($planPrice)]));
$planRenewal = ((((R.at($pricing, "renewal_price") != null) && (R.at($pricing, "renewal_price") !== "")) && (R.at($pricing, "renewal_price") != null)) ? SignupQuote.baisa(R.at($pricing, "renewal_price")) : $planPrice);
if ((R.cmp($planRenewal, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
$recurring = R.cp($planRenewal);
$subtotal = R.cp($planPrice);
$seen = R.l();
$oneTime = 0;
$usage = R.l();
$renewalAddons = R.l();
$setupLines = R.l();
L1: for (const [, v1] of R.each(R.arr((R.at($payload, "addons") ?? R.l())))) {
$row = v1;
$addon = (await SubscriptionAddon.query().find((R.at($row, "addon_id") ?? 0)));
if (!R.t($addon)) {
R.raise(new DomainException(F.__("إضافةٌ غيرُ متاحة.")));
}
$given = (R.at($row, "unit_price") ?? null);
$explicit = (($given != null) && ($given !== ""));
if ((!R.t(R.prop($addon, "for_sale")) && !(R.same(R.prop($addon, "pricing"), Catalog.QUOTE) && R.t($explicit)))) {
R.raise(new DomainException((R.same(R.prop($addon, "pricing"), Catalog.QUOTE) ? F.__("«:n» لم يُعتمد سعرُها بعد — اكتب سعرَ العرض المتَّفق عليه.", R.m(["n", R.prop($addon, "name")])) : F.__("إضافةٌ غيرُ متاحة."))));
}
IntegrationApps.assertSellable($addon);
if (!R.t((await IntegrationApps.fitsSectors($addon, $sectorIds)))) {
R.raise(new DomainException(F.__("«:n» لا تُباع في قطاع الشركة.", R.m(["n", R.prop($addon, "name")]))));
}
if ((R.at($seen, R.prop($addon, "id")) != null)) {
R.raise(new DomainException(F.__("«:n» مكرَّرة — اكتب عددَها في سطرٍ واحد.", R.m(["n", R.prop($addon, "name")]))));
}
$seen = R.put($seen, [R.prop($addon, "id")], true);
$mode_ = (await AddonOrders.modeFor(new Business(R.m(["plan_id", R.prop($plan, "id")])), $addon));
if (R.same($mode_, Catalog.INCLUDED)) {
R.raise(new DomainException(F.__("«:n» مشمولةٌ في الباقة — لا تُفوتَر مرّتين.", R.m(["n", R.prop($addon, "name")]))));
}
if ((!R.same($mode_, Catalog.ELIGIBLE) && !R.t($custom))) {
R.raise(new DomainException(F.__("«:n» لا تُباع في هذه الباقة — اختر «اشتراك مخصّص».", R.m(["n", R.prop($addon, "name")]))));
}
$qty = (R.t(Catalog.counted(R.prop($addon, "unit"))) ? F.max(1, R.int((R.at($row, "quantity") ?? 1))) : 1);
if ((R.cmp($qty, Catalog.MAX_QUANTITY) > 0)) {
R.raise(new DomainException(F.__("العدد بين 1 و:max.", R.m(["max", Catalog.MAX_QUANTITY]))));
}
if (R.t($explicit)) {
$unit = SignupQuote.baisa($given);
} else {
$unit = (_t1 = R.prop($addon, "pricing"), (R.same(_t1, Catalog.FREE)) ? 0 : (R.same(_t1, Catalog.QUOTE)) ? R.raise(new DomainException(F.__("«:n» حسب الطلب — اكتب سعرَها المتَّفق عليه.", R.m(["n", R.prop($addon, "name")])))) : SignupQuote.baisa(Catalog.unitPrice($addon, $cycle)));
if ((R.same(R.prop($addon, "pricing"), Catalog.PAID) && (R.cmp($unit, 0) <= 0))) {
R.raise(new DomainException(F.__("«:n» لم تُسعَّر بعد — اكتب سعرَها المتَّفق عليه.", R.m(["n", R.prop($addon, "name")]))));
}
}
if ((R.cmp($unit, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
$total = (R.num($unit) * R.num($qty));
$lines = R.put($lines, [R.NEXT], R.m(["type", "addon"], ["code", R.prop($addon, "code")], ["addon_id", R.prop($addon, "id")], ["name", R.prop($addon, "name")], ["capability", R.prop($addon, "capability")], ["pricing", R.prop($addon, "pricing")], ["unit_kind", R.prop($addon, "unit")], ["cycle", $cycle], ["quantity", $qty], ["unit", SignupQuote.omr($unit)], ["total", SignupQuote.omr($total)], ["recurring", true]));
$subtotal = R.add($subtotal, $total);
$recurring = R.add($recurring, $total);
if ((R.cmp($total, 0) > 0)) {
$renewalAddons = R.put($renewalAddons, [R.NEXT], R.m(["addon_id", R.prop($addon, "id")], ["name", R.prop($addon, "name")], ["quantity", $qty], ["unit", SignupQuote.omr($unit)], ["amount", SignupQuote.omr($total)]));
}
$addonSetup = SignupQuote.baisa((R.at($row, "setup_fee") ?? 0));
if ((R.cmp($addonSetup, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
if ((R.cmp($addonSetup, 0) > 0)) {
$setupLines = R.put($setupLines, [R.NEXT], R.m(["type", "addon_setup"], ["code", ("setup:" + R.s(R.prop($addon, "code")))], ["addon_id", R.prop($addon, "id")], ["name", F.__("رسوم تأسيس «:n» (مرّة واحدة)", R.m(["n", R.prop($addon, "name")]))], ["quantity", 1], ["unit", SignupQuote.omr($addonSetup)], ["total", SignupQuote.omr($addonSetup)], ["recurring", false]));
$subtotal = R.add($subtotal, $addonSetup);
$oneTime = R.add($oneTime, $addonSetup);
}
$usageRate = (R.at($row, "usage_fee") ?? null);
if ((($usageRate != null) && ($usageRate !== ""))) {
if ((R.num($usageRate) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
$usage = R.put($usage, [R.NEXT], R.m(["addon_id", R.prop($addon, "id")], ["name", R.prop($addon, "name")], ["rate", SignupQuote.omr(SignupQuote.baisa($usageRate))], ["per", (R.t(_t2 = F.mb_substr(F.trim(R.s((R.at($row, "usage_unit") ?? ""))), 0, 60)) ? _t2 : null)]));
}
}
$lines = R.cp(F.array_merge(R.cp($lines), R.cp($setupLines)));
$setup = SignupQuote.baisa((R.at($pricing, "setup_fee") ?? 0));
if ((R.cmp($setup, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
if ((R.cmp($setup, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["type", "setup"], ["code", "setup"], ["name", F.__("رسوم التأسيس (مرّة واحدة)")], ["quantity", 1], ["unit", SignupQuote.omr($setup)], ["total", SignupQuote.omr($setup)], ["recurring", false]));
$subtotal = R.add($subtotal, $setup);
$oneTime = R.add($oneTime, $setup);
}
$customLines = R.l();
$customRenewal = 0;
$customOneTime = 0;
$customRenewalRows = R.l();
L2: for (const [k2, v2] of R.each(SignupQuote.customLines($pricing))) {
$i = k2;
$c = v2;
$total = (R.num(R.at($c, "unit")) * R.num(R.at($c, "quantity")));
$line = R.m(["type", "custom"], ["code", ("custom:" + R.s(R.add($i, 1)))], ["name", R.at($c, "name")], ["quantity", R.at($c, "quantity")], ["unit", SignupQuote.omr(R.at($c, "unit"))], ["total", SignupQuote.omr($total)], ["recurring", R.at($c, "recurring")]);
if (R.t(R.at($c, "recurring"))) {
$line = R.put($line, ["cycle"], R.cp($cycle));
$customRenewal = R.add($customRenewal, $total);
$customRenewalRows = R.put($customRenewalRows, [R.NEXT], R.m(["name", R.at($c, "name")], ["quantity", R.at($c, "quantity")], ["unit", SignupQuote.omr(R.at($c, "unit"))], ["amount", SignupQuote.omr($total)]));
} else {
$customOneTime = R.add($customOneTime, $total);
}
$customLines = R.put($customLines, [R.NEXT], R.cp($line));
$subtotal = R.add($subtotal, $total);
}
$lines = R.cp(F.array_merge(R.cp($lines), R.cp($customLines)));
$discount = 0;
$discountType = null;
$discountValue = null;
$final = (R.at($pricing, "final_price") ?? null);
$d = R.arr((R.at($pricing, "discount") ?? R.l()));
if ((($final != null) && ($final !== ""))) {
$finalB = SignupQuote.baisa($final);
if (((R.cmp($finalB, 0) < 0) || (R.cmp($finalB, $subtotal) > 0))) {
R.raise(new DomainException(F.__("السعر النهائي لا يتجاوز مجموع البنود — عدّل سعر الباقة أو الإضافة بدلًا من رفعه.")));
}
$discount = (R.num($subtotal) - R.num($finalB));
$discountType = "agreed";
$discountValue = SignupQuote.omr($finalB);
} else if (!!R.t(R.at($d, "type"))) {
if (R.same(R.at($d, "type"), SignupQuote.PERCENT)) {
$pct = R.num((R.at($d, "value") ?? 0));
if (((R.cmp($pct, 0) < 0) || (R.cmp($pct, 100) > 0))) {
R.raise(new DomainException(F.__("النسبة بين 0 و100.")));
}
$discount = R.int(F.round(R.div((R.num($subtotal) * R.num($pct)), 100)));
} else if (R.same(R.at($d, "type"), SignupQuote.FIXED)) {
$discount = SignupQuote.baisa((R.at($d, "value") ?? 0));
if (((R.cmp($discount, 0) < 0) || (R.cmp($discount, $subtotal) > 0))) {
R.raise(new DomainException(F.__("الخصم لا يتجاوز مجموع البنود.")));
}
} else {
R.raise(new DomainException(F.__("نوعُ الخصم ثابتٌ أو نسبة.")));
}
$discountType = R.at($d, "type");
$discountValue = R.num((R.at($d, "value") ?? 0));
}
if ((R.cmp($discount, 0) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["type", "discount"], ["code", "discount"], ["name", F.__("خصم")], ["quantity", 1], ["unit", (-R.num(SignupQuote.omr($discount)))], ["total", (-R.num(SignupQuote.omr($discount)))]));
}
$net = (R.num($subtotal) - R.num($discount));
$rate = (await PlatformBilling.vatRate());
$tax = R.int(F.round(R.div((R.num($net) * R.num($rate)), 100)));
$total = R.add($net, $tax);
$resolved = (await Agreement.resolve($plan, $policy, (R.t($custom) ? R.arr((R.at($agreement, "features") ?? R.l())) : R.l()), (R.t($custom) ? R.arr((R.at($agreement, "limits") ?? R.l())) : R.l())));
$bought = F.array_filter(F.array_column(F.array_filter(R.cp($lines), (($l: any): any => (R.at($l, "type") === "addon"))), "capability"));
(await SignupQuote.assertCoherent($resolved, $bought));
$addonsRenewal = (R.num($recurring) - R.num($planRenewal));
$renewal = R.add($recurring, $customRenewal);
return R.add(R.m(["mode", $mode], ["cycle", $cycle], ["policy", $policy], ["plan", R.m(["id", R.prop($plan, "id")], ["name", R.call($plan, "nameIn", [R.call(F.app(), "getLocale", [])])], ["code", R.prop($plan, "code")])], ["lines", R.cp($lines)], ["usage", R.cp($usage)], ["subtotal", SignupQuote.omr(R.cp($subtotal))], ["discount", R.m(["type", $discountType], ["value", $discountValue], ["amount", SignupQuote.omr($discount)])], ["tax", R.m(["rate", $rate], ["amount", SignupQuote.omr($tax)], ["applicable", (R.cmp($rate, 0) > 0)])], ["total", SignupQuote.omr($total)], ["renewal", SignupQuote.omr($renewal)], ["plan_renewal", SignupQuote.omr($planRenewal)], ["renewal_breakdown", R.m(["cycle", $cycle], ["plan", SignupQuote.omr($planRenewal)], ["addons", R.cp($renewalAddons)], ["addons_total", SignupQuote.omr($addonsRenewal)], ["custom", R.cp($customRenewalRows)], ["custom_total", SignupQuote.omr(R.cp($customRenewal))], ["total", SignupQuote.omr($renewal)], ["one_time", SignupQuote.omr(R.cp($oneTime))], ["custom_one_time", SignupQuote.omr(R.cp($customOneTime))], ["first_cycle_discount", SignupQuote.omr($discount)], ["tax_on_renewal", false])], ["currency", "OMR"], ["entitlements", $resolved], ["limits", SignupQuote.limits($resolved)], ["features", SignupQuote.features($resolved, R.cp($lines))]), SignupQuote.closedModules($resolved));
  }

  static closedModules($resolved: any): any {
let $closed: any; 
$closed = F.array_values(F.array_filter(Modules.keys(), (($k: any): any => ((R.at(R.at($resolved, "features"), $k) ?? true) === false))));
return (R.same($closed, R.l()) ? R.l() : R.m(["closed_modules", F.array_map((($k: any): any => R.m(["key", $k], ["label", F.__(R.at(R.at(Modules.MODULES, $k), "label"))])), $closed)]));
  }

  static customLines($pricing: any): any {
let $rows: any, $out: any, $row: any, $name: any, $qty: any, $unit: any; 
$rows = (R.at($pricing, "custom_lines") ?? R.l());
if ((($rows == null) || ($rows === ""))) {
return R.l();
}
if ((!F.is_array($rows) || !R.t(F.array_is_list($rows)))) {
R.raise(new DomainException(F.__("البنود الماليّة المخصّصة غيرُ صالحة.")));
}
if ((R.cmp(F.count($rows), SignupQuote.MAX_CUSTOM_LINES) > 0)) {
R.raise(new DomainException(F.__("البنود الماليّة المخصّصة حتى :max بنود.", R.m(["max", SignupQuote.MAX_CUSTOM_LINES]))));
}
$out = R.l();
L3: for (const [, v3] of R.each($rows)) {
$row = v3;
$row = R.arr($row);
$name = F.trim(R.s((R.at($row, "name") ?? "")));
if (((F.mb_strlen($name) < 2) || (F.mb_strlen($name) > 120))) {
R.raise(new DomainException(F.__("اسمُ البند الماليّ بين 2 و120 حرفًا.")));
}
$qty = (R.at($row, "quantity") ?? 1);
if ((((!F.is_numeric($qty) || !R.eq(R.num($qty), F.floor(R.num($qty)))) || (R.int($qty) < 1)) || (R.int($qty) > 999))) {
R.raise(new DomainException(F.__("عددُ البند الماليّ عددٌ صحيحٌ بين 1 و999.")));
}
$unit = (R.at($row, "unit") ?? null);
if ((((!F.is_numeric($unit) || (R.num($unit) < 0)) || (R.num($unit) > 1000000)) || (F.abs((F.round(R.num($unit), 3) - R.num($unit))) > 1.0e-9))) {
R.raise(new DomainException(F.__("سعرُ وحدة البند الماليّ رقمٌ لا يقلّ عن 0 بثلاث منازلَ عشريّةٍ على الأكثر.")));
}
if (R.t(F.filter_var((R.at($row, "recurring") ?? false), 258))) {
R.raise(new DomainException(F.__("البند الماليّ المخصّص لمرّةٍ واحدة — ما يتكرّر مع التجديد يُضاف إضافةً من الكتالوج.")));
}
$out = R.put($out, [R.NEXT], R.m(["name", $name], ["quantity", R.int($qty)], ["unit", SignupQuote.baisa($unit)], ["recurring", false]));
}
return $out;
  }

  static async empty($plan: any, $mode: any, $cycle: any, $agreement: any, $policy: any, $sectorIds: any = R.l()): Promise<any> {
let $custom: any, $effective: any, $resolved: any; $mode = R.s($mode); if ($cycle != null) $cycle = R.s($cycle); $policy = R.s($policy); 
$custom = R.t((R.at($agreement, "custom") ?? false));
$effective = (($mode === "trial") ? ((await Sectors.trialPlan($sectorIds)) ?? $plan) : $plan);
$resolved = (await Agreement.resolve($effective, $policy, (R.t($custom) ? R.arr((R.at($agreement, "features") ?? R.l())) : R.l()), (R.t($custom) ? R.arr((R.at($agreement, "limits") ?? R.l())) : R.l())));
return R.add(R.m(["mode", $mode], ["cycle", $cycle], ["policy", $policy], ["plan", (R.t($effective) ? R.m(["id", R.prop($effective, "id")], ["name", R.prop($effective, "name")], ["code", R.prop($effective, "code")]) : null)], ["lines", R.l()], ["usage", R.l()], ["subtotal", 0], ["discount", R.m(["type", null], ["value", null], ["amount", 0])], ["tax", R.m(["rate", 0], ["amount", 0], ["applicable", false])], ["total", 0], ["renewal", 0], ["plan_renewal", null], ["renewal_breakdown", null], ["currency", "OMR"], ["entitlements", $resolved], ["limits", SignupQuote.limits($resolved)], ["features", SignupQuote.features($resolved, R.l())]), SignupQuote.closedModules($resolved));
  }

  static features($resolved: any, $lines: any): any {
let $out: any, $key: any, $open: any, $line: any; 
$out = R.l();
L4: for (const [k4, v4] of R.each(R.at($resolved, "features"))) {
$key = k4;
$open = v4;
if (R.t($open)) {
$out = R.put($out, [R.NEXT], R.m(["key", $key], ["label", F.__((R.at(R.at(PlanFeatures.CAPABILITIES, $key), "label") ?? (R.at(Catalog.CAPABILITIES, $key) ?? $key)))], ["source", R.at(R.at($resolved, "sources"), $key)]));
}
}
L5: for (const [, v5] of R.each($lines)) {
$line = v5;
if ((R.at($line, "type") === "addon")) {
$out = R.put($out, [R.NEXT], R.m(["key", (R.at($line, "capability") ?? R.at($line, "code"))], ["label", R.at($line, "name")], ["source", "addon"]));
}
}
return $out;
  }

  static limits($resolved: any): any {
let $labels: any, $out: any, $key: any, $row: any, $unlimited: any; 
$labels = R.m(["branches", "الفروع"], ["employees", "المستخدمون"], ["products", "المنتجات"]);
$out = R.l();
L6: for (const [, v6] of R.each(Agreement.LIMIT_KEYS)) {
$key = v6;
$row = R.at(R.at($resolved, "limits"), $key);
$unlimited = R.same(R.at($row, "mode"), Agreement.UNLIMITED);
$out = R.put($out, [R.NEXT], R.m(["key", $key], ["label", F.__(R.at($labels, $key))], ["value", (R.t($unlimited) ? null : R.int(R.at($row, "value")))], ["unlimited", $unlimited], ["source", R.at(R.at($resolved, "limit_sources"), $key)]));
}
return $out;
  }

  static omr($baisa: any): any {
$baisa = R.int($baisa); 
return F.round(R.div(R.num($baisa), 1000), 3);
  }
}
R.register(SignupQuote)
