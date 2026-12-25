// لغة المستخدم في المصروف: وصفُ القيد المحاسبيّ ونصوصُ رفض التحقّق بلغة مستخدم الطلب كما `__()` في Laravel (بند C13-13 وC13-10).
const en = [`update users set locale = 'en' where id = 3`]
const ar = [`update users set locale = 'ar' where id = 3`]
const P = (name, setup, body, step = {}) => ({ name: 'expense-lang/' + name, actor: 'admin_a', setup, steps: [{ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body, ...step }] })
const ok = { type: 'إيجار', description: 'شهر ديسمبر', amount: '12.345', method: 'نقدي', spent_at: '2026-12-10' }
export default [
  P('وصف القيد — مستخدم إنجليزيّ', en, ok),
  P('وصف القيد — مستخدم عربيّ', ar, ok),
  P('رفض: مبلغ ليس عددًا — إنجليزيّ', en, { ...ok, amount: 'abc' }),
  P('رفض: مبلغ ليس عددًا — عربيّ', ar, { ...ok, amount: 'abc' }),
  P('رفض: بلا نوع — إنجليزيّ', en, { ...ok, type: '' }),
  P('رفض: مبلغ سالب — إنجليزيّ', en, { ...ok, amount: '-1' }),
  P('رفض: وصف 256 حرفًا — إنجليزيّ', en, { ...ok, description: 'ا'.repeat(256) }),
  P('رفض JSON: مبلغ ليس عددًا — إنجليزيّ', en, { ...ok, amount: 'abc' }, { xhr: false, headers: { Accept: 'application/json' } }),
  { ...P('مبلغ يتجاوز العمود (SQLSTATE)', ar, { ...ok, amount: '99999999999999' }), normalise: { mask: [{ table: 'activity_logs', column: 'description', regex: '^(تعذّر ترحيل قيد مصروف: SQLSTATE\\[\\w+\\])[\\s\\S]*$', replace: '$1', reason: 'نصّ PDOException يضمّ الاستعلام وقيمَه وصيغةَ سائق الاتّصال — يُقارَن رمزُ SQLSTATE وحدَه' }] } },
]
