// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { DemoGuard } from './DemoGuard.js'
import { Customer } from './Customer.js'
import { CustomerAddress } from './CustomerAddress.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { Quotations } from './Quotations.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { PaymentMethods } from './PaymentMethods.js'
import { CustomerPayments } from './CustomerPayments.js'
import { Product } from './Product.js'
import { BranchStock } from './BranchStock.js'
import { Setting } from './Setting.js'
import { BusinessTypes } from './BusinessTypes.js'
import { Category } from './Category.js'
import { Quotation } from './Quotation.js'
import { Supplier } from './Supplier.js'
import { Project } from './Project.js'
import { Projects } from './Projects.js'
import { R, F } from '../../runtime/index.js'

export class DemoChemicals {
  static fqcn = "App\\Support\\DemoChemicals"
  static get COMPANIES(): any { return R.once(this, 'COMPANIES', () => R.l(R.l("شركة مسقط لتحلية المياه", "م. سعيد البلوشي — مدير المشتريات", "بركاء"), R.l("مصنع صحار للبلاستيك", "أحمد الشعيلي — المشتريات", "صحار"), R.l("فندق الخليج الكبير", "منى الرواحي — الإدارة الهندسية", "مسقط"), R.l("مصنع الريان للأغذية", "خالد الكندي — مدير الجودة", "الرسيل"), R.l("شركة البريمي للطلاء", "ناصر العامري — مدير المصنع", "البريمي"), R.l("مسابح الواحة", "يوسف المعمري", "مسقط"), R.l("جامعة مسقط الأهلية — المختبرات", "د. هدى الهنائي", "مسقط"), R.l("شركة الدقم للخدمات النفطية", "م. راشد الزدجالي — العمليات", "الدقم"), R.l("مستشفى النهضة الخاص", "فاطمة السيابي — الخدمات المساندة", "مسقط"), R.l("شركة الباطنة للمقاولات", "حمد الغيثي — المشتريات", "صحار"), R.l("مختبرات الجودة العُمانية", "ريم البوسعيدي", "مسقط"), R.l("شركة نزوى للصناعات المعدنية", "طلال الحارثي — الصيانة", "نزوى"), R.l("منتجع شاطئ صلالة", "ماجد الكثيري — الخدمات", "صلالة"), R.l("مصنع عُمان للمنظفات", "أسماء البلوشي — التخطيط", "الرسيل"), R.l("مصنع الشرق للمشروبات", "سالم العلوي — الجودة", "صحار"), R.l("بلدية السيب — قسم الصيانة", "عبدالله الرحبي", "السيب"), R.l("شركة صور للأسماك", "سعيد العريمي", "صور"), R.l("مغسلة النخبة الصناعية", "لطيفة الشحي", "مسقط"), R.l("مصنع الرستاق للأعلاف", "حمود الرواحي", "الرستاق"), R.l("مزرعة الوادي الأخضر", "علي المحروقي", "إبراء"), R.l("شركة إبراء للإنشاءات", "م. خميس الحجري", "إبراء"), R.l("مصنع الأمل للورق", "شيماء الكندي — المشتريات", "صحار"), R.l("شركة السلطنة للتبريد", "أحمد الفارسي", "مسقط"), R.l("مركز الخوض للياقة", "نورة السعدي", "الخوض"))) }
  static get CATALOG(): any { return R.once(this, 'CATALOG', () => R.l(R.l("هيبوكلوريت الصوديوم 12% (كلور سائل) — جالون 20 لتر", "معالجة المياه", 4.2, 6.5, "جالون"), R.l("هيبوكلوريت الصوديوم 12% (كلور سائل) — برميل 200 لتر", "معالجة المياه", 38, 55, "برميل"), R.l("هيبوكلوريت الكالسيوم 70% (كلور حبيبات) — دلو 45 كغ", "معالجة المياه", 52, 72, "دلو"), R.l("كبريتات الألومنيوم (الشبّة) — كيس 50 كغ", "معالجة المياه", 7.5, 11, "كيس"), R.l("بولي كلوريد الألومنيوم PAC — كيس 25 كغ", "معالجة المياه", 9, 13.5, "كيس"), R.l("كربونات الصوديوم (صودا آش) — كيس 50 كغ", "معالجة المياه", 8.2, 12, "كيس"), R.l("مانع ترسّب لأغشية RO — جالون 25 كغ", "معالجة المياه", 28, 42, "جالون"), R.l("ميتابيسلفيت الصوديوم — كيس 25 كغ", "معالجة المياه", 11, 16.5, "كيس"), R.l("حمض الهيدروكلوريك 33% — جالون 30 لتر", "أحماض", 5.5, 8.5, "جالون"), R.l("حمض الهيدروكلوريك 33% — حاوية IBC 1000 لتر", "أحماض", 140, 195, "حاوية"), R.l("حمض الكبريتيك 98% — جالون 35 كغ", "أحماض", 9, 13.5, "جالون"), R.l("حمض النيتريك 60% — جالون 35 كغ", "أحماض", 16, 24, "جالون"), R.l("حمض الفوسفوريك 85% — جالون 35 كغ", "أحماض", 22, 32, "جالون"), R.l("حمض الستريك — كيس 25 كغ", "أحماض", 19, 27, "كيس"), R.l("صودا كاوية سائلة 50% — برميل 250 كغ", "قلويات", 62, 88, "برميل"), R.l("صودا كاوية رقائق 99% — كيس 25 كغ", "قلويات", 9.8, 14.5, "كيس"), R.l("هيدروكسيد البوتاسيوم رقائق — كيس 25 كغ", "قلويات", 26, 37, "كيس"), R.l("جير مطفأ (هيدروكسيد الكالسيوم) — كيس 25 كغ", "قلويات", 2.8, 4.5, "كيس"), R.l("بيكربونات الصوديوم — كيس 25 كغ", "قلويات", 6.5, 9.5, "كيس"), R.l("أسيتون صناعي — برميل 160 كغ", "مذيبات", 120, 165, "برميل"), R.l("كحول أيزوبروبيل IPA 99% — برميل 160 كغ", "مذيبات", 150, 210, "برميل"), R.l("ثنر مذيب الطلاء — جالون 18 لتر", "مذيبات", 7, 10.5, "جالون"), R.l("ميثانول — برميل 160 كغ", "مذيبات", 55, 78, "برميل"), R.l("زيلين — برميل 180 كغ", "مذيبات", 105, 145, "برميل"), R.l("جلايكول الإيثيلين (مضاد تجمّد) — برميل 230 كغ", "مذيبات", 135, 185, "برميل"), R.l("منظّف قلوي للأرضيات الصناعية — جالون 20 لتر", "منظفات صناعية", 6, 9.5, "جالون"), R.l("مزيل شحوم صناعي — جالون 20 لتر", "منظفات صناعية", 8, 12.5, "جالون"), R.l("منظّف CIP لمصانع الأغذية — جالون 25 كغ", "منظفات صناعية", 14, 21, "جالون"), R.l("معقّم رباعي الأمونيوم — جالون 20 لتر", "منظفات صناعية", 12, 18, "جالون"), R.l("بيروكسيد الهيدروجين 50% — جالون 30 كغ", "منظفات صناعية", 13, 19.5, "جالون"), R.l("جلسرين نقي 99.5% — جالون 25 كغ", "منظفات صناعية", 18, 26, "جالون"), R.l("كلوريد الكالسيوم — كيس 25 كغ", "منظفات صناعية", 4.5, 7, "كيس"), R.l("قفازات نتريل مقاومة للكيماويات — زوج", "معدات السلامة", 1.2, 2.5, "زوج"), R.l("نظارات واقية من الرذاذ", "معدات السلامة", 0.9, 2, "حبة"), R.l("كمامة نصف وجه بفلتر كيميائي", "معدات السلامة", 6.5, 11, "حبة"), R.l("بدلة واقية من المواد الكيميائية", "معدات السلامة", 9, 15, "حبة"), R.l("محطة غسيل العين الطارئة", "معدات السلامة", 18, 29, "حبة"), R.l("مضخة براميل يدوية", "معدات السلامة", 8, 14, "حبة"))) }
  static get BULK(): any { return R.once(this, 'BULK', () => R.l("برميل", "حاوية", "دلو")) }
  static get SUPPLIERS(): any { return R.once(this, 'SUPPLIERS', () => R.l("الشركة الوطنية للكيماويات", "كيماويات الخليج — جبل علي", "مؤسسة المحيط للتجارة", "شركة صلالة للمواد الصناعية", "المتحدة للبتروكيماويات", "معدات السلامة المتقدمة")) }
  static get SUPPLIER_OF(): any { return R.once(this, 'SUPPLIER_OF', () => R.m(["معالجة المياه", 0], ["أحماض", 1], ["منظفات صناعية", 2], ["قلويات", 3], ["مذيبات", 4], ["معدات السلامة", 5])) }
  static get TERMS(): any { return R.once(this, 'TERMS', () => "الأسعار بالريال العماني ولا تشمل ضريبة القيمة المضافة 5%.\nالتوريد خلال 7 أيام عمل من تاريخ أمر الشراء، تسليم موقع العميل داخل مسقط.\nالدفع خلال 30 يومًا من تاريخ الفاتورة.\nشهادة التحليل (COA) وصحيفة بيانات السلامة (SDS) مرفقة مع كل شحنة.") }
  categories: any = R.l()
  units: any = R.l()
  categoryOf: any = R.l()
  p$opening: any = R.l()
  business: any
  size: any

