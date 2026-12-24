// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { BusinessTypes } from './BusinessTypes.js'
import { ActivityLog } from './ActivityLog.js'
import { Business } from './Business.js'
import { FixedAsset } from './FixedAsset.js'
import { BankAccount } from './BankAccount.js'
import { Bank } from './Bank.js'
import { DemoChemicals } from './DemoChemicals.js'
import { Branch } from './Branch.js'
import { Plan } from './Plan.js'
import { User } from './User.js'
import { Customer } from './Customer.js'
import { CustomerAddress } from './CustomerAddress.js'
import { Currency } from './Currency.js'
import { JobTitle } from './JobTitle.js'
import { ExpenseType } from './ExpenseType.js'
import { DemoGuard } from './DemoGuard.js'
import { Expense } from './Expense.js'
import { DemoChemicalsYear } from './DemoChemicalsYear.js'
import { StockAdjustment } from './StockAdjustment.js'
import { Coupon } from './Coupon.js'
import { Review } from './Review.js'
import { PayrollRun } from './PayrollRun.js'
import { PayrollLine } from './PayrollLine.js'
import { Subscription } from './Subscription.js'
import { Invoice } from './Invoice.js'
import { Demo } from './Demo.js'
import { Product } from './Product.js'
import { BranchStock } from './BranchStock.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { PaymentMethods } from './PaymentMethods.js'
import { Order } from './Order.js'
import { Transaction } from './Transaction.js'
import { Roles } from './Roles.js'
import { Supplier } from './Supplier.js'
import { R, F, RuntimeException, Hash, DB, Schema } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'

export class DemoStore {
  static fqcn = "App\\Support\\DemoStore"
  static get SIZES(): any { return R.once(this, 'SIZES', () => R.m(["صغير", R.m(["products", 40], ["customers", 60], ["orders", 250], ["months", 6], ["suppliers", 6])], ["متوسط", R.m(["products", 120], ["customers", 250], ["orders", 1200], ["months", 12], ["suppliers", 12])], ["كبير", R.m(["products", 300], ["customers", 700], ["orders", 3500], ["months", 18], ["suppliers", 20])])) }
  static get PROFILES(): any { return R.once(this, 'PROFILES', () => R.m(["ورود", "محل ورود"], ["مواد كيميائية", BusinessTypes.CHEMICALS])) }
  static get PASSWORD(): any { return R.once(this, 'PASSWORD', () => "abaad@12345") }
  static get DEMO_EMAIL(): any { return R.once(this, 'DEMO_EMAIL', () => "demo@gmail.com") }
  static get CITIES(): any { return R.once(this, 'CITIES', () => R.l("مسقط", "صلالة", "صحار", "نزوى", "صور", "البريمي", "الرستاق", "إبراء")) }
  static get FIRST(): any { return R.once(this, 'FIRST', () => R.l("سالم", "أحمد", "خالد", "ناصر", "يوسف", "سعيد", "راشد", "حمد", "ماجد", "طلال", "نورة", "ريم", "مها", "هدى", "أسماء", "فاطمة", "شيماء", "لطيفة", "عائشة", "منى")) }
  static get LAST(): any { return R.once(this, 'LAST', () => R.l("الحارثي", "البلوشي", "الشعيلي", "الكندي", "المعمري", "الرواحي", "السيابي", "الهنائي", "العامري", "البوسعيدي", "الزدجالي", "الغيثي")) }
  static get DEMO_CASHIER_EMAIL(): any { return R.once(this, 'DEMO_CASHIER_EMAIL', () => "demo-cashier@gmail.com") }
  business: any
  size: any
  login: any

  constructor($business: any, $size: any, $login: any = null) {
void $size; void $login; this.business = $business; this.size = $size; this.login = $login; 
F.mt_srand((R.num(R.prop($business, "id")) * 7919));
  }

  async activity($staff: any): Promise<any> {
let $bid: any, $acts: any, $i: any, $action: any, $desc: any, $icon: any, $color: any, $at: any; 
$bid = R.prop(this.business, "id");
$acts = R.l(R.l("checkout", "أتمّ بيعًا بقيمة 24.500 ر.ع", "shopping-cart", "success"), R.l("created", "أضاف منتجًا جديدًا", "plus-circle", "success"), R.l("status", "غيّر حالة طلب إلى جاهز", "refresh-cw", "warning"), R.l("created", "سجّل مصروف إيجار", "plus-circle", "success"), R.l("settings", "حدّث إعدادات المتجر", "settings", "primary"), R.l("created", "اعتمد مسيرة رواتب", "check-circle", "success"), R.l("deleted", "حذف صنفًا من الكتالوج", "trash-2", "danger"));
L1: for (const [k1, v1] of R.each($acts)) {
$i = k1;
$action = R.at(v1, 0); $desc = R.at(v1, 1); $icon = R.at(v1, 2); $color = R.at(v1, 3);
$at = R.call(F.now(), "subHours", [(R.num($i) * 5)]);
(await ActivityLog.query().create(R.m(["business_id", $bid], ["user_name", R.prop(R.at($staff, (R.int($i) % R.int(F.count($staff)))), "name")], ["action", $action], ["description", $desc], ["icon", $icon], ["color", $color], ["ip", "127.0.0.1"], ["created_at", $at], ["updated_at", $at])));
}
  }

  static async all(): Promise<any> {

return (await R.call(R.call((await R.call(Business.query(), "demo", [])), "orderBy", ["id"]), "get", []));
  }

  async assets($from: any): Promise<any> {
let $bid: any, $assets: any, $i: any, $name: any, $category: any, $cost: any, $life: any, $at: any; 
$bid = R.prop(this.business, "id");
$assets = R.l(R.l("ثلاجة عرض", "أجهزة", 1450, 60), R.l("سيارة توصيل", "مركبات", 6800, 84), R.l("أثاث المعرض", "أثاث", 2300, 120), R.l("نظام نقاط بيع", "أجهزة", 980, 48), R.l("مكيّفات", "أجهزة", 1600, 96));
L2: for (const [k2, v2] of R.each($assets)) {
$i = k2;
$name = R.at(v2, 0); $category = R.at(v2, 1); $cost = R.at(v2, 2); $life = R.at(v2, 3);
$at = R.call(R.call($from, "copy", []), "addDays", [(R.num($i) * 12)]);
(await FixedAsset.query().create(R.m(["business_id", $bid], ["name", $name], ["code", ("FA-" + R.s(F.str_pad(R.s(R.add($i, 1)), 3, "0", 0)))], ["category", $category], ["purchased_at", R.call($at, "toDateString", [])], ["cost", $cost], ["salvage_value", F.round((R.num($cost) * 0.1), 3)], ["life_months", $life], ["method", "قسط ثابت"], ["accumulated", 0], ["status", "قيد الاستخدام"])));
(await Ledger.post($bid, ("شراء أصل: " + R.s($name)), R.l(R.m(["account", "fixed_assets"], ["debit", $cost]), R.m(["account", "bank"], ["credit", $cost])), $at, "أصول"));
}
  }

