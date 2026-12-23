#!/usr/bin/env python3
"""C16 — يطبّق على نسخة اختبارٍ ما يطلبه PROGRESS-C16 §8 من الملفّات المشتركة، ويوجّه Meta في الطرفين إلى بديلٍ على 127.0.0.1. لا يُودَع ناتجُه. آمنُ الإعادة. يلي c4/hooks.py وc9/hooks.py."""
import os, pathlib, re
poc = pathlib.Path(__file__).resolve().parent.parent
routes = poc / 'server/start/routes.ts'
s = routes.read_text()
# أسطرُ T11 المكتوبة بيد (webhooks وadmin/whatsapp-inbox وadmin/integrations وinstagram) تحلّ محلَّها مساراتُ المانيفست؛ و/admin/employees/whatsapp-inbox و/admin/branches عند C4
s = '\n'.join(l for l in s.split('\n') if not re.search(r'\[T11\w*, |T11\w* = \(\) => import|/admin/branches', l))
if 'routes_c16' not in s:
    s += "\nimport './routes_c16.js'\n"
routes.write_text(s)
# الرمزُ في ‎.env‎ لا في بيئة العمليّة وحدها: خادمٌ شُغِّل بلا t11/env.sh يبقى موجَّهًا إلى البديل
# منفذا البديلَين من البيئة: مساران متوازيان لا يتقاسمان سجلَّ النداءات
meta, rest = os.environ.get('T11_STUB_PORT', '8981'), os.environ.get('C9_STUB_PORT', '8980')
e = poc / 'laravel-ref/.env'
s = e.read_text()
want = {
    'META_GRAPH_URL': f'http://127.0.0.1:{meta}', 'INSTAGRAM_UNIFIED_GRAPH_URL': f'http://127.0.0.1:{meta}/ig', 'C9_HTTP_STUB': f'http://127.0.0.1:{rest}', 'QUEUE_CONNECTION': 'database',
    'META_WHATSAPP_APP_ID': '700100200300', 'META_WHATSAPP_APP_SECRET': 't11-synthetic-platform-app-secret', 'META_WHATSAPP_VERIFY_TOKEN': 't11-synthetic-verify-token',
    'META_WHATSAPP_CONFIG_ID': '900100200300', 'WHATSAPP_GUIDED_ORDERS_BUSINESSES': '5,2',
}
for k, v in want.items():
    s = re.sub(rf'^{k}=.*$\n?', '', s, flags=re.M)
s = s.rstrip('\n') + '\n' + ''.join(f'{k}={v}\n' for k, v in want.items())
e.write_text(s)
