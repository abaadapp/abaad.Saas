#!/usr/bin/env python3
"""C12 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C12 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
if 'routes_c12' not in s:
    s += "\nawait import('./routes_c12.js')\n"
routes.write_text(s)
# الملفّات المرفوعة يقرؤها محرّك C1 (أقواس PHP وأخطاء الرفع)
body = root / 'config/bodyparser.ts'
b = body.read_text()
for pattern in ['/super-admin/businesses/:id/attachments', '/super-admin/signup-requests/:id/attachments', '/super-admin/businesses', '/super-admin/businesses/:id']:
    if f"'{pattern}'" not in b:
        b = b.replace('processManually: [', f"processManually: ['{pattern}', ", 1)
body.write_text(b)