  async bank($registered: any): Promise<any> {
let $account: any, $bank: any; 
$account = (await Ledger.account(R.prop(this.business, "id"), "bank"));
$bank = (await BankAccount.query().create(R.m(["business_id", R.prop(this.business, "id")], ["account_id", R.prop($account, "id")], ["label", "بنك مسقط — الجاري"], ["bank_name", "بنك مسقط"], ["account_name", (R.same(R.prop(this.business, "type"), BusinessTypes.CHEMICALS) ? R.prop(this.business, "name") : "متجر أبعاد")], ["iban", "OM12 0018 0000 1234 5678 9012"], ["opening_balance", (R.same(R.prop(this.business, "type"), BusinessTypes.CHEMICALS) ? 80000 : 12500)], ["opening_date", R.call($registered, "toDateString", [])], ["active", true], ["is_primary", true])));
(await Bank.syncOpening($bank));
  }

  static branchNames($type: any = null): any {
if ($type != null) $type = R.s($type); 
return (R.same($type, BusinessTypes.CHEMICALS) ? DemoChemicals.branchNames() : R.l("الفرع الرئيسي", "فرع القرم"));
  }

  async branches(): Promise<any> {

return R.call((await R.call(F.collect(DemoStore.branchNames(R.prop(this.business, "type"))), "map", [(async ($n: any, $i: any) => (await Branch.query().create(R.m(["business_id", R.prop(this.business, "id")], ["name", $n], ["phone", ("+968 2400000" + R.s($i))], ["address", R.at(DemoStore.CITIES, $i)]))))])), "all", []);
  }

