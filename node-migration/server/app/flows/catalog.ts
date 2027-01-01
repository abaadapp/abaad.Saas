/**
 * أتمتةُ أحداث واتساب — ما يستطيع التاجرُ أن يبني عليه: الأحداثُ وشروطُها ومتغيّراتُها وتوقيتُها. قائمةٌ مغلقة:
 * التاجرُ يختار منها ويملأ قيمًا، ولا يصل منه نصٌّ يُنفَّذ ولا اسمُ جدولٍ ولا عمود.
 * حدثٌ جديد = مدخلٌ هنا وقراءتُه في detect.ts، ولا شيءَ غيرُهما.
 * وهذه الأحداثُ الجاهزة. وما يركّبه التاجرُ من أيّ قسمٍ بنفسه (‎custom‎) في sources.ts وwatch.ts.
 */
export type Lang = 'ar' | 'en'
/** ‎after‎ بعد الحدث بدقائق، ‎before‎ قبل موعدٍ بدقائق، ‎daily‎ في ساعةٍ من يومٍ يبعد أيّامًا */
export type Clock = 'after' | 'before' | 'daily'
export type Condition = 'statuses' | 'branches' | 'fulfillment' | 'payment' | 'min_total' | 'max_total' | 'language' | 'threshold'
export type Event = {
  group: 'store' | 'board' | 'sales' | 'invoices' | 'payments' | 'customers' | 'appointments'
  label: string; hint: string; clock: Clock; variables: string[]; conditions: Condition[]
  /** رسالةٌ عن نشاطٍ لا عن طلبٍ أو فاتورة: تسويقٌ عند Meta دائمًا، ولا يُقلب إلى خدمة */
  marketing?: true
  days?: { min: number; max: number; default: number; label: string }
}

/** حالاتُ لوحة التجهيز كما تُكتب في القاعدة (OrderStatus) */
export const STATUSES = ['جديد', 'مؤكّد', 'قيد التجهيز', 'جاهز', 'خرج للتوصيل', 'تعذّر التوصيل', 'تم التسليم', 'تم الاستلام', 'ملغي'] as const
export const CLOSED = ['تم التسليم', 'تم الاستلام', 'مكتمل', 'ملغي'] as const
export const FULFILLMENT = ['delivery', 'pickup'] as const

