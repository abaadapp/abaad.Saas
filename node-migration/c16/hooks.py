#!/usr/bin/env python3
"""C16 — مساراتُه صارت في الشجرة (دمجُ C13)، فلا يبقى إلّا بيئةُ المرجع: يوجّه Meta في الطرفين إلى بديلٍ على 127.0.0.1. لا يُودَع ناتجُه. آمنُ الإعادة. يلي c4/hooks.py وc9/hooks.py."""
import os, pathlib, re
poc = pathlib.Path(__file__).resolve().parent.parent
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
# عنوانُ Paymob في المرجع منفذٌ مغلق (laravel-patches/apply.py): يُردّ إلى بديل C9 باسم مضيفه، كما يبلغه Node. الملفُّ يعيده c13/suite.sh مع خطّاف C9
p = poc / 'laravel-ref/app/Providers/AppServiceProvider.php'
s = p.read_text()
old = "if ($u->getHost() === '127.0.0.1') { return $r; }"
if old in s:
    s = s.replace(old, "if ($u->getHost() === '127.0.0.1' && $u->getPort() !== 9) { return $r; }\n                if ($u->getPort() === 9) { $u = $u->withHost('oman.paymob.com')->withPort(null); }")
    p.write_text(s)

# مسارٌ لا يطابقه الموجّه (أداةٌ مجهولة، معرّفٌ حروف): Laravel يردّ 404 ومعها Cache-Control (PROGRESS-C16 §8؛ الملفُّ مشترك)
p = poc / 'server/app/exceptions/handler.ts'
s = p.read_text()
old = "      ctx.response.status(status).removeHeader('content-type')\n"
if 'no-cache, private' not in s and old in s:
    p.write_text(s.replace(old, old + "      if (!ctx.response.getHeader('cache-control')) ctx.response.header('Cache-Control', 'no-cache, private')\n"))
