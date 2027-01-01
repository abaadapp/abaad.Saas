/**
 * أتمتةُ أحداث واتساب — «اختر بنفسك»: أقسامُ النظام وما يُعرف عن كلّ سجلٍّ فيها. يركّب التاجرُ منها حدثَه: القسم، وما يقع فيه، وشروطَه
 * على أيّ حقل، ومن تصله الرسالة.
 *
 * مفتوحةٌ له لا لنصٍّ منه: يصل منه مفتاحُ قسمٍ ومفتاحُ حقلٍ وقيمة، والـSQL كلُّه من هنا، والقيمُ وسائطُ لا تُلصق. وكلُّ قسمٍ يُقرأ بمتجره (‎r.business_id = $1‎).
 * قسمٌ جديد = مدخلٌ هنا ولا شيءَ غيرُه. ولا يُدرج ما هو سرّ: كلماتُ مرور ورموزٌ وأرقامُ هويّاتٍ وحساباتٍ بنكيّة.
 */
import { EARNED } from './earned.js'

export type Kind = 'text' | 'choice' | 'number' | 'money' | 'date' | 'datetime' | 'bool' | 'branch'
export type Field = { label: string; kind: Kind; sql: string; choices?: Record<string, string> }
export type Trigger = 'created' | 'becomes' | 'changed' | 'date'
export type Source = {
  label: string; from: string; fields: Record<string, Field>
  /** ما يُعرف به السجلُّ في السجلّ */
  title: string
  /** صاحبُ السجلّ إن كان له هاتف. ‎customer‎: عميلٌ له حقُّ إيقاف الرسائل ولغته */
  person?: { label: string; name: string; phone: string; customer?: true }
  /** جدولٌ يكبر بلا حدّ: لا يُقرأ منه إلّا ما مُسّ حديثًا، وكودُه يكتب updated_at مع كلّ تغيير */
  big?: true
  /** قد يصل دفعةً واحدةً من ملفّ: ما تساوت ثوانيه استيرادٌ لا إضافة */
  imported?: true
  /** عن العميل نفسِه لا عن معاملةٍ له: رسالتُه تسويقٌ عند Meta */
  marketing?: true
  /** التذكيرُ بعد تاريخٍ مضى دعوةٌ إلى العودة لا خبرٌ عن معاملة: تسويق */
  comeback?: true
  /** متى يُعدّ السجلُّ «جديدًا» إن لم يكن ساعةَ كُتب: الفاتورةُ يوم تصدر لا وهي مسودّة */
  born?: { at: string; where: string }
  /** إشعارُ أبعاد الجاهزُ عن الشيء نفسه (‎told‎ في run.ts): به لا يُراسَل العميلُ مرّتين */
  notice?: { ref: 'order' | 'invoice' | 'payment'; field: string }
  where?: string
}

const of = (...v: string[]): Record<string, string> => Object.fromEntries(v.map((x) => [x, x]))
const f = (kind: Kind) => (label: string, sql: string): Field => ({ label, kind, sql })
const text = f('text'), number = f('number'), money = f('money'), date = f('date'), datetime = f('datetime'), bool = f('bool')
const choice = (label: string, sql: string, choices: Record<string, string>): Field => ({ label, kind: 'choice', sql, choices })
const branch = (sql = 'r.branch_id', label = 'الفرع'): Field => ({ label, kind: 'branch', sql })

const CUSTOMER = 'left join customers c on c.id = r.customer_id and c.business_id = r.business_id and c.deleted_at is null'
const customer = { label: 'العميل', name: 'c.name', phone: "coalesce(nullif(c.contact_phone, ''), c.phone)", customer: true as const }
const buyer = text('اسم العميل', 'c.name')
const SUPPLIER = 'left join suppliers p on p.id = r.supplier_id and p.business_id = r.business_id'
const supplier = { label: 'المورّد', name: 'p.name', phone: 'p.phone' }
const EMPLOYEE = 'left join users u on u.id = r.user_id and u.business_id = r.business_id and u.deleted_at is null'
const employee = { label: 'الموظف', name: 'u.name', phone: 'u.phone' }
const PRODUCT = 'left join products g on g.id = r.product_id and g.business_id = r.business_id'
/** الوسيلةُ الواحدةُ تُكتب بأكثرَ من لفظٍ بين الأقسام («تحويل» و«تحويل بنكي»): تُقرأ بلفظٍ واحد */
const method = (sql: string) => choice('طريقة الدفع', `case when ${sql} in ('تحويل', 'بنكي', 'بنك') then 'تحويل بنكي' when ${sql} = 'كاش' then 'نقدي' when ${sql} = 'فيزا' then 'بطاقة' else ${sql} end`, of('نقدي', 'بطاقة', 'تحويل بنكي', 'شيك', 'آجل', 'Paymob'))
const ANSWER = of('بانتظار الاعتماد', 'معتمد', 'مرفوض')