  static async cashierEmail($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DemoStore.freeEmail(DemoStore.DEMO_CASHIER_EMAIL, ("" + "demo" + R.s($businessId) + "-cashier@gmail.com")));
  }

  static async create($name: any, $size: any = "متوسط", $profile: any = "ورود", $ownerEmail: any = null, $ownerPassword: any = null): Promise<any> {
let $type: any, $spec: any, $plan: any, $registered: any, $business: any, $login: any; $name = R.s($name); $size = R.s($size); $profile = R.s($profile); if ($ownerEmail != null) $ownerEmail = R.s($ownerEmail); if ($ownerPassword != null) $ownerPassword = R.s($ownerPassword); 
$type = (R.at(DemoStore.PROFILES, $profile) ?? R.at(DemoStore.PROFILES, "ورود"));
$spec = DemoStore.spec($size, $type);
$plan = ((await R.call(Plan.query().where("name", "الباقة الاحترافية"), "first", [])) ?? (await Plan.query().first()));
$registered = R.call(R.call(R.call(F.now(), "startOfMonth", []), "subMonths", [R.at($spec, "months")]), "addDays", [8]);
$business = (await Business.query().create(R.m(["name", $name], ["is_demo", true], ["type", $type], ["owner_name", "سالم الحارثي"], ["phone", "+968 90000000"], ["country", "عُمان"], ["city", "مسقط"], ["address", "مسقط — عُمان"], ["plan_id", R.prop($plan, "id")], ["status", "نشط"], ["branches_count", F.count(DemoStore.branchNames($type))], ["starts_at", $registered], ["ends_at", DemoStore.renewsAt($registered)])));
$login = null;
if (($ownerEmail != null)) {
$ownerEmail = F.mb_strtolower(F.trim($ownerEmail));
if (R.t((await R.call(User.query().where("email", $ownerEmail), "exists", [])))) {
R.raise(new RuntimeException(F.__("البريد :email مستخدمٌ لحسابٍ آخر.", R.m(["email", $ownerEmail]))));
}
$login = R.l($ownerEmail, (await Hash.make(($ownerPassword ?? DemoStore.PASSWORD))));
}
(await R.call($business, "update", [R.m(["email", (R.at($login, 0) ?? (await DemoStore.ownerEmail(R.prop($business, "id"))))])]));
(await R.call(new DemoStore($business, $spec, $login), "fill", [$registered, $plan]));
return (await R.call($business, "refresh", []));
  }

  async customers(): Promise<any> {
let $bid: any, $customers: any, $i: any, $name: any, $c: any; 
$bid = R.prop(this.business, "id");
$customers = R.l();
L3: for (($i = 0); (R.cmp($i, R.at(this.size, "customers")) < 0); (($i = R.num($i) + 1) - 1)) {
$name = ((R.s(R.at(DemoStore.FIRST, (R.int($i) % R.int(F.count(DemoStore.FIRST))))) + " ") + R.s(R.at(DemoStore.LAST, (R.int(F.intdiv($i, F.count(DemoStore.FIRST))) % R.int(F.count(DemoStore.LAST))))));
$customers = R.put($customers, [R.NEXT], R.cp(($c = (await Customer.query().create(R.m(["business_id", $bid], ["name", $name], ["phone", ("+9689" + R.s(F.str_pad(R.s(F.mt_rand(0, 9999999)), 7, "0", 0)))], ["email", (("demo.customer" + R.s(R.add($i, 1))) + "@example.om")], ["points", F.mt_rand(0, 900)], ["address", R.at(DemoStore.CITIES, (R.int($i) % R.int(F.count(DemoStore.CITIES))))], ["tax_number", (((R.int($i) % R.int(9)) === 0) ? ("OM" + R.s(F.mt_rand(100000, 999999))) : null)]))))));
(await CustomerAddress.query().create(R.m(["customer_id", R.prop($c, "id")], ["label", "المنزل"], ["city", R.at(DemoStore.CITIES, (R.int($i) % R.int(F.count(DemoStore.CITIES))))], ["area", ("حي " + R.s((1 + (R.int($i) % R.int(12)))))], ["street", ("شارع " + R.s((1 + (R.int($i) % R.int(40)))))], ["is_default", true])));
}
return $customers;
  }

  async defaults(): Promise<any> {
let $bid: any, $name: any, $desc: any; 
$bid = R.prop(this.business, "id");
(await Currency.query().create(R.m(["business_id", $bid], ["code", "OMR"], ["name", "ريال عماني"], ["symbol", "ر.ع"], ["rate", 1], ["is_base", true], ["active", true])));
(await JobTitle.seedDefaults($bid));
L4: for (const [k4, v4] of R.each(R.m(["إيجار", "إيجار المحل والمستودعات"], ["كهرباء وماء", "فواتير الكهرباء والمياه"], ["تسويق", "الإعلانات والحملات"], ["صيانة", "صيانة المعدات والمحل"], ["نقل وتوصيل", "مصاريف الشحن"], ["اتصالات", "الهاتف والإنترنت"], ["قرطاسية", "مستلزمات مكتبية"]))) {
$name = k4;
$desc = v4;
(await ExpenseType.query().create(R.m(["business_id", $bid], ["name", $name], ["description", $desc])));
}
  }

  static async destroy($business: any): Promise<any> {

DemoGuard.assertDemo($business);
(await DemoStore.wipe($business, false));
  }

  async expenses($from: any): Promise<any> {
let $bid: any, $types: any, $months: any, $m: any, $month: any, $i: any, $type: any, $amount: any, $at: any, $paid: any; 
$bid = R.prop(this.business, "id");
$types = R.call((await R.call(ExpenseType.query().where("business_id", $bid), "pluck", ["name"])), "all", []);
$months = R.at(this.size, "months");
L5: for (($m = $months); (R.cmp($m, 0) >= 0); (($m = R.num($m) + -1) - -1)) {
$month = R.call(R.call(F.now(), "startOfMonth", []), "subMonths", [$m]);
if (R.t(R.call($month, "lt", [R.call(R.call($from, "copy", []), "startOfMonth", [])]))) {
continue L5;
}
L6: for (const [k6, v6] of R.each($types)) {
$i = k6;
$type = v6;
$amount = F.round(R.div(R.num(F.mt_rand(2000, 90000)), 100), 3);
$at = R.call(R.call($month, "copy", []), "addDays", [(2 + (R.num($i) * 3))]);
if (R.t(R.call($at, "isFuture", []))) {
continue L6;
}
$paid = !(($m === 0) && ((R.int($i) % R.int(3)) === 0));
(await Expense.query().create(R.m(["business_id", $bid], ["reference", ((("EXP-" + R.s(R.call($at, "format", ["Ym"]))) + "-") + R.s(F.str_pad(R.s(R.add($i, 1)), 3, "0", 0)))], ["type", $type], ["description", ((R.s($type) + " — ") + R.s(R.call($at, "translatedFormat", ["F Y"])))], ["amount", $amount], ["method", (R.t((R.int($i) % R.int(2))) ? "تحويل" : "نقدي")], ["employee_name", "ريم الكندي"], ["spent_at", $at], ["due_date", R.call(R.call($at, "copy", []), "addDays", [15])], ["status", (R.t($paid) ? "مدفوع" : "غير مدفوع")])));
if (R.t($paid)) {
(await Ledger.post($bid, ("مصروف " + R.s($type)), R.l(R.m(["account", "other_expenses"], ["debit", $amount]), R.m(["account", (R.t((R.int($i) % R.int(2))) ? "bank" : "cash")], ["credit", $amount])), $at, "مصروفات"));
}
}
}
  }

  async fill($registered: any, $plan: any): Promise<any> {

DemoGuard.assertDemo(this.business);
(await DB.transaction((async () => { let $branches: any, $staff: any, $chem: any, $products: any, $customers: any, $suppliers: any, $year: any; $branches = (await this.branches());
$staff = (await this.staff($branches));
(await this.defaults());
(await Ledger.seedChart(R.prop(this.business, "id")));
(await this.bank($registered));
$chem = (R.same(R.prop(this.business, "type"), BusinessTypes.CHEMICALS) ? new DemoChemicals(this.business, this.size) : null);
(await R.call($chem, "settings", [], true));
$products = (R.t($chem) ? (await R.call($chem, "products", [$branches])) : (await this.products($branches)));
$customers = (R.t($chem) ? (await R.call($chem, "customers", [])) : (await this.customers()));
$suppliers = (R.t($chem) ? (await R.call($chem, "suppliers", [])) : (await this.suppliers()));
if (R.t($chem)) {
$year = new DemoChemicalsYear(this.business, $chem, $branches, $products, $suppliers, $staff, this.size, $registered, (async ($period: any) => (await this.payrollMonth($staff, $period))));
(await R.call($year, "plan", [R.call($chem, "opening", [])]));
(await R.call($chem, "trade", [$year, $products, $customers, $staff, $registered]));
(await R.call($year, "run", []));
} else {
(await this.purchases($suppliers, $products, $registered));
(await this.sales($products, $customers, $staff, $branches, $registered));
(await this.expenses($registered));
(await this.payroll($staff, $registered));
(await this.assets($registered));
(await this.inventory($products, $staff, $branches, $registered));
(await this.marketing($products, $customers));
}
(await this.platform($plan, $registered));
(await this.activity($staff)); })));
  }

  static async freeEmail($preferred: any, $fallback: any): Promise<any> {
$preferred = R.s($preferred); $fallback = R.s($fallback); 
return (R.t((await R.call(User.query().where("email", $preferred), "exists", []))) ? $fallback : $preferred);
  }

  async inventory($products: any, $staff: any, $branches: any, $from: any): Promise<any> {
let $bid: any, $count: any, $reasons: any, $i: any, $p: any, $delta: any, $at: any, $value: any; 
$bid = R.prop(this.business, "id");
$count = F.max(6, F.intdiv(R.at(this.size, "products"), 6));
$reasons = R.l("تالف", "جرد", "هالك", "تصحيح", "مرتجع");
L7: for (($i = 0); (R.cmp($i, $count) < 0); (($i = R.num($i) + 1) - 1)) {
$p = R.at($products, (R.int((R.num($i) * 11)) % R.int(F.count($products))));
$delta = (((R.int($i) % R.int(3)) === 0) ? F.mt_rand(1, 12) : (-R.num(F.mt_rand(1, 8))));
$at = R.call(R.call($from, "copy", []), "addDays", [F.intdiv((R.num($i) * 300), F.max(1, $count))]);
if (R.t(R.call($at, "isFuture", []))) {
$at = R.call(F.now(), "subDays", [(R.int($i) % R.int(15))]);
}
$value = F.round((F.abs($delta) * R.num(R.prop($p, "cost"))), 3);
(await StockAdjustment.query().create(R.m(["business_id", $bid], ["branch_id", R.prop(R.at($branches, (R.int($i) % R.int(F.count($branches)))), "id")], ["product_id", R.prop($p, "id")], ["number", ("ADJ-" + R.s(F.str_pad(R.s(R.add($i, 1)), 5, "0", 0)))], ["quantity_delta", $delta], ["cost_at_time", R.prop($p, "cost")], ["reason", R.at($reasons, (R.int($i) % R.int(F.count($reasons))))], ["notes", "تعديلٌ في المتجر التجريبيّ"], ["created_by", R.prop(R.at($staff, 0), "id")], ["adjusted_at", $at])));
if ((R.cmp($value, 0) <= 0)) {
continue L7;
}
(await Ledger.post($bid, ("تعديل مخزون " + R.s(R.prop($p, "name"))), ((R.cmp($delta, 0) < 0) ? R.l(R.m(["account", "other_expenses"], ["debit", $value]), R.m(["account", "inventory"], ["credit", $value])) : R.l(R.m(["account", "inventory"], ["debit", $value]), R.m(["account", "other_income"], ["credit", $value]))), $at, "مخزون"));
}
  }

  async marketing($products: any, $customers: any): Promise<any> {
let $bid: any, $i: any, $code: any, $type: any, $value: any, $min: any, $max: any, $comments: any, $statuses: any, $count: any, $status: any, $slug: any; 
$bid = R.prop(this.business, "id");
L8: for (const [k8, v8] of R.each(R.l(R.l("WELCOME10", "نسبة", 10, 5, 200), R.l("EID2026", "نسبة", 15, 10, 500), R.l("FREESHIP", "مبلغ", 2, 15, 300), R.l("VIP20", "نسبة", 20, 30, 50), R.l("DEMO15", "نسبة", 15, 10, 150), R.l("SAVE5", "مبلغ", 5, 25, 100), R.l("BIGORDER25", "نسبة", 25, 100, 60)))) {
$i = k8;
$code = R.at(v8, 0); $type = R.at(v8, 1); $value = R.at(v8, 2); $min = R.at(v8, 3); $max = R.at(v8, 4);
(await Coupon.query().create(R.m(["business_id", $bid], ["code", $code], ["type", $type], ["value", $value], ["min_order", $min], ["max_uses", $max], ["used_count", F.mt_rand(0, F.intdiv($max, 2))], ["expires_at", R.call(F.now(), "addMonths", [R.add(3, $i)])], ["active", ($i !== 3)])));
}
$comments = R.l("خدمة ممتازة وتوصيل سريع، شكرًا لكم.", "الورد وصل طازجًا وبتغليفٍ جميل.", "الأسعار مناسبة والجودة جيدة.", "تأخّر الطلب قليلًا لكن النتيجة أعجبتني.", "أنصح بالتعامل معهم — تعاملٌ راقٍ.", "الباقة كانت أصغر ممّا توقّعت.");
$statuses = R.l("منشور", "منشور", "منشور", "معلّق", "مرفوض");
$count = F.min(40, F.count($customers));
L9: for (($i = 0); (R.cmp($i, $count) < 0); (($i = R.num($i) + 1) - 1)) {
$status = R.at($statuses, (R.int($i) % R.int(F.count($statuses))));
(await Review.query().create(R.m(["business_id", $bid], ["customer_id", R.prop(R.at($customers, $i), "id")], ["product_id", R.prop(R.at($products, (R.int((R.num($i) * 3)) % R.int(F.count($products)))), "id")], ["author_name", R.prop(R.at($customers, $i), "name")], ["rating", (((R.int($i) % R.int(7)) === 0) ? F.mt_rand(2, 3) : F.mt_rand(4, 5))], ["comment", R.at($comments, (R.int($i) % R.int(F.count($comments))))], ["status", $status], ["reply", ((($status === "منشور") && ((R.int($i) % R.int(3)) === 0)) ? "شكرًا لك، سعداء بخدمتك." : null)], ["replied_at", ((($status === "منشور") && ((R.int($i) % R.int(3)) === 0)) ? R.call(F.now(), "subDays", [$i]) : null)])));
}
$slug = (R.t((await R.call(R.call(Business.query().where("site_slug", "demo-flowers"), "whereKeyNot", [$bid]), "exists", []))) ? ("demo-flowers-" + R.s($bid)) : "demo-flowers");
(await R.call(Business.query().whereKey($bid), "update", [R.m(["site_slug", $slug])]));
  }

  static async ownerEmail($businessId: any): Promise<any> {
$businessId = R.int($businessId); 
return (await DemoStore.freeEmail(DemoStore.DEMO_EMAIL, ("" + "demo" + R.s($businessId) + "@gmail.com")));
  }

  async payroll($staff: any, $from: any): Promise<any> {
let $months: any, $m: any, $period: any; 
$months = F.min(6, R.at(this.size, "months"));
L10: for (($m = $months); (R.cmp($m, 1) >= 0); (($m = R.num($m) + -1) - -1)) {
$period = R.call(R.call(F.now(), "startOfMonth", []), "subMonths", [$m]);
if (R.t(R.call($period, "lt", [R.call(R.call($from, "copy", []), "startOfMonth", [])]))) {
continue L10;
}
(await this.payrollMonth($staff, $period));
}
  }

  async payrollMonth($staff: any, $period: any): Promise<any> {
let $bid: any, $gross: any, $deductions: any, $rows: any, $i: any, $u: any, $basic: any, $allow: any, $ded: any, $net: any, $run: any, $lineNet: any, $at: any; 
$bid = R.prop(this.business, "id");
$gross = 0;
$deductions = 0;
$rows = R.l();
L11: for (const [k11, v11] of R.each($staff)) {
$i = k11;
$u = v11;
$basic = R.num((R.prop($u, "basic_salary") ?? 0));
if ((R.cmp($basic, 0) <= 0)) {
continue L11;
}
$allow = R.num((R.prop($u, "allowances") ?? 0));
$ded = (((R.int($i) % R.int(4)) === 0) ? F.round((R.num($basic) * 0.02), 3) : 0);
$net = F.round((R.num(R.add($basic, $allow)) - R.num($ded)), 3);
$gross = R.add($gross, R.add($basic, $allow));
$deductions = R.add($deductions, $ded);
$rows = R.put($rows, [R.NEXT], R.l($u, $basic, $allow, $ded, $net));
}
if (!R.t($rows)) {
return null;
}
$net = F.round((R.num($gross) - R.num($deductions)), 3);
$run = (await PayrollRun.query().create(R.m(["business_id", $bid], ["number", ("PR-" + R.s(R.call($period, "format", ["Ym"])))], ["period", R.call($period, "toDateString", [])], ["status", "مصروفة"], ["gross", F.round(R.cp($gross), 3)], ["deductions", F.round(R.cp($deductions), 3)], ["net", $net], ["approved_at", R.call(R.call($period, "copy", []), "endOfMonth", [])], ["paid_at", R.call(R.call(R.call($period, "copy", []), "endOfMonth", []), "addDay", [])])));
L12: for (const [, v12] of R.each($rows)) {
$u = R.at(v12, 0); $basic = R.at(v12, 1); $allow = R.at(v12, 2); $ded = R.at(v12, 3); $lineNet = R.at(v12, 4);
(await PayrollLine.query().create(R.m(["payroll_run_id", R.prop($run, "id")], ["user_id", R.prop($u, "id")], ["employee_name", R.prop($u, "name")], ["basic", $basic], ["allowances", $allow], ["overtime", 0], ["deductions", $ded], ["net", $lineNet], ["payment_method", "تحويل بنكي"], ["paid", true], ["paid_at", R.call(R.call(R.call($period, "copy", []), "endOfMonth", []), "addDay", [])])));
}
$at = R.call(R.call($period, "copy", []), "endOfMonth", []);
(await Ledger.post($bid, ("رواتب " + R.s(R.call($period, "format", ["Y-m"]))), R.l(R.m(["account", "salaries"], ["debit", F.round(R.cp($gross), 3)]), R.m(["account", "salaries_payable"], ["credit", $net]), R.m(["account", "other_income"], ["credit", F.round(R.cp($deductions), 3)])), $at, "رواتب", null, null, $run));
(await Ledger.post($bid, ("صرف رواتب " + R.s(R.call($period, "format", ["Y-m"]))), R.l(R.m(["account", "salaries_payable"], ["debit", $net]), R.m(["account", "bank"], ["credit", $net])), R.call(R.call($at, "copy", []), "addDay", []), "رواتب"));
  }

  async platform($plan: any, $registered: any): Promise<any> {
let $bid: any, $i: any, $issued: any; 
$bid = R.prop(this.business, "id");
(await Subscription.query().create(R.m(["business_id", $bid], ["plan_id", R.prop($plan, "id")], ["starts_at", $registered], ["ends_at", DemoStore.renewsAt($registered)], ["amount", (R.prop($plan, "yearly_price") ?? 0)], ["payment_status", "مدفوع"], ["status", "نشط"])));
L13: for (($i = R.at(this.size, "months")); (R.cmp($i, 0) >= 0); (($i = R.num($i) + -1) - -1)) {
$issued = R.call(R.call(R.call(F.now(), "startOfMonth", []), "subMonths", [$i]), "addDays", [8]);
if (R.t(R.call($issued, "lt", [$registered]))) {
continue L13;
}
(await Invoice.query().create(R.m(["number", ((("DEMO-INV-" + R.s(R.call($issued, "format", ["Ymd"]))) + "-") + R.s($bid))], ["business_id", $bid], ["plan_id", R.prop($plan, "id")], ["amount", (R.prop($plan, "monthly_price") ?? 0)], ["issued_at", $issued], ["status", (($i === 0) ? "غير مدفوعة" : "مدفوعة")])));
}
  }

  async products($branches: any): Promise<any> {
let $bid: any, $names: any, $adjectives: any, $products: any, $i: any, $cost: any, $price: any, $qty: any, $p: any, $left: any, $k: any, $branch: any, $share: any; 
$bid = R.prop(this.business, "id");
$names = R.l("باقة ورد", "شتلة", "مزهرية", "صندوق هدايا", "بوكيه", "إكليل", "نبتة زينة", "سلة فواكه", "شمعة معطّرة", "بطاقة تهنئة", "تربة زراعية", "سماد", "مرشّة", "أصيص");
$adjectives = R.l("أحمر", "أبيض", "ملكي", "فاخر", "صغير", "كبير", "مستورد", "محلي", "مميّز", "كلاسيكي");
$products = R.l();
L14: for (($i = 0); (R.cmp($i, R.at(this.size, "products")) < 0); (($i = R.num($i) + 1) - 1)) {
$cost = F.round(R.div(R.num(F.mt_rand(500, 45000)), 100), 3);
$price = F.round((R.num($cost) * (1 + R.div(R.num(F.mt_rand(20, 85)), 100))), 3);
$qty = F.mt_rand(0, 260);
$products = R.put($products, [R.NEXT], R.cp(($p = (await Product.query().create(R.m(["business_id", $bid], ["name", ((((R.s(R.at($names, (R.int($i) % R.int(F.count($names))))) + " ") + R.s(R.at($adjectives, (R.int(F.intdiv($i, F.count($names))) % R.int(F.count($adjectives)))))) + " ") + R.s(R.add($i, 1)))], ["description", "صنفٌ من كتالوج المتجر التجريبيّ"], ["sku", ("DEMO-" + R.s(F.str_pad(R.s(R.add($i, 1)), 4, "0", 0)))], ["barcode", ("628" + R.s(F.str_pad(R.s(R.add(1000000, $i)), 10, "0", 0)))], ["price", $price], ["cost", $cost], ["quantity", $qty], ["alert_qty", F.mt_rand(5, 25)], ["tax", 5], ["discount", (((R.int($i) % R.int(11)) === 0) ? 10 : 0)], ["active", ((R.int($i) % R.int(17)) !== 0)], ["image", Demo.image(((("demo" + R.s($bid)) + "-") + R.s($i)))]))))));
$left = $qty;
L15: for (const [k15, v15] of R.each($branches)) {
$k = k15;
$branch = v15;
$share = (R.same($k, (F.count($branches) - 1)) ? $left : F.intdiv($qty, F.count($branches)));
(await BranchStock.query().create(R.m(["business_id", $bid], ["branch_id", R.prop($branch, "id")], ["product_id", R.prop($p, "id")], ["quantity", F.max(0, $share)])));
$left = R.num($left) - R.num($share);
}
}
return $products;
  }

  async purchases($suppliers: any, $products: any, $from: any): Promise<any> {
let $bid: any, $count: any, $i: any, $supplier: any, $at: any, $lines: any, $total: any, $k: any, $p: any, $qty: any, $po: any, $paid: any, $invoice: any; 
$bid = R.prop(this.business, "id");
$count = F.max(8, F.intdiv(R.at(this.size, "orders"), 20));
L16: for (($i = 0); (R.cmp($i, $count) < 0); (($i = R.num($i) + 1) - 1)) {
$supplier = R.at($suppliers, (R.int($i) % R.int(F.count($suppliers))));
$at = R.call(R.call($from, "copy", []), "addDays", [F.intdiv((R.num($i) * 380), F.max(1, $count))]);
if (R.t(R.call($at, "isFuture", []))) {
$at = R.call(F.now(), "subDays", [(R.int($i) % R.int(20))]);
}
$lines = R.l();
$total = 0;
L17: for (($k = 0); (R.cmp($k, (1 + (R.int($i) % R.int(4)))) < 0); (($k = R.num($k) + 1) - 1)) {
$p = R.at($products, (R.int(R.add((R.num($i) * 3), $k)) % R.int(F.count($products))));
$qty = F.mt_rand(5, 60);
$total = R.add($total, (R.num(R.prop($p, "cost")) * R.num($qty)));
$lines = R.put($lines, [R.NEXT], R.l($p, $qty));
}
$total = R.cp(F.round(R.cp($total), 3));
$po = (await PurchaseOrder.query().create(R.m(["business_id", $bid], ["number", ("PO-" + R.s(F.str_pad(R.s(R.add($i, 1)), 5, "0", 0)))], ["supplier_id", R.prop($supplier, "id")], ["supplier_name", R.prop($supplier, "name")], ["status", (((R.int($i) % R.int(7)) === 0) ? "مُرسل" : "مستلم")], ["total", R.cp($total)], ["ordered_at", $at], ["received_at", (((R.int($i) % R.int(7)) === 0) ? null : R.call(R.call($at, "copy", []), "addDays", [3]))])));
L18: for (const [, v18] of R.each($lines)) {
$p = R.at(v18, 0); $qty = R.at(v18, 1);
(await R.call(R.call($po, "items", []), "create", [R.m(["product_id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["cost", R.prop($p, "cost")], ["quantity", $qty], ["received_quantity", (((R.int($i) % R.int(7)) === 0) ? 0 : $qty)])]));
}
if (((R.int($i) % R.int(7)) === 0)) {
continue L16;
}
$paid = (((R.int($i) % R.int(3)) === 0) ? 0 : (((R.int($i) % R.int(5)) === 0) ? F.round(R.div(R.num($total), 2), 3) : $total));
$invoice = (await SupplierInvoice.query().create(R.m(["business_id", $bid], ["supplier_id", R.prop($supplier, "id")], ["purchase_order_id", R.prop($po, "id")], ["supplier_ref", ("SB-" + R.s(R.add(2000, $i)))], ["issued_at", R.call(R.call(R.call($at, "copy", []), "addDays", [3]), "toDateString", [])], ["due_at", R.call(R.call(R.call($at, "copy", []), "addDays", [33]), "toDateString", [])], ["subtotal", R.cp($total)], ["tax", 0], ["total", R.cp($total)], ["paid", $paid], ["status", ((R.cmp($paid, 0) <= 0) ? "غير مدفوع" : ((R.cmp($paid, $total) < 0) ? "جزئي" : "مدفوع"))])));
(await Ledger.post($bid, ("فاتورة مشتريات " + R.s(R.prop($invoice, "supplier_ref"))), R.l(R.m(["account", "inventory"], ["debit", R.cp($total)]), R.m(["account", "payable"], ["credit", R.cp($total)])), R.call(R.call($at, "copy", []), "addDays", [3]), "مشتريات", null, null, $invoice));
if ((R.cmp($paid, 0) > 0)) {
(await Ledger.post($bid, ("سداد للمورّد " + R.s(R.prop($supplier, "name"))), R.l(R.m(["account", "payable"], ["debit", $paid]), R.m(["account", "bank"], ["credit", $paid])), R.call(R.call($at, "copy", []), "addDays", [10]), "مشتريات"));
}
}
  }

  static renewsAt($registered: any): any {
let $date: any; 
$date = R.call($registered, "copy", []);
L19: while (R.t(R.call($date, "lessThan", [R.call(F.now(), "addMonths", [2])]))) {
R.call($date, "addYear", []);
}
return $date;
  }

  static async reseed($business: any, $size: any = "متوسط"): Promise<any> {
let $spec: any, $owner: any, $login: any, $plan: any, $registered: any; $size = R.s($size); 
DemoGuard.assertDemo($business);
$spec = DemoStore.spec($size, R.s(R.prop($business, "type")));
$owner = (await R.call(R.call(R.call(User.query().where("business_id", R.prop($business, "id")), "where", ["role", "admin"]), "orderBy", ["id"]), "first", []));
$login = (R.t($owner) ? R.l(R.prop($owner, "email"), R.call($owner, "getAuthPassword", [])) : null);
(await DemoStore.wipe($business, true));
$plan = ((await Plan.query().find(R.prop($business, "plan_id"))) ?? (await Plan.query().first()));
$registered = R.call(R.call(R.call(F.now(), "startOfMonth", []), "subMonths", [R.at($spec, "months")]), "addDays", [8]);
(await R.call($business, "update", [R.m(["starts_at", $registered], ["ends_at", DemoStore.renewsAt($registered)])]));
(await R.call(new DemoStore($business, $spec, $login), "fill", [$registered, $plan]));
return (await R.call($business, "refresh", []));
  }

  async sales($products: any, $customers: any, $staff: any, $branches: any, $from: any): Promise<any> {
let $bid: any, $days: any, $sellers: any, $statuses: any, $methods: any, $monthly: any, $i: any, $at: any, $branch: any, $customer: any, $seller: any, $status: any, $items: any, $subtotal: any, $cost: any, $k: any, $p: any, $qty: any, $tax: any, $total: any, $order: any, $key: any, _t1: any, $month: any, $m: any, $date: any, $lines: any, $side: any; 
$bid = R.prop(this.business, "id");
$days = F.max(1, R.int(R.call($from, "diffInDays", [F.now()])));
$sellers = F.array_values(F.array_filter($staff, (($u: any): any => F.in_array(R.prop($u, "role"), R.l("cashier", "sales"), true))));
$statuses = R.l("مكتمل", "مكتمل", "مكتمل", "مكتمل", "قيد التجهيز", "جاهز", "خرج للتوصيل", "ملغي");
$methods = R.l(PaymentMethods.CASH, PaymentMethods.CARD, PaymentMethods.TRANSFER, PaymentMethods.CASH, PaymentMethods.CARD);
$monthly = R.l();
L20: for (($i = 0); (R.cmp($i, R.at(this.size, "orders")) < 0); (($i = R.num($i) + 1) - 1)) {
$at = R.call(R.call(R.call($from, "copy", []), "addDays", [F.intdiv((R.num($i) * R.num($days)), R.at(this.size, "orders"))]), "setTime", [(9 + (R.int($i) % R.int(12))), (R.int((R.num($i) * 13)) % R.int(60))]);
$branch = R.at($branches, (R.int($i) % R.int(F.count($branches))));
$customer = R.at($customers, (R.int((R.num($i) * 7)) % R.int(F.count($customers))));
$seller = (R.at($sellers, (R.int($i) % R.int(F.max(1, F.count($sellers))))) ?? R.at($staff, 0));
$status = R.at($statuses, (R.int($i) % R.int(F.count($statuses))));
$items = R.l();
$subtotal = 0;
$cost = 0;
L21: for (($k = 0); (R.cmp($k, (1 + (R.int($i) % R.int(5)))) < 0); (($k = R.num($k) + 1) - 1)) {
$p = R.at($products, (R.int(((R.num($i) * 5) + (R.num($k) * 3))) % R.int(F.count($products))));
$qty = (1 + (R.int(R.add($i, $k)) % R.int(4)));
$subtotal = R.add($subtotal, (R.num(R.prop($p, "price")) * R.num($qty)));
$cost = R.add($cost, (R.num(R.prop($p, "cost")) * R.num($qty)));
$items = R.put($items, [R.NEXT], R.l($p, $qty));
}
$subtotal = R.cp(F.round(R.cp($subtotal), 3));
$tax = F.round((R.num($subtotal) * 0.05), 3);
$total = F.round(R.add($subtotal, $tax), 3);
$order = (await Order.query().create(R.m(["business_id", $bid], ["number", ("DEMO-" + R.s(F.str_pad(R.s(R.add(10000, $i)), 6, "0", 0)))], ["branch_id", R.prop($branch, "id")], ["branch", R.prop($branch, "name")], ["customer_id", R.prop($customer, "id")], ["customer_name", R.prop($customer, "name")], ["employee_name", R.prop($seller, "name")], ["status", $status], ["payment_method", R.at($methods, (R.int($i) % R.int(F.count($methods))))], ["payment_status", (($status === "ملغي") ? "غير مدفوع" : "مدفوع")], ["subtotal", R.cp($subtotal)], ["tax", $tax], ["total", $total], ["ordered_at", $at])));
L22: for (const [, v22] of R.each($items)) {
$p = R.at(v22, 0); $qty = R.at(v22, 1);
(await R.call(R.call($order, "items", []), "create", [R.m(["product_id", R.prop($p, "id")], ["name", R.prop($p, "name")], ["price", R.prop($p, "price")], ["cost", R.prop($p, "cost")], ["quantity", $qty], ["total", F.round((R.num(R.prop($p, "price")) * R.num($qty)), 3)])]));
}
if (($status === "ملغي")) {
continue L20;
}
(await Transaction.query().create(R.m(["business_id", $bid], ["order_id", R.prop($order, "id")], ["reference", R.prop($order, "number")], ["description", ("مبيعات نقطة البيع — " + R.s(R.prop($order, "customer_name")))], ["method", R.prop($order, "payment_method")], ["type", "دخل"], ["amount", $total], ["tax_amount", $tax], ["employee_name", R.prop($seller, "name")], ["occurred_at", $at])));
$key = R.call($at, "format", ["Y-m"]);
(R.at($monthly, $key) ?? (_t1 = R.m(["subtotal", 0], ["tax", 0], ["cash", 0], ["bank", 0], ["cost", 0], ["date", R.call(R.call($at, "copy", []), "endOfMonth", [])]), $monthly = R.put($monthly, [$key], _t1), _t1));
$monthly = R.put($monthly, [$key, "subtotal"], R.add(R.at(R.at($monthly, $key), "subtotal"), $subtotal));
$monthly = R.put($monthly, [$key, "tax"], R.add(R.at(R.at($monthly, $key), "tax"), $tax));
if (F.in_array(R.prop($order, "payment_method"), Bank.METHODS, true)) {
$monthly = R.put($monthly, [$key, "bank"], R.add(R.at(R.at($monthly, $key), "bank"), $total));
} else {
$monthly = R.put($monthly, [$key, "cash"], R.add(R.at(R.at($monthly, $key), "cash"), $total));
}
$monthly = R.put($monthly, [$key, "cost"], R.add(R.at(R.at($monthly, $key), "cost"), $cost));
}
L23: for (const [k23, v23] of R.each($monthly)) {
$month = k23;
$m = v23;
$date = (R.t(R.call(R.at($m, "date"), "isFuture", [])) ? F.now() : R.at($m, "date"));
$lines = R.l();
L24: for (const [, v24] of R.each(R.l("cash", "bank"))) {
$side = v24;
if ((F.round(R.at($m, $side), 3) > 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["account", $side], ["debit", F.round(R.at($m, $side), 3)]));
}
}
$lines = R.put($lines, [R.NEXT], R.m(["account", "sales"], ["credit", F.round(R.at($m, "subtotal"), 3)]));
$lines = R.put($lines, [R.NEXT], R.m(["account", "tax_payable"], ["credit", F.round(R.at($m, "tax"), 3)]));
(await Ledger.post($bid, ("" + "مبيعات شهر " + R.s($month)), R.cp($lines), $date, "مبيعات"));
(await Ledger.post($bid, ("" + "تكلفة مبيعات شهر " + R.s($month)), R.l(R.m(["account", "cogs"], ["debit", F.round(R.at($m, "cost"), 3)]), R.m(["account", "inventory"], ["credit", F.round(R.at($m, "cost"), 3)])), $date, "مبيعات"));
}
  }

  static async scopedTables(): Promise<any> {
let $skip: any; 
$skip = R.l("migrations", "cache", "cache_locks", "jobs", "job_batches", "failed_jobs", "sessions", "password_reset_tokens", "businesses");
return R.call(R.call((await R.call(R.call(R.call(F.collect((await Schema.getTableListing())), "map", [(($t: any): any => (F.str_contains($t, ".") ? F.substr(F.strrchr($t, "."), 1) : $t))]), "reject", [(($t: any): any => (F.in_array($t, $skip, true) || F.str_starts_with($t, "sqlite_")))]), "filter", [(async ($t: any) => (await Schema.hasColumn($t, "business_id")))])), "values", []), "all", []);
  }

  static spec($size: any, $type: any): any {
let $spec: any; $size = R.s($size); $type = R.s($type); 
$spec = R.cp((R.at(DemoStore.SIZES, $size) ?? R.at(DemoStore.SIZES, "متوسط")));
if (R.same($type, BusinessTypes.CHEMICALS)) {
$spec = R.put($spec, ["orders"], R.cp(F.intdiv(R.at($spec, "orders"), 4)));
}
return $spec;
  }

  async staff($branches: any): Promise<any> {
let $bid: any, $main: any, $users: any, $rest: any, $i: any, $name: any, $role: any, $basic: any, $allow: any, $title: any; 
$bid = R.prop(this.business, "id");
$main = R.prop(R.at($branches, 0), "name");
$users = R.l((await User.query().create(R.m(["business_id", $bid], ["name", "سالم الحارثي"], ["email", (R.at(this.login, 0) ?? (await DemoStore.ownerEmail($bid)))], ["role", "admin"], ["phone", "+968 90000000"], ["password", (R.at(this.login, 1) ?? (await Hash.make(DemoStore.PASSWORD)))], ["status", "نشط"], ["branch", $main], ["job_title", Roles.name("admin")], ["basic_salary", 1800], ["allowances", 250], ["last_login_at", F.now()]))));
$users = R.put($users, [R.NEXT], R.cp((await User.query().create(R.m(["business_id", $bid], ["name", "نورة البلوشي"], ["email", (await DemoStore.cashierEmail($bid))], ["role", "cashier"], ["phone", "+968 90000001"], ["password", (await Hash.make(DemoStore.PASSWORD))], ["status", "نشط"], ["branch", $main], ["job_title", Roles.name("cashier")], ["basic_salary", 420], ["allowances", 60], ["last_login_at", R.call(F.now(), "subHours", [3])])))));
$rest = R.l(R.l("خالد الشعيلي", "manager", 950, 150), R.l("ريم الكندي", "accountant", 780, 110), R.l("ماجد المعمري", "sales", 500, 80), R.l("هدى الرواحي", "sales", 500, 80), R.l("يوسف السيابي", "inventory", 460, 70), R.l("أسماء الهنائي", "cashier", 420, 60));
L25: for (const [k25, v25] of R.each($rest)) {
$i = k25;
$name = R.at(v25, 0); $role = R.at(v25, 1); $basic = R.at(v25, 2); $allow = R.at(v25, 3);
$title = Roles.name($role);
$users = R.put($users, [R.NEXT], R.cp((await User.query().create(R.m(["business_id", $bid], ["name", $name], ["email", ("" + "demo" + R.s($bid) + "-" + R.s($role) + "-" + R.s($i) + "@abaadapp.om")], ["role", $role], ["password", (await Hash.make(DemoStore.PASSWORD))], ["status", "نشط"], ["branch", R.prop(R.at($branches, (R.int($i) % R.int(F.count($branches)))), "name")], ["job_title", $title], ["basic_salary", $basic], ["allowances", $allow], ["last_login_at", R.call(F.now(), "subDays", [R.add($i, 1)])])))));
}
return $users;
  }

  async suppliers(): Promise<any> {
let $bid: any, $names: any, $suppliers: any, $i: any; 
$bid = R.prop(this.business, "id");
$names = R.l("مشاتل الخليج", "ورود الشرق", "مؤسسة النخيل", "الرياحين للتجارة", "بستان عُمان", "زهور المتوسط", "مستلزمات الحدائق", "التغليف الحديث", "الواحة للتوريد", "أصيل للزراعة");
$suppliers = R.l();
L26: for (($i = 0); (R.cmp($i, R.at(this.size, "suppliers")) < 0); (($i = R.num($i) + 1) - 1)) {
$suppliers = R.put($suppliers, [R.NEXT], R.cp((await Supplier.query().create(R.m(["business_id", $bid], ["name", (R.s(R.at($names, (R.int($i) % R.int(F.count($names))))) + R.s(((R.cmp($i, F.count($names)) >= 0) ? (" " + R.s((F.intdiv($i, F.count($names)) + 1))) : "")))], ["phone", ("+9682" + R.s(F.str_pad(R.s(F.mt_rand(0, 9999999)), 7, "0", 0)))], ["email", (("supplier" + R.s(R.add($i, 1))) + "@example.om")], ["contact_person", ((R.s(R.at(DemoStore.FIRST, (R.int($i) % R.int(F.count(DemoStore.FIRST))))) + " ") + R.s(R.at(DemoStore.LAST, (R.int($i) % R.int(F.count(DemoStore.LAST))))))], ["notes", "مورّدٌ في المتجر التجريبيّ"])))));
}
return $suppliers;
  }

  static async wipe($business: any, $keepBusiness: any): Promise<any> {
$keepBusiness = R.t($keepBusiness); 
DemoGuard.assertDemo($business);
(await DemoGuard.assertWipeable($business));
(await DB.transaction((async () => { let $bid: any, $viaParent: any, $child: any, $parent: any, $key: any, $table: any; $bid = R.prop($business, "id");
$viaParent = R.m(["order_items", R.l("orders", "order_id")], ["purchase_order_items", R.l("purchase_orders", "purchase_order_id")], ["delivery_note_items", R.l("delivery_notes", "delivery_note_id")], ["quotation_items", R.l("quotations", "quotation_id")], ["payroll_lines", R.l("payroll_runs", "payroll_run_id")], ["journal_lines", R.l("journal_entries", "journal_entry_id")], ["customer_addresses", R.l("customers", "customer_id")], ["dismissed_notifications", R.l("users", "user_id")]);
L27: for (const [k27, v27] of R.each($viaParent)) {
$child = k27;
$parent = R.at(v27, 0); $key = R.at(v27, 1);
if ((!R.t((await Schema.hasTable($child))) || !R.t((await Schema.hasTable($parent))))) {
continue L27;
}
(await R.call(R.call(DB.table($child), "whereIn", [$key, (await R.call(R.call(DB.table($parent), "where", ["business_id", $bid]), "pluck", ["id"]))]), "delete", []));
}
L28: for (const [, v28] of R.each((await DemoStore.scopedTables()))) {
$table = v28;
(await R.call(R.call(DB.table($table), "where", ["business_id", $bid]), "delete", []));
}
if (!R.t($keepBusiness)) {
(await R.call($business, "delete", []));
} })));
  }
}
R.register(DemoStore)
