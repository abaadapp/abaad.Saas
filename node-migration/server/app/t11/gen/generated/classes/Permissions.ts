// حُرّر بيدٍ لقسم «صفحة الروابط» (bio) على Node وحده: لا يُعاد توليدُه، فتُمحى (.claude/rules/node.md)
// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { CustomerFlags } from './CustomerFlags.js'
import { WhatsAppInbox } from './WhatsAppInbox.js'
import { R, F } from '../../runtime/index.js'
import { bioOpenToAll } from '../../../../bio/launch.js'

export class Permissions {
  static fqcn = "App\\Support\\Permissions"
  static get OUTSIDE_PANEL(): any { return R.once(this, 'OUTSIDE_PANEL', () => R.l("pos")) }
  static get INBOX_ACTIONS(): any { return R.once(this, 'INBOX_ACTIONS', () => R.l(Permissions.INBOX_VIEW, Permissions.INBOX_REPLY)) }
  static get INBOX_VIEW(): any { return R.once(this, 'INBOX_VIEW', () => "whatsapp.inbox.view") }
  static get INBOX_REPLY(): any { return R.once(this, 'INBOX_REPLY', () => "whatsapp.inbox.reply") }
  static get ACTIONS(): any { return R.once(this, 'ACTIONS', () => R.m(["order.edit", "تعديل فواتير المبيعات وطلبات الموقع"], [Permissions.WEBSITE_CONFIGURE, "ضبط الموقع: التصميم والصفحات والنطاق"], [Permissions.BIO_CONFIGURE, "ضبط صفحة الروابط ونشرها"], [Permissions.ORDER_WEBSITE_NOTIFY, "تنبيهُ طلبات الموقع الإلكتروني"], [Permissions.PREPARATION_CANCEL, "إلغاء طلب مبيعات"], [Permissions.CUSTOMER_INVOICE_PREPARATION_EDIT, "تعديل بيانات التجهيز والتسليم"], [Permissions.POS_MOVEMENT, "قيد مبسّط من نقطة البيع"], ["credit.override", "ضبط ائتمان العميل وتجاوز حدّه"], [CustomerFlags.OVERRIDE, "تجاوز حظر البيع على عميل"], [Permissions.RECEIPT_VIEW, "عرض إشعارات الاستلام"], [Permissions.RECEIPT_CREATE, "تسجيل استلام بضاعة"], [Permissions.RECEIPT_APPROVE, "اعتماد استلام البضاعة"], [Permissions.RECEIPT_REJECT, "رفض إشعار استلام"], [Permissions.INVOICE_VIEW, "عرض سندات الموردين"], [Permissions.INVOICE_CREATE, "إدخال سند مورّد"], [Permissions.INVOICE_APPROVE, "اعتماد سند المورّد"], [Permissions.INVOICE_REJECT, "رفض سند المورّد"], [Permissions.INVOICE_OVERRIDE, "تجاوز عدم مطابقة سند المورّد"], [Permissions.INVOICE_PAY, "سداد سندات الموردين"], [Permissions.PAYROLL_VIEW, "عرض مسيرة الرواتب"], [Permissions.PAYROLL_APPROVE, "اعتماد مسيرة الرواتب"], [Permissions.PAYROLL_PAY, "صرف الرواتب"], [Permissions.BUSINESS_EXPORT, "تنزيل نسخة احتياطية من بيانات النشاط"], [Permissions.CUSTOMER_INVOICE_ISSUE, "إصدار فاتورة عميل"], [Permissions.CUSTOMER_INVOICE_CANCEL, "إلغاء فاتورة عميل صادرة"], [Permissions.CUSTOMER_INVOICE_EDIT_DRAFT, "تعديل فاتورة عميل مسودة"], [Permissions.CUSTOMER_INVOICE_EDIT_ISSUED, "تصحيح فاتورة عميل صادرة غير مدفوعة"], [Permissions.CUSTOMER_INVOICE_EDIT_PAID, "تصحيح فاتورة عميل مدفوعة جزئيًا أو كليًا"], [Permissions.CUSTOMER_INVOICE_CORRECT_PERIOD, "تصحيح فاتورة عميل من فترة سابقة أو مقفلة"], [Permissions.CUSTOMER_INVOICE_HISTORY, "عرض سجل تعديلات وتصحيحات فواتير العملاء"], [Permissions.FINANCIAL_CORRECTION_APPROVE, "اعتماد تصحيح مالي طلبه موظف آخر"], [Permissions.CUSTOMER_CREDIT_NOTE, "إصدار إشعار دائن"], [Permissions.CUSTOMER_CREDIT_NOTE_LINK, "ربط إشعار دائن سابق بطلبه"], [Permissions.CUSTOMER_POINTS_ADJUST, "تصحيح رصيد نقاط العميل"], [Permissions.ACCOUNTING_POLICY_TOGGLE, "تشغيل السياسات المحاسبية الجديدة وإطفاؤها"], [Permissions.BOUTIQUE_MOVEMENTS_VIEW, "عرض حركات البوتيك"], [Permissions.BOUTIQUE_INVOICE_MONEY, "مال البوتيك من فواتير العملاء"], [Permissions.BOUTIQUE_HOLDS, "المعلّق من أوراق البوتيك"], [Permissions.BOUTIQUE_AGREEMENTS, "الأسعار المتفق عليها مع البوتيكات"], [Permissions.CUSTOMER_PAYMENT_CREATE, "تسجيل تحصيل من عميل"], [Permissions.CUSTOMER_PAYMENT_CANCEL, "إلغاء تحصيل عميل"], [Permissions.PAYMENT_LINK_CREATE, "إنشاء روابط الدفع"], [Permissions.ATTACHMENT_VIEW, "فتح مرفقات المستندات المالية"], [Permissions.TRANSFER_VIEW, "مشاهدة تحويلات فروعه"], [Permissions.TRANSFER_VIEW_ALL, "مشاهدة جميع تحويلات النشاط"], [Permissions.TRANSFER_CREATE, "إنشاء طلب نقل مخزون"], [Permissions.TRANSFER_APPROVE, "الموافقة على النقل وطلبات التزويد"], [Permissions.TRANSFER_DISPATCH, "تجهيز البضاعة وتأكيد الإرسال"], [Permissions.TRANSFER_RECEIVE, "تأكيد استلام التحويل"], [Permissions.TRANSFER_RESOLVE, "معالجة فرق الاستلام"], [Permissions.SUPPLY_CREATE, "إنشاء طلب تزويد"], [Permissions.JOURNAL_REVERSE, "عكس قيد يدوي"], [Permissions.BOOKS_CLOSE, "إقفال الدفاتر وتاريخ آخر إقرار"], [Permissions.BANK_RECONCILE, "مطابقة كشف البنك"], [Permissions.PAYMOB_SETTLE, "تسويات Paymob"], [Permissions.EXPENSE_DELETE, "حذف مصروف واستعادته"], [Permissions.PURCHASE_DELETE, "حذف أمر شراء"], [Permissions.STOCK_ADJUST, "تسوية كمية المخزون"], [Permissions.STOCK_COUNT, "اعتماد نتيجة الجرد"], [Permissions.STOCK_COUNT_APPROVE, "اعتماد الجرد المعتمد قبل تشغيل خصم المخزون"], [Permissions.BOUTIQUE_VIEW, "عرض البوتيكات"], [Permissions.BOUTIQUE_MANAGE, "إنشاء البوتيك وتعديل بياناته وأرشفته"], [Permissions.BOUTIQUE_TERMS, "تغيير نسبة العمولة والسعر المتفق عليه"], [Permissions.BOUTIQUE_PRODUCTS, "ربط المنتجات بالبوتيك وفك الربط"], [Permissions.BOUTIQUE_DUES, "عرض مستحقات البوتيك وكشوفه"], [Permissions.BOUTIQUE_SETTLE, "إصدار ورقة تسوية البوتيك"], [Permissions.BOUTIQUE_PAY, "سداد مستحقات البوتيك"], [Permissions.BOUTIQUE_RETURNS, "تحديد من يتحمّل مرتجع البوتيك"], [Permissions.RECEIVABLES_UNCOLLECTED_VIEW, "عرض الطلبات والفواتير غير المحصّلة"])) }
  static get ALWAYS_OPEN(): any { return R.once(this, 'ALWAYS_OPEN', () => R.l()) }
  static get ACTION_ROLES(): any { return R.once(this, 'ACTION_ROLES', () => R.m(["order.edit", R.l("admin", "manager")], [Permissions.WEBSITE_CONFIGURE, R.l("admin", "manager")], [Permissions.BIO_CONFIGURE, R.l("admin", "manager")], [Permissions.ORDER_WEBSITE_NOTIFY, R.l("admin", "manager", "sales", "delivery")], [Permissions.PREPARATION_CANCEL, R.l("admin", "manager")], [Permissions.CUSTOMER_INVOICE_PREPARATION_EDIT, R.l("admin")], [Permissions.POS_MOVEMENT, R.l("admin", "manager")], ["credit.override", R.l("admin", "manager")], [CustomerFlags.OVERRIDE, R.l("admin")], [Permissions.BUSINESS_EXPORT, R.l("admin")], [Permissions.RECEIPT_VIEW, R.l("admin", "manager", "accountant", "inventory")], [Permissions.RECEIPT_CREATE, R.l("admin", "manager", "inventory")], [Permissions.INVOICE_VIEW, R.l("admin", "manager", "accountant", "inventory")], [Permissions.INVOICE_CREATE, R.l("admin", "manager", "inventory")], [Permissions.ATTACHMENT_VIEW, R.l("admin", "manager", "accountant", "inventory")], [Permissions.RECEIPT_APPROVE, R.l("admin", "manager")], [Permissions.RECEIPT_REJECT, R.l("admin", "manager")], [Permissions.INVOICE_APPROVE, R.l("admin", "manager")], [Permissions.INVOICE_REJECT, R.l("admin", "manager")], [Permissions.INVOICE_OVERRIDE, R.l("admin")], [Permissions.INVOICE_PAY, R.l("admin", "manager")], [Permissions.CUSTOMER_INVOICE_ISSUE, R.l("admin", "manager", "accountant")], [Permissions.CUSTOMER_PAYMENT_CREATE, R.l("admin", "manager", "accountant")], [Permissions.CUSTOMER_PAYMENT_CANCEL, R.l("admin", "manager")], [Permissions.PAYMENT_LINK_CREATE, R.l("admin", "manager", "accountant")], [Permissions.CUSTOMER_CREDIT_NOTE, R.l("admin", "manager", "accountant")], [Permissions.CUSTOMER_CREDIT_NOTE_LINK, R.l("admin")], [Permissions.CUSTOMER_POINTS_ADJUST, R.l("admin")], [Permissions.ACCOUNTING_POLICY_TOGGLE, R.l("admin")], [Permissions.BOUTIQUE_MOVEMENTS_VIEW, R.l("admin")], [Permissions.BOUTIQUE_INVOICE_MONEY, R.l("admin")], [Permissions.BOUTIQUE_HOLDS, R.l("admin")], [Permissions.BOUTIQUE_AGREEMENTS, R.l("admin")], [Permissions.CUSTOMER_INVOICE_CANCEL, R.l("admin", "manager")], [Permissions.CUSTOMER_INVOICE_EDIT_DRAFT, R.l("admin")], [Permissions.CUSTOMER_INVOICE_EDIT_ISSUED, R.l("admin")], [Permissions.CUSTOMER_INVOICE_EDIT_PAID, R.l("admin")], [Permissions.CUSTOMER_INVOICE_CORRECT_PERIOD, R.l("admin")], [Permissions.CUSTOMER_INVOICE_HISTORY, R.l("admin")], [Permissions.FINANCIAL_CORRECTION_APPROVE, R.l("admin")], [Permissions.PAYROLL_VIEW, R.l("admin", "manager", "accountant")], [Permissions.PAYROLL_APPROVE, R.l("admin", "manager")], [Permissions.PAYROLL_PAY, R.l("admin", "manager")], [Permissions.TRANSFER_VIEW, R.l("admin", "manager", "inventory")], [Permissions.TRANSFER_VIEW_ALL, R.l("admin")], [Permissions.TRANSFER_CREATE, R.l("admin", "manager")], [Permissions.TRANSFER_APPROVE, R.l("admin")], [Permissions.TRANSFER_DISPATCH, R.l("admin", "manager", "inventory")], [Permissions.TRANSFER_RECEIVE, R.l("admin", "manager", "inventory")], [Permissions.TRANSFER_RESOLVE, R.l("admin")], [Permissions.SUPPLY_CREATE, R.l("admin", "manager")], [Permissions.JOURNAL_REVERSE, R.l("admin")], [Permissions.BOOKS_CLOSE, R.l("admin")], [Permissions.BANK_RECONCILE, R.l("admin")], [Permissions.PAYMOB_SETTLE, R.l("admin")], [Permissions.EXPENSE_DELETE, R.l("admin")], [Permissions.PURCHASE_DELETE, R.l("admin")], [Permissions.STOCK_ADJUST, R.l("admin")], [Permissions.STOCK_COUNT, R.l("admin")], [Permissions.STOCK_COUNT_APPROVE, R.l("admin")], [Permissions.BOUTIQUE_VIEW, R.l("admin", "manager", "inventory", "sales")], [Permissions.BOUTIQUE_MANAGE, R.l("admin")], [Permissions.BOUTIQUE_TERMS, R.l("admin")], [Permissions.BOUTIQUE_PRODUCTS, R.l("admin")], [Permissions.BOUTIQUE_DUES, R.l("admin")], [Permissions.BOUTIQUE_SETTLE, R.l("admin")], [Permissions.BOUTIQUE_PAY, R.l("admin")], [Permissions.BOUTIQUE_RETURNS, R.l("admin")], [Permissions.RECEIVABLES_UNCOLLECTED_VIEW, R.l("admin")])) }
  static get PANEL_ROLES(): any { return R.once(this, 'PANEL_ROLES', () => R.l("admin", "manager", "accountant", "inventory", "sales", "delivery")) }
  static get SECTIONS(): any { return R.once(this, 'SECTIONS', () => R.l("dashboard", "customers", "products", "orders", "marketing", "inventory", "finance", "expenses", "settings", "website", "bio", "integrations", "suppliers", "purchases", "employees", "pos", "reports", "preparation")) }
  static get INHERITED_FROM_SECTIONS(): any { return R.once(this, 'INHERITED_FROM_SECTIONS', () => R.m([Permissions.JOURNAL_REVERSE, R.m(["since", "2026-12"], ["sections", R.l("finance")])], [Permissions.BOOKS_CLOSE, R.m(["since", "2026-12"], ["sections", R.l("settings")])], [Permissions.BANK_RECONCILE, R.m(["since", "2026-12"], ["sections", R.l("finance")])], [Permissions.PAYMOB_SETTLE, R.m(["since", "2026-12"], ["sections", R.l("finance")])], [Permissions.EXPENSE_DELETE, R.m(["since", "2026-12"], ["sections", R.l("expenses")])], [Permissions.PURCHASE_DELETE, R.m(["since", "2026-12"], ["sections", R.l("purchases")])], [Permissions.STOCK_ADJUST, R.m(["since", "2026-12"], ["sections", R.l("inventory", "products")])], [Permissions.STOCK_COUNT, R.m(["since", "2026-12"], ["sections", R.l("inventory")])], [Permissions.BOUTIQUE_VIEW, R.m(["since", "2027-01"], ["sections", R.l("products")])], [Permissions.BOUTIQUE_MANAGE, R.m(["since", "2027-01"], ["sections", R.l("expenses")])], [Permissions.BOUTIQUE_TERMS, R.m(["since", "2027-01"], ["sections", R.l("expenses")])], [Permissions.BOUTIQUE_PRODUCTS, R.m(["since", "2027-01"], ["sections", R.l("products")])], [Permissions.BOUTIQUE_DUES, R.m(["since", "2027-01"], ["sections", R.l("expenses")])], [Permissions.BOUTIQUE_SETTLE, R.m(["since", "2027-01"], ["sections", R.l()], ["actions", R.l(Permissions.INVOICE_APPROVE)])], [Permissions.BOUTIQUE_PAY, R.m(["since", "2027-01"], ["sections", R.l()], ["actions", R.l(Permissions.INVOICE_PAY)])], [Permissions.BOUTIQUE_RETURNS, R.m(["since", "2027-01"], ["sections", R.l("expenses")])], [Permissions.BIO_CONFIGURE, R.m(["since", "2027-02"], ["sections", R.l()], ["actions", R.l(Permissions.WEBSITE_CONFIGURE)])])) }
  static get BOUTIQUE_DUES(): any { return R.once(this, 'BOUTIQUE_DUES', () => "boutique.dues") }
  static get BIO_CONFIGURE(): any { return R.once(this, 'BIO_CONFIGURE', () => "bio.configure") }
  static get WEBSITE_CONFIGURE(): any { return R.once(this, 'WEBSITE_CONFIGURE', () => "website.configure") }
  static get ORDER_WEBSITE_NOTIFY(): any { return R.once(this, 'ORDER_WEBSITE_NOTIFY', () => "order.websiteNotify") }
  static get PREPARATION_CANCEL(): any { return R.once(this, 'PREPARATION_CANCEL', () => "preparation.cancel") }
  static get CUSTOMER_INVOICE_PREPARATION_EDIT(): any { return R.once(this, 'CUSTOMER_INVOICE_PREPARATION_EDIT', () => "customerInvoice.preparation.edit") }
  static get POS_MOVEMENT(): any { return R.once(this, 'POS_MOVEMENT', () => "pos.movement") }
  static get RECEIPT_VIEW(): any { return R.once(this, 'RECEIPT_VIEW', () => "receipt.view") }
  static get RECEIPT_CREATE(): any { return R.once(this, 'RECEIPT_CREATE', () => "receipt.create") }
  static get RECEIPT_APPROVE(): any { return R.once(this, 'RECEIPT_APPROVE', () => "receipt.approve") }
  static get RECEIPT_REJECT(): any { return R.once(this, 'RECEIPT_REJECT', () => "receipt.reject") }
  static get INVOICE_VIEW(): any { return R.once(this, 'INVOICE_VIEW', () => "invoice.view") }
  static get INVOICE_CREATE(): any { return R.once(this, 'INVOICE_CREATE', () => "invoice.create") }
  static get INVOICE_APPROVE(): any { return R.once(this, 'INVOICE_APPROVE', () => "invoice.approve") }
  static get INVOICE_REJECT(): any { return R.once(this, 'INVOICE_REJECT', () => "invoice.reject") }
  static get INVOICE_OVERRIDE(): any { return R.once(this, 'INVOICE_OVERRIDE', () => "invoice.override") }
  static get INVOICE_PAY(): any { return R.once(this, 'INVOICE_PAY', () => "invoice.pay") }
  static get PAYROLL_VIEW(): any { return R.once(this, 'PAYROLL_VIEW', () => "payroll.view") }
  static get PAYROLL_APPROVE(): any { return R.once(this, 'PAYROLL_APPROVE', () => "payroll.approve") }
  static get PAYROLL_PAY(): any { return R.once(this, 'PAYROLL_PAY', () => "payroll.pay") }
  static get BUSINESS_EXPORT(): any { return R.once(this, 'BUSINESS_EXPORT', () => "business.export") }
  static get CUSTOMER_INVOICE_ISSUE(): any { return R.once(this, 'CUSTOMER_INVOICE_ISSUE', () => "customerInvoice.issue") }
  static get CUSTOMER_INVOICE_CANCEL(): any { return R.once(this, 'CUSTOMER_INVOICE_CANCEL', () => "customerInvoice.cancel") }
  static get CUSTOMER_INVOICE_EDIT_DRAFT(): any { return R.once(this, 'CUSTOMER_INVOICE_EDIT_DRAFT', () => "customerInvoice.editDraft") }
  static get CUSTOMER_INVOICE_EDIT_ISSUED(): any { return R.once(this, 'CUSTOMER_INVOICE_EDIT_ISSUED', () => "customerInvoice.editIssued") }
  static get CUSTOMER_INVOICE_EDIT_PAID(): any { return R.once(this, 'CUSTOMER_INVOICE_EDIT_PAID', () => "customerInvoice.editPaid") }
  static get CUSTOMER_INVOICE_CORRECT_PERIOD(): any { return R.once(this, 'CUSTOMER_INVOICE_CORRECT_PERIOD', () => "customerInvoice.correctPeriod") }
  static get CUSTOMER_INVOICE_HISTORY(): any { return R.once(this, 'CUSTOMER_INVOICE_HISTORY', () => "customerInvoice.history") }
  static get FINANCIAL_CORRECTION_APPROVE(): any { return R.once(this, 'FINANCIAL_CORRECTION_APPROVE', () => "financialCorrection.approve") }
  static get CUSTOMER_CREDIT_NOTE(): any { return R.once(this, 'CUSTOMER_CREDIT_NOTE', () => "customerCreditNote.create") }
  static get CUSTOMER_CREDIT_NOTE_LINK(): any { return R.once(this, 'CUSTOMER_CREDIT_NOTE_LINK', () => "customerCreditNote.link") }
  static get CUSTOMER_POINTS_ADJUST(): any { return R.once(this, 'CUSTOMER_POINTS_ADJUST', () => "customerPoints.adjust") }
  static get ACCOUNTING_POLICY_TOGGLE(): any { return R.once(this, 'ACCOUNTING_POLICY_TOGGLE', () => "accountingPolicy.toggle") }
  static get BOUTIQUE_MOVEMENTS_VIEW(): any { return R.once(this, 'BOUTIQUE_MOVEMENTS_VIEW', () => "boutique.movements") }
  static get BOUTIQUE_INVOICE_MONEY(): any { return R.once(this, 'BOUTIQUE_INVOICE_MONEY', () => "boutique.invoiceMoney") }
  static get BOUTIQUE_HOLDS(): any { return R.once(this, 'BOUTIQUE_HOLDS', () => "boutique.holds") }
  static get BOUTIQUE_AGREEMENTS(): any { return R.once(this, 'BOUTIQUE_AGREEMENTS', () => "boutique.agreements") }
  static get CUSTOMER_PAYMENT_CREATE(): any { return R.once(this, 'CUSTOMER_PAYMENT_CREATE', () => "customerPayment.create") }
  static get CUSTOMER_PAYMENT_CANCEL(): any { return R.once(this, 'CUSTOMER_PAYMENT_CANCEL', () => "customerPayment.cancel") }
  static get PAYMENT_LINK_CREATE(): any { return R.once(this, 'PAYMENT_LINK_CREATE', () => "paymentLink.create") }
  static get ATTACHMENT_VIEW(): any { return R.once(this, 'ATTACHMENT_VIEW', () => "attachment.view") }
  static get TRANSFER_VIEW(): any { return R.once(this, 'TRANSFER_VIEW', () => "transfer.view") }
  static get TRANSFER_VIEW_ALL(): any { return R.once(this, 'TRANSFER_VIEW_ALL', () => "transfer.viewAll") }
  static get TRANSFER_CREATE(): any { return R.once(this, 'TRANSFER_CREATE', () => "transfer.create") }
  static get TRANSFER_APPROVE(): any { return R.once(this, 'TRANSFER_APPROVE', () => "transfer.approve") }
  static get TRANSFER_DISPATCH(): any { return R.once(this, 'TRANSFER_DISPATCH', () => "transfer.dispatch") }
  static get TRANSFER_RECEIVE(): any { return R.once(this, 'TRANSFER_RECEIVE', () => "transfer.receive") }
  static get TRANSFER_RESOLVE(): any { return R.once(this, 'TRANSFER_RESOLVE', () => "transfer.resolve") }
  static get SUPPLY_CREATE(): any { return R.once(this, 'SUPPLY_CREATE', () => "supply.create") }
  static get JOURNAL_REVERSE(): any { return R.once(this, 'JOURNAL_REVERSE', () => "journal.reverse") }
  static get BOOKS_CLOSE(): any { return R.once(this, 'BOOKS_CLOSE', () => "books.close") }
  static get BANK_RECONCILE(): any { return R.once(this, 'BANK_RECONCILE', () => "bank.reconcile") }
  static get PAYMOB_SETTLE(): any { return R.once(this, 'PAYMOB_SETTLE', () => "paymob.settle") }
  static get EXPENSE_DELETE(): any { return R.once(this, 'EXPENSE_DELETE', () => "expense.delete") }
  static get PURCHASE_DELETE(): any { return R.once(this, 'PURCHASE_DELETE', () => "purchase.delete") }
  static get STOCK_ADJUST(): any { return R.once(this, 'STOCK_ADJUST', () => "stock.adjust") }
  static get STOCK_COUNT(): any { return R.once(this, 'STOCK_COUNT', () => "stock.count") }
  static get STOCK_COUNT_APPROVE(): any { return R.once(this, 'STOCK_COUNT_APPROVE', () => "stock.countApprove") }
  static get BOUTIQUE_VIEW(): any { return R.once(this, 'BOUTIQUE_VIEW', () => "boutique.view") }
  static get BOUTIQUE_MANAGE(): any { return R.once(this, 'BOUTIQUE_MANAGE', () => "boutique.manage") }
  static get BOUTIQUE_TERMS(): any { return R.once(this, 'BOUTIQUE_TERMS', () => "boutique.terms") }
  static get BOUTIQUE_PRODUCTS(): any { return R.once(this, 'BOUTIQUE_PRODUCTS', () => "boutique.products") }
  static get BOUTIQUE_SETTLE(): any { return R.once(this, 'BOUTIQUE_SETTLE', () => "boutique.settle") }
  static get BOUTIQUE_PAY(): any { return R.once(this, 'BOUTIQUE_PAY', () => "boutique.pay") }
  static get BOUTIQUE_RETURNS(): any { return R.once(this, 'BOUTIQUE_RETURNS', () => "boutique.returns") }
  static get RECEIVABLES_UNCOLLECTED_VIEW(): any { return R.once(this, 'RECEIVABLES_UNCOLLECTED_VIEW', () => "receivables.uncollected.view") }
  static get MAP(): any { return R.once(this, 'MAP', () => R.m(["admin", R.l("*")], ["manager", R.l("*")], ["accountant", R.l("dashboard", "orders", "customers", "finance", "expenses", "employees", "pos", "reports", "suppliers", "purchases")], ["inventory", R.l("dashboard", "products", "inventory", "suppliers", "purchases", "pos", "preparation")], ["sales", R.l("dashboard", "orders", "customers", "products", "pos", "preparation")], ["cashier", R.l("dashboard", "pos")], ["delivery", R.l("dashboard", "orders", "pos", "preparation")])) }
  static get ROUTES(): any { return R.once(this, 'ROUTES', () => R.m(["dashboard", "admin.dashboard"], ["customers", "admin.customers.index"], ["products", "admin.products.index"], ["orders", "admin.orders.index"], ["marketing", "admin.marketing.loyalty"], ["inventory", "admin.inventory.index"], ["finance", "admin.finance.index"], ["expenses", "admin.expenses.index"], ["website", "admin.website.index"], ["bio", "admin.bio.index"], ["integrations", "admin.integrations.index"], ["settings", "admin.settings.index"], ["suppliers", "admin.suppliers.index"], ["purchases", "admin.purchases.index"], ["employees", "admin.employees.index"], ["pos", "pos.index"], ["reports", "admin.reports.index"], ["preparation", "admin.preparation.index"])) }

