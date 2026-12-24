#!/usr/bin/env python3
"""C12 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C12 §8 من الملفّات المشتركة (لا يُودَع ناتجُه). آمنُ الإعادة."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'server'
routes = root / 'start/routes.ts'
s = routes.read_text()
if 'routes_c12' not in s:
    s += "\nawait import('./routes_c12.js')\n"
if 'routes_c15' not in s:
    s += "\nimport './routes_c15.js'\n"
routes.write_text(s)
# الملفّات المرفوعة يقرؤها محرّك C1 (أقواس PHP وأخطاء الرفع)
body = root / 'config/bodyparser.ts'
b = body.read_text()
for pattern in ['/super-admin/businesses/:id/attachments', '/super-admin/signup-requests/:id/attachments', '/super-admin/businesses', '/super-admin/businesses/:id', '/super-admin/settings/billing-logo']:
    if f"'{pattern}'" not in b:
        b = b.replace('processManually: [', f"processManually: ['{pattern}', ", 1)
body.write_text(b)
# حزمتا C4 اللتان ينتظرهما القسم (كلمات المرور والصور) — في نسخة الاختبار وحدها
import subprocess
if not (root / 'node_modules/bcryptjs').is_dir() or not (root / 'node_modules/sharp').is_dir() or not (root / 'node_modules/pdf-lib').is_dir():
    subprocess.run(['npm', 'install', '--no-save', '--no-audit', '--no-fund', '--silent', 'bcryptjs@3', 'sharp@0.34', 'pdf-lib@1.17.1'], cwd=root, check=True)
# محرّكُ C15 يجد متصفّحه؛ والمهامُّ تُصفُّ ولا تُنفَّذ، ولا عنوانَ خارجيًّا لـMeta: لا رسالةَ تخرج من الاختبار
def setenv(path, want):
    import re
    e = path.read_text() if path.exists() else ''
    for k in want: e = re.sub(rf'^{k}=.*$\n?', '', e, flags=re.M)
    path.write_text(e.rstrip('\n') + '\n' + ''.join(f'{k}={v}\n' for k, v in want.items()))
setenv(root / '.env', {'ABAAD_PDF_CHROMIUM': '/opt/pw-browsers/chromium_headless_shell', 'ABAAD_PDF_NO_SANDBOX': '1'})
setenv(root.parent / 'laravel-ref/.env', {'QUEUE_CONNECTION': 'database', 'META_GRAPH_URL': 'http://127.0.0.1:9', 'INSTAGRAM_UNIFIED_GRAPH_URL': 'http://127.0.0.1:9/ig',
    # قيمٌ اصطناعيّة تفتح ما وراء «غير مضبوط»؛ ورقمُ إعداد Meta يُضبط في السيناريو فيُختبر الحالان
    'META_WHATSAPP_APP_ID': '700100200300', 'META_WHATSAPP_APP_SECRET': 'c12-synthetic', 'GOOGLE_BUSINESS_CLIENT_ID': 'c12-synthetic', 'GOOGLE_BUSINESS_CLIENT_SECRET': 'c12-synthetic', 'GOOGLE_BUSINESS_REDIRECT': 'http://127.0.0.1:9/cb'})
# ‎Collection::shuffle‎ عشوائيٌّ حقًّا في النظامين (DemoChemicals يمرّر بذرةً يهملها Laravel): يُثبَّت على ترتيبه في نسختَي الاختبار وحدهما، وإلّا لم يُقارَن متجرُ الكيماويات صفًّا صفًّا
for path, was, now in [(root.parent / 'laravel-ref/vendor/laravel/framework/src/Illuminate/Collections/Arr.php', 'return (new Randomizer)->shuffleArray($array);', 'return array_values($array); // C12 (اختبار)'), (root / 'app/runtime/collection.ts', 'const k = randomInt(i + 1);', 'const k = i; void randomInt; // C12 (اختبار)\n     ')]:
    text = path.read_text()
    if was in text: path.write_text(text.replace(was, now))