const ORDER = ['name', 'store', 'order_number', 'total', 'branch', 'status', 'schedule', 'order_link', 'store_link']
const INVOICE = ['name', 'store', 'invoice_number', 'total', 'due_amount', 'due_date', 'invoice_link', 'store_link']
export const EVENTS: Record<string, Event> = {
  website_order: { group: 'store', label: 'طلب جديد من الموقع', hint: 'فور وصول طلب من متجرك الإلكتروني.', clock: 'after', variables: ORDER, conditions: ['branches', 'fulfillment', 'payment', 'min_total', 'max_total', 'language'] },
  board_status: { group: 'board', label: 'تغيّرت حالة الطلب في لوحة التجهيز', hint: 'حين ينتقل الطلب إلى حالة تختارها: جاهز، خرج للتوصيل…', clock: 'after', variables: ORDER, conditions: ['statuses', 'branches', 'fulfillment', 'min_total', 'max_total', 'language'] },
  sale_completed: { group: 'sales', label: 'تمّت عملية بيع', hint: 'بعد بيع مكتمل من نقطة البيع لعميل مسجّل.', clock: 'after', variables: ORDER.filter((v) => v !== 'schedule' && v !== 'status'), conditions: ['branches', 'min_total', 'max_total', 'language'] },
  invoice_issued: { group: 'invoices', label: 'صدرت فاتورة عميل', hint: 'ترسل الفاتورة برابطها فور إصدارها.', clock: 'after', variables: INVOICE, conditions: ['branches', 'min_total', 'max_total', 'language'] },
  payment_link_created: { group: 'invoices', label: 'أُنشئ رابط دفع', hint: 'يصل الرابط عميلك فور إنشائه.', clock: 'after', variables: ['name', 'store', 'invoice_number', 'amount', 'payment_link', 'store_link'], conditions: ['min_total', 'max_total', 'language'] },
  invoice_due_soon: { group: 'invoices', label: 'اقترب موعد استحقاق فاتورة', hint: 'قبل الاستحقاق بأيام تحددها، وللفواتير غير المسدّدة وحدها.', clock: 'daily', variables: INVOICE, conditions: ['branches', 'min_total', 'max_total', 'language'], days: { min: 0, max: 30, default: 3, label: 'قبل الاستحقاق بأيام' } },
  invoice_overdue: { group: 'invoices', label: 'تأخّر سداد فاتورة', hint: 'بعد الاستحقاق بأيام تحددها، ما بقي عليها شيء.', clock: 'daily', variables: INVOICE, conditions: ['branches', 'min_total', 'max_total', 'language'], days: { min: 1, max: 90, default: 3, label: 'بعد الاستحقاق بأيام' } },
  payment_received: { group: 'payments', label: 'استُلمت دفعة', hint: 'تأكيد لعميلك بعد تسجيل دفعته. والشيك بعد تحصيله.', clock: 'after', variables: ['name', 'store', 'amount', 'payment_number', 'invoice_number', 'store_link'], conditions: ['min_total', 'max_total', 'language'] },
  customer_created: { group: 'customers', label: 'عميل جديد', hint: 'ترحيب بمن أُضيف إلى عملائك. ولا يشمل الاستيراد الجماعي.', clock: 'after', variables: ['name', 'store', 'store_link'], conditions: ['branches', 'language'], marketing: true },
  points_earned: { group: 'customers', label: 'كسب نقاط ولاء', hint: 'بعد إضافة نقاط إلى رصيد العميل.', clock: 'after', variables: ['name', 'store', 'points', 'points_balance', 'store_link'], conditions: ['threshold', 'language'] },
  points_reached: { group: 'customers', label: 'بلغ رصيد النقاط حدًّا', hint: 'مرة واحدة حين يعبر الرصيد العدد الذي تكتبه.', clock: 'after', variables: ['name', 'store', 'points_balance', 'store_link'], conditions: ['threshold', 'language'], marketing: true },
  birthday: { group: 'customers', label: 'عيد ميلاد العميل', hint: 'في يومه من كل سنة، لمن سجّلت تاريخ ميلاده.', clock: 'daily', variables: ['name', 'store', 'store_link'], conditions: ['branches', 'language'], marketing: true },
  customer_inactive: { group: 'customers', label: 'عميل لم يشترِ منذ مدة', hint: 'بعد أيام من آخر شراء، ومرة واحدة لكل انقطاع.', clock: 'daily', variables: ['name', 'store', 'store_link'], conditions: ['branches', 'language'], marketing: true, days: { min: 7, max: 365, default: 60, label: 'بعد آخر شراء بأيام' } },
  appointment: { group: 'appointments', label: 'اقترب موعد الطلب', hint: 'تذكير قبل موعد التسليم أو الاستلام بوقت تحدده.', clock: 'before', variables: ORDER, conditions: ['branches', 'fulfillment', 'min_total', 'max_total', 'language'] },
}
export const GROUPS: Record<Event['group'], string> = {
  store: 'طلبات الموقع', board: 'لوحة التجهيز', sales: 'المبيعات', invoices: 'الفواتير وروابط الدفع', payments: 'المدفوعات', customers: 'العملاء والولاء', appointments: 'المواعيد',
}