  static abilities($role: any): any {
if ($role != null) $role = R.s($role); 
return (R.at(Permissions.MAP, $role) ?? R.l());
  }

  static actions(): any {

return F.array_keys(Permissions.ACTIONS);
  }

  static allows($role: any, $section: any): any {
let $abilities: any; if ($role != null) $role = R.s($role); $section = R.s($section); 
if (($role === "super_admin")) {
return true;
}
$abilities = Permissions.abilities($role);
if (F.in_array("*", $abilities, true)) {
return true;
}
if (F.in_array($section, Permissions.ALWAYS_OPEN, true)) {
return true;
}
return F.in_array($section, $abilities, true);
  }

  static allowsAction($role: any, $action: any): any {
if ($role != null) $role = R.s($role); $action = R.s($action); 
return F.in_array($role, (R.at(Permissions.ACTION_ROLES, $action) ?? R.l()), true);
  }

  static entersBySections($user: any): any {

if (($user == null)) {
return false;
}
if ((R.t(R.call($user, "isSuperAdmin", [])) || F.in_array(R.prop($user, "role"), Permissions.PANEL_ROLES, true))) {
return true;
}
return R.call(R.call(R.call(F.collect((R.prop($user, "permissions") ?? R.l())), "filter", [(($s: any): any => F.in_array($s, Permissions.SECTIONS, true))]), "reject", [(($s: any): any => F.in_array($s, Permissions.OUTSIDE_PANEL, true))]), "isNotEmpty", []);
  }

