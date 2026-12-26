#!/usr/bin/env python3
"""C4 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C4 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
s = re.sub(r"^router\.(get|put)\('/admin/branches(/:id)?', \[T4Controller.*\n", '', s, flags=re.M)
# نسخةُ T11 من قائمة مستويات واتساب: المعتمدةُ نسخةُ القسم (رسالة 12-23 15:50)
s = re.sub(r"^router\.post\('/admin/employees/whatsapp-inbox'.*\n", '', s, flags=re.M)
s = re.sub(r"^const T11Employee = .*\n", '', s, flags=re.M)
if "routes_c4" not in s:
    s += "\nimport './routes_c4.js'\n"
routes.write_text(s)