  constructor($business: any, $size: any) {
void $size; this.business = $business; this.size = $size; 
DemoGuard.assertDemo($business);
  }

  static branchNames(): any {

return R.l("المستودع الرئيسي — الرسيل", "فرع صحار الصناعية");
  }

  async customers(): Promise<any> {
let $bid: any, $out: any, $i: any, $name: any, $contact: any, $city: any, $c: any; 
$bid = R.prop(this.business, "id");
$out = R.l();
L1: for (const [k1, v1] of R.each(DemoChemicals.COMPANIES)) {
$i = k1;
$name = R.at(v1, 0); $contact = R.at(v1, 1); $city = R.at(v1, 2);
$out = R.put($out, [R.NEXT], R.cp(($c = (await Customer.query().create(R.m(["business_id", $bid], ["name", $name], ["legal_name", (R.s($name) + " ش.م.م")], ["customer_type", (F.str_contains($name, "بلدية") ? "جهة حكومية" : "شركة")], ["contact_person", $contact], ["phone", ("+9682" + R.s(F.str_pad(R.s(F.mt_rand(0, 9999999)), 7, "0", 0)))], ["email", (("procurement" + R.s(R.add($i, 1))) + "@example.om")], ["address", (R.s($city) + " — عُمان")], ["billing_address", F.__("ص.ب :box، :city، سلطنة عُمان", R.m(["box", (100 + (R.num($i) * 7))], ["city", $city]))], ["tax_number", ("OM1100" + R.s(F.str_pad(R.s(F.mt_rand(0, 999999)), 6, "0", 0)))], ["commercial_registration", R.s(F.mt_rand(1000000, 1399999))], ["payment_terms_days", (((R.int($i) % R.int(4)) === 0) ? 60 : 30)], ["credit_limit", R.at(R.l(5000, 10000, 15000, 25000), (R.int($i) % R.int(4)))], ["allow_credit_sales", true]))))));
(await CustomerAddress.query().create(R.m(["customer_id", R.prop($c, "id")], ["label", F.__("الموقع")], ["city", $city], ["area", F.__("المنطقة الصناعية")], ["street", F.__("شارع :n", R.m(["n", (1 + (R.int($i) % R.int(30)))]))], ["is_default", true])));
}
return $out;
  }