  static async entersPanel($user: any): Promise<any> {

return (R.t(Permissions.entersBySections($user)) || R.t((await WhatsAppInbox.canView($user))));
  }

  static inboxMay($user: any, $action: any): any {
let $level: any, _t1: any; $action = R.s($action); 
if (R.t(Permissions.isOwner($user))) {
return true;
}
$level = R.prop($user, "whatsapp_inbox");
return (_t1 = $action, (R.same(_t1, Permissions.INBOX_VIEW)) ? F.in_array($level, WhatsAppInbox.LEVELS, true) : (R.same(_t1, Permissions.INBOX_REPLY)) ? R.same($level, WhatsAppInbox.REPLY) : false);
  }

  static async inheritsFromSections($user: any, $action: any): Promise<any> {
let $rule: any, $section: any, $held: any; $action = R.s($action); 
$rule = (R.at(Permissions.INHERITED_FROM_SECTIONS, $action) ?? null);
if ((($rule == null) || !R.t(Permissions.savedBefore(R.prop($user, "permissions_known"), R.at($rule, "since"))))) {
return false;
}
L1: for (const [, v1] of R.each(R.at($rule, "sections"))) {
$section = v1;
if (R.t((await R.call($user, "allows", [$section])))) {
return true;
}
}
L2: for (const [, v2] of R.each((R.at($rule, "actions") ?? R.l()))) {
$held = v2;
if (R.t((await R.call($user, "may", [$held])))) {
return true;
}
}
return false;
  }

