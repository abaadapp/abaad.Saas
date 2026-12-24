// تنبيه تكرار سندات المورّدين عند تسجيل مصروف (SupplierBillOverlap::suspects): متجرٌ اختار طريقة «شهريّة» وله سندٌ معتمد في شهر المصروف.
const setup = [
  `delete from settings where business_id = 1 and key = 'supplier_bills.mode'`,
  `insert into settings (business_id, key, value, created_at, updated_at) values (1, 'supplier_bills.mode', '{"mode":"monthly","since":"2026-12-01T00:00:00+00:00"}', now(), now())`,
  `insert into suppliers (business_id, name, created_at, updated_at) values (1, 'مورّد تنبيه', now(), now())`,
  `insert into supplier_invoices (business_id, supplier_id, supplier_ref, issued_at, subtotal, tax, total, paid, status, approval_status, approved_at, purchase_nature, expense_type, created_at, updated_at)
   select 1, id, 'OV-1', current_date, 12.345, 0, 12.345, 0, 'غير مدفوع', 'معتمد', now(), 'operating', 'إيجار', now(), now() from suppliers where name = 'مورّد تنبيه' and business_id = 1`,
]
const body = { type: 'إيجار', amount: '12.345', method: 'نقدي' }
const S = (name, extra, step = {}) => ({ name: 'expense-overlap/' + name, actor: 'admin_a', setup, steps: [{ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { ...body, ...extra }, ...step }] })
export default [
  S('مطابق بلا إقرار (HTML) يُردّ بالتنبيه', {}),
  S('مطابق بلا إقرار (JSON) 422', {}, { xhr: false, headers: { Accept: 'application/json' } }),
  { ...S('مطابق مع الإقرار يُسجَّل', { acknowledge_overlap: true, overlap_reason: 'مصروف مختلف' }), normalise: { mask: [{ table: 'expenses', column: 'overlap_ack', regex: '"at":"[^"]*"', replace: '"at":"«now»"', reason: 'وقت الإقرار لحظة الطلب' }] } },
  S('مبلغ لا يطابق شيئًا يمرّ', { amount: '99.999' }),
  // رفضُ الدفتر (فترة مقفلة): المصروف يسقط ويُقيَّد السبب في سجلّ النشاط ويتحرّك ختم المتجر
  { ...S('فترة مقفلة: تعذّر الترحيل', { amount: '99.999' }), setup: [...setup, `delete from settings where business_id = 1 and key = 'books_closed_through'`, `insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', '2099-12-31', now(), now())`] },
]
