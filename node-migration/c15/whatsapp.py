"""C15 — ملفُّ «وصلت دفعتك» كما رُفع: مبالغُ ملفّ Laravel أمام مبالغه، وهو نفسُه ورقةُ التصدير في Node نصًّا ومقاسًا.   python c15/whatsapp.py <مجلّد>"""
import json, sys
import pymupdf
from digits import money, text
D = sys.argv[1]; bad = 0; L = json.load(open(f'{D}/list.json'))
for i in L:
    l, n, e = (f'{D}/{i}.{k}.pdf' for k in 'LNE'); a, b = set(money(text(l))), set(money(text(n))); N, E = pymupdf.open(n), pymupdf.open(e)
    same = text(n) == text(e) and [p.rect for p in N] == [p.rect for p in E]; ok = a == b and len(a) > 0 and same and len(N) == len(pymupdf.open(l)); bad += not ok
    print('✓' if ok else '✗', i, f'مبالغ {len(a)}={len(b)} {sorted(a ^ b)[:6]} · صفحات {len(pymupdf.open(l))}={len(N)} · كورقة التصدير {same}')
print('C15-WHATSAPP-PDF', 'FAIL' if bad or not L else 'PASS'); sys.exit(1 if bad or not L else 0)