export const SOURCES: Record<string, Source> = {
  orders: {
    label: 'الطلبات والمبيعات', from: `orders r ${CUSTOMER}`, title: 'r.number', person: { ...customer, phone: 'c.phone' }, big: true, comeback: true, notice: { ref: 'order', field: 'status' }, where: 'not r.is_held',
    fields: {
      order_number: text('رقم الطلب', 'r.number'), customer_name: buyer, total: money('الإجمالي', 'r.total'), discount: money('الخصم', 'r.discount'), delivery_fee: money('رسوم التوصيل', 'r.delivery_fee'), balance_due: money('المتبقي', 'r.balance_due'),
      status: choice('حالة الطلب', 'r.status', of('جديد', 'مؤكّد', 'قيد التجهيز', 'جاهز', 'خرج للتوصيل', 'تعذّر التوصيل', 'تم التسليم', 'تم الاستلام', 'مكتمل', 'ملغي')),
      payment_status: choice('حالة الدفع', 'r.payment_status', of('مدفوع', 'غير مدفوع')), payment_method: method('r.payment_method'),
      channel: choice('مصدر الطلب', 'r.channel', { pos: 'نقطة البيع', website: 'الموقع الإلكتروني' }), fulfillment: choice('طريقة الاستلام', 'r.fulfillment_type', { delivery: 'توصيل', pickup: 'استلام من الفرع' }),
      branch: branch(), employee_name: text('الموظف', 'r.employee_name'), coupon_code: text('كود الخصم', 'r.coupon_code'), occasion: text('المناسبة', 'r.occasion_type'), is_gift: bool('هدية', 'r.is_gift'), scheduled_for: datetime('موعد الطلب', 'r.scheduled_for'), created_at: datetime('تاريخ الطلب', 'r.created_at'),
    },
  },
  customer_invoices: {
    label: 'فواتير العملاء', from: `customer_invoices r ${CUSTOMER}`, title: 'r.number', person: customer, big: true, born: { at: 'r.issued_by_at', where: "r.status = 'صادرة' and r.replaces_invoice_id is null" }, notice: { ref: 'invoice', field: 'status' },
    fields: {
      invoice_number: text('رقم الفاتورة', 'r.number'), customer_name: buyer, total: money('الإجمالي', 'r.total'), discount: money('الخصم', 'r.discount_total'), status: choice('حالة الفاتورة', 'r.status', of('مسودة', 'صادرة', 'ملغاة')),
      branch: branch(), po_number: text('رقم أمر الشراء', 'r.po_number'), issued_at: date('تاريخ الإصدار', 'r.issued_at'), due_at: date('تاريخ الاستحقاق', 'r.due_at'),
    },
  },
  customer_payments: {
    label: 'دفعات العملاء والشيكات', from: `customer_payments r ${CUSTOMER}`, title: 'r.number', person: customer, big: true, notice: { ref: 'payment', field: 'cheque_status' },
    fields: {
      payment_number: text('رقم الدفعة', 'r.number'), customer_name: buyer, amount: money('المبلغ', 'r.amount'), method: method('r.method'), cancelled: bool('ملغاة', 'r.cancelled_at is not null'),
      cheque_status: choice('حالة الشيك', 'r.cheque_status', of('تحت التحصيل', 'محصَّل', 'مرتجع')), cheque_due_at: date('استحقاق الشيك', 'r.cheque_due_at'), occurred_at: date('تاريخ الدفعة', 'r.occurred_at'),
    },
  },
  quotations: {
    label: 'عروض الأسعار', from: `quotations r ${CUSTOMER}`, title: 'r.number', person: customer,
    fields: {
      quotation_number: text('رقم العرض', 'r.number'), customer_name: buyer, subject: text('الموضوع', 'r.subject'), total: money('الإجمالي', 'r.total'), status: choice('حالة العرض', 'r.status', of('مسودة', 'مُرسل', 'مقبول', 'مرفوض', 'مُفوتر')), issued_at: date('تاريخ الإصدار', 'r.issued_at'), valid_until: date('صالح حتى', 'r.valid_until'),
    },
  },
  credit_notes: {
    label: 'إشعارات الدائن', from: 'customer_credit_notes r left join customer_invoices i on i.id = r.customer_invoice_id and i.business_id = r.business_id left join customers c on c.id = i.customer_id and c.business_id = r.business_id and c.deleted_at is null', title: 'r.number', person: customer,
    fields: { note_number: text('رقم الإشعار', 'r.number'), invoice_number: text('رقم الفاتورة', 'i.number'), customer_name: buyer, amount: money('المبلغ', 'r.amount'), reason: text('السبب', 'r.reason'), issued_at: date('تاريخ الإصدار', 'r.issued_at') },
  },
  delivery_notes: {
    label: 'سندات التسليم', from: `delivery_notes r ${CUSTOMER}`, title: 'r.number', person: customer,
    fields: { note_number: text('رقم السند', 'r.number'), customer_name: buyer, recipient: text('المستلم', 'r.recipient'), driver: text('السائق', 'r.driver'), status: choice('حالة السند', 'r.status', of('مسودة', 'مُسلَّم', 'ملغى')), branch: branch(), delivered_at: date('تاريخ التسليم', 'r.delivered_at') },
  },
  projects: {
    label: 'المشاريع', from: `projects r ${CUSTOMER}`, title: 'r.name', person: customer,
    fields: { project_name: text('اسم المشروع', 'r.name'), project_number: text('رقم المشروع', 'r.number'), customer_name: buyer, status: choice('حالة المشروع', 'r.status', of('قيد التنفيذ', 'معلّق', 'مكتمل', 'ملغى')), budget: money('الميزانية', 'r.budget'), starts_at: date('تاريخ البداية', 'r.starts_at'), ends_at: date('تاريخ النهاية', 'r.ends_at') },
  },
  customers: {
    label: 'العملاء', from: 'customers r', title: 'r.name', person: { label: 'العميل', name: 'r.name', phone: 'r.phone', customer: true }, big: true, imported: true, marketing: true, where: 'r.deleted_at is null',
    fields: {
      customer_name: text('اسم العميل', 'r.name'), customer_type: choice('نوع العميل', 'r.customer_type', of('فرد', 'شركة', 'جهة حكومية')), points: number('رصيد النقاط', 'r.points'), branch: branch(), credit_limit: money('حد الائتمان', 'r.credit_limit'), allow_credit: bool('البيع الآجل مسموح', 'r.allow_credit_sales'),
      has_email: bool('له بريد إلكتروني', "coalesce(r.email, '') <> ''"), created_at: datetime('تاريخ الإضافة', 'r.created_at'),
    },
  },
  points: {
    label: 'حركات نقاط الولاء', from: `point_transactions r ${CUSTOMER}`, title: 'c.name', person: { ...customer, phone: 'c.phone' }, big: true,
    fields: { customer_name: buyer, type: choice('نوع الحركة', 'r.type', { earn: 'إضافة', redeem: 'استبدال', adjust: 'تصحيح' }), earned: bool('كسب من شراء أو سداد', `r.type = 'earn' and r.points > 0 and ${EARNED.replaceAll('t.', 'r.')}`), points: number('النقاط', 'r.points'), balance: number('رصيد النقاط', 'r.balance_after'), note: text('ملاحظة', 'r.note') },
  },
  reviews: {
    label: 'التقييمات', from: `reviews r ${CUSTOMER} ${PRODUCT}`, title: "coalesce(r.author_name, c.name)", person: { ...customer, phone: 'c.phone' },
    fields: { rating: number('عدد النجوم', 'r.rating'), comment: text('التعليق', 'r.comment'), author: text('صاحب التقييم', 'coalesce(r.author_name, c.name)'), product_name: text('المنتج', 'g.name'), status: choice('حالة التقييم', 'r.status', of('معلّق', 'منشور')) },
  },
  products: {
    label: 'المنتجات والمخزون', from: 'products r left join categories k on k.id = r.category_id and k.business_id = r.business_id', title: 'r.name', imported: true, where: 'r.deleted_at is null',
    fields: {
      product_name: text('اسم المنتج', 'r.name'), sku: text('رمز المنتج', 'r.sku'), category: text('التصنيف', 'k.name'), quantity: number('الكمية المتوفرة', 'r.quantity'), alert_qty: number('حد التنبيه', 'r.alert_qty'), low_stock: bool('وصل إلى حد التنبيه', 'r.tracks_stock and r.quantity <= r.alert_qty'),
      price: money('السعر', 'r.price'), cost: money('التكلفة', 'r.cost'), discount: number('نسبة الخصم', 'r.discount'), active: bool('مفعّل', 'r.active'), published: bool('معروض في الموقع', 'r.published'),
    },
  },
  branch_stocks: {
    label: 'مخزون الفروع', from: `branch_stocks r ${PRODUCT}`, title: 'g.name', where: 'g.deleted_at is null and g.id is not null',
    fields: { product_name: text('اسم المنتج', 'g.name'), branch: branch(), quantity: number('الكمية في الفرع', 'r.quantity'), alert_qty: number('حد التنبيه', 'g.alert_qty'), low_stock: bool('وصل إلى حد التنبيه', 'g.tracks_stock and r.quantity <= g.alert_qty') },
  },
  stock_adjustments: {
    label: 'تسويات المخزون', from: `stock_adjustments r ${PRODUCT}`, title: 'r.number',
    fields: { adjustment_number: text('رقم التسوية', 'r.number'), product_name: text('اسم المنتج', 'g.name'), quantity: number('فرق الكمية', 'r.quantity_delta'), reason: choice('السبب', 'r.reason', of('تلف', 'فقد', 'جرد', 'إهداء', 'تصحيح', 'فاقد جرد')), branch: branch() },
  },
  branch_transfers: {
    label: 'النقل بين الفروع', from: 'branch_transfers r', title: 'r.number',
    fields: {
      transfer_number: text('رقم النقل', 'r.number'), status: choice('حالة النقل', 'r.status', { pending: 'بانتظار الموافقة', approved: 'معتمد', preparing: 'قيد التحضير', in_transit: 'أُرسل — بانتظار الاستلام', discrepancy: 'استُلم بفرق', received: 'اكتمل الاستلام', rejected: 'مرفوض', cancelled: 'أُلغي' }),
      from_branch: branch('r.from_branch_id', 'من فرع'), to_branch: branch('r.to_branch_id', 'إلى فرع'), requested_by: text('طلبه', 'r.requested_by_name'),
    },
  },
  supply_requests: {
    label: 'طلبات تزويد الفروع', from: 'branch_supply_requests r', title: 'r.number',
    fields: { request_number: text('رقم الطلب', 'r.number'), branch: branch(), status: choice('حالة الطلب', 'r.status', { pending: 'بانتظار الموافقة', approved: 'معتمد', rejected: 'مرفوض', cancelled: 'أُلغي' }), requested_by: text('طلبه', 'r.requested_by_name') },
  },
  purchase_orders: {
    label: 'أوامر الشراء', from: `purchase_orders r ${SUPPLIER}`, title: 'r.number', person: supplier, where: 'r.origin is null',
    fields: { order_number: text('رقم أمر الشراء', 'r.number'), supplier_name: text('اسم المورّد', 'coalesce(p.name, r.supplier_name)'), total: money('الإجمالي', 'r.total'), status: choice('حالة الأمر', 'r.status', of('مسودة', 'مُرسل', 'مستلم جزئيًا', 'مستلم', 'ملغي')), branch: branch(), expected_at: date('التسليم المتوقع', 'r.expected_delivery_at') },
  },
  goods_receipts: {
    label: 'أذون استلام البضاعة', from: `goods_receipt_notes r ${SUPPLIER}`, title: 'r.number', person: supplier,
    fields: { receipt_number: text('رقم الإذن', 'r.number'), supplier_name: text('اسم المورّد', 'p.name'), status: choice('حالة الإذن', 'r.status', ANSWER), branch: branch(), receiver: text('المستلم', 'r.receiver'), received_at: date('تاريخ الاستلام', 'r.received_at') },
  },
  supplier_invoices: {
    label: 'فواتير المورّدين', from: `supplier_invoices r ${SUPPLIER}`, title: 'r.supplier_ref', person: supplier,
    fields: {
      invoice_number: text('رقم الفاتورة', 'r.supplier_ref'), supplier_name: text('اسم المورّد', 'p.name'), total: money('الإجمالي', 'r.total'), remaining: money('المتبقي', 'r.total - coalesce(r.paid, 0)'), status: choice('حالة السداد', 'r.status', of('غير مدفوع', 'مدفوع جزئيًا', 'مدفوع', 'ملغاة')),
      approval: choice('حالة الاعتماد', 'r.approval_status', ANSWER), branch: branch(), issued_at: date('تاريخ الإصدار', 'r.issued_at'), due_at: date('تاريخ الاستحقاق', 'r.due_at'),
    },
  },
  suppliers: { label: 'المورّدون', from: 'suppliers r', title: 'r.name', person: { label: 'المورّد', name: 'r.name', phone: 'r.phone' }, imported: true, fields: { supplier_name: text('اسم المورّد', 'r.name'), contact: text('المسؤول', 'r.contact_person') } },
  expenses: {
    label: 'المصروفات', from: 'expenses r', title: 'r.type', where: 'r.deleted_at is null',
    fields: { expense_type: text('نوع المصروف', 'r.type'), description: text('الوصف', 'r.description'), amount: money('المبلغ', 'r.amount'), method: method('r.method'), status: choice('حالة السداد', 'r.status', of('مدفوع', 'غير مدفوع')), employee_name: text('سجّله', 'r.employee_name'), branch: branch(), spent_at: date('تاريخ المصروف', 'r.spent_at'), due_at: date('تاريخ الاستحقاق', 'r.due_date') },
  },
  shifts: {
    label: 'الورديات', from: `shifts r ${EMPLOYEE}`, title: 'r.employee_name', person: employee,
    fields: { employee_name: text('الموظف', 'r.employee_name'), status: choice('حالة الوردية', 'r.status', of('مفتوحة', 'مغلقة')), branch: branch(), opening: money('الرصيد الافتتاحي', 'r.opening_balance'), cash_sales: money('مبيعات النقد', 'r.cash_sales'), card_sales: money('مبيعات البطاقة', 'r.card_sales'), difference: money('فرق الصندوق', 'r.difference'), opened_at: datetime('وقت الفتح', 'r.opened_at'), closed_at: datetime('وقت الإغلاق', 'r.closed_at') },
  },
  employees: {
    label: 'الموظفون', from: 'users r', title: 'r.name', person: { label: 'الموظف', name: 'r.name', phone: 'r.phone' }, where: "r.deleted_at is null and r.role <> 'super_admin'",
    fields: { employee_name: text('اسم الموظف', 'r.name'), job_title: text('المسمى الوظيفي', 'r.job_title'), status: choice('حالة الموظف', 'r.status', of('نشط', 'معطل')), hired_on: date('تاريخ التعيين', 'r.hired_on'), left_on: date('تاريخ ترك العمل', 'r.left_on') },
  },
  advances: {
    label: 'سلف الموظفين', from: `employee_advances r ${EMPLOYEE}`, title: 'u.name', person: employee,
    fields: { employee_name: text('اسم الموظف', 'u.name'), amount: money('المبلغ', 'r.amount'), note: text('ملاحظة', 'r.note'), granted_on: date('تاريخ السلفة', 'r.granted_on') },
  },
  payroll: {
    label: 'مسيرات الرواتب', from: 'payroll_runs r', title: 'r.number',
    fields: { run_number: text('رقم المسير', 'r.number'), status: choice('حالة المسير', 'r.status', of('مسودة', 'معتمدة', 'مصروفة')), net: money('صافي الرواتب', 'r.net'), period: date('الشهر', 'r.period') },
  },
  coupons: {
    label: 'أكواد الخصم', from: 'coupons r', title: 'r.code',
    fields: { coupon_code: text('كود الخصم', 'r.code'), used: number('مرات الاستخدام', 'r.used_count'), max_uses: number('حد الاستخدام', 'r.max_uses'), used_up: bool('اكتمل استخدامه', 'r.max_uses > 0 and r.used_count >= r.max_uses'), active: bool('مفعّل', 'r.active'), expires_at: datetime('ينتهي في', 'r.expires_at') },
  },
  fixed_assets: {
    label: 'الأصول الثابتة', from: 'fixed_assets r', title: 'r.name',
    fields: { asset_name: text('اسم الأصل', 'r.name'), category: text('التصنيف', 'r.category'), cost: money('التكلفة', 'r.cost'), status: choice('حالة الأصل', 'r.status', of('نشط', 'مباع', 'مستبعد')), branch: branch(), purchased_at: date('تاريخ الشراء', 'r.purchased_at') },
  },
}

