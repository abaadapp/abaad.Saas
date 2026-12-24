"""C15 — ضمُّ ملفّ الاشتراك: عددُ الصفحات وترتيبُها ومقاسُها ونصُّ كلّ صفحة، Laravel أمام Node.   python c15/join.py <مجلّد>"""
import json, sys, unicodedata
from collections import Counter
import pymupdf, pypdf
D = sys.argv[1]; bad = 0
def chars(p):
    t = unicodedata.normalize('NFKC', ''.join(chr(ord(c) - 0xE280 + 48) if 0xE280 <= ord(c) <= 0xE289 else c for c in p.get_text()))
    return Counter(c for c in t if unicodedata.category(c)[0] in 'LN')
def near(a, b): return sum(((a - b) + (b - a)).values()) / max(1, sum((a | b).values()))
for r in json.load(open(f'{D}/list.json')):
    if r['L'] != r['N']: bad += 1; print('✗', r); continue
    if r['L'] != 200: print('·', r['id'], r['L']); continue
    a, b = (pymupdf.open(f"{D}/{r['id']}.{k}.pdf") for k in 'LN'); pypdf.PdfReader(f"{D}/{r['id']}.N.pdf").pages[0]
    A, B = [chars(p) for p in a], [chars(p) for p in b]
    size = len(A) == len(B) and all(abs(x.rect.width - y.rect.width) < 1 and abs(x.rect.height - y.rect.height) < 1 for x, y in zip(a, b))
    # كلُّ صفحةٍ أقربُ إلى نظيرتها من أيّ صفحةٍ أخرى: ترتيبٌ واحد
    order = len(A) == len(B) and all(min(range(len(A)), key=lambda j: near(B[i], A[j])) == i for i in range(len(B)))
    whole = sum(A, Counter()) == sum(B, Counter()); ok = size and order and whole; bad += not ok
    print('✓' if ok else '✗', r['id'], f'صفحات {len(A)}={len(B)} مقاس {size} ترتيب {order} نصٌّ كامل {whole}')
print('C15-JOIN', 'FAIL' if bad else 'PASS'); sys.exit(1 if bad else 0)
