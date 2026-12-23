#!/usr/bin/env python3
"""C6 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C6 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
# نسخةُ T3C من تسجيل التحصيل جزئيّة (501 مع حساب بنك أو فاتورةٍ بلا طلب أو إشعارٍ مدين أو تجهيز)؛ نسخةُ C6 تغطّيها
s = s.replace("router.post('/admin/customer-payments', [T3cController, 'pay'])\n", '')
if 'routes_c6' not in s:
    s += "\nimport './routes_c6.js'\n"
routes.write_text(s)
# الملفّاتُ المرفوعة يقرؤها محرّك C1 (أقواس PHP وأخطاء الرفع)
body = root / 'config/bodyparser.ts'
b = body.read_text()
for pattern in ['/admin/customer-invoices', '/admin/customer-invoices/branding', '/admin/customer-invoices/preview', '/admin/customer-invoices/:id/attachments']:
    if f"'{pattern}'" not in b:
        b = b.replace('processManually: [', f"processManually: ['{pattern}', ", 1)
body.write_text(b)