  async deliver($year: any, $invoice: any, $quantities: any, $attempt: any): Promise<any> {
let $e: any, $items: any, $out: any, $itemId: any, $qty: any, $pid: any; $attempt = R.int($attempt); 
$quantities = F.array_filter($quantities, (($q: any): any => (R.num($q) > 0)));
if (R.same($quantities, R.l())) {
return null;
}
try {
(await InvoiceDeliveries.create((await R.call($invoice, "fresh", ["items"])), $quantities, R.m(["delivered_at", R.call(F.now(), "toDateString", [])], ["driver", R.at(R.l("سعيد — شاحنة 4521", "محمود — بيك أب 7733", "راشد — شاحنة 9014"), F.mt_rand(0, 2))]), null, F.__("أمين المستودع")));
} catch (err: any) {
R.fatal(err);
if (R.isA(err, "RuntimeException")) {
$e = err;
if ((R.cmp($attempt, 4) >= 0)) {
R.raise($e);
}
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [3]), "setTime", [8, 30]), "تسليم مؤجّل", (async () => (await this.deliver($year, $invoice, $quantities, R.add($attempt, 1))))]));
return null;
} else throw err
}
$items = R.call((await R.prop($invoice, "items")), "keyBy", ["id"]);
$out = R.l();
L2: for (const [k2, v2] of R.each($quantities)) {
$itemId = k2;
$qty = v2;
$pid = (R.prop(R.at($items, $itemId), "product_id") ?? null);
if (R.t($pid)) {
$out = R.put($out, [$pid], R.cp(R.add((R.at($out, $pid) ?? 0), R.int($qty))));
}
}
R.call($year, "commit", [R.cp($out), (-1)]);
  }

  async invoice($year: any, $q: any, $customer: any, $owner: any, $roll: any): Promise<any> {
let $invoice: any, $wanted: any, $partial: any, $first: any; $roll = R.int($roll); 
$invoice = (await Quotations.convert((await R.call($q, "fresh", [])), R.prop($owner, "id")));
(await R.call($invoice, "update", [R.m(["issued_at", R.call(F.now(), "toDateString", [])], ["due_at", R.call(R.call(F.now(), "addDays", [R.int((R.prop($customer, "payment_terms_days") ?? 30))]), "toDateString", [])], ["po_number", ("PO-" + R.s(F.mt_rand(24000, 26999)))])]));
$invoice = (await R.call((await CustomerInvoices.issue((await R.call($invoice, "fresh", [])), R.prop($owner, "id"))), "load", ["items"]));
$wanted = R.call((await R.call(R.call(R.call((await R.prop($invoice, "items")), "filter", [(($l: any): any => R.prop($l, "product_id"))]), "groupBy", ["product_id"]), "map", [(async ($ls: any) => R.int((await R.call($ls, "sum", ["quantity"]))))])), "all", []);
R.call($year, "commit", [$wanted]);
(await R.call($year, "reorder", [F.array_map("intval", F.array_keys($wanted))]));
$partial = ((R.int($roll) % R.int(3)) === 0);
$first = R.call(R.call((await R.prop($invoice, "items")), "mapWithKeys", [(($l: any): any => R.m([R.prop($l, "id"), (R.t($partial) ? F.max(1, R.int(F.floor(R.div(R.num(R.prop($l, "quantity")), 2)))) : R.int(R.prop($l, "quantity")))]))]), "all", []);
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [5]), "setTime", [8, 30]), "تسليم فاتورة", (($invoice: any): any => (async () => { (await this.deliver($year, $invoice, $first, 0));
if ((R.t($partial) && ($roll !== 3))) {
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [10]), "setTime", [8, 30]), "تسليم الدفعة الثانية", (($invoice: any): any => (async () => (await this.deliver($year, $invoice, (await InvoiceDeliveries.remaining((await R.call($invoice, "fresh", ["items"])))), 0))))($invoice)]));
} }))($invoice)]));
if (F.in_array($roll, R.l(4, 9), true)) {
return null;
}
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [F.mt_rand(15, 45)]), "setTime", [12, 30]), "تحصيل فاتورة", (($invoice$0: any): any => (async () => { let $total: any, $amount: any; let $invoice: any = R.cp($invoice$0); $invoice = (await R.call($invoice, "fresh", []));
$total = R.num(R.prop($invoice, "total"));
$amount = (($roll === 5) ? F.round((R.num($total) * 0.5), 3) : $total);
(await CustomerPayments.record(R.prop(this.business, "id"), (await R.call($customer, "fresh", [])), $amount, R.m(["method", (((R.int($roll) % R.int(2)) === 0) ? PaymentMethods.TRANSFER : PaymentMethods.CASH)], ["occurred_at", R.call(F.now(), "toDateString", [])], ["external_reference", ("TRF-" + R.s(F.mt_rand(100000, 999999)))]), R.m([R.prop($invoice, "id"), $amount]), R.prop($owner, "id"))); }))(R.cp($invoice))]));
  }

  isBulk($p: any): any {

return F.in_array((R.at(this.units, R.prop($p, "id")) ?? ""), DemoChemicals.BULK, true);
  }

  opening(): any {

return this.p$opening;
  }

  async products($branches: any): Promise<any> {
let $bid: any, $products: any, $i: any, $name: any, $category: any, $cost: any, $price: any, $unit: any, $qty: any, $p: any, $main: any, $k: any, $branch: any; 
$bid = R.prop(this.business, "id");
$products = R.l();
L3: for (const [k3, v3] of R.each(DemoChemicals.CATALOG)) {
$i = k3;
$name = R.at(v3, 0); $category = R.at(v3, 1); $cost = R.at(v3, 2); $price = R.at(v3, 3); $unit = R.at(v3, 4);
$qty = (F.in_array($unit, DemoChemicals.BULK, true) ? F.mt_rand(18, 40) : F.mt_rand(90, 220));
$products = R.put($products, [R.NEXT], R.cp(($p = (await Product.query().create(R.m(["business_id", $bid], ["category_id", (R.at(this.categories, $category) ?? null)], ["name", $name], ["description", F.__("درجة صناعية — مع شهادة تحليل وصحيفة بيانات السلامة.")], ["sku", ("CHEM-" + R.s(F.str_pad(R.s(R.add($i, 1)), 4, "0", 0)))], ["barcode", ("629" + R.s(F.str_pad(R.s(R.add(2000000, $i)), 10, "0", 0)))], ["price", $price], ["cost", $cost], ["quantity", 0], ["alert_qty", (F.in_array($unit, DemoChemicals.BULK, true) ? 10 : 40)], ["tax", 5], ["discount", 0], ["active", true]))))));
R.setProp(this, "units", R.put(R.cp(this.units), [R.prop($p, "id")], R.cp($unit)));
R.setProp(this, "categoryOf", R.put(R.cp(this.categoryOf), [R.prop($p, "id")], R.cp($category)));
$main = R.int(F.ceil(R.div((R.num($qty) * 2), 3)));
R.setProp(this, "opening", R.put(R.cp(this.p$opening), [R.prop($p, "id")], R.l()));
L4: for (const [k4, v4] of R.each($branches)) {
$k = k4;
$branch = v4;
(await BranchStock.query().create(R.m(["business_id", $bid], ["branch_id", R.prop($branch, "id")], ["product_id", R.prop($p, "id")], ["quantity", 0])));
R.setProp(this, "opening", R.put(R.cp(this.p$opening), [R.prop($p, "id"), $k], R.cp((($k === 0) ? $main : (($k === 1) ? (R.num($qty) - R.num($main)) : 0)))));
}
}
return $products;
  }

  async quote($customer: any, $project: any, $items: any, $by: any, $subject: any): Promise<any> {
let $lines: any; if ($subject != null) $subject = R.s($subject); 
$lines = R.cp(R.call(R.call($items, "map", [(($p: any): any => { let $big: any; $big = this.isBulk($p);
return R.m(["product_id", R.prop($p, "id")], ["description", R.prop($p, "name")], ["quantity", (R.t($big) ? F.mt_rand(3, 14) : F.mt_rand(20, 120))], ["unit", (R.at(this.units, R.prop($p, "id")) ?? null)], ["unit_price", F.round((R.num(R.prop($p, "price")) * R.num(((F.mt_rand(0, 2) === 0) ? 0.95 : 1))), 3)], ["discount", 0]); })]), "all", []));
if ((F.mt_rand(0, 3) === 0)) {
$lines = R.put($lines, [R.NEXT], R.m(["product_id", null], ["description", F.__("نقل وتوصيل إلى موقع العميل")], ["quantity", 1], ["unit", F.__("رحلة")], ["unit_price", 35], ["discount", 0]));
}
return (await Quotations.save(R.prop(this.business, "id"), null, $customer, R.m(["project_id", R.prop($project, "id")], ["issued_at", R.call(F.now(), "toDateString", [])], ["valid_until", R.call(R.call(F.now(), "addDays", [15]), "toDateString", [])], ["subject", ($subject ?? F.__("توريد مواد كيميائية"))], ["attention_to", R.prop($customer, "contact_person")], ["terms", DemoChemicals.TERMS]), R.cp($lines), R.prop($by, "id")));
  }

  async settings(): Promise<any> {
let $key: any, $value: any; 
L5: for (const [k5, v5] of R.each(R.m(["vat_enabled", "1"], ["vat_rate", "5"], ["tax_mode", "exclusive"]))) {
$key = k5;
$value = v5;
(await Setting.query().updateOrCreate(R.m(["business_id", R.prop(this.business, "id")], ["key", $key]), R.m(["value", $value])));
}
(await BusinessTypes.provision(this.business));
R.setProp(this, "categories", R.call((await R.call(Category.query().where("business_id", R.prop(this.business, "id")), "pluck", ["id", "name"])), "all", []));
  }

  async settle($year: any, $q: any, $customer: any, $owner: any, $i: any, $salt: any): Promise<any> {
let $age: any, $roll: any, $send: any; $i = R.int($i); $salt = R.int($salt); 
$age = R.int(R.call(F.now(), "diffInDays", [R.prop($year, "today")]));
$roll = (R.int(((R.num($i) * 7) + (R.num($salt) * 3))) % R.int(10));
$send = (async () => (await Quotations.mark((await R.call($q, "fresh", [])), Quotation.SENT)));
if ((R.cmp($age, 14) < 0)) {
if (((R.int($roll) % R.int(2)) === 0)) {
(await R.call($year, "at", [R.call(F.now(), "addHours", [3]), "إرسال عرض", $send]));
}
return null;
}
(await R.call($year, "at", [R.call(R.call(F.now(), "addDay", []), "setTime", [9, 0]), "إرسال عرض", $send]));
if (($roll === 0)) {
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [5]), "setTime", [13, 0]), "رفض عرض", (async () => (await Quotations.mark((await R.call($q, "fresh", [])), Quotation.REJECTED)))]));
return null;
}
if (($roll === 1)) {
return null;
}
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [3]), "setTime", [12, 0]), "قبول عرض", (async () => (await Quotations.mark((await R.call($q, "fresh", [])), Quotation.ACCEPTED)))]));
(await R.call($year, "at", [R.call(R.call(F.now(), "addDays", [4]), "setTime", [10, 0]), "فاتورة من عرض", (async () => (await this.invoice($year, $q, $customer, $owner, $roll)))]));
  }

  supplierIndex($p: any): any {

return (R.at(DemoChemicals.SUPPLIER_OF, (R.at(this.categoryOf, R.prop($p, "id")) ?? "")) ?? 0);
  }

  async suppliers(): Promise<any> {

return R.call((await R.call(F.collect(DemoChemicals.SUPPLIERS), "map", [(async ($name: any, $i: any) => { $name = R.s($name); $i = R.int($i); return (await Supplier.query().create(R.m(["business_id", R.prop(this.business, "id")], ["name", $name], ["phone", ("+9682" + R.s(F.str_pad(R.s(F.mt_rand(0, 9999999)), 7, "0", 0)))], ["email", (("sales" + R.s(R.add($i, 1))) + "@supplier.example")], ["contact_person", R.at(R.l("سالم الحارثي", "Rajesh Kumar", "خالد البلوشي", "ناصر الكثيري", "Ahmed Farouk", "مها الرواحي"), $i)], ["notes", F.__("مورّد مواد كيميائية — متجر تجريبي")]))) })])), "all", []);
  }

  async trade($year: any, $products: any, $customers: any, $staff: any, $from: any): Promise<any> {
let $bid: any, $owner: any, $today: any, $byCategory: any, $pick: any, $projects: any, $days: any, $k: any, $name: any, $ci: any, $kind: any, $status: any, $cats: any, $site: any, $customer: any, $start: any, $n: any, $state: any, $subject: any, $others: any, $count: any, $i: any, $at: any; 
$bid = R.prop(this.business, "id");
$owner = R.at($staff, 0);
$today = R.prop($year, "today");
$byCategory = R.call(F.collect($products), "groupBy", [(($p: any): any => (R.at(this.categoryOf, R.prop($p, "id")) ?? ""))]);
$pick = (async ($cats: any, $n: any) => { $n = R.int($n); return R.call(R.call(R.call((await R.call(F.collect($cats), "flatMap", [(async ($c: any) => (await R.call($byCategory, "get", [$c, F.collect()])))])), "shuffle", [F.mt_rand()]), "take", [$n]), "values", []) });
$projects = R.l(R.l("توريد مواد معالجة المياه — محطة تحلية بركاء", 0, "توريد", Project.ACTIVE, R.l("معالجة المياه", "أحماض", "قلويات"), "بركاء — المنطقة الصناعية"), R.l("عقد سنوي لمواد التنظيف والتعقيم", 2, "عقد سنوي", Project.ACTIVE, R.l("منظفات صناعية", "معدات السلامة"), "مسقط — القرم"), R.l("تجهيز خط الإنتاج الجديد بمواد CIP", 3, "توريد", Project.ACTIVE, R.l("منظفات صناعية", "أحماض", "قلويات"), "الرسيل"), R.l("توريد مذيبات لخط الطلاء", 4, "توريد", Project.DONE, R.l("مذيبات"), "البريمي"), R.l("صيانة المسابح — موسم الصيف", 5, "صيانة", Project.ACTIVE, R.l("معالجة المياه", "معدات السلامة"), "مسقط"), R.l("كيماويات المختبرات — الفصل الدراسي", 6, "توريد", Project.ON_HOLD, R.l("أحماض", "مذيبات", "معدات السلامة"), "مسقط — الخوض"), R.l("تنظيف خزانات الوقود — منشأة الدقم", 7, "خدمات", Project.ACTIVE, R.l("منظفات صناعية", "مذيبات", "معدات السلامة"), "الدقم"));
$days = F.max(30, R.int(R.call($from, "diffInDays", [$today])));
L6: for (const [k6, v6] of R.each($projects)) {
$k = k6;
$name = R.at(v6, 0); $ci = R.at(v6, 1); $kind = R.at(v6, 2); $status = R.at(v6, 3); $cats = R.at(v6, 4); $site = R.at(v6, 5);
$customer = R.at($customers, $ci);
$start = R.call(R.call(R.call($from, "copy", []), "addDays", [(R.int((R.num($days) * R.div(R.num($k), (F.count($projects) + 1)))) + 5)]), "setTime", [9, 0]);
(await R.call($year, "at", [$start, "مشروع", (($customer: any, $name: any, $kind: any, $status: any, $cats: any, $site: any, $k: any): any => (async () => { let $project: any, $at: any, $round: any; $project = (await Projects.save($bid, null, R.m(["name", $name], ["customer_id", R.prop($customer, "id")], ["kind", $kind], ["status", Project.ACTIVE], ["location", $site], ["budget", 1000], ["starts_at", R.call(F.now(), "toDateString", [])], ["ends_at", R.call(R.call(F.now(), "addMonths", [(($kind === "عقد سنوي") ? 12 : 4)]), "toDateString", [])]), R.prop($owner, "id")));
$at = R.call(R.call(F.now(), "copy", []), "setTime", [10, 0]);
L7: for (($round = 0); ((R.cmp($round, 4) < 0) && R.t(R.call($at, "lt", [R.call(R.call($today, "copy", []), "subDays", [3])]))); (($round = R.num($round) + 1) - 1)) {
(await R.call($year, "at", [R.call($at, "copy", []), "عرض مشروع", (($customer: any, $project: any, $cats: any, $round: any, $name: any, $k: any): any => (async () => { let $q: any; $q = (await this.quote($customer, $project, (await $pick($cats, (2 + (R.int($round) % R.int(3))))), $owner, (($round === 0) ? $name : null)));
(await this.settle($year, $q, $customer, $owner, $round, $k)); }))($customer, $project, $cats, $round, $name, $k)]));
$at = R.call(R.call($at, "copy", []), "addDays", [F.mt_rand(18, 40)]);
}
(await R.call($year, "afterwards", [(($project: any, $status: any, $k: any): any => (async () => { let $quoted: any, _t1c2: any, $factor: any; $quoted = R.num(R.at((await Projects.summary((await R.call($project, "fresh", [])))), "quoted"));
$factor = (_t1c2 = $status, (R.same(_t1c2, Project.DONE)) ? 1 : (R.same(_t1c2, Project.ON_HOLD)) ? 3.2 : R.at(R.l(1.5, 1.8, 2.2), (R.int($k) % R.int(3))));
(await R.call($project, "update", [R.m(["status", $status], ["budget", F.max(1000, R.int((F.ceil(R.div((R.num($quoted) * R.num($factor)), 500)) * 500)))])])); }))($project, $status, $k)])); }))($customer, $name, $kind, $status, $cats, $site, $k)]));
}
L8: for (const [k8, v8] of R.each(R.l(R.l(9, "مسودة", "تسعير مواد معالجة مياه التبريد"), R.l(1, "مُرسل", "توريد شهري — حبيبات الكلور والشبّة"), R.l(13, "مُرسل", "مذيبات لتنظيف خطوط الإنتاج"), R.l(2, "مقبول", "توريد مواد التنظيف — الربع القادم"), R.l(17, "مسودة", "مستلزمات السلامة لفريق الصيانة"), R.l(0, "مُرسل", "توسعة محطة التحلية — المرحلة الثانية")))) {
$n = k8;
$ci = R.at(v8, 0); $state = R.at(v8, 1); $subject = R.at(v8, 2);
$customer = R.at($customers, (R.int($ci) % R.int(F.count($customers))));
(await R.call($year, "at", [R.call(R.call(R.call($today, "copy", []), "subDays", [(1 + (R.num($n) * 2))]), "setTime", [11, 0]), "عرض مفتوح", (($customer: any, $state: any, $subject: any, $n: any): any => (async () => { let $project: any, $q: any; $project = (await R.call(R.call(R.call(Project.query().where("business_id", $bid), "where", ["customer_id", R.prop($customer, "id")]), "where", ["status", Project.ACTIVE]), "first", []));
$q = (await this.quote($customer, $project, (await $pick(F.array_keys(DemoChemicals.SUPPLIER_OF), (2 + (R.int($n) % R.int(3))))), R.at($staff, (R.int($n) % R.int(F.count($staff)))), $subject));
if (!R.same($state, Quotation.DRAFT)) {
(await Quotations.mark($q, Quotation.SENT));
}
if (R.same($state, Quotation.ACCEPTED)) {
(await Quotations.mark((await R.call($q, "fresh", [])), Quotation.ACCEPTED));
} }))($customer, $state, $subject, $n)]));
}
$others = F.array_slice($customers, 8);
$count = F.max(18, F.intdiv(R.int(R.at(this.size, "orders")), 12));
L9: for (($i = 0); (R.cmp($i, $count) < 0); (($i = R.num($i) + 1) - 1)) {
$customer = R.at($others, (R.int($i) % R.int(F.count($others))));
$at = R.call(R.call(R.call($from, "copy", []), "addDays", [R.add(R.int((R.num($days) * R.div(R.num($i), R.num($count)))), F.mt_rand(2, 10))]), "setTime", [10, 15]);
if (R.t(R.call($at, "gt", [R.call(R.call($today, "copy", []), "subDay", [])]))) {
$at = R.call(R.call(R.call($today, "copy", []), "subDays", [(1 + (R.int($i) % R.int(5)))]), "setTime", [10, 15]);
}
(await R.call($year, "at", [$at, "عرض سعر", (($customer: any, $i: any): any => (async () => { let $q: any; $q = (await this.quote($customer, null, (await $pick(F.array_keys(DemoChemicals.SUPPLIER_OF), (1 + (R.int($i) % R.int(4))))), R.at($staff, (R.int($i) % R.int(F.count($staff)))), null));
(await this.settle($year, $q, $customer, $owner, $i, ((2 * R.num($i)) + 1))); }))($customer, $i)]));
}
  }

  unitOf($p: any): any {

return (R.at(this.units, R.prop($p, "id")) ?? null);
  }
}
R.register(DemoChemicals)