  static isOwner($actor: any): any {

return ((($actor != null) && (R.prop($actor, "role") === "admin")) && !R.t(R.call($actor, "hasManualPermissions", [])));
  }

  static async panelEntry($user: any): Promise<any> {

if ((($user == null) || !R.t((await Permissions.entersPanel($user))))) {
return null;
}
if (R.t(R.call($user, "isSuperAdmin", []))) {
return F.route("super-admin.dashboard");
}
if (!R.t(Permissions.entersBySections($user))) {
return F.route("admin.whatsappInbox.index");
}
return (await R.call(R.call((await R.call(R.call(F.collect(Permissions.SECTIONS), "reject", [(($s: any): any => F.in_array($s, Permissions.OUTSIDE_PANEL, true))]), "filter", [(async ($s: any) => (await R.call($user, "allows", [$s])))])), "map", [(($s: any): any => Permissions.routeFor($s))]), "first", [(($r: any): any => ($r != null))]));
  }

  static routeFor($section: any): any {
$section = R.s($section); 
return ((R.at(Permissions.ROUTES, $section) != null) ? F.route(R.at(Permissions.ROUTES, $section)) : null);
  }

  static savedBefore($known: any, $since: any): any {
if ($known != null) $known = R.s($known); $since = R.s($since); 
return ((($known == null) || ($known === "")) || (R.cmp(F.strcmp($known, $since), 0) < 0));
  }

