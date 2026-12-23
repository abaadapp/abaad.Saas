#!/usr/bin/env python3
"""يولّد reports/T11-routes.md من route:list الحيّ على Laravel المرجعيّ (لا قائمةً يدويّة). الحالة من STATUS أدناه.
   python3 t11/routes_table.py   (من node-migration/، بعد setup.sh)"""
import json, subprocess, os, re
here = os.path.dirname(os.path.abspath(__file__)); poc = os.path.dirname(here)
raw = subprocess.run(['php', 'artisan', 'route:list', '--json', '--except-vendor'], cwd=os.path.join(poc, 'laravel-ref'), capture_output=True, text=True).stdout
routes = json.loads(raw)
st = json.load(open(os.path.join(here, 'route_status.json'), encoding='utf-8'))

def scope(u):
    if u.startswith('super-admin/'): return None
    if u.startswith('admin/whatsapp-inbox'): return 'inbox'
    if u.startswith('webhooks/whatsapp') or u.startswith('webhooks/instagram') or u.startswith('instagram/deletion'): return 'webhook'
    if u.startswith('connect/whatsapp'): return 'connect'
    if u.startswith('admin/integrations/whatsapp') or u.startswith('admin/integrations/instagram') or u == 'admin/integrations/connect/{tool}': return 'integrations'
    if u.startswith('admin/marketing/whatsapp'): return 'marketing'
    if u in ('admin/employees/whatsapp-inbox', 'admin/customer-invoices/{id}/whatsapp-send'): return 'misc'
    return None
titles = {'inbox': 'صندوق المحادثات (admin/whatsapp-inbox)', 'webhook': 'الإشعارات الواردة (webhooks)', 'connect': 'ربط العميل (connect/whatsapp)', 'integrations': 'إعدادات التاجر (admin/integrations)', 'marketing': 'تسويق واتساب (مؤجَّل: إرسال جماعيّ)', 'misc': 'متفرّقات'}
CTL = 'App\\Http\\Controllers\\'
rows = {k: [] for k in titles}
for r in routes:
    s = scope(r['uri'])
    if s: rows[s].append(r)
tot = {}
out = ['# T11 — جدول مسارات واتساب والإشعارات (مولَّد من `route:list` على Laravel المرجعيّ)\n',
       'الحالة: **complete** = مقارنةٌ كاملة (ردٌّ وكلّ صفّ) · **partial501** = منقولٌ مع حالاتٍ تردّ 501 موثَّقة السبب (لا يُحتسب مكتملًا) · **501** = غير منقول · **deferred** = مؤجَّل بقرار النطاق. `super-admin/*` و`webhooks/paymob` خارج هذا المسار.\n']
for k, t in titles.items():
    out.append(f'\n## {t}\n\n| الطريقة | المسار | الإجراء | الوسائط | الحالة | السبب |\n|---|---|---|---|---|---|')
    for r in sorted(rows[k], key=lambda x: x['uri']):
        key = r['method'].replace('|HEAD', '') + ' ' + r['uri']
        status, why = st.get(key, ['501', 'لم يُنقل بعدُ'])
        tot[status] = tot.get(status, 0) + 1
        mw = ','.join(m for m in r['middleware'] if m not in ('web', 'auth', 'export.tenant', 'tenant', 'business', 'panel', 'ability', 'plan'))
        act = r['action'].replace(CTL, '')
        meth = r['method'].replace('|HEAD', '')
        out.append(f"| {meth} | `{r['uri']}` | {act} | {mw} | {status} | {why} |")
out.append('\n## الإجماليّ\n\n' + ' · '.join(f'{k}: {v}' for k, v in sorted(tot.items())) + f' · المجموع {sum(tot.values())}\n')
out.append('\n> **419 لعميل JSON:** زال التحفّظ — مساراتُ C16 تمرّ بسلسلة C4 (`server/app/settings/http.ts`) فتردّ `{"message":"CSRF token mismatch."}` كـLaravel (مقارَن: سيناريو «inbox بلا CSRF لعميل JSON»). و`deferred` هنا: مسارٌ يملكه عاملٌ آخر وحكمُه في PROGRESS خاصّته.\n')
open(os.path.join(poc, 'reports/T11-routes.md'), 'w', encoding='utf-8').write('\n'.join(out))
print(tot, sum(tot.values()))
