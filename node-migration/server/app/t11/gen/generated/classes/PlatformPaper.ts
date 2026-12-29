// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Paper } from './Paper.js'
import { PlatformInvoiceDesign } from './PlatformInvoiceDesign.js'
import { Money } from './Money.js'
import { Baisa } from './Baisa.js'
import { Catalog } from './Catalog.js'
import { Theme } from './Theme.js'
import { PaperSize } from './PaperSize.js'
import { SignupRequestDocument } from './SignupRequestDocument.js'
import { Billing } from './Billing.js'
import { Subscription } from './Subscription.js'
import { PlatformDocument } from './PlatformDocument.js'
import { SignupDocuments } from './SignupDocuments.js'
import { Business } from './Business.js'
import { Digits } from './Digits.js'
import { Setting } from './Setting.js'
import { Invoice } from './Invoice.js'
import { R, F, DomainException, Log, Str, Crypt } from '../../runtime/index.js'
import { Pdf } from '../../native/pdf.js'

export class PlatformPaper {
  static fqcn = "App\\Support\\Platform\\PlatformPaper"
  static get VERSION(): any { return R.once(this, 'VERSION', () => 2) }
  static get PURPOSES(): any { return R.once(this, 'PURPOSES', () => R.l("renewal", "upgrade", "addon", "addon_renewal", "messages")) }
  static get LINK_DAYS_SETTING(): any { return R.once(this, 'LINK_DAYS_SETTING', () => "platform_invoice_link_days") }
  static get LINK_DAYS_MAX(): any { return R.once(this, 'LINK_DAYS_MAX', () => 365) }
  static get LINK_DAYS_DEFAULT(): any { return R.once(this, 'LINK_DAYS_DEFAULT', () => 30) }

  static both($key: any): any {
$key = R.s($key); 
return F.implode(" · ", F.array_filter(Paper.pair($key), (($t: any): any => ($t !== ""))));
  }

  static breakable($text: any): any {
$text = R.s($text); 
return R.s(F.preg_replace_callback("/\\S{16,}/u", (($m: any): any => { let $out: any, $run: any, _t1c1: any, $ch: any; $out = "";
$run = 0;
L1: for (const [, v1] of R.each((R.t(_t1c1 = F.preg_split("//u", R.at($m, 0), (-1), 1)) ? _t1c1 : R.l()))) {
$ch = v1;
$out = R.s($out) + R.s($ch);
(($run = R.num($run) + 1) - 1);
if (((($ch === "-") || ($ch === "_")) || (R.cmp($run, 14) >= 0))) {
$out = R.s($out) + " ";
$run = 0;
}
}
return F.rtrim($out); }), $text));
  }

