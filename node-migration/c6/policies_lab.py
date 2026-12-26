#!/usr/bin/env python3
"""C6 — مختبرُ السياسات: يجعل السياساتِ المحاسبيّة غيرَ المتاحة «متاحةً» في نسخة اختبارٍ معزولة وحدها — في laravel-ref وفي كلّ نسخةٍ مولَّدة منها في server/.
   python3 c6/policies_lab.py on|off|status      ثمّ bash c6/servers.sh start ثمّ node c6/policies.mjs
لا يغيّر سياسةً في main ولا في المستودع: يرفض العملَ إلّا في فتحةٍ بناها setup.sh ‏(.slot) على قاعدةٍ في 127.0.0.1، ويحفظ الأصلَ ويعيده بـoff. ولا يُودَع ناتجُه."""
import pathlib, re, shutil, sys
poc = pathlib.Path(__file__).resolve().parent.parent
if not (poc / '.slot').is_file() or not (poc / 'laravel-ref/artisan').is_file() or not re.search(r'^DB_HOST=127\.0\.0\.1$', (poc / 'laravel-ref/.env').read_text(), re.M):
    sys.exit('FAIL: ليست نسخةَ اختبارٍ معزولة (لا .slot، أو قاعدةٌ على غير 127.0.0.1) — لا يُبدَّل شيء')
kept, how = poc / 'c6/results/policies-kept', sys.argv[1] if len(sys.argv) > 1 else 'status'
files = [poc / 'laravel-ref/app/Support/AccountingPolicies.php'] + sorted(p for p in (poc / 'server/app').rglob('*.ts') if p.name in ('AccountingPolicies.ts', 'constants.ts', 'policies.ts') and 'invoice_corrections' in p.read_text())
if how == 'status':
    sys.exit(print('on' if kept.is_dir() else 'off'))
if how == 'off':
    if not kept.is_dir(): sys.exit(print('off'))
    for f in kept.rglob('*'):
        if f.is_file(): shutil.copyfile(f, poc / f.relative_to(kept))
    shutil.rmtree(kept); sys.exit(print('off'))
if kept.is_dir(): sys.exit('FAIL: المختبرُ مفتوح — off أوّلًا')
for f in files:
    s = f.read_text(); n = 0
    if f.name == 'policies.ts':  # console/support: الإتاحةُ شرطٌ لا جدول
        s, n = re.subn(r"available: k === 'boutique_line_rounding'", 'available: true', s)
    else:
        i = s.index('invoice_corrections')
        if s.rfind('boutique_cash_rows', 0, i) < 0: continue  # يذكر السياسةَ وليس السجلّ
        # السجلُّ وحده: من أوّل مفاتيحه إلى آخرها — ومن يعدّد المفاتيحَ بلا إتاحةٍ ليس سجلًّا
        a, b = s.rindex('boutique_cash_rows', 0, i), s.find('payroll_penalty_liability', i)
        ends = [x for x in (s.find(t, b) for t in ("'available' => false", "'available', false", '"available": false', '"available", false')) if x >= 0] if b >= 0 else []
        if not ends: print('  - بلا سجلّ', f.relative_to(poc)); continue
        b = min(ends) + 30
        part, n = re.subn(r"""(['"]available['"]\s*(?:=>|:|,)\s*)false""", r'\1true', s[a:b])
        s = s[:a] + part + s[b:]
    if not n: continue
    to = kept / f.relative_to(poc); to.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(f, to)
    f.write_text(s); print(f'{n:3} {f.relative_to(poc)}')
