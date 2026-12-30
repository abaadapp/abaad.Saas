// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Invoice } from './Invoice.js'
import { Billing } from './Billing.js'
import { BusinessAddon } from './BusinessAddon.js'
import { Catalog } from './Catalog.js'
import { Entitlements } from './Entitlements.js'
import { Activity } from './Activity.js'
import { AddonOrder } from './AddonOrder.js'
import { IntegrationApps } from './IntegrationApps.js'
import { UnifiedAgreement } from './UnifiedAgreement.js'
import { PlatformInvoiceDesign } from './PlatformInvoiceDesign.js'
import { PlatformPaper } from './PlatformPaper.js'
import { Agreement } from './Agreement.js'
import { PricingPolicy } from './PricingPolicy.js'
import { Sectors } from './Sectors.js'
import { Business } from './Business.js'
import { R, F, DomainException, DB } from '../../runtime/index.js'

export class AddonOrders {
  static fqcn = "App\\Support\\Addons\\AddonOrders"
  static get OPEN(): any { return R.once(this, 'OPEN', () => R.l(AddonOrders.REQUESTED, AddonOrders.INVOICED)) }
  static get REQUESTED(): any { return R.once(this, 'REQUESTED', () => "requested") }
  static get INVOICED(): any { return R.once(this, 'INVOICED', () => "invoiced") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "cancelled") }
  static get KIND_NEW(): any { return R.once(this, 'KIND_NEW', () => "new") }
  static get KIND_RENEWAL(): any { return R.once(this, 'KIND_RENEWAL', () => "renewal") }
  static get PAID(): any { return R.once(this, 'PAID', () => "paid") }

  static async activate($order: any): Promise<any> {
let $today: any, $row: any, $from: any, $free: any; 
if (!F.in_array(R.prop($order, "status"), AddonOrders.OPEN, true)) {
R.raise(new DomainException(F.__("حُسم هذا الطلب من قبل — لا يُفعَّل ثانيةً.")));
}
if (((R.num(R.prop($order, "amount")) > 0) && !R.same((await R.call(Invoice.query().whereKey((R.prop($order, "invoice_id") ?? 0)), "value", ["status"])), Billing.PAID))) {
R.raise(new DomainException(F.__("لا تُفعَّل إضافةٌ مدفوعةٌ قبل سداد فاتورتها.")));
}
$today = R.call(F.now(), "startOfDay", []);
if ((R.same(R.prop($order, "kind"), AddonOrders.KIND_RENEWAL) && R.t(R.prop($order, "business_addon_id")))) {
$row = (await R.call(R.call(BusinessAddon.query().whereKey(R.prop($order, "business_addon_id")), "lockForUpdate", []), "firstOrFail", []));
if ((R.prop($row, "cancelled_at") != null)) {
R.raise(new DomainException(F.__("أُلغيت الإضافة قبل سداد تجديدها — لا تُمدّ.")));
}
$from = ((R.t(R.prop($row, "ends_at")) && R.t(R.call(R.prop($row, "ends_at"), "isFuture", []))) ? R.call(R.prop($row, "ends_at"), "copy", []) : $today);
(await R.call($row, "update", [R.m(["ends_at", R.call(Billing.extend($from, R.prop($order, "cycle")), "toDateString", [])], ["unit_price", R.prop($order, "unit_price")])]));
} else {
$free = R.same(R.prop($order, "pricing"), Catalog.FREE);
$row = (await BusinessAddon.query().create(R.m(["business_id", R.prop($order, "business_id")], ["subscription_addon_id", R.prop($order, "subscription_addon_id")], ["quantity", R.prop($order, "quantity")], ["source", BusinessAddon.PURCHASE], ["cycle", (R.t($free) ? null : R.prop($order, "cycle"))], ["unit_price", R.num((R.prop($order, "unit_price") ?? 0))], ["starts_at", R.call($today, "toDateString", [])], ["ends_at", (R.t($free) ? null : R.call(Billing.extend($today, R.prop($order, "cycle")), "toDateString", []))], ["renews", !R.t($free)], ["created_by", R.prop($order, "requested_by")])));
}
(await R.call($order, "update", [R.m(["status", AddonOrders.PAID], ["open_key", null], ["decided_at", F.now()], ["business_addon_id", R.prop($row, "id")])]));
Entitlements.flush();
(await Activity.log("updated", ((("فُعّلت إضافة «" + R.s(R.prop((await R.prop($order, "addon")), "name"))) + "»") + R.s((R.t(R.prop($row, "ends_at")) ? (" حتى " + R.s(R.call(R.prop($row, "ends_at"), "format", ["Y-m-d"]))) : ""))), R.m(["business_id", null], ["subject_id", R.prop($order, "business_id")], ["subject_type", "business"])));
return $row;
  }

  static async activeFor($business: any, $addon: any): Promise<any> {

return (await R.call(R.call(R.call(R.call(BusinessAddon.query().where("business_id", R.prop($business, "id")), "where", ["subscription_addon_id", R.prop($addon, "id")]), "active", []), "orderByDesc", ["ends_at"]), "first", []));
  }

  static async approve($order: any, $unitPrice: any = null, $note: any = null): Promise<any> {
if ($unitPrice != null) $unitPrice = R.num($unitPrice); if ($note != null) $note = R.s($note); 
return (await DB.transaction((($order$0: any): any => (async () => { let $unit: any, $amount: any, $invoice: any; let $order: any = R.cp($order$0); $order = (await R.call(R.call(AddonOrder.query().whereKey(R.prop($order, "id")), "lockForUpdate", []), "firstOrFail", []));
if (!R.same(R.prop($order, "status"), AddonOrders.REQUESTED)) {
R.raise(new DomainException(F.__("هذا الطلب ليس بانتظار الاعتماد.")));
}
$unit = ((R.prop($order, "unit_price") == null) ? null : R.num(R.prop($order, "unit_price")));
if ((($unitPrice != null) && (($unit == null) || (F.abs((R.num($unitPrice) - R.num($unit))) > 0.0005)))) {
if ((R.cmp($unitPrice, 0) < 0)) {
R.raise(new DomainException(F.__("السعر لا يكون سالبًا.")));
}
if ((($unit != null) && (F.mb_strlen(F.trim(R.s($note))) < 5))) {
R.raise(new DomainException(F.__("اكتب سبب تغيير السعر المثبَّت.")));
}
$unit = F.round($unitPrice, 3);
}
if (($unit == null)) {
R.raise(new DomainException(F.__("«حسب الطلب» تحتاج سعرًا معتمدًا قبل إصدار فاتورتها.")));
}
$amount = F.round((R.num($unit) * R.int(R.prop($order, "quantity"))), 3);
(await R.call($order, "update", [R.m(["unit_price", $unit], ["amount", $amount], ["note", (F.filled($note) ? F.mb_substr(F.trim(R.s($note)), 0, 500) : (await R.prop($order, "note")))])]));
(await IntegrationApps.assertSubscribed((await R.prop($order, "business")), (await R.prop($order, "addon"))));
if ((R.cmp($amount, 0) <= 0)) {
(await AddonOrders.activate($order));
} else {
$invoice = (await AddonOrders.invoice($order, $amount));
(await R.call($order, "update", [R.m(["status", AddonOrders.INVOICED], ["invoice_id", R.prop($invoice, "id")])]));
(await UnifiedAgreement.prepareAddendum($invoice));
}
(await Activity.log("updated", ((("اعتمد طلب الإضافة «" + R.s(R.prop((await R.prop($order, "addon")), "name"))) + "» بمبلغ ") + F.number_format($amount, 3)), R.m(["business_id", null], ["subject_id", R.prop($order, "business_id")], ["subject_type", "business"])));
return (await R.call($order, "fresh", [])); }))(R.cp($order))));
  }

  static async cancel($order: any, $why: any = null): Promise<any> {
if ($why != null) $why = R.s($why); 
return (await DB.transaction((($order$0: any): any => (async () => { let $invoice: any; let $order: any = R.cp($order$0); $order = (await R.call(R.call(AddonOrder.query().whereKey(R.prop($order, "id")), "lockForUpdate", []), "firstOrFail", []));
if (!F.in_array(R.prop($order, "status"), AddonOrders.OPEN, true)) {
R.raise(new DomainException(F.__("لا يُلغى إلّا طلبٌ لم يُسدَّد.")));
}
if (R.t(R.prop($order, "invoice_id"))) {
$invoice = (await R.call(R.call(Invoice.query().whereKey(R.prop($order, "invoice_id")), "lockForUpdate", []), "first", []));
if ((R.t($invoice) && R.same(R.prop($invoice, "status"), Billing.PAID))) {
R.raise(new DomainException(F.__("سُدّدت فاتورة هذا الطلب — لا يُلغى.")));
}
if ((R.t($invoice) && R.t(R.prop($invoice, "signup_document_id")))) {
R.raise(new DomainException(F.__("هذه الإضافة على فاتورةٍ مجمَّعة لطلب تسجيل — تُلغى الفاتورة كلُّها لا إضافةٌ منها.")));
}
if ((R.t($invoice) && R.t((await R.call(R.call(R.call(AddonOrder.query().where("invoice_id", R.prop($invoice, "id")), "where", ["id", "<>", R.prop($order, "id")]), "whereIn", ["status", AddonOrders.OPEN]), "exists", []))))) {
R.raise(new DomainException(F.__("هذه الإضافة على فاتورةٍ واحدةٍ مع إضافاتٍ أخرى (:n) — ألغِ الطلبات كلَّها وأصدر فاتورةً بما بقي.", R.m(["n", R.prop($invoice, "number")]))));
}
(await R.call($invoice, "update", [R.m(["status", Billing.CANCELLED])], true));
if (R.t($invoice)) {
(await UnifiedAgreement.supersedeForInvoice($invoice, R.l(R.int(R.prop($order, "id")))));
}
}
(await R.call($order, "update", [R.m(["status", AddonOrders.CANCELLED], ["open_key", null], ["decided_at", F.now()], ["note", (F.filled($why) ? F.mb_substr(F.trim(R.s($why)), 0, 500) : (await R.prop($order, "note")))])]));
(await Activity.log("deleted", (("أُلغي طلب الإضافة «" + R.s(R.prop((await R.prop($order, "addon")), "name"))) + "»"), R.m(["business_id", null], ["subject_id", R.prop($order, "business_id")], ["subject_type", "business"])));
return (await R.call($order, "fresh", [])); }))(R.cp($order))));
  }

  static async invoice($order: any, $amount: any): Promise<any> {
let $addon: any; $amount = R.num($amount); 
$addon = (await R.prop($order, "addon"));
return (await PlatformPaper.freeze((await Invoice.query().create(R.m(["number", (await Billing.nextNumber(R.int(R.prop($order, "business_id"))))], ["business_id", R.prop($order, "business_id")], ["plan_id", null], ["amount", $amount], ["issued_at", F.now()], ["status", Billing.UNPAID], ["kind", Billing.KIND_ADDON], ["note", F.mb_substr(((((R.s(R.prop($addon, "name")) + R.s(((R.int(R.prop($order, "quantity")) > 1) ? (" × " + R.s(R.prop($order, "quantity"))) : ""))) + " — ") + R.s(Catalog.cycleLabel(R.prop($order, "cycle")))) + R.s((R.same(R.prop($order, "kind"), AddonOrders.KIND_RENEWAL) ? " (تجديد)" : ""))), 0, 160)]))), (R.same(R.prop($order, "kind"), AddonOrders.KIND_RENEWAL) ? "addon_renewal" : "addon"), R.l((await AddonOrders.paperLine($order, ((await PlatformInvoiceDesign.language()) === "en")))), R.prop($order, "cycle")));
  }

  static async modeFor($business: any, $addon: any): Promise<any> {

if (!R.t(R.prop($business, "plan_id"))) {
return null;
}
return (await R.call(R.call(R.call(DB.table("subscription_addon_plans"), "where", ["subscription_addon_id", R.prop($addon, "id")]), "where", ["plan_id", R.prop($business, "plan_id")]), "value", ["mode"]));
  }

  static async offeredTo($business: any, $addon: any): Promise<any> {
let $strict: any; 
$strict = (await Agreement.strictIntegrations($business));
return ((F.in_array(R.prop($addon, "capability"), Catalog.INTEGRATIONS, true)) ? $strict : (R.same(R.prop($addon, "capability"), Catalog.OWN_NUMBER)) ? !R.t($strict) : true);
  }

  static async onInvoice($business: any, $addon: any, $cycle: any, $quantity: any, $unitPrice: any, $invoice: any, $by: any = null, $frozenPricing: any = null): Promise<any> {
$cycle = R.s($cycle); $quantity = R.int($quantity); $unitPrice = R.num($unitPrice); if ($frozenPricing != null) $frozenPricing = R.s($frozenPricing); 
if (!R.same(R.int(R.prop($invoice, "business_id")), R.int(R.prop($business, "id")))) {
R.raise(new DomainException(F.__("فاتورةٌ لمتجرٍ آخر.")));
}
if (!F.in_array($cycle, Catalog.CYCLES, true)) {
R.raise(new DomainException(F.__("اختر دورةً شهريّةً أو نصف سنويّةٍ أو سنويّة.")));
}
if ((($frozenPricing == null) && R.same((await AddonOrders.modeFor($business, $addon)), Catalog.INCLUDED))) {
R.raise(new DomainException(F.__("«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.", R.m(["n", R.prop($addon, "name")]))));
}
$quantity = (R.t(Catalog.counted(R.prop($addon, "unit"))) ? $quantity : 1);
if ((((R.cmp($quantity, 1) < 0) || (R.cmp($quantity, Catalog.MAX_QUANTITY) > 0)) || (R.cmp($unitPrice, 0) < 0))) {
R.raise(new DomainException(F.__("العدد بين 1 و:max.", R.m(["max", Catalog.MAX_QUANTITY]))));
}
return (await DB.transaction((async () => { let $order: any; $order = (await AddonOrder.query().create(R.m(["business_id", R.prop($business, "id")], ["subscription_addon_id", R.prop($addon, "id")], ["kind", AddonOrders.KIND_NEW], ["cycle", $cycle], ["pricing", (F.in_array($frozenPricing, Catalog.PRICING, true) ? $frozenPricing : R.prop($addon, "pricing"))], ["quantity", $quantity], ["unit_price", F.round($unitPrice, 3)], ["amount", F.round((R.num($unitPrice) * R.num($quantity)), 3)], ["status", AddonOrders.INVOICED], ["open_key", ((("new:" + R.s(R.prop($business, "id"))) + ":") + R.s(R.prop($addon, "id")))], ["invoice_id", R.prop($invoice, "id")], ["requested_by", R.prop($by, "id")], ["requested_by_name", R.prop($by, "name")])));
(await Activity.log("created", ((("أُضيفت إضافة «" + R.s(R.prop($addon, "name"))) + "» إلى فاتورة طلب التسجيل ") + R.s(R.prop($invoice, "number"))), R.m(["business_id", R.prop($business, "id")], ["subject_id", R.prop($order, "id")], ["subject_type", "addon_order"])));
return $order; })));
  }

  static async orderFor($business: any, $addon: any, $cycle: any, $quantity: any, $by: any, $unitPrice: any = null, $note: any = null): Promise<any> {
$cycle = R.s($cycle); $quantity = R.int($quantity); if ($unitPrice != null) $unitPrice = R.num($unitPrice); if ($note != null) $note = R.s($note); 
return (await DB.transaction((async () => { let _t1c1: any, $order: any, $created: any; (_t1c1 = (await AddonOrders.request($business, $addon, $cycle, $quantity, $by)), $order = R.at(_t1c1, "order"), $created = R.at(_t1c1, "created"), _t1c1);
if (!R.t($created)) {
R.raise(new DomainException(F.__("لـ«:n» طلبٌ مفتوحٌ لهذا المتجر — اعتمده أو ألغِه من قائمة الطلبات.", R.m(["n", R.prop($addon, "name")]))));
}
return (await AddonOrders.approve($order, $unitPrice, $note)); })));
  }

  static async paperLine($order: any, $english: any): Promise<any> {
let $addon: any, _t1: any, $name: any; $english = R.t($english); 
$addon = (await R.prop($order, "addon"));
$name = (R.t($english) ? (R.t(_t1 = R.prop($addon, "name_en")) ? _t1 : R.prop($addon, "name")) : R.prop($addon, "name"));
return R.m(["type", "addon"], ["code", R.prop($addon, "code")], ["capability", R.prop($addon, "capability")], ["name", (R.s($name) + R.s((R.same(R.prop($order, "kind"), AddonOrders.KIND_RENEWAL) ? (" — " + R.s((await PlatformPaper.worded("تجديد الدورة")))) : "")))], ["quantity", R.int(R.prop($order, "quantity"))], ["unit", R.num(R.prop($order, "unit_price"))]);
  }

  static async quoteOnly($business: any, $addon: any): Promise<any> {

return (R.same(R.prop($addon, "pricing"), Catalog.QUOTE) && R.t((await AddonOrders.separateIntegration($business, $addon))));
  }

  static async request($business: any, $addon: any, $cycle: any, $quantity: any = 1, $by: any = null): Promise<any> {
let $mode: any, $active: any, _t1: any, $unit: any, $key: any, $e: any, $open: any; $cycle = R.s($cycle); $quantity = R.int($quantity); 
if ((!R.t(PricingPolicy.isAddons($business)) && !R.t((await AddonOrders.separateIntegration($business, $addon))))) {
R.raise(new DomainException(F.__("متجرك على سياسة الاشتراك السابقة — ميزاتُه كما هي، والإضافاتُ للمتاجر الجديدة. تواصل مع أبعاد لأيّ تعديل.")));
}
if (((!R.t(R.prop($addon, "for_sale")) || !R.t(R.prop($addon, "for_new_merchants"))) || !R.t((await AddonOrders.offeredTo($business, $addon))))) {
R.raise(new DomainException(F.__("هذه الإضافة لا تُباع الآن.")));
}
IntegrationApps.assertSellable($addon);
if (!R.t((await IntegrationApps.fitsSectors($addon, (await Sectors.of($business)))))) {
R.raise(new DomainException(F.__("«:n» لا تُباع في قطاع الشركة.", R.m(["n", R.prop($addon, "name")]))));
}
$mode = (await AddonOrders.modeFor($business, $addon));
if (R.same($mode, Catalog.INCLUDED)) {
R.raise(new DomainException(F.__("«:n» مشمولةٌ في باقتك — لا تُشترى مرّتين.", R.m(["n", R.prop($addon, "name")]))));
}
if (!R.same($mode, Catalog.ELIGIBLE)) {
R.raise(new DomainException(F.__("«:n» لا تُباع في باقتك.", R.m(["n", R.prop($addon, "name")]))));
}
if (!F.in_array($cycle, Catalog.CYCLES, true)) {
R.raise(new DomainException(F.__("اختر دورةً شهريّةً أو نصف سنويّةٍ أو سنويّة.")));
}
$quantity = (R.t(Catalog.counted(R.prop($addon, "unit"))) ? $quantity : 1);
if (((R.cmp($quantity, 1) < 0) || (R.cmp($quantity, Catalog.MAX_QUANTITY) > 0))) {
R.raise(new DomainException(F.__("العدد بين 1 و:max.", R.m(["max", Catalog.MAX_QUANTITY]))));
}
if ((!R.t(Catalog.counted(R.prop($addon, "unit"))) && R.t(($active = (await AddonOrders.activeFor($business, $addon)))))) {
R.raise(new DomainException(F.__("«:n» مفعّلةٌ لمتجرك:until.", R.m(["n", R.prop($addon, "name")], ["until", (R.t(R.prop($active, "ends_at")) ? (" " + R.s(F.__("حتى :d", R.m(["d", R.call(R.prop($active, "ends_at"), "format", ["Y-m-d"])])))) : "")]))));
}
$unit = (_t1 = R.prop($addon, "pricing"), (R.same(_t1, Catalog.QUOTE)) ? null : (R.same(_t1, Catalog.FREE)) ? 0 : Catalog.unitPrice($addon, $cycle));
if ((R.same(R.prop($addon, "pricing"), Catalog.PAID) && !(R.cmp($unit, 0) > 0))) {
R.raise(new DomainException(F.__("«:n» لم تُسعَّر بعد — تواصل مع أبعاد.", R.m(["n", R.prop($addon, "name")]))));
}
$key = ((("new:" + R.s(R.prop($business, "id"))) + ":") + R.s(R.prop($addon, "id")));
try {
return (await DB.transaction((async () => { let $open: any, $order: any; (await R.call(R.call(Business.query().whereKey(R.prop($business, "id")), "lockForUpdate", []), "first", []));
if (R.t(($open = (await R.call(AddonOrder.query().where("open_key", $key), "first", []))))) {
return R.m(["order", $open], ["created", false]);
}
$order = (await AddonOrder.query().create(R.m(["business_id", R.prop($business, "id")], ["subscription_addon_id", R.prop($addon, "id")], ["kind", AddonOrders.KIND_NEW], ["cycle", $cycle], ["pricing", R.prop($addon, "pricing")], ["quantity", $quantity], ["unit_price", $unit], ["amount", (($unit == null) ? null : F.round((R.num($unit) * R.num($quantity)), 3))], ["status", AddonOrders.REQUESTED], ["open_key", $key], ["requested_by", R.prop($by, "id")], ["requested_by_name", R.prop($by, "name")])));
(await Activity.log("created", ((((("طلب إضافة الاشتراك «" + R.s(R.prop($addon, "name"))) + "»") + R.s(((R.cmp($quantity, 1) > 0) ? (" × " + R.s($quantity)) : ""))) + " — ") + R.s(Catalog.cycleLabel($cycle))), R.m(["business_id", R.prop($business, "id")], ["subject_id", R.prop($order, "id")], ["subject_type", "addon_order"])));
return R.m(["order", (await R.call($order, "fresh", []))], ["created", true]); })));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "Illuminate\\Database\\QueryException")) {
$e = err;
if (R.t(($open = (await R.call(AddonOrder.query().where("open_key", $key), "first", []))))) {
return R.m(["order", $open], ["created", false]);
}
R.raise($e);
} else throw err
}
  }

  static async separateIntegration($business: any, $addon: any): Promise<any> {

return (F.in_array(R.prop($addon, "capability"), Catalog.INTEGRATIONS, true) && R.t((await Agreement.strictIntegrations($business))));
  }

  static async settle($invoice: any): Promise<any> {
let $orders: any, $order: any; 
$orders = (await R.call(R.call(R.call(AddonOrder.query().where("invoice_id", R.prop($invoice, "id")), "where", ["status", AddonOrders.INVOICED]), "lockForUpdate", []), "get", []));
L1: for (const [, v1] of R.each($orders)) {
$order = v1;
if (!R.same(R.int(R.prop($order, "business_id")), R.int(R.prop($invoice, "business_id")))) {
R.raise(new DomainException(F.__("طلب هذه الفاتورة لمتجرٍ آخر، فلم يُسجَّل السداد.")));
}
(await AddonOrders.activate($order));
}
  }
}
R.register(AddonOrders)
