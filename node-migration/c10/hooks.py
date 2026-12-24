#!/usr/bin/env python3
"""C10 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C10 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib, re, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
# مساراتُ C4 (اللغة والملف الشخصيّ…) تُسجَّل عدا شاشة الفروع: سطراها يبقيان لـT4، فاختباراتُ t4 وt4b وt4c تقيسها بنمط الجلسة shared
routes = root / 'server/start/routes.ts'
s = routes.read_text()
if 'routes_c4' not in s:
    s += "\nimport './routes_c4.js'\n"
s = s.replace("router.get('/admin/dashboard', [T4Controller, 'entry']).as('t4.entry.dashboard')\n", '') if (root / 'server/app/shell/dashboard.ts').exists() else s
s = re.sub(r"^router\.\w+\('/admin/employees/whatsapp-inbox'.*\n", '', s, flags=re.M)  # مسجَّلٌ عند C4 (قرار المنسّق)
if 'routes_c2' not in s:
    s += "import './routes_c2.js'\n"
if 'routes_c10' not in s:
    s += "import './routes_c10.js'\n"
routes.write_text(s)
c4 = root / 'server/start/routes_c4.ts'  # ‎/language‎ للزائر: باب C10 يملك الجلسة ويجدّد كعكتيها، وباب C4 لا يفعل
c4.write_text(re.sub(r"  '(language\.guest|admin\.setup\.\w+|admin\.branches\.(index|update))': \[C, '\w+'\],\n", '', c4.read_text()))
t12 = root / 'server/app/t12/panel_props.ts'  # جرسُ صفحات المنصّة من C10: كاملٌ بأخبار واتساب، فلا 501 حين يوجد اتّصال
s = t12.read_text()
if 'platformFeed' not in s:
    s = s.replace("import { C12 } from './shared.js'\n", "import { C12 } from './shared.js'\nimport { platformFeed } from '../shell/platform_feed.js'\n")
    t12.write_text(s.replace('await bellFeed(ctx, user, locale)', 'await platformFeed(ctx, user, locale)'))
if not (root / 'server/node_modules/bcryptjs').exists():
    subprocess.run(['npm', 'install', '--no-save', '--no-audit', '--no-fund', '--silent', 'bcryptjs@3.0.3'], cwd=root / 'server', check=True)
# إصلاحاتُ الأمان الأربعة المعتمدة (فرعُ Laravel ‏fix/account-recovery-and-restore) تُطبَّق على المرجع إلى أن تُدمج في main: يُقارَن Node بـLaravel المُصلَح
patch = root / 'c10/laravel-fix.patch'
ref = root / 'laravel-ref'
if patch.exists() and ref.exists() and not (ref / 'app/Support/RecoveryDoor.php').exists():
    subprocess.run(['patch', '-p1', '--forward', '--no-backup-if-mismatch', '-s', '-i', str(patch)], cwd=ref, check=True)
    subprocess.run(['composer', 'dump-autoload', '-q'], cwd=ref, check=False)
if patch.exists() and ref.exists():  # وقاموسُ Node من المرجع المُصلَح
    (root.parent / 'lang/en.json').write_text((ref / 'lang/en.json').read_text())
    subprocess.run(['node', 'scripts/prepare-lang.mjs'], cwd=root / 'server', check=True, stdout=subprocess.DEVNULL)
