#!/usr/bin/env python3
"""C10 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C10 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib, re, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
subprocess.run(['python3', str(root / 'c4/hooks.py')], check=True)  # C4: الإعدادات (اللغة والملف الشخصيّ وbcryptjs)
routes = root / 'server/start/routes.ts'
s = re.sub(r"^router\.(get|put)\('/admin/branches(/:id)?', \[T4Controller.*\n", '', routes.read_text(), flags=re.M)  # كما في خطّاف C4 الأحدث
s = s.replace("router.get('/admin/dashboard', [T4Controller, 'entry']).as('t4.entry.dashboard')\n", '') if (root / 'server/app/shell/dashboard.ts').exists() else s
if 'routes_c2' not in s:
    s += "import './routes_c2.js'\n"
if 'routes_c10' not in s:
    s += "import './routes_c10.js'\n"
routes.write_text(s)
c4 = root / 'server/start/routes_c4.ts'  # ‎/language‎ للزائر: باب C10 يملك الجلسة ويجدّد كعكتيها، وباب C4 لا يفعل
c4.write_text(re.sub(r"  'language\.guest': \[C, 'guestLanguage'\],\n", '', c4.read_text()))
if not (root / 'server/node_modules/bcryptjs').exists():
    subprocess.run(['npm', 'install', '--no-save', '--no-audit', '--no-fund', '--silent', 'bcryptjs@3.0.3'], cwd=root / 'server', check=True)
