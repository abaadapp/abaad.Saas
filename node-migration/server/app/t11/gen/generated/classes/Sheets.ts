// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Permissions } from './Permissions.js'
import { Branch } from './Branch.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Text } from './Text.js'
import { Archive_Amount } from './Archive_Amount.js'
import { Customer } from './Customer.js'
import { CustomerFlags } from './CustomerFlags.js'
import { User } from './User.js'
import { Roles } from './Roles.js'
import { Expense } from './Expense.js'
import { InventoryMovement } from './InventoryMovement.js'
import { Category } from './Category.js'
import { Product } from './Product.js'
import { PayrollRun } from './PayrollRun.js'
import { PurchaseOrder } from './PurchaseOrder.js'
import { Order } from './Order.js'
import { Supplier } from './Supplier.js'
import { SupplierInvoice } from './SupplierInvoice.js'
import { Business } from './Business.js'
import { R, F, InvalidArgumentException } from '../../runtime/index.js'
import { Ledger } from '../../native/ledger.js'
import { Book } from '../../native/book.js'

export class Sheets {
  static fqcn = "App\\Support\\Archive\\Sheets"
  static get FILES(): any { return R.once(this, 'FILES', () => R.m(["Sales", "المبيعات"], ["Customer-Invoices", "فواتير العملاء"], ["Purchase-Orders", "أوامر الشراء"], ["Supplier-Invoices", "سندات الموردين"], ["Expenses", "المصروفات"], ["Inventory", "الجرد"], ["Stock-Movements", "حركات المخزون"], ["Customers", "العملاء"], ["Suppliers", "الموردون"], ["Employees", "الموظفون"], ["Payroll", "الرواتب"], ["Finance", "ميزان المراجعة"])) }
  static get GATED(): any { return R.once(this, 'GATED', () => R.m(["Payroll", Permissions.PAYROLL_VIEW])) }

  static async branchNames($bid: any): Promise<any> {
$bid = R.int($bid); 
return R.call((await R.call(Branch.query().where("business_id", $bid), "pluck", ["name", "id"])), "all", []);
  }

