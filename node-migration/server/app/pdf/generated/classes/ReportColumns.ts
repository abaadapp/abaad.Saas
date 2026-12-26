// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class ReportColumns {
  static fqcn = 'App\\Support\\ReportColumns'
  static get CARDS(): any {
    return R.once(this, 'CARDS', () =>
      R.m(
        [
          'costs',
          R.l(
            R.l('total', 'إجمالي التكاليف والخسائر', 'money'),
            R.l('cost_of_sales', 'تكلفة المبيعات', 'money'),
            R.l('operating', 'تكاليف التشغيل', 'money'),
            R.l('losses', 'الخسائر', 'money'),
            R.l('other', 'مصروفات وخسائر أخرى', 'money')
          ),
        ],
        [
          'vat',
          R.l(
            R.l('taxable', 'المبيعات الخاضعة', 'money'),
            R.l('output', 'ضريبة المخرجات', 'money'),
            R.l('input', 'ضريبة المدخلات', 'money'),
            R.l('due', 'الصافي المستحقّ', 'money')
          ),
        ],
        [
          'payments',
          R.l(
            R.l('total', 'إجمالي التحصيل', 'money'),
            R.l('count', 'عدد العمليات', 'number'),
            R.l('active', 'الوسائل النشطة', 'number'),
            R.l('topName', 'الأعلى تحصيلًا', 'text', R.l('topTotal', 'money', ' · '))
          ),
        ],
        [
          'staff',
          R.l(
            R.l('total', 'إجمالي المبيعات', 'money'),
            R.l('sellers', 'من باع في الفترة', 'number', R.l('staff', 'number', ' / ')),
            R.l('average', 'متوسّط البائع', 'money'),
            R.l('topName', 'الأعلى مبيعًا', 'text', R.l('topSales', 'money', ' · '))
          ),
        ],
        [
          'customers',
          R.l(
            R.l('total', 'إجمالي الإنفاق', 'money'),
            R.l('customers', 'عملاء اشتروا', 'number'),
            R.l('orders', 'عدد المشتريات', 'number'),
            R.l('average', 'متوسّط قيمة الشراء', 'money')
          ),
        ],
        [
          'finance',
          R.l(
            R.l('income', 'المقبوضات', 'money'),
            R.l('outgo', 'المدفوعات', 'money'),
            R.l('net', 'صافي الحركة', 'money'),
            R.l('count', 'عدد الحركات', 'number')
          ),
        ],
        [
          'profit',
          R.l(
            R.l('net_profit', 'صافي الربح', 'money'),
            R.l('margin', 'هامش صافي الربح', 'percent'),
            R.l('net_revenue', 'صافي الإيرادات', 'money'),
            R.l('gross_profit', 'مجمل الربح', 'money'),
            R.l('sales', 'إجمالي المبيعات', 'money'),
            R.l('tax', 'الضريبة المحصلة', 'money'),
            R.l('cogs', 'تكلفة البضاعة المباعة', 'money'),
            R.l('expenses', 'المصروفات التشغيلية', 'money'),
            R.l('unallocated', 'المصروفات العامة غير الموزعة (لم تُخصم من الفرع)', 'money'),
            R.l('scope_name', 'نطاق التقرير', 'text')
          ),
        ],
        [
          'expenses',
          R.l(
            R.l('total', 'إجمالي المصروفات المسجلة', 'money'),
            R.l('paid', 'المدفوع', 'money'),
            R.l('unpaid', 'غير المدفوع', 'money'),
            R.l('count', 'عدد المصروفات', 'number')
          ),
        ],
        [
          'bank',
          R.l(
            R.l('lines', 'أسطر الكشف', 'number'),
            R.l('matched', 'المطابَق', 'number'),
            R.l('unmatched', 'غير المطابَق', 'number'),
            R.l('total', 'إجمالي الحركة', 'money')
          ),
        ],
        [
          'orders',
          R.l(
            R.l('count', 'عدد الطلبات', 'number'),
            R.l('total', 'إجمالي المبيعات', 'money'),
            R.l('average', 'متوسّط قيمة الطلب', 'money'),
            R.l('cancelled', 'الملغاة', 'number'),
            R.l('delivery', 'طلبات التوصيل (غير الملغاة)', 'number'),
            R.l('pickup', 'طلبات الاستلام (غير الملغاة)', 'number'),
            R.l('delivery_fees', 'رسوم التوصيل — ضمن الإجمالي', 'money'),
            R.l('addons', 'قيمة الإضافات — ضمن الإجمالي', 'money')
          ),
        ],
        [
          'addons',
          R.l(
            R.l('uses', 'مرات استخدام الإضافات', 'number'),
            R.l('orders', 'طلبات فيها إضافات', 'number'),
            R.l('revenue', 'قيمة الإضافات — ضمن إجمالي المبيعات', 'money'),
            R.l('profit', 'ربح الإضافات', 'money')
          ),
        ],
        [
          'products',
          R.l(
            R.l('products', 'عدد المنتجات', 'number'),
            R.l('sold', 'باعت منها', 'number', R.l('products', 'number', ' / ')),
            R.l('revenue', 'الإيراد', 'money'),
            R.l('profit', 'الربح التقديري', 'money')
          ),
        ],
        [
          'inventory',
          R.l(
            R.l('items', 'الأصناف', 'number'),
            R.l('quantity', 'إجمالي الكمية', 'number'),
            R.l('value', 'قيمة المخزون', 'money'),
            R.l('below', 'تحت الحدّ', 'number'),
            R.l('scope_name', 'نطاق التقرير', 'text')
          ),
        ],
        [
          'branches',
          R.l(
            R.l('sales', 'مبيعات النشاط', 'money'),
            R.l('net_profit', 'صافي ربح النشاط', 'money'),
            R.l('unallocated', 'مصروفات عامة غير موزعة', 'money'),
            R.l('stock_value', 'قيمة المخزون في الفروع', 'money'),
            R.l('in_transit_value', 'قيمة المخزون قيد النقل', 'money'),
            R.l('best', 'أعلى فرع ربحًا', 'text')
          ),
        ],
        [
          'transfers',
          R.l(
            R.l('transfers', 'عدد السندات', 'number'),
            R.l('sent', 'الكمية المرسلة', 'number'),
            R.l('received', 'الكمية المستلمة', 'number'),
            R.l('outstanding', 'فروقات معلّقة', 'number')
          ),
        ],
        [
          'branchesWeekly',
          R.l(
            R.l('sales', 'مبيعات الأسبوع', 'money'),
            R.l('net_profit', 'صافي ربح الأسبوع', 'money'),
            R.l('top_branch', 'أعلى فرع مبيعات', 'text'),
            R.l('late', 'تحويلات متأخرة', 'number'),
            R.l('discrepancies', 'فروقات لم تُحل', 'number')
          ),
        ],
        [
          'stocktake',
          R.l(
            R.l('operations', 'عمليات الجرد', 'number'),
            R.l('items', 'أصناف اختلفت', 'number'),
            R.l('shortage', 'قيمة النقص', 'money'),
            R.l('net', 'صافي الفرق', 'money')
          ),
        ],
        [
          'purchases',
          R.l(
            R.l('count', 'عدد الأوامر', 'number'),
            R.l('total', 'قيمة المشتريات', 'money'),
            R.l('received', 'المستلَمة', 'number'),
            R.l('pending', 'المعلّقة', 'number')
          ),
        ],
        [
          'suppliers',
          R.l(
            R.l('suppliers', 'عدد المورّدين', 'number'),
            R.l('active', 'اشترينا منهم', 'number', R.l('suppliers', 'number', ' / ')),
            R.l('orders', 'عدد الأوامر', 'number'),
            R.l('total', 'إجمالي المشتريات', 'money')
          ),
        ],
        [
          'activity',
          R.l(
            R.l('count', 'عدد الأحداث', 'number'),
            R.l('users', 'المستخدمون', 'number'),
            R.l('topAction', 'أكثر إجراء', 'text', R.l('topCount', 'number', ' · '))
          ),
        ],
        [
          'seasons',
          R.l(
            R.l('seasons', 'عدد المواسم', 'number'),
            R.l('sold', 'مواسم لها مبيعات', 'number', R.l('seasons', 'number', ' / ')),
            R.l('sales', 'إجمالي المبيعات', 'money'),
            R.l('gross_profit', 'مجمل الربح', 'money')
          ),
        ],
        [
          'marketing',
          R.l(
            R.l('coupons', 'عدد الكوبونات', 'number'),
            R.l('used', 'استُخدم منها', 'number', R.l('coupons', 'number', ' / ')),
            R.l('uses', 'مرات الاستخدام', 'number'),
            R.l('discount', 'قيمة الخصومات', 'money')
          ),
        ],
        [
          'waste',
          R.l(
            R.l('value', 'قيمة الهالك', 'money'),
            R.l('quantity', 'الكمية الهالكة', 'number'),
            R.l('count', 'عدد التسجيلات', 'number')
          ),
        ]
      )
    )
  }
  static get WHEN_SET(): any {
    return R.once(this, 'WHEN_SET', () => R.m(['profit', R.l('unallocated')]))
  }
  static get DASH_WHEN_NULL(): any {
    return R.once(this, 'DASH_WHEN_NULL', () => R.m(['costs', R.l('previous', 'delta')]))
  }
  static get MAP(): any {
    return R.once(this, 'MAP', () =>
      R.m(
        [
          'finance',
          R.l(
            R.l('at', 'التاريخ', 'text'),
            R.l('reference', 'السند', 'text'),
            R.l('description', 'البيان', 'text'),
            R.l('method', 'الوسيلة', 'text'),
            R.l('type', 'النوع', 'text'),
            R.l('amount', 'المبلغ', 'money')
          ),
        ],
        [
          'expenses',
          R.l(
            R.l('at', 'التاريخ', 'text'),
            R.l('type', 'النوع', 'text'),
            R.l('description', 'البيان', 'text'),
            R.l('method', 'الوسيلة', 'text'),
            R.l('status', 'الحالة', 'text'),
            R.l('amount', 'المبلغ', 'money')
          ),
        ],
        [
          'costs',
          R.l(
            R.l('category_label', 'الفئة', 'text'),
            R.l('code', 'الرمز', 'text'),
            R.l('account', 'الحساب', 'text'),
            R.l('current', 'هذه المدّة', 'money'),
            R.l('share', 'من الإجمالي %', 'number'),
            R.l('previous', 'المدّة السابقة', 'money'),
            R.l('delta', 'الفرق', 'money'),
            R.l('change_pct', 'التغيّر %', 'text')
          ),
        ],
        [
          'profit',
          R.l(
            R.l('period', 'الفترة', 'text'),
            R.l('sales', 'إجمالي المبيعات', 'money'),
            R.l('tax', 'الضريبة المحصلة', 'money'),
            R.l('net_revenue', 'صافي الإيرادات', 'money'),
            R.l('cogs', 'تكلفة البضاعة المباعة', 'money'),
            R.l('gross_profit', 'مجمل الربح', 'money'),
            R.l('expenses', 'المصروفات التشغيلية', 'money'),
            R.l('net_profit', 'صافي الربح', 'money'),
            R.l('margin', 'هامش صافي الربح %', 'number')
          ),
        ],
        [
          'bank',
          R.l(
            R.l('at', 'التاريخ', 'text'),
            R.l('description', 'البيان', 'text'),
            R.l('reference', 'المرجع', 'text'),
            R.l('status', 'المطابقة', 'text'),
            R.l('amount', 'المبلغ', 'money')
          ),
        ],
        [
          'orders',
          R.l(
            R.l('at', 'التاريخ', 'text'),
            R.l('number', 'رقم الطلب', 'text'),
            R.l('customer', 'العميل', 'text'),
            R.l('branch', 'الفرع', 'text'),
            R.l('method', 'وسيلة الدفع', 'text'),
            R.l('status', 'الحالة', 'text'),
            R.l('fulfillment', 'نوع التنفيذ', 'text'),
            R.l('total', 'الإجمالي', 'money')
          ),
        ],
        [
          'addons',
          R.l(
            R.l('name', 'الإضافة', 'text'),
            R.l('link', 'الربط', 'text'),
            R.l('orders', 'عدد الطلبات', 'number'),
            R.l('uses', 'مرات الاستخدام', 'number'),
            R.l('quantity', 'الكمية', 'number'),
            R.l('revenue', 'قيمة المبيعات', 'money'),
            R.l('cost', 'التكلفة', 'money'),
            R.l('profit', 'الربح', 'money'),
            R.l('average', 'متوسّط سعر الوحدة', 'money')
          ),
        ],
        [
          'products',
          R.l(
            R.l('name', 'المنتج', 'text'),
            R.l('category', 'القسم', 'text'),
            R.l('price', 'السعر', 'money'),
            R.l('quantity', 'الرصيد', 'number'),
            R.l('units', 'المُباع', 'number'),
            R.l('revenue', 'الإيراد', 'money'),
            R.l('profit', 'الربح التقديري', 'money')
          ),
        ],
        [
          'inventory',
          R.l(
            R.l('name', 'الصنف', 'text'),
            R.l('sku', 'الرمز', 'text'),
            R.l('category', 'القسم', 'text'),
            R.l('quantity', 'الرصيد', 'number'),
            R.l('alert', 'الحدّ الأدنى', 'number'),
            R.l('cost', 'التكلفة', 'money'),
            R.l('value', 'القيمة', 'money')
          ),
        ],
        [
          'branches',
          R.l(
            R.l('branch', 'الفرع', 'text'),
            R.l('sales', 'المبيعات', 'money'),
            R.l('orders', 'عدد الطلبات', 'number'),
            R.l('net_revenue', 'صافي الإيرادات', 'money'),
            R.l('gross_profit', 'مجمل الربح', 'money'),
            R.l('expenses', 'مصروفات الفرع', 'money'),
            R.l('net_profit', 'صافي الربح', 'money'),
            R.l('margin', 'هامش الربح %', 'number'),
            R.l('stock_quantity', 'كمية المخزون', 'number'),
            R.l('stock_value', 'قيمة المخزون', 'money'),
            R.l('low_stock', 'منخفض المخزون', 'number'),
            R.l('open_supply', 'طلبات تزويد مفتوحة', 'number'),
            R.l('transfers_open', 'تحويلات قيد التنفيذ', 'number')
          ),
        ],
        [
          'transfers',
          R.l(
            R.l('number', 'السند', 'text'),
            R.l('at', 'التاريخ', 'text'),
            R.l('from', 'من', 'text'),
            R.l('to', 'إلى', 'text'),
            R.l('product', 'الصنف', 'text'),
            R.l('requested', 'الكمية المطلوبة', 'number'),
            R.l('sent', 'المرسل', 'number'),
            R.l('received', 'استُلم', 'number'),
            R.l('outstanding', 'فرق معلّق', 'number'),
            R.l('lost', 'فُقد', 'number'),
            R.l('returned', 'أُعيد', 'number'),
            R.l('late', 'وصل متأخرًا', 'number'),
            R.l('status_label', 'الحالة', 'text'),
            R.l('requested_by', 'طلبه', 'text'),
            R.l('approved_by', 'اعتمده', 'text'),
            R.l('dispatched_by', 'أرسله', 'text'),
            R.l('received_by', 'استلمه', 'text'),
            R.l('dispatched_at', 'وقت الإرسال', 'text'),
            R.l('received_at', 'وقت الاستلام', 'text')
          ),
        ],
        [
          'stocktake',
          R.l(
            R.l('at', 'الوقت', 'text'),
            R.l('number', 'السند', 'text'),
            R.l('product', 'الصنف', 'text'),
            R.l('branch', 'الفرع', 'text'),
            R.l('reason', 'النتيجة', 'text'),
            R.l('delta', 'الفرق', 'number'),
            R.l('cost', 'التكلفة', 'money'),
            R.l('value', 'القيمة', 'money')
          ),
        ],
        [
          'purchases',
          R.l(
            R.l('at', 'التاريخ', 'text'),
            R.l('number', 'رقم الأمر', 'text'),
            R.l('supplier', 'المورّد', 'text'),
            R.l('status', 'الحالة', 'text'),
            R.l('received', 'الاستلام', 'text'),
            R.l('total', 'القيمة', 'money')
          ),
        ],
        [
          'suppliers',
          R.l(
            R.l('name', 'المورّد', 'text'),
            R.l('contact', 'مسؤول التواصل', 'text'),
            R.l('phone', 'الهاتف', 'text'),
            R.l('orders', 'عدد الأوامر', 'number'),
            R.l('total', 'إجمالي المشتريات', 'money')
          ),
        ],
        [
          'activity',
          R.l(
            R.l('at', 'الوقت', 'text'),
            R.l('user', 'المستخدم', 'text'),
            R.l('action', 'الإجراء', 'text'),
            R.l('description', 'التفصيل', 'text')
          ),
        ],
        [
          'seasons',
          R.l(
            R.l('name', 'الموسم', 'text'),
            R.l('dates', 'المدّة', 'text'),
            R.l('statusLabel', 'الحالة', 'text'),
            R.l('sales', 'إجمالي المبيعات', 'money'),
            R.l('cogs', 'تكلفة البضاعة المباعة', 'money'),
            R.l('gross_profit', 'مجمل الربح', 'money'),
            R.l('margin', 'الهامش %', 'number'),
            R.l('orders', 'عدد الطلبات', 'number'),
            R.l('units', 'الكمية المباعة', 'number')
          ),
        ],
        [
          'marketing',
          R.l(
            R.l('code', 'الرمز', 'text'),
            R.l('type', 'النوع', 'text'),
            R.l('value', 'القيمة', 'number'),
            R.l('uses', 'مرات الاستخدام', 'number'),
            R.l('discount', 'الخصم', 'money'),
            R.l('revenue', 'الإيراد', 'money')
          ),
        ],
        [
          'vat',
          R.l(
            R.l('month', 'الشهر', 'text'),
            R.l('taxable', 'المبيعات الخاضعة', 'money'),
            R.l('output', 'ضريبة المخرجات', 'money'),
            R.l('purchases', 'المشتريات', 'money'),
            R.l('input', 'ضريبة المدخلات', 'money'),
            R.l('delivery', 'رسوم التوصيل (غير خاضعة)', 'money'),
            R.l('due', 'الصافي المستحقّ', 'money')
          ),
        ],
        [
          'payments',
          R.l(
            R.l('name', 'الوسيلة', 'text'),
            R.l('total', 'الإجمالي', 'money'),
            R.l('count', 'عدد العمليات', 'number'),
            R.l('percent', 'النسبة', 'number')
          ),
        ],
        [
          'staff',
          R.l(
            R.l('name', 'الموظف', 'text'),
            R.l('role', 'الوظيفة', 'text'),
            R.l('branch', 'الفرع', 'text'),
            R.l('orders', 'الطلبات', 'number'),
            R.l('sales', 'المبيعات', 'money'),
            R.l('status', 'الحالة', 'text')
          ),
        ],
        [
          'customers',
          R.l(
            R.l('name', 'العميل', 'text'),
            R.l('orders', 'عدد المشتريات', 'number'),
            R.l('total', 'إجمالي الإنفاق', 'money')
          ),
        ]
      )
    )
  }
  static get SECTIONS(): any {
    return R.once(this, 'SECTIONS', () =>
      R.m(
        [
          'branchesWeekly',
          R.m(
            [
              'الفروع',
              R.l(
                R.l('branch', 'الفرع', 'text'),
                R.l('sales', 'المبيعات', 'money'),
                R.l('orders', 'الطلبات', 'number'),
                R.l('net_profit', 'صافي الربح', 'money'),
                R.l('margin', 'هامش الربح %', 'number'),
                R.l('low_stock', 'منخفض المخزون', 'number')
              ),
            ],
            [
              'الأكثر مبيعًا',
              R.l(
                R.l('product', 'الصنف', 'text'),
                R.l('sold', 'الكمية', 'number'),
                R.l('revenue', 'الإيراد', 'money')
              ),
            ],
            [
              'منخفض المخزون',
              R.l(
                R.l('branch', 'الفرع', 'text'),
                R.l('product', 'الصنف', 'text'),
                R.l('quantity', 'الرصيد', 'number'),
                R.l('alert', 'حد التنبيه', 'number')
              ),
            ],
            [
              'طلبات التزويد المفتوحة',
              R.l(
                R.l('number', 'طلب التزويد', 'text'),
                R.l('branch', 'الفرع', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('requested_at', 'التاريخ', 'text')
              ),
            ],
            [
              'التحويلات المكتملة',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'استُلم', 'number'),
                R.l('received_at', 'وقت الاستلام', 'text')
              ),
            ],
            [
              'التحويلات المتأخرة',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'قيد النقل', 'number'),
                R.l('dispatched_at', 'وقت الإرسال', 'text')
              ),
            ],
            [
              'فروقات الاستلام',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'المعلّق', 'number'),
                R.l('received_at', 'وقت الاستلام', 'text')
              ),
            ]
          ),
        ],
        [
          'waste',
          R.m(
            [
              'بالصنف',
              R.l(
                R.l('label', 'الصنف', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالقسم',
              R.l(
                R.l('label', 'القسم', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالفرع',
              R.l(
                R.l('label', 'الفرع', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالسبب',
              R.l(
                R.l('label', 'السبب', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'عبر الزمن',
              R.l(
                R.l('label', 'الشهر', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'مقابل الاستهلاك',
              R.l(
                R.l('label', 'الصنف', 'text'),
                R.l('consumed', 'المستهلَك', 'number'),
                R.l('waste', 'الهالك', 'number'),
                R.l('rate', 'النسبة %', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ]
          ),
        ]
      )
    )
  }

  static async cards($report: any, $summary: any): Promise<any> {
    let $out: any, $card: any, _t1: any, $key: any, $label: any, $kind: any, $value: any
    $report = R.s($report)
    $out = R.l()
    L1: for (const [, v1] of R.each(R.at(ReportColumns.CARDS, $report) ?? R.l())) {
      $card = v1
      ;((_t1 = $card), ($key = R.at(_t1, 0)), ($label = R.at(_t1, 1)), ($kind = R.at(_t1, 2)), _t1)
      if (!F.array_key_exists($key, $summary)) {
        continue L1
      }
      if (
        R.at($summary, $key) == null &&
        F.in_array($key, R.at(ReportColumns.WHEN_SET, $report) ?? R.l(), true)
      ) {
        continue L1
      }
      $value = await ReportColumns.readable(R.at($summary, $key), $kind)
      if (
        $value !== '—' &&
        R.at($card, 3) != null &&
        F.array_key_exists(R.at(R.at($card, 3), 0), $summary)
      ) {
        $value =
          R.s($value) +
          (R.s(R.at(R.at($card, 3), 2)) +
            R.s(
              await ReportColumns.readable(
                R.at($summary, R.at(R.at($card, 3), 0)),
                R.at(R.at($card, 3), 1)
              )
            ))
      }
      $out = R.put($out, [R.NEXT], R.m(['label', F.__($label)], ['value', $value]))
    }
    return $out
  }

  static cells($report: any, $row: any): any {
    $report = R.s($report)
    return ReportColumns.write(
      ReportColumns.for($report),
      $row,
      R.at(ReportColumns.DASH_WHEN_NULL, $report) ?? R.l()
    )
  }

  static for($report: any): any {
    $report = R.s($report)
    return F.array_map(
      ($c: any): any =>
        R.m(['key', R.at($c, 0)], ['label', F.__(R.at($c, 1))], ['kind', R.at($c, 2)]),
      R.at(ReportColumns.MAP, $report) ?? R.l()
    )
  }

  static has($report: any): any {
    $report = R.s($report)
    return F.array_key_exists($report, ReportColumns.MAP)
  }

  static headings($report: any): any {
    $report = R.s($report)
    return F.array_column(ReportColumns.for($report), 'label')
  }

  static async readable($value: any, $kind: any): Promise<any> {
    let _t1: any
    $kind = R.s($kind)
    if ($value == null || $value === '') {
      return '—'
    }
    return (
      (_t1 = $kind),
      _t1 === 'money'
        ? await Demo.money(R.num($value))
        : _t1 === 'number'
          ? F.number_format(R.num($value), 0)
          : _t1 === 'percent'
            ? F.number_format(R.num($value), 1) + '%'
            : R.s($value)
    )
  }

  static sectionCells($report: any, $section: any, $row: any): any {
    $report = R.s($report)
    $section = R.s($section)
    return ReportColumns.write(ReportColumns.sectionColumns($report, $section), $row)
  }

  static sectionColumns($report: any, $section: any): any {
    $report = R.s($report)
    $section = R.s($section)
    return F.array_map(
      ($c: any): any =>
        R.m(['key', R.at($c, 0)], ['label', F.__(R.at($c, 1))], ['kind', R.at($c, 2)]),
      R.at(R.at(ReportColumns.SECTIONS, $report), $section) ?? R.l()
    )
  }

  static sectioned($report: any): any {
    $report = R.s($report)
    return F.array_key_exists($report, ReportColumns.SECTIONS)
  }

  static sectionsOf($report: any): any {
    $report = R.s($report)
    return F.array_keys(R.at(ReportColumns.SECTIONS, $report) ?? R.l())
  }

  static write($columns: any, $row: any, $dash: any = R.l()): any {
    return F.array_map(($c: any): any => {
      let $value: any
      $value = R.at($row, R.at($c, 'key')) ?? null
      if (R.at($c, 'kind') === 'money' || R.at($c, 'kind') === 'number') {
        return $value == null ? (F.in_array(R.at($c, 'key'), $dash, true) ? '—' : 0) : $value
      }
      return $value == null || $value === '' ? '—' : R.s($value)
    }, $columns)
  }
}
R.register(ReportColumns)