/** كلُّ متغيّرٍ بلفظَيه، ومثالُه بلغتين: للمعاينة ولمراجعة Meta */
export const VARIABLES: Record<string, { tokens: [string, string]; label: string; sample: [string, string] }> = {
  name: { tokens: ['{الاسم}', '{name}'], label: 'اسم العميل', sample: ['سارة', 'Sara'] },
  store: { tokens: ['{المتجر}', '{store}'], label: 'اسم المتجر', sample: ['متجرك', 'Your store'] },
  store_link: { tokens: ['{رابط_المتجر}', '{store_link}'], label: 'رابط المتجر', sample: ['https://example.com', 'https://example.com'] },
  order_number: { tokens: ['{رقم_الطلب}', '{order_number}'], label: 'رقم الطلب', sample: ['1024', '1024'] },
  order_link: { tokens: ['{رابط_الطلب}', '{order_link}'], label: 'رابط فاتورة الطلب', sample: ['https://example.com/r/1024', 'https://example.com/r/1024'] },
  status: { tokens: ['{الحالة}', '{status}'], label: 'حالة الطلب', sample: ['جاهز', 'Ready'] },
  schedule: { tokens: ['{الموعد}', '{schedule}'], label: 'موعد الطلب', sample: ['2027-01-15 17:30', '2027-01-15 17:30'] },
  branch: { tokens: ['{الفرع}', '{branch}'], label: 'الفرع', sample: ['الفرع الرئيسي', 'Main branch'] },
  total: { tokens: ['{الإجمالي}', '{total}'], label: 'الإجمالي', sample: ['12.500 ر.ع', '12.500 OMR'] },
  invoice_number: { tokens: ['{رقم_الفاتورة}', '{invoice_number}'], label: 'رقم الفاتورة', sample: ['INV-0042', 'INV-0042'] },
  invoice_link: { tokens: ['{رابط_الفاتورة}', '{invoice_link}'], label: 'رابط الفاتورة', sample: ['https://example.com/r/42', 'https://example.com/r/42'] },
  due_amount: { tokens: ['{المتبقي}', '{due_amount}'], label: 'المبلغ المتبقي', sample: ['7.250 ر.ع', '7.250 OMR'] },
  due_date: { tokens: ['{تاريخ_الاستحقاق}', '{due_date}'], label: 'تاريخ الاستحقاق', sample: ['2027-01-31', '2027-01-31'] },
  amount: { tokens: ['{المبلغ}', '{amount}'], label: 'المبلغ', sample: ['5.000 ر.ع', '5.000 OMR'] },
  payment_link: { tokens: ['{رابط_الدفع}', '{payment_link}'], label: 'رابط الدفع', sample: ['https://example.com/pay/1', 'https://example.com/pay/1'] },
  payment_number: { tokens: ['{رقم_الدفعة}', '{payment_number}'], label: 'رقم الدفعة', sample: ['PAY-0007', 'PAY-0007'] },
  points: { tokens: ['{النقاط}', '{points}'], label: 'النقاط المكتسبة', sample: ['25', '25'] },
  points_balance: { tokens: ['{رصيد_النقاط}', '{points_balance}'], label: 'رصيد النقاط', sample: ['340', '340'] },
}

export const LIMITS = { flows: 50, name: 80, body: 900, delay: 43200, before: { min: 15, max: 10080 }, total: 9999999 }