  static async customerInvoices($book: any, $bid: any, $period: any): Promise<any> {
let $rows: any, $invoice: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("رقم الفاتورة"), F.__("العميل"), F.__("الاسم القانوني"), F.__("الرقم الضريبي"), F.__("تاريخ الإصدار"), F.__("تاريخ الاستحقاق"), F.__("أمر الشراء"), F.__("المرجع"), F.__("المجموع الفرعي"), F.__("الخصم"), F.__("الضريبة"), F.__("الإجمالي"), F.__("المدفوع"), F.__("المتبقي"), F.__("حالة السداد"), F.__("الحالة"))]);
$rows = R.call(R.call(R.call(CustomerInvoice.query().where("business_id", $bid), "whereIn", ["status", R.l(CustomerInvoice.ISSUED, CustomerInvoice.CANCELLED)]), "whereBetween", ["issued_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
L1: for (const [, v1] of R.each((await R.call($rows, "cursor", [])))) {
$invoice = v1;
(await R.call($book, "row", [R.l(Text.of(R.prop($invoice, "number")), (R.prop($invoice, "customer_name") ?? "—"), (R.prop($invoice, "customer_cr") ?? "—"), Text.of((R.prop($invoice, "customer_tax_number") ?? "—")), (R.call(F.optional(R.prop($invoice, "issued_at")), "format", ["Y-m-d"]) ?? "—"), (R.call(F.optional(R.prop($invoice, "due_at")), "format", ["Y-m-d"]) ?? "—"), Text.of((R.prop($invoice, "po_number") ?? "—")), Text.of((R.prop($invoice, "external_reference") ?? "—")), Archive_Amount.of(R.prop($invoice, "subtotal")), Archive_Amount.of(R.prop($invoice, "discount_total")), Archive_Amount.of(R.prop($invoice, "tax_total")), Archive_Amount.of(R.prop($invoice, "total")), Archive_Amount.of((await R.call($invoice, "paidTotal", []))), Archive_Amount.of((await R.call($invoice, "outstanding", []))), (await R.call($invoice, "paymentState", [])), R.prop($invoice, "status"))]));
}
  }

  static async customers($book: any, $bid: any, $period: any): Promise<any> {
let $rows: any, $customer: any, _t1: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("الاسم"), F.__("الاسم القانوني"), F.__("النوع"), F.__("الهاتف"), F.__("البريد"), F.__("الرقم الضريبي"), F.__("السجل التجاري"), F.__("العنوان"), F.__("البيع الآجل"), F.__("حد الائتمان"), F.__("مدة السداد"), F.__("تاريخ الميلاد"))]);
$rows = R.call(R.call(Customer.query().where("business_id", $bid), "where", ["created_at", "<", (await R.call($period, "next", []))]), "orderBy", ["id"]);
L2: for (const [, v2] of R.each((await R.call($rows, "cursor", [])))) {
$customer = v2;
(await R.call($book, "row", [R.l(R.prop($customer, "name"), (R.prop($customer, "legal_name") ?? "—"), (R.prop($customer, "customer_type") ?? "—"), Text.of((R.prop($customer, "phone") ?? "—")), (R.prop($customer, "email") ?? "—"), Text.of((R.prop($customer, "tax_number") ?? "—")), Text.of((R.prop($customer, "commercial_registration") ?? "—")), (R.prop($customer, "address") ?? (R.prop($customer, "billing_address") ?? "—")), (R.t(R.prop($customer, "allow_credit_sales")) ? F.__("نعم") : F.__("لا")), Archive_Amount.of((R.prop($customer, "credit_limit") ?? 0)), ((R.prop($customer, "payment_terms_days") != null) ? R.int(R.prop($customer, "payment_terms_days")) : "—"), Text.of((R.t(_t1 = CustomerFlags.formatBirthday($customer)) ? _t1 : "—")))]));
}
  }

  static async employees($book: any, $bid: any): Promise<any> {
let $user: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("الاسم"), F.__("البريد"), F.__("الهاتف"), F.__("الدور"), F.__("تاريخ الإضافة"))]);
L3: for (const [, v3] of R.each((await R.call(R.call(User.query().where("business_id", $bid), "orderBy", ["id"]), "cursor", [])))) {
$user = v3;
(await R.call($book, "row", [R.l(R.prop($user, "name"), (R.prop($user, "email") ?? "—"), Text.of((R.prop($user, "phone") ?? "—")), Roles.label(R.prop($user, "role")), (R.call(F.optional(R.prop($user, "created_at")), "format", ["Y-m-d"]) ?? "—"))]));
}
  }

  static async expenses($book: any, $bid: any, $period: any): Promise<any> {
let $rows: any, $expense: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("التاريخ"), F.__("النوع"), F.__("الوصف"), F.__("المبلغ"), F.__("طريقة الدفع"), F.__("المرجع"), F.__("الحالة"), F.__("الموظف"))]);
$rows = R.call(R.call(Expense.query().where("business_id", $bid), "whereBetween", ["spent_at", R.l(R.call((await R.call($period, "start", [])), "toDateString", []), R.call((await R.call($period, "end", [])), "toDateString", []))]), "orderBy", ["id"]);
L4: for (const [, v4] of R.each((await R.call($rows, "cursor", [])))) {
$expense = v4;
(await R.call($book, "row", [R.l((R.call(F.optional(R.prop($expense, "spent_at")), "format", ["Y-m-d"]) ?? "—"), (R.prop($expense, "type") ?? "—"), (R.prop($expense, "description") ?? "—"), Archive_Amount.of(F.abs(R.num(R.prop($expense, "amount")))), (R.prop($expense, "method") ?? "—"), Text.of((R.prop($expense, "reference") ?? "—")), (R.prop($expense, "status") ?? "—"), (R.prop($expense, "employee_name") ?? "—"))]));
}
  }

  static async finance($book: any, $bid: any, $period: any): Promise<any> {
let $balance: any, $account: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("الرمز"), F.__("الحساب"), F.__("النوع"), F.__("مدين"), F.__("دائن"), F.__("الرصيد"))]);
$balance = (await Ledger.trialBalance($bid, (await R.call($period, "end", []))));
L5: for (const [, v5] of R.each((R.at($balance, "accounts") ?? R.l()))) {
$account = v5;
if ((R.same(R.num(R.at($account, "debit")), 0) && R.same(R.num(R.at($account, "credit")), 0))) {
continue L5;
}
(await R.call($book, "row", [R.l(Text.of(R.s(R.at($account, "code"))), R.at($account, "name"), R.at($account, "type"), Archive_Amount.of(R.at($account, "debit")), Archive_Amount.of(R.at($account, "credit")), Archive_Amount.of(R.at($account, "balance")))]));
}
  }

  static async inventory($book: any, $bid: any, $period: any): Promise<any> {
let $after: any, $movement: any, $categories: any, $product: any, $closing: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("الصنف"), F.__("رمز الصنف"), F.__("التصنيف"), F.__("الرصيد آخر الفترة"), F.__("التكلفة"), F.__("قيمة الرصيد"), F.__("السعر"))]);
$after = R.l();
L6: for (const [, v6] of R.each((await R.call(R.call(R.call(InventoryMovement.query().where("business_id", $bid), "where", ["created_at", ">=", (await R.call($period, "next", []))]), "select", ["product_id", "quantity"]), "cursor", [])))) {
$movement = v6;
if ((R.prop($movement, "product_id") == null)) {
continue L6;
}
$after = R.put($after, [R.prop($movement, "product_id")], R.cp(R.add((R.at($after, R.prop($movement, "product_id")) ?? 0), R.int(R.prop($movement, "quantity")))));
}
$categories = R.call((await R.call(Category.query().where("business_id", $bid), "pluck", ["name", "id"])), "all", []);
L7: for (const [, v7] of R.each((await R.call(R.call(Product.query().where("business_id", $bid), "orderBy", ["id"]), "cursor", [])))) {
$product = v7;
$closing = (R.int(R.prop($product, "quantity")) - R.num((R.at($after, R.prop($product, "id")) ?? 0)));
(await R.call($book, "row", [R.l(R.prop($product, "name"), Text.of((R.prop($product, "sku") ?? "—")), (R.at($categories, R.prop($product, "category_id")) ?? "—"), $closing, Archive_Amount.of(R.prop($product, "cost")), Archive_Amount.of((R.num($closing) * R.num(R.prop($product, "cost")))), Archive_Amount.of(R.prop($product, "price")))]));
}
  }

  static async issuedInvoices($bid: any, $period: any): Promise<any> {
$bid = R.int($bid); 
return R.call(R.call(R.call(CustomerInvoice.query().where("business_id", $bid), "where", ["status", CustomerInvoice.ISSUED]), "whereBetween", ["issued_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
  }

  static async payroll($book: any, $bid: any, $period: any): Promise<any> {
let $runs: any, $run: any, $line: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("المسيرة"), F.__("الفترة"), F.__("الموظف"), F.__("الأساسي"), F.__("البدلات"), F.__("الإضافي"), F.__("الاستقطاعات"), F.__("الصافي"), F.__("طريقة الدفع"), F.__("مدفوع"), F.__("حالة المسيرة"))]);
$runs = (await R.call(R.call(R.call(PayrollRun.query().where("business_id", $bid), "whereBetween", ["created_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]), "get", []));
L8: for (const [, v8] of R.each($runs)) {
$run = v8;
L9: for (const [, v9] of R.each((await R.call(R.call(R.call($run, "lines", []), "orderBy", ["id"]), "cursor", [])))) {
$line = v9;
(await R.call($book, "row", [R.l(Text.of(R.prop($run, "number")), Text.of(R.prop($run, "period")), (R.prop($line, "employee_name") ?? "—"), Archive_Amount.of(R.prop($line, "basic")), Archive_Amount.of(R.prop($line, "allowances")), Archive_Amount.of(R.prop($line, "overtime")), Archive_Amount.of(R.prop($line, "deductions")), Archive_Amount.of(R.prop($line, "net")), (R.prop($line, "payment_method") ?? "—"), (R.t(R.prop($line, "paid")) ? F.__("نعم") : F.__("لا")), (R.prop($run, "status") ?? "—"))]));
}
}
  }

  static async purchaseOrders($book: any, $bid: any, $period: any): Promise<any> {
let $branches: any, $rows: any, $po: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("رقم الأمر"), F.__("المورّد"), F.__("التاريخ"), F.__("الفرع"), F.__("المجموع الفرعي"), F.__("خصم المورّد"), F.__("الشحن"), F.__("الضريبة"), F.__("الإجمالي"), F.__("حالة الاستلام"), F.__("طريقة الدفع"), F.__("مرجع المورّد"))]);
$branches = (await Sheets.branchNames($bid));
$rows = R.call(R.call(PurchaseOrder.query().where("business_id", $bid), "whereBetween", ["ordered_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
L10: for (const [, v10] of R.each((await R.call($rows, "cursor", [])))) {
$po = v10;
(await R.call($book, "row", [R.l(Text.of(R.prop($po, "number")), (R.prop($po, "supplier_name") ?? "—"), (R.call(F.optional(R.prop($po, "ordered_at")), "format", ["Y-m-d"]) ?? "—"), (R.at($branches, R.prop($po, "branch_id")) ?? "—"), Archive_Amount.of(R.prop($po, "items_subtotal")), Archive_Amount.of(R.prop($po, "supplier_discount")), Archive_Amount.of(R.prop($po, "shipping_cost")), Archive_Amount.of(R.prop($po, "tax")), Archive_Amount.of(R.prop($po, "total")), (R.prop($po, "status") ?? "—"), (R.prop($po, "payment_method") ?? "—"), Text.of((R.prop($po, "supplier_reference") ?? "—")))]));
}
  }

  static async sales($book: any, $bid: any, $period: any): Promise<any> {
let $rows: any, $order: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("رقم الطلب"), F.__("التاريخ"), F.__("الفرع"), F.__("العميل"), F.__("الموظف"), F.__("طريقة الدفع"), F.__("المجموع الفرعي"), F.__("الخصم"), F.__("الضريبة"), F.__("رسوم التوصيل"), F.__("الإجمالي"), F.__("حالة الدفع"), F.__("الحالة"))]);
$rows = R.call(R.call(R.call(Order.query().where("business_id", $bid), "where", ["is_held", false]), "whereBetween", ["ordered_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
L11: for (const [, v11] of R.each((await R.call($rows, "cursor", [])))) {
$order = v11;
(await R.call($book, "row", [R.l(Text.of(R.prop($order, "number")), (R.call(F.optional(R.prop($order, "ordered_at")), "format", ["Y-m-d H:i"]) ?? "—"), ((await R.prop($order, "branch")) ?? "—"), (R.prop($order, "customer_name") ?? "—"), (R.prop($order, "employee_name") ?? "—"), (R.prop($order, "payment_method") ?? "—"), Archive_Amount.of(R.prop($order, "subtotal")), Archive_Amount.of(R.prop($order, "discount")), Archive_Amount.of(R.prop($order, "tax")), Archive_Amount.of(R.prop($order, "delivery_fee")), Archive_Amount.of(R.prop($order, "total")), (R.prop($order, "payment_status") ?? "—"), R.prop($order, "status"))]));
}
  }

  static async stockMovements($book: any, $bid: any, $period: any): Promise<any> {
let $branches: any, $rows: any, $movement: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("التاريخ"), F.__("الصنف"), F.__("رمز الصنف"), F.__("النوع"), F.__("الكمية"), F.__("الفرع"), F.__("الموظف"), F.__("ملاحظة"))]);
$branches = (await Sheets.branchNames($bid));
$rows = R.call(R.call(InventoryMovement.query().where("business_id", $bid), "whereBetween", ["created_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
L12: for (const [, v12] of R.each((await R.call($rows, "cursor", [])))) {
$movement = v12;
(await R.call($book, "row", [R.l((R.call(F.optional(R.prop($movement, "created_at")), "format", ["Y-m-d H:i"]) ?? "—"), R.prop($movement, "product_name"), Text.of((R.prop($movement, "sku") ?? "—")), R.prop($movement, "type"), R.int(R.prop($movement, "quantity")), (R.at($branches, R.prop($movement, "branch_id")) ?? "—"), (R.prop($movement, "employee_name") ?? "—"), ((await R.prop($movement, "note")) ?? "—"))]));
}
  }

  static async supplierInvoices($book: any, $bid: any, $period: any): Promise<any> {
let $suppliers: any, $rows: any, $bill: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("مرجع السند"), F.__("المورّد"), F.__("تاريخ الإصدار"), F.__("تاريخ الاستحقاق"), F.__("المجموع الفرعي"), F.__("الضريبة"), F.__("الإجمالي"), F.__("المدفوع"), F.__("المتبقي"), F.__("حالة السداد"), F.__("حالة الاعتماد"))]);
$suppliers = R.call((await R.call(Supplier.query().where("business_id", $bid), "pluck", ["name", "id"])), "all", []);
$rows = R.call(R.call(SupplierInvoice.query().where("business_id", $bid), "whereBetween", ["issued_at", R.l((await R.call($period, "start", [])), (await R.call($period, "end", [])))]), "orderBy", ["id"]);
L13: for (const [, v13] of R.each((await R.call($rows, "cursor", [])))) {
$bill = v13;
(await R.call($book, "row", [R.l(Text.of((R.prop($bill, "supplier_ref") ?? "—")), (R.at($suppliers, R.prop($bill, "supplier_id")) ?? "—"), (R.call(F.optional(R.prop($bill, "issued_at")), "format", ["Y-m-d"]) ?? "—"), (R.call(F.optional(R.prop($bill, "due_at")), "format", ["Y-m-d"]) ?? "—"), Archive_Amount.of(R.prop($bill, "subtotal")), Archive_Amount.of(R.prop($bill, "tax")), Archive_Amount.of(R.prop($bill, "total")), Archive_Amount.of(R.prop($bill, "paid")), Archive_Amount.of(F.max(0, (R.num(R.prop($bill, "total")) - R.num(R.prop($bill, "paid"))))), (R.prop($bill, "status") ?? "—"), (R.prop($bill, "approval_status") ?? "—"))]));
}
  }

  static async suppliers($book: any, $bid: any): Promise<any> {
let $supplier: any; $bid = R.int($bid); 
R.call($book, "head", [R.l(F.__("الاسم"), F.__("الهاتف"), F.__("البريد"), F.__("مسؤول التواصل"), F.__("ملاحظات"))]);
L14: for (const [, v14] of R.each((await R.call(R.call(Supplier.query().where("business_id", $bid), "orderBy", ["id"]), "cursor", [])))) {
$supplier = v14;
(await R.call($book, "row", [R.l(R.prop($supplier, "name"), Text.of((R.prop($supplier, "phone") ?? "—")), (R.prop($supplier, "email") ?? "—"), (R.prop($supplier, "contact_person") ?? "—"), ((await R.prop($supplier, "notes")) ?? "—"))]));
}
  }

  static async write($name: any, $bid: any, $period: any, $path: any, $currency: any, $rtl: any): Promise<any> {
let $book: any, _t1: any; $name = R.s($name); $bid = R.int($bid); $path = R.s($path); $rtl = R.t($rtl); 
$book = Book.start((R.at(Sheets.FILES, $name) ?? $name), $rtl);
R.call($book, "caption", [R.l(((R.s(F.__("المتجر")) + ": ") + R.s((R.prop((await Business.query().find($bid)), "name") ?? "—"))), ((R.s(F.__("الورقة")) + ": ") + R.s(F.__((R.at(Sheets.FILES, $name) ?? $name)))), ((((R.s(F.__("الفترة")) + ": ") + R.s(R.call((await R.call($period, "start", [])), "format", ["Y-m-d"]))) + " — ") + R.s(R.call((await R.call($period, "end", [])), "format", ["Y-m-d"]))), ((R.s(F.__("العملة")) + ": ") + R.s((R.at($currency, "code") ?? ""))))]);
try {
(_t1 = $name, (_t1 === "Sales") ? (await Sheets.sales($book, $bid, $period)) : (_t1 === "Customer-Invoices") ? (await Sheets.customerInvoices($book, $bid, $period)) : (_t1 === "Purchase-Orders") ? (await Sheets.purchaseOrders($book, $bid, $period)) : (_t1 === "Supplier-Invoices") ? (await Sheets.supplierInvoices($book, $bid, $period)) : (_t1 === "Expenses") ? (await Sheets.expenses($book, $bid, $period)) : (_t1 === "Inventory") ? (await Sheets.inventory($book, $bid, $period)) : (_t1 === "Stock-Movements") ? (await Sheets.stockMovements($book, $bid, $period)) : (_t1 === "Customers") ? (await Sheets.customers($book, $bid, $period)) : (_t1 === "Suppliers") ? (await Sheets.suppliers($book, $bid)) : (_t1 === "Employees") ? (await Sheets.employees($book, $bid)) : (_t1 === "Payroll") ? (await Sheets.payroll($book, $bid, $period)) : (_t1 === "Finance") ? (await Sheets.finance($book, $bid, $period)) : R.raise(new InvalidArgumentException(("" + "ورقةٌ لا تُعرف: " + R.s($name)))));
if ((R.call($book, "rowCount", []) === 0)) {
return null;
}
R.call($book, "saveTo", [$path]);
return R.call($book, "rowCount", []);
} finally {
(await R.call($book, "close", []));
}
  }
}
R.register(Sheets)
