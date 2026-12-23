#!/usr/bin/env python3
"""C2 — يطبّق على نسخة اختبارٍ (أو على شجرة التكامل) ما يطلبه PROGRESS-C2 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة.

الترتيب: بعد c15/hooks.py (مسارات PDF وعارضُه عنده). إن غاب C15 من الشجرة وُصل كلُّ شيءٍ إلّا صفوف روابط الدفع، وقيل ذلك.
"""
import pathlib
import shutil

here = pathlib.Path(__file__).resolve().parent
server = here.parent / 'server'
routes = server / 'start/routes.ts'
s = routes.read_text()
# صفحةُ اللوحة: مسارُ الشريط الجانبيّ التشخيصيّ (T4) تحلّ محلَّه routes_c2_dashboard (والترويسةُ x-t4-passthrough تبقى)
s = s.replace("router.get('/admin/dashboard', [T4Controller, 'entry']).as('t4.entry.dashboard')\n", '')
wanted = ['routes_c2', 'routes_c2_dashboard']
if (server / 'app/pdf/generated/classes/AllSalesList.ts').exists():
    shutil.copy(here / 'wiring/paid_links.ts', server / 'start/links_c2.ts')
    wanted.append('links_c2')
else:
    print('c2/hooks.py: server/app/pdf غائب (C15) — ملفُّ الطلبات يردّ 501 لمتجرٍ له روابط دفع')
for name in wanted:
    line = f"import './{name}.js'"
    if line not in s:
        s += ('' if s.endswith('\n') else '\n') + line + '\n'
routes.write_text(s)