  static sectionLabels(): any {
let $labels: any; 
$labels = R.m(["dashboard", "لوحة التحكم"], ["customers", "العملاء"], ["products", "المنتجات"], ["orders", "المبيعات"], ["marketing", "أدوات التسويق"], ["inventory", "المخزون"], ["finance", "المالية"], ["expenses", "مصاريف شهرية"], ["settings", "الإعدادات"], ["website", "الموقع الإلكتروني"], ["bio", "صفحة الروابط"], ["integrations", "التطبيقات التكاملية"], ["suppliers", "الموردين"], ["purchases", "المشتريات"], ["employees", "الرواتب والموظفين"], ["pos", "نقطة البيع"], ["reports", "التقارير"], ["preparation", "لوحة التجهيز"]);
return R.call(R.call(R.call(F.collect(Permissions.SECTIONS), "reject", [(($s: any): any => $s === "bio" && !bioOpenToAll())]), "mapWithKeys", [(($s: any): any => R.m([$s, F.__((R.at($labels, $s) ?? $s))]))]), "all", []);
  }

  static sections(): any {

return Permissions.SECTIONS;
  }

  static seesDashboardMoney($user: any): any {

if (($user == null)) {
return false;
}
if ((R.t(R.call($user, "isSuperAdmin", [])) || R.t(Permissions.isOwner($user)))) {
return true;
}
return (R.prop($user, "dashboard_money") !== false);
  }
}
R.register(Permissions)