  static async data($snapshot: any, $doc: any, $with: any = R.l()): Promise<any> {
let $frozen: any, $design: any, $seller: any, $q: any, $c: any, $currency: any, $amount: any, $money: any, $final: any, $total: any, $paid: any, $remaining: any, $status: any, _t1: any, _t2: any, $name: any, $business: any, $vatNumber: any, $crNumber: any, $rows: any, $showDiscount: any, $showTax: any, $totals: any, $discount: any, $rb: any, $statusLabel: any, $cells: any, $partyLines: any, $bank: any, $panels: any, $features: any, $renewRows: any, $a: any, $cl: any, $u: any, $instructions: any, $tin: any; 
$frozen = R.arr((R.at(R.at($snapshot, "paper"), "design") ?? (await PlatformInvoiceDesign.snapshot())));
$design = R.arr(R.at($frozen, "design"));
$seller = R.arr(R.at($frozen, "seller"));
$q = R.arr(R.at($snapshot, "quote"));
$c = R.arr((R.at($snapshot, "customer") ?? R.l()));
$currency = R.m(["code", R.s((R.at($q, "currency") ?? "OMR"))], ["symbol", ((R.at($q, "currency") === "OMR") ? "ر.ع" : R.s((R.at($q, "currency") ?? "OMR")))], ["rate", 1], ["is_base", true], ["decimals", 3], ["before", false]);
$amount = (($v: any): any => Money.amount(R.num($v), $currency));
$money = (($v: any): any => Money.format(R.num($v), $currency));
$final = ((R.at($doc, "kind") ?? "preliminary") === "final");
$total = R.num(R.at($q, "total"));
$paid = R.num((R.at($doc, "paid") ?? 0));
$remaining = R.num((R.at($doc, "remaining") ?? F.max(0, Baisa.toMoney((R.num(Baisa.of($total)) - R.num(Baisa.of($paid)))))));
$status = R.s((R.at($doc, "status") ?? "unpaid"));
$name = ((R.at($design, "display_name") !== "") ? R.at($design, "display_name") : (R.t(_t1 = R.at($seller, "trade_name")) ? _t1 : (R.t(_t2 = R.at($seller, "legal_name")) ? _t2 : R.at($seller, "app_name"))));
$business = R.m(["name", $name], ["name_en", $name], ["type", (((R.at($seller, "legal_name") !== "") && !R.same(R.at($seller, "legal_name"), $name)) ? R.at($seller, "legal_name") : "")], ["city", ""], ["address", R.at($seller, "address")], ["phone", PlatformPaper.ltr(R.s(R.at($seller, "phone")))], ["email", R.at($seller, "email")], ["logo", (R.t(R.at($design, "show_logo")) ? (R.at($frozen, "logo") ?? null) : null)]);
$vatNumber = ((R.t(R.at($design, "show_vat_no")) || (R.num((R.at($frozen, "vat_rate") ?? 0)) > 0)) ? F.trim(R.s(R.at($seller, "vat_number"))) : "");
$crNumber = F.trim(R.s(R.at($seller, "cr")));
$rows = PlatformPaper.lines($q);
$showDiscount = R.call(F.collect($rows), "contains", [(($r: any): any => (R.cmp(R.at($r, "discount"), 0) > 0))]);
$showTax = R.t((R.at(R.at($q, "tax"), "applicable") ?? false));
$totals = R.l();
$discount = R.num((R.at(R.at($q, "discount"), "amount") ?? 0));
if ((((R.cmp($discount, 0) > 0) || R.t($showTax)) || (F.count($rows) > 1))) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "المجموع الفرعي"], ["value", $amount(R.at($q, "subtotal"))]));
}
$rb = (R.at($q, "renewal_breakdown") ?? null);
if ((R.t($rb) && (R.num(R.at($rb, "one_time")) > 0))) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "رسوم التأسيس"], ["hint", F.__("ضمن المجموع")], ["value", $amount(R.at($rb, "one_time"))]));
}
if ((R.cmp($discount, 0) > 0)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "الخصم"], ["value", ("− " + R.s($amount($discount)))]));
}
if (R.t($showTax)) {
$totals = R.put($totals, [R.NEXT], R.m(["label", "ضريبة القيمة المضافة"], ["hint", (R.s(R.at(R.at($q, "tax"), "rate")) + "%")], ["value", $amount(R.at(R.at($q, "tax"), "amount"))]));
}
$totals = R.put($totals, [R.NEXT], R.m(["label", "الإجمالي"], ["value", (await $money($total))], ["grand", true]));
$totals = R.put($totals, [R.NEXT], R.m(["label", "المسدَّد"], ["value", $amount($paid)]));
$totals = R.put($totals, [R.NEXT], R.m(["label", "الباقي"], ["value", (await $money($remaining))], ["due", (R.cmp($remaining, 0) > 0)]));
$statusLabel = (((($status === "waived") || (R.cmp($total, 0) <= 0))) ? PlatformPaper.both("بلا مقابل") : (($status === "paid")) ? PlatformPaper.both("مدفوع") : PlatformPaper.both("بانتظار السداد"));
$cells = F.array_values(F.array_filter(R.l(R.m(["label", (R.t($final) ? "رقم الفاتورة" : "رقم المستند")], ["value", R.s(R.at($doc, "number"))]), R.m(["label", "تاريخ الإصدار"], ["value", R.s((R.at($doc, "issued_at") ?? ""))]), (F.filled((R.at($doc, "due_at") ?? null)) ? R.m(["label", (R.t($final) ? "تاريخ الاستحقاق" : "صالح حتى")], ["value", R.s(R.at($doc, "due_at"))]) : null), R.m(["label", "شروط الدفع"], ["value", F.__((R.t($final) ? "الدفع عند الإصدار" : "الدفع مقدّمًا عند اعتماد الاشتراك"))]), R.m(["label", "العملة"], ["value", R.at($currency, "code")]), R.m(["label", "الباقة"], ["value", (R.s(PlatformPaper.breakable(R.s((R.at(R.at($q, "plan"), "name") ?? "—")))) + R.s((R.t((R.at($snapshot, "custom") ?? false)) ? ((" (" + R.s(F.__("اشتراك مخصّص"))) + ")") : "")))]), R.m(["label", "دورة الاشتراك"], ["value", F.__(Catalog.cycleLabel((R.at($q, "cycle") ?? null)))]), (F.filled((R.at($doc, "starts_at") ?? null)) ? R.m(["label", "بداية الاشتراك"], ["value", R.s(R.at($doc, "starts_at"))]) : null), (F.filled((R.at($doc, "ends_at") ?? null)) ? R.m(["label", "نهاية الاشتراك"], ["value", R.s(R.at($doc, "ends_at"))]) : null), (F.filled((R.at($doc, "agreement_number") ?? null)) ? R.m(["label", "رقم الاتفاقية"], ["value", R.s(R.at($doc, "agreement_number"))]) : null), ((R.cmp((R.at($snapshot, "revision") ?? 1), 1) > 0) ? R.m(["label", "المراجعة"], ["value", R.s(R.at($snapshot, "revision"))]) : null))));
$partyLines = F.array_values(F.array_filter(R.l((((R.call(F.app(), "getLocale", []) === "en") && F.filled((R.at($c, "company_en") ?? null))) ? R.at($c, "company_en") : (R.at($c, "company") ?? null)), (R.at($c, "owner") ?? null), (F.filled((R.at($c, "vat_number") ?? null)) ? ((R.s(F.__("الرقم الضريبي")) + ": ") + R.s(R.at($c, "vat_number"))) : null), (F.filled((R.at($c, "cr") ?? null)) ? ((R.s(F.__("السجل التجاري")) + ": ") + R.s(R.at($c, "cr"))) : null), (F.filled((R.at($c, "address") ?? null)) ? R.at($c, "address") : (R.at($c, "city") ?? null)), (F.filled((R.at($c, "phone") ?? null)) ? ((R.s(F.__("هاتف")) + ": ") + R.s(PlatformPaper.ltr(R.s(R.at($c, "phone"))))) : null), (R.at($c, "email") ?? null))));
$bank = (R.t(R.at($design, "show_bank")) ? R.arr((R.at($frozen, "bank") ?? R.l())) : R.l());
$panels = R.l();
if ((R.t(R.at($design, "show_notes")) && F.filled((R.at($snapshot, "notes") ?? null)))) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "ملاحظات الاتفاق"], ["text", R.s(R.at($snapshot, "notes"))]));
}
$features = R.call(R.call((await R.call(F.collect((R.at($q, "features") ?? R.l())), "pluck", ["label"])), "filter", []), "implode", [" · "]);
if (($features !== "")) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "المزايا والخدمات المشمولة"], ["text", $features]));
}
if (R.t(F.count((R.at($q, "limits") ?? R.l())))) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "الحدود"], ["rows", F.array_map((($l: any): any => R.m(["label", R.s(R.at($l, "label"))], ["value", (R.t(R.at($l, "unlimited")) ? F.__("غير محدود") : R.s(R.at($l, "value")))])), R.at($q, "limits"))]));
}
if (R.t($rb)) {
$renewRows = R.l(R.m(["label", F.__("تجديد الباقة")], ["value", (await $money(R.at($rb, "plan")))]));
L2: for (const [, v2] of R.each(R.at($rb, "addons"))) {
$a = v2;
$renewRows = R.put($renewRows, [R.NEXT], R.m(["label", (((R.s(F.__("تجديد")) + " ") + R.s(R.at($a, "name"))) + R.s(((R.int((R.at($a, "quantity") ?? 1)) > 1) ? (" × " + R.s(R.at($a, "quantity"))) : "")))], ["value", (await $money(R.at($a, "amount")))]));
}
L3: for (const [, v3] of R.each(R.arr((R.at($rb, "custom") ?? R.l())))) {
$cl = v3;
$renewRows = R.put($renewRows, [R.NEXT], R.m(["label", (((R.s(F.__("تجديد")) + " ") + R.s(R.at($cl, "name"))) + R.s(((R.int((R.at($cl, "quantity") ?? 1)) > 1) ? (" × " + R.s(R.at($cl, "quantity"))) : "")))], ["value", (await $money(R.at($cl, "amount")))]));
}
$renewRows = R.put($renewRows, [R.NEXT], R.m(["label", F.__("مبلغ التجديد")], ["value", (await $money(R.at($rb, "total")))]));
$panels = R.put($panels, [R.NEXT], R.m(["cap", "التجديد القادم"], ["rows", R.cp($renewRows)]));
}
L4: for (const [, v4] of R.each((R.at($q, "usage") ?? R.l()))) {
$u = v4;
$panels = R.put($panels, [R.NEXT], R.m(["cap", "رسوم استخدام"], ["text", (((((("«" + R.s(R.at($u, "name"))) + "»: ") + R.s((await $money(R.at($u, "rate"))))) + R.s((R.t(R.at($u, "per")) ? (" / " + R.s(R.at($u, "per"))) : ""))) + " — ") + R.s(F.__("تُحتسب بما يُستعمل فعلًا وليست ضمن هذا الإجمالي")))]));
}
$instructions = F.trim(R.s((R.at($frozen, "payment_instructions") ?? "")));
if (($instructions !== "")) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "طرق الدفع المعتمدة"], ["text", $instructions]));
}
if (R.t($bank)) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "بيانات الحساب البنكي"], ["rows", R.l((!!R.t(R.at($bank, "bank")) ? R.m(["label", F.__("البنك")], ["value", R.at($bank, "bank")]) : R.l()), (!!R.t(R.at($bank, "name")) ? R.m(["label", F.__("اسم الحساب")], ["value", R.at($bank, "name")]) : R.l()), (!!R.t(R.at($bank, "number")) ? R.m(["label", F.__("رقم الحساب")], ["value", R.at($bank, "number")], ["ltr", true]) : R.l()), (!!R.t(R.at($bank, "iban")) ? R.m(["label", "IBAN"], ["value", R.at($bank, "iban")], ["ltr", true]) : R.l()))]));
}
if (!R.t($final)) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "تنبيه"], ["text", F.__("هذا عرض اشتراكٍ مبدئيّ صادرٌ عن أبعاد، وليس فاتورةً ضريبية. تصدر الفاتورة الرسمية عند اعتماد الاشتراك.")]));
}
// مرجعُ الطلب أسفلَ الورقة لا في ترويستها: كان يشغل فيها خمسةَ أسطرٍ فيدفع المجاميعَ وحدَها إلى صفحةٍ ثانية
if (F.filled((R.at($doc, "request_ref") ?? null))) {
$panels = R.put($panels, [R.NEXT], R.m(["cap", "مرجع طلب التسجيل"], ["text", R.s(R.at($doc, "request_ref"))]));
}
$tin = R.arr((R.at($frozen, "tokens_input") ?? R.m(["primary", R.at($design, "primary")], ["accent", R.at($design, "accent")], ["scale", 1])));
return R.m(["final", $final], ["currency", $currency], ["tokens", (await Theme.tokens(Theme.normalize(R.m(["primary", R.at($tin, "primary")], ["accent", R.at($tin, "accent")])), R.num(R.at($tin, "scale"))))], ["coverImage", null], ["paper", PaperSize.A4], ["paperUrl", (R.at($with, "paperUrl") ?? "")], ["business", $business], ["headerNote", R.at($design, "header")], ["footerNote", (R.at($frozen, "footer") ?? "")], ["vatNumber", $vatNumber], ["crNumber", $crNumber], ["doc", R.m(["number", R.s(R.at($doc, "number"))], ["status", ""])], ["metaCells", $cells], ["partyLines", $partyLines], ["rows", $rows], ["showDiscount", $showDiscount], ["showTax", $showTax], ["totals", R.cp($totals)], ["panels", R.cp($panels)], ["figureLabel", (R.t($final) ? ((R.cmp($remaining, 0) > 0) ? "الرصيد المستحق" : "الإجمالي") : "الإجمالي المستحق")], ["figureValue", ((R.t($final) && (R.cmp($remaining, 0) <= 0)) ? (await $money($total)) : (await $money(((R.cmp($remaining, 0) > 0) ? $remaining : $total))))], ["statusLabel", $statusLabel], ["amount", $amount], ["generatedAt", R.call(F.now(), "format", ["Y-m-d H:i"])]);
  }

  static async forInvoice($invoice: any): Promise<any> {
let $own: any, $document: any, $snapshot: any, $total: any, $paid: any, $waived: any, $subscription: any, $agreement: any; 
$own = (F.is_array(R.prop($invoice, "paper")) ? R.prop($invoice, "paper") : R.l());
$document = (R.t(R.prop($invoice, "signup_document_id")) ? (await R.call(SignupRequestDocument.query().with("request"), "find", [R.prop($invoice, "signup_document_id")])) : null);
$snapshot = (!R.same($own, R.l()) ? $own : (R.t($document) ? R.arr(R.prop($document, "snapshot")) : R.l()));
if ((R.cmp(R.int((R.at(R.at($snapshot, "paper"), "version") ?? 0)), PlatformPaper.VERSION) < 0)) {
return null;
}
$total = R.num(R.prop($invoice, "amount"));
$paid = R.same(R.prop($invoice, "status"), Billing.PAID);
$waived = (R.cmp($total, 0) <= 0);
$subscription = (await R.call(Subscription.query().where("invoice_id", R.prop($invoice, "id")), "first", []));
$agreement = (R.t(R.prop($invoice, "agreement_document_id")) ? (await PlatformDocument.query().find(R.prop($invoice, "agreement_document_id"))) : null);
return R.l($snapshot, R.m(["kind", "final"], ["number", R.prop($invoice, "number")], ["language", (!R.same($own, R.l()) ? (((R.at($own, "language") ?? "ar") === "en") ? "en" : "ar") : SignupDocuments.languageOf($document))], ["issued_at", R.call(F.optional(R.prop($invoice, "issued_at")), "format", ["Y-m-d"])], ["due_at", R.call(F.optional(R.prop($invoice, "issued_at")), "format", ["Y-m-d"])], ["status", (R.t($waived) ? "waived" : (R.t($paid) ? "paid" : "unpaid"))], ["paid", ((R.t($paid) && !R.t($waived)) ? $total : 0)], ["remaining", ((R.t($paid) || R.t($waived)) ? 0 : $total)], ["starts_at", R.call(F.optional(R.prop($subscription, "starts_at")), "format", ["Y-m-d"])], ["ends_at", R.call(F.optional(R.prop($subscription, "ends_at")), "format", ["Y-m-d"])], ["agreement_number", (R.prop($agreement, "number") ?? R.call((await R.prop($document, "request")), "getAttribute", ["agreement_number"], true))], ["request_ref", R.prop((await R.prop($document, "request")), "ref")], ["purpose", (R.at($own, "purpose") ?? null)]));
  }

  static async freeze($invoice: any, $purpose: any, $lines: any, $cycle: any = null, $planName: any = null): Promise<any> {
let $business: any, $language: any, $rows: any, $sum: any, $l: any, $q: any, $unit: any, $total: any, $recurring: any, $e: any; $purpose = R.s($purpose); if ($cycle != null) $cycle = R.s($cycle); if ($planName != null) $planName = R.s($planName); 
try {
$business = (await R.call(Business.query().with("plan"), "find", [R.prop($invoice, "business_id")]));
$language = (await PlatformInvoiceDesign.language());
$rows = R.l();
$sum = 0;
L5: for (const [, v5] of R.each($lines)) {
$l = v5;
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

  static async html($snapshot: any, $doc: any, $with: any = R.l()): Promise<any> {
let $language: any, $was: any; 
$language = (F.in_array((R.at($doc, "language") ?? null), R.l("ar", "en"), true) ? R.at($doc, "language") : (((R.at(R.at(R.at(R.at($snapshot, "paper"), "design"), "design"), "language") ?? "ar") === "en") ? "en" : "ar"));
$was = R.call(F.app(), "getLocale", []);
R.call(F.app(), "setLocale", [$language]);
try {
return R.s(Digits.western((await R.call(F.view("documents.v1.platform-invoice", (await PlatformPaper.data($snapshot, $doc, $with))), "render", []))));
} finally {
R.call(F.app(), "setLocale", [$was]);
}
  }

  static lines($q: any): any {
let $lines: any, $weights: any, $discount: any, $tax: any; 
$lines = F.array_values(F.array_filter(R.arr(R.at($q, "lines")), (($l: any): any => ((R.at($l, "type") ?? "") !== "discount"))));
$weights = F.array_map((($l: any): any => Baisa.of(R.num(R.at($l, "total")))), $lines);
$discount = Baisa.spread(Baisa.of(R.num((R.at(R.at($q, "discount"), "amount") ?? 0))), $weights);
$tax = (R.t((R.at(R.at($q, "tax"), "applicable") ?? false)) ? Baisa.spread(Baisa.of(R.num(R.at(R.at($q, "tax"), "amount"))), F.array_map((($w: any, $d: any): any => (R.num($w) - R.num($d))), $weights, $discount)) : F.array_map(((): any => 0), $weights));
return F.array_map((($l: any, $i: any): any => R.m(["name", PlatformPaper.breakable(R.s(R.at($l, "name")))], ["quantity", R.at($l, "quantity")], ["unit", R.num(R.at($l, "unit"))], ["discount", Baisa.toMoney(R.at($discount, $i))], ["tax", Baisa.toMoney(R.at($tax, $i))], ["total", R.num(R.at($l, "total"))])), $lines, F.array_keys($lines));
  }

  static async linkDays($days: any = null): Promise<any> {
if ($days != null) $days = R.int($days); 
$days ??= R.int((await R.call(R.call(Setting.query().whereNull("business_id"), "where", ["key", PlatformPaper.LINK_DAYS_SETTING]), "value", ["value"])));
return ((R.cmp($days, 1) >= 0) ? F.min(PlatformPaper.LINK_DAYS_MAX, $days) : PlatformPaper.LINK_DAYS_DEFAULT);
  }

  static ltr($phone: any): any {
$phone = R.s($phone); 
$phone = F.trim($phone);
$phone = F.str_replace(" ", " ", $phone);
return ((($phone === "") || !R.t(Paper.rtl())) ? $phone : (("‪" + R.s($phone)) + "‬"));
  }

  static async pdf($snapshot: any, $doc: any, $with: any = R.l(), $name: any = null): Promise<any> {
let _t1: any; if ($name != null) $name = R.s($name); 
return (await Pdf.sheet((await PlatformPaper.html($snapshot, $doc, $with)), (R.t(_t1 = $name) ? _t1 : ("document-" + R.s((R.at($doc, "number") ?? "x")))), PaperSize.A4));
  }

  static async shareBlocker($invoice: any): Promise<any> {
let _t1: any; 
if (R.same(R.prop($invoice, "status"), Billing.CANCELLED)) {
return F.__("الفاتورة ملغاة.");
}
if (((await PlatformPaper.forInvoice($invoice)) == null)) {
return F.__("هذه فاتورةٌ قديمةٌ بلا لقطةٍ مجمَّدة — لا رابطَ آمنًا لها؛ أرسل ملفَّها.");
}
if (!R.same(R.prop($invoice, "status"), Billing.PAID)) {
return F.__("الفاتورة :n لم تُسدَّد بعد — رابطُ الفاتورة النهائيّة يُعطى بعد تأكيد السداد.", R.m(["n", R.prop($invoice, "number")]));
}
return (_t1 = (await PlatformPaper.shareState($invoice)), (_t1 === "revoked") ? F.__("رابطُ هذه الفاتورة ملغى — أعد إصدارَه أوّلًا.") : (_t1 === "expired") ? F.__("انتهت صلاحيّةُ رابط هذه الفاتورة — أعد إصدارَه أوّلًا.") : null);
  }

  static async shareState($invoice: any): Promise<any> {

if ((!R.same(R.prop($invoice, "status"), Billing.PAID) || ((await PlatformPaper.forInvoice($invoice)) == null))) {
return "unavailable";
}
if ((R.prop($invoice, "share_token_enc") == null)) {
return ((R.prop($invoice, "share_revoked_at") != null) ? "revoked" : "none");
}
return (((R.prop($invoice, "share_expires_at") != null) && R.t(R.call(R.prop($invoice, "share_expires_at"), "isPast", []))) ? "expired" : "active");
  }

  static async shareUrl($invoice: any): Promise<any> {
let $state: any, $token: any; 
$state = (await PlatformPaper.shareState($invoice));
if (($state === "none")) {
$token = Str.random(48);
(await R.call(R.call(R.call(Invoice.query().whereKey(R.prop($invoice, "id")), "whereNull", ["share_token_hash"]), "whereNull", ["share_revoked_at"]), "update", [R.m(["share_token_hash", F.hash("sha256", $token)], ["share_token_enc", Crypt.encryptString($token)], ["share_expires_at", R.call(R.call(F.now(), "addDays", [(await PlatformPaper.linkDays())]), "endOfDay", [])])]));
(await R.call($invoice, "refresh", []));
$state = (await PlatformPaper.shareState($invoice));
}
return (($state === "active") ? F.route("platform-invoice.show", R.m(["token", Crypt.decryptString(R.s(R.prop($invoice, "share_token_enc")))])) : null);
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
