// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Business } from './Business.js'
import { PlatformInvoiceDesign } from './PlatformInvoiceDesign.js'
import { Baisa } from './Baisa.js'
import { R, F, DomainException, Log } from '../../runtime/index.js'

export class PlatformPaper {
  static fqcn = "App\\Support\\Platform\\PlatformPaper"
  static get PURPOSES(): any { return R.once(this, 'PURPOSES', () => R.l("renewal", "upgrade", "addon", "addon_renewal", "messages")) }
  static get VERSION(): any { return R.once(this, 'VERSION', () => 2) }

  static async freeze($invoice: any, $purpose: any, $lines: any, $cycle: any = null, $planName: any = null): Promise<any> {
let $business: any, $language: any, $rows: any, $sum: any, $l: any, $q: any, $unit: any, $total: any, $recurring: any, $e: any; $purpose = R.s($purpose); if ($cycle != null) $cycle = R.s($cycle); if ($planName != null) $planName = R.s($planName); 
try {
$business = (await R.call(Business.query().with("plan"), "find", [R.prop($invoice, "business_id")]));
$language = (await PlatformInvoiceDesign.language());
$rows = R.l();
$sum = 0;
L1: for (const [, v1] of R.each($lines)) {
$l = v1;
$q = F.max(1, R.int((R.at($l, "quantity") ?? 1)));
$unit = Baisa.of(R.num(R.at($l, "unit")));
$rows = R.put($rows, [R.NEXT], R.m(["type", R.s((R.at($l, "type") ?? "custom"))], ["code", (R.at($l, "code") ?? null)], ["capability", (R.at($l, "capability") ?? null)], ["name", R.s(R.at($l, "name"))], ["quantity", $q], ["unit", Baisa.toMoney($unit)], ["total", Baisa.toMoney((R.num($unit) * R.num($q)))], ["recurring", R.t((R.at($l, "recurring") ?? true))]));
$sum = R.add($sum, (R.num($unit) * R.num($q)));
}
$total = R.num(R.prop($invoice, "amount"));
if ((R.same($rows, R.l()) || !R.same($sum, Baisa.of($total)))) {
R.raise(new DomainException(F.__("بنودُ الفاتورة :n لا تساوي مبلغَها — لم تصدر. راجع السعرَ وأعد المحاولة.", R.m(["n", R.prop($invoice, "number")]))));
}
$recurring = Baisa.toMoney(F.array_sum(F.array_map((($r: any): any => (R.t(R.at($r, "recurring")) ? Baisa.of(R.at($r, "total")) : 0)), R.cp($rows))));
(await R.call(R.call($invoice, "forceFill", [R.m(["paper", R.m(["revision", 1], ["language", $language], ["purpose", (F.in_array($purpose, PlatformPaper.PURPOSES, true) ? $purpose : "renewal")], ["issued_at", (R.call(F.optional(R.prop($invoice, "issued_at")), "format", ["Y-m-d"]) ?? R.call(F.now(), "toDateString", []))], ["customer", R.m(["company", R.prop($business, "name")], ["type", R.prop($business, "type")], ["city", R.prop($business, "city")], ["address", R.prop($business, "address")], ["owner", R.prop($business, "owner_name")], ["phone", R.prop($business, "phone")], ["email", R.prop($business, "email")])], ["paper", R.m(["version", PlatformPaper.VERSION], ["design", (await PlatformInvoiceDesign.snapshot())])], ["custom", false], ["notes", null], ["quote", R.m(["mode", "paid"], ["cycle", $cycle], ["policy", null], ["plan", R.m(["id", (R.prop($invoice, "plan_id") ?? R.prop($business, "plan_id"))], ["name", ($planName ?? R.call((await R.prop($business, "plan")), "nameIn", [$language], true))])], ["lines", R.cp($rows)], ["usage", R.l()], ["subtotal", $total], ["discount", R.m(["type", null], ["value", null], ["amount", 0])], ["tax", R.m(["rate", 0], ["amount", 0], ["applicable", false])], ["total", $total], ["renewal", $recurring], ["currency", "OMR"], ["limits", R.l()], ["features", R.l()])])])]), "save", []));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "DomainException")) {
$e = err;
Log.error("platform invoice paper not frozen", R.m(["invoice", R.prop($invoice, "number")], ["error", R.call($e, "getMessage", [])]));
R.raise($e);
} else {
$e = err;
Log.error("platform invoice paper not frozen", R.m(["invoice", R.prop($invoice, "number")], ["error", R.call($e, "getMessage", [])]));
R.raise(new DomainException(F.__("تعذّر تثبيتُ بيانات الفاتورة :n فلم تصدر — لم يُكتب شيء. أعد المحاولة.", R.m(["n", R.prop($invoice, "number")])), 0, $e));
}
}
return $invoice;
  }

  static async worded($key: any, $replace: any = R.l()): Promise<any> {
let $was: any; $key = R.s($key); 
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [(await PlatformInvoiceDesign.language())]);
try {
return R.s(F.__($key, $replace));
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }
}
R.register(PlatformPaper)