type Recipe = { key: string; name: string; event: string; description: string; conditions?: Record<string, unknown>; timing?: Record<string, number>; body_ar: string; body_en: string }
/** بدايةٌ جاهزة. لا يبدأ نصٌّ ولا ينتهي بمتغيّر، ولا يتلاصق متغيّران: Meta تردّ ذلك */
export const RECIPES: Recipe[] = [
  { key: 'web_order', name: 'استلمنا طلبك من الموقع', event: 'website_order', description: 'يصل عميلك تأكيد فور طلبه من متجرك.', body_ar: 'أهلًا {الاسم}، استلمنا طلبك رقم {رقم_الطلب} بقيمة {الإجمالي}. سنخبرك حين يجهز.', body_en: 'Hi {name}, we received your order {order_number} for {total}. We will tell you when it is ready.' },
  { key: 'ready', name: 'طلبك جاهز', event: 'board_status', description: 'حين تنقل الطلب إلى «جاهز».', conditions: { statuses: ['جاهز'] }, body_ar: 'أهلًا {الاسم}، طلبك رقم {رقم_الطلب} جاهز. ننتظرك في {الفرع}، شكرًا لك.', body_en: 'Hi {name}, your order {order_number} is ready. See you at {branch}, thank you.' },
  { key: 'on_the_way', name: 'خرج طلبك للتوصيل', event: 'board_status', description: 'حين يخرج الطلب مع المندوب.', conditions: { statuses: ['خرج للتوصيل'] }, body_ar: 'أهلًا {الاسم}، خرج طلبك رقم {رقم_الطلب} للتوصيل وسيصلك قريبًا.', body_en: 'Hi {name}, your order {order_number} is on its way and will reach you soon.' },
  { key: 'sale_thanks', name: 'شكرًا بعد الشراء', event: 'sale_completed', description: 'شكر مع رابط الفاتورة بعد البيع.', timing: { delay_minutes: 5 }, body_ar: 'شكرًا لشرائك من {المتجر} يا {الاسم}. فاتورتك هنا: {رابط_الطلب} ونسعد بخدمتك دائمًا.', body_en: 'Thank you for shopping at {store}, {name}. Your receipt is here: {order_link} and we are always happy to help.' },
  { key: 'invoice', name: 'إرسال الفاتورة', event: 'invoice_issued', description: 'الفاتورة برابطها فور إصدارها.', body_ar: 'أهلًا {الاسم}، صدرت فاتورتك رقم {رقم_الفاتورة} بقيمة {الإجمالي}. تفاصيلها هنا: {رابط_الفاتورة} شكرًا لك.', body_en: 'Hi {name}, your invoice {invoice_number} for {total} is ready. See it here: {invoice_link} thank you.' },
  { key: 'pay_link', name: 'إرسال رابط الدفع', event: 'payment_link_created', description: 'رابط الدفع فور إنشائه.', body_ar: 'أهلًا {الاسم}، يمكنك دفع {المبلغ} من هذا الرابط: {رابط_الدفع} شكرًا لك.', body_en: 'Hi {name}, you can pay {amount} with this link: {payment_link} thank you.' },
  { key: 'due_soon', name: 'تذكير قبل الاستحقاق', event: 'invoice_due_soon', description: 'قبل الاستحقاق بثلاثة أيام.', timing: { days: 3, hour: 10 }, body_ar: 'تذكير لطيف يا {الاسم}: فاتورتك رقم {رقم_الفاتورة} تستحق في {تاريخ_الاستحقاق} والمتبقي {المتبقي}. شكرًا لك.', body_en: 'A kind reminder, {name}: invoice {invoice_number} is due on {due_date} and {due_amount} remains. Thank you.' },
  { key: 'overdue', name: 'متابعة فاتورة متأخرة', event: 'invoice_overdue', description: 'بعد الاستحقاق بثلاثة أيام.', timing: { days: 3, hour: 10 }, body_ar: 'أهلًا {الاسم}، بقي على فاتورتك رقم {رقم_الفاتورة} مبلغ {المتبقي} وقد حان موعدها. إن سدّدتها فتجاهل هذه الرسالة.', body_en: 'Hi {name}, {due_amount} remains on invoice {invoice_number} and it is now past due. If you have paid, please ignore this message.' },
  { key: 'paid', name: 'تأكيد استلام الدفعة', event: 'payment_received', description: 'تأكيد فور تسجيل الدفعة.', body_ar: 'شكرًا يا {الاسم}، استلمنا دفعتك {المبلغ} برقم {رقم_الدفعة} بنجاح.', body_en: 'Thank you, {name}. We received your payment of {amount}, number {payment_number}, successfully.' },
  { key: 'appointment', name: 'تذكير بالموعد', event: 'appointment', description: 'قبل موعد الطلب بساعتين.', timing: { before_minutes: 120 }, body_ar: 'أهلًا {الاسم}، نذكّرك بموعد طلبك رقم {رقم_الطلب} في {الموعد} إن شاء الله.', body_en: 'Hi {name}, a reminder that your order {order_number} is scheduled for {schedule} today.' },
  { key: 'points', name: 'رصيد نقاطك', event: 'points_earned', description: 'بعد كل كسب للنقاط.', body_ar: 'أضفنا لك {النقاط} نقطة يا {الاسم}، ورصيدك الآن {رصيد_النقاط} نقطة.', body_en: 'We added {points} points for you, {name}. Your balance is now {points_balance} points.' },
  { key: 'birthday', name: 'تهنئة عيد الميلاد', event: 'birthday', description: 'في صباح يوم ميلاد العميل.', timing: { hour: 10 }, body_ar: 'كل عام وأنت بخير يا {الاسم}! أجمل التهاني من {المتجر} بيومك السعيد.', body_en: 'Happy birthday, {name}! Warm wishes from {store} on your special day.' },
  { key: 'come_back', name: 'اشتقنا لك', event: 'customer_inactive', description: 'لمن لم يشترِ منذ 60 يومًا.', timing: { days: 60, hour: 17 }, body_ar: 'اشتقنا لك يا {الاسم}! في {المتجر} جديد يستحق زيارتك، ونسعد برؤيتك.', body_en: 'We miss you, {name}! There is something new at {store} worth a visit, and we would love to see you.' },
]