/** ما يقبله كلُّ نوعٍ من مقارنة */
export const OPS: Record<Kind, string[]> = {
  text: ['is', 'not', 'has', 'filled', 'empty'], choice: ['in', 'out', 'filled', 'empty'], branch: ['in', 'out'], number: ['gte', 'lte', 'eq'], money: ['gte', 'lte', 'eq'], bool: ['yes', 'no'], date: ['filled', 'empty'], datetime: ['filled', 'empty'],
}
export const TRIGGERS: Record<Trigger, string> = { created: 'أُضيف سجل جديد', becomes: 'تحققت الشروط', changed: 'تغيّرت قيمة', date: 'اقترب تاريخ أو مضى' }
export type Rule = { field: string; op: string; value?: string | number | (string | number)[] }
export type Custom = { source: string; trigger: Trigger; field?: string; rules: Rule[]; to: 'person' | 'numbers'; numbers: string[] }
export const LIMIT = { rules: 8, numbers: 5, days: 365, burst: 50, daily: 200, baseline: 20000 }

/** الشروطُ جملةً واحدة لا تكون إلّا صوابًا أو خطأ؛ والقيمُ وسائط تُضاف إلى ‎args‎ */
export function condition(s: Source, rules: Rule[], args: unknown[]): string {
  const bind = (v: unknown, as: string) => `$${args.push(v)}::${as}`
  return rules.map((r) => {
    const q = `(${s.fields[r.field].sql})`
    const says: Record<string, () => string> = {
      is: () => `lower(${q}::text) = lower(${bind(r.value, 'text')})`, not: () => `lower(coalesce(${q}::text, '')) <> lower(${bind(r.value, 'text')})`, has: () => `strpos(lower(${q}::text), lower(${bind(r.value, 'text')})) > 0`,
      in: () => `${q}::text = any(${bind((r.value as unknown[]).map(String), 'text[]')})`, out: () => `coalesce(${q}::text, '') <> all(${bind((r.value as unknown[]).map(String), 'text[]')})`,
      gte: () => `${q} >= ${bind(r.value, 'numeric')}`, lte: () => `${q} <= ${bind(r.value, 'numeric')}`, eq: () => `${q} = ${bind(r.value, 'numeric')}`,
      yes: () => q, no: () => `not coalesce(${q}, false)`, filled: () => `coalesce(${q}::text, '') <> ''`, empty: () => `coalesce(${q}::text, '') = ''`,
    }
    return `coalesce(${says[r.op]()}, false)`
  }).join(' and ') || 'true'
}

