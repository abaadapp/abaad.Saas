"""C15 — الورقةُ حين تقع حافّةُ الصفحة في كلّ موضع: تقاريرُ تُزاد صفًّا صفًّا، فلا يبقى الحكمُ لمصادفة البذور (كشفته جولةُ C13: عنوانُ المجاميع في صفحةٍ ومبالغُها في التالية، ونقاطُ الحروف مقصوصةٌ فوقها).
  python c15/sweep.py make <results/c15/pdf> <مجلّد>  ·  node c15/draw_pdf.mjs --dir <مجلّد> --text 1 ثمّ --tagged 1  ·  python c15/sweep.py check <مجلّد>
  يُفحص: لا حرفَ زائدًا ولا ناقصًا (القصاصةُ حرفٌ مكتوبٌ مرّتين)، ولا صفَّ مقطوعًا، ولا عنوانَ فارق قيمتَه."""
import json, os, re, subprocess, sys
from multiprocessing import Pool
IDS = ['financeReport-ar-1', 'financeReport-en-4', 'salesReport-ar-1', 'pdf-SalesRegister-en-1', 'pdf-ReportDownload-vat-ar-1', 'customerInvoice-ar-1']
def make(src, out):
    os.makedirs(out, exist_ok=True); J = {j['id']: j for j in map(json.loads, open(f'{src}/jobs.jsonl'))}; n = 0
    with open(f'{out}/jobs.jsonl', 'w') as o:
        for i in IDS:
            h = J[i]['html']; rows = [r for r in re.findall(r'<tr\b(?:(?!<tr\b).)*?</tr>', max([t for t in re.findall(r'<table\b(?:(?!<table\b).)*?</table>', h, re.S) if 'class="items' in t[:60]] or re.findall(r'<table\b(?:(?!<table\b).)*?</table>', h, re.S), key=lambda t: t.count('<tr')), re.S) if '<td' in r and '<th' not in r]; mid = len(rows) // 2; at = h.index(rows[mid]) # صفُّ بياناتٍ من جدول البنود، أو من أكبر جداول الورقة
            for k in range(30): # صفٌّ واحدٌ يُعاد k مرّة: دورةٌ كاملة لحافّة الصفحة
                o.write(json.dumps({**J[i], 'id': f'{i}-{k:02}', 'html': h[:at] + rows[mid] * k + h[at:]}, ensure_ascii=False) + '\n'); n += 1
    print(n, 'ورقة')
def one(a):
    from compare import chars
    from rule import rows
    import pymupdf
    D, j = a; i = j['id']; n = len(pymupdf.open(f'{D}/{i}.chromium.pdf')); got = subprocess.run(['pdftotext', '-raw', f'{D}/{i}.chromium.pdf', '-'], capture_output=True, text=True).stdout; c = j['context'] or ''
    foot = ''.join(f'Page {k + 1} of {n} - ' + c.replace(' · ', ' ') if c else f'{k + 1} / {n}' for k in range(n)); src, _, heads = open(f'{D}/{i}.txt', encoding='utf8').read().partition('\x01')
    b = chars(got); b.subtract(chars(foot)); w = chars(src); miss = w - b; ex = (+b) - w
    for _ in range(n): ex -= chars(heads)
    _, cut, lone = rows(f'{D}/{i}.tagged.pdf'); return i, n, [f'{k} {v}' for k, v in (('زائد', dict(ex)), ('ناقص', dict(miss)), ('مقطوع', cut), ('عنوانٌ فارق قيمته', lone)) if v]
if __name__ == '__main__':
    if sys.argv[1] == 'make': make(*sys.argv[2:4]); sys.exit(0)
    D = sys.argv[2]; sys.argv = ['x', D]
    with Pool(4) as p: R = p.map(one, [(D, json.loads(l)) for l in open(f'{D}/jobs.jsonl')], 4)
    bad = [r for r in R if r[2]]
    for r in bad[:12]: print('  ✗', r[0], r[1], ' · '.join(r[2])[:260])
    print('C15-SWEEP', f'FAIL {len(bad)}/{len(R)}' if bad or not R else f'PASS {len(R)} ورقة'); sys.exit(1 if bad or not R else 0)
