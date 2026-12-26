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
wanted = ['routes_c2']
# صفحةُ اللوحة ملكُ C10 (CLAIMS)، والأرقامُ من server/app/reports/dashboard_page.ts. نسختي تُربط حيث لا C10 وحده — تسجيلُ الاسم مرّتين يُسقط الإقلاع
if not (server / 'app/shell/dashboard.ts').exists():
    s = s.replace("router.get('/admin/dashboard', [T4Controller, 'entry']).as('t4.entry.dashboard')\n", '')
    wanted.append('routes_c2_dashboard')
if (server / 'app/pdf/generated/classes/AllSalesList.ts').exists():
    shutil.copy(here / 'wiring/paid_links.ts', server / 'start/links_c2.ts')
    wanted.append('links_c2')
else:
    print('c2/hooks.py: server/app/pdf غائب (C15) — ملفُّ الطلبات يردّ 501 لمتجرٍ له روابط دفع')
if (server / 'app/platform_accounts/http.ts').exists():
    # تقاريرُ المنصّة فوق باب C12: لا تُنسخ حيث هو غائب
    shutil.copy(here / 'wiring/platform_reports.ts', server / 'app/reports/platform_reports.ts')
    shutil.copy(here / 'wiring/routes_platform.ts', server / 'start/routes_c2_platform.ts')
    wanted.append('routes_c2_platform')
for name in wanted:
    line = f"import './{name}.js'"
    if line not in s:
        s += ('' if s.endswith('\n') else '\n') + line + '\n'
routes.write_text(s)
# خطّةُ PostgreSQL واحدةٌ للخادمين: servers.sh يثبّت enable_indexscan=off لمرجع Laravel وحده، فيخرج ما لا ORDER BY له (distinct في خيارات الترشيح، C2-2) بترتيبٍ آخر في Laravel المثبَّت.
# في الإنتاج لا تثبيتَ في أيّهما. والاستعلامُ نفسُه بالخطّة نفسها ترتيبُه واحد، فتبقى المقارنةُ مرتَّبةً لا مجموعات.
servers = here.parent / 'servers.sh'
s = servers.read_text()
bare = 'exec nohup node ace serve'
if 'PGOPTIONS="$PIN" PORT="$NP"' not in s and bare in s:
    s = s.replace('PORT="$NP" T4_SESSION_OWNER', 'PGOPTIONS="$PIN" PORT="$NP" T4_SESSION_OWNER', 1)
    servers.write_text(s)