// ── متغيّراتُ الرسالة ──
const AS_TOKEN = (label: string) => `{${label.replace(/\s+/g, '_')}}`
const SAMPLE: Record<Kind, [string, string]> = { text: ['مثال', 'Example'], choice: ['مثال', 'Example'], branch: ['الفرع الرئيسي', 'Main branch'], number: ['5', '5'], money: ['12.500 ر.ع', '12.500 OMR'], date: ['2027-01-31', '2027-01-31'], datetime: ['2027-01-31 17:30', '2027-01-31 17:30'], bool: ['نعم', 'Yes'] }
/** لكلّ حقلٍ متغيّرُه. و‎{الاسم}‎ صاحبُ السجلّ حين تصله الرسالة */
export function variablesOf(source: string): Record<string, { tokens: [string, string]; label: string; sample: [string, string] }> {
  return Object.fromEntries(Object.entries(SOURCES[source].fields).map(([k, v]) => [k, { tokens: [AS_TOKEN(v.label), `{${k}}`], label: v.label, sample: v.choices ? [Object.values(v.choices)[0], Object.values(v.choices)[0]] : SAMPLE[v.kind] }]))
}
/** يصل عميلًا، وعن العميل لا عن معاملة، أو دعوةٌ بعد مدّة: تسويق */
export const marketingAlways = (c: Custom, days = 0): boolean => { const s = SOURCES[c.source]; return c.to === 'person' && (s?.marketing === true || (s?.comeback === true && c.trigger === 'date' && days < 0)) }
/** ما يُعرف به صاحبُ السجلّ موجودًا */
export const personId = (s: Source): string => `${s.person!.name.split('.')[0]}.id`
export const reachesCustomer = (c: Custom): boolean => c.to === 'person' && SOURCES[c.source]?.person?.customer === true
