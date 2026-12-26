#!/usr/bin/env python3
"""C15 الطبقة B — مقارنةُ ناتج Chromium بناتج mPDF لكلّ مهمّة.  compare.py <مجلّد> [--only re] [--visual]
  نصّ: مجموعةُ الكلمات (بعد ردّ أرقام mPDF من المنطقة الخاصّة U+E28x) · صفحات · مقاس · هوامش · رموز QR · قارئان مستقلّان"""
import subprocess, sys, json, re, os, unicodedata
from collections import Counter
from multiprocessing import Pool
import pymupdf, pypdf
from PIL import Image, ImageChops
import numpy as np
D = sys.argv[1]; ONLY = re.compile(sys.argv[sys.argv.index('--only') + 1]) if '--only' in sys.argv else re.compile(''); VIS = '--visual' in sys.argv
def img(p, dpi): x = p.get_pixmap(dpi=dpi); return Image.frombytes('RGB', (x.width, x.height), x.samples)
def chars(t):
    """الحروفُ والأرقامُ بلا مسافةٍ ولا علامةِ تشكيلٍ أو اتّجاه: mPDF يكسر ترتيبَ الجمل المختلطة، فالمقارنةُ بالعدد لكلّ حرف"""
    t = unicodedata.normalize('NFKC', ''.join(chr(ord(c) - 0xE280 + 48) if 0xE280 <= ord(c) <= 0xE289 else c for c in t))
    return Counter(c for c in t if unicodedata.category(c)[0] in 'LNS' or c in '%.,:-/#@')
def nums(t): return Counter(re.findall(r'\d+(?:[.,]\d+)*', unicodedata.normalize('NFKC', t)))
def ink(p):
    a = np.asarray(img(p, 72).convert('L')) < 200; ys, xs = np.where(a)
    return (xs.min(), ys.min(), xs.max(), ys.max()) if len(xs) else (0, 0, 0, 0)
def qrs(d):
    import zxingcpp
    o = []
    for p in d: o += [b.text for b in zxingcpp.read_barcodes(img(p, 300), formats=zxingcpp.BarcodeFormat.QRCode)]
    return sorted(o)
def one(j):
    r = {'id': j['id'], 'kind': j['kind']}
    try:
        a = pymupdf.open(f"{D}/{j['id']}.mpdf.pdf"); b = pymupdf.open(f"{D}/{j['id']}.chromium.pdf")
        r['pages'] = [len(a), len(b)]; r['size'] = [[round(x / 72 * 25.4, 1) for x in (d[0].rect.width, d[0].rect.height)] for d in (a, b)]
        r['pypdf'] = len(pypdf.PdfReader(f"{D}/{j['id']}.chromium.pdf").pages)
        tb = subprocess.run(['pdftotext', '-raw', f"{D}/{j['id']}.chromium.pdf", '-'], capture_output=True, text=True).stdout; r['pua'] = sum(1 for c in tb if 0xE000 <= ord(c) <= 0xF8FF or c == '\ufffd')
        if '<barcode' in j['html']: qa, qb = qrs(a), qrs(b); r['qr'] = [len(qa), len(qb), sorted(set(qb)) == sorted(set(qa))]; r['qrwant'] = len(re.findall('<barcode', j['html']))
        src = open(f"{D}/{j['id']}.txt", encoding='utf8').read() if os.path.exists(f"{D}/{j['id']}.txt") else None
        if src is not None:
            foot = '' if j['kind'] == 'strip' else ''.join((f'Page {k + 1} of {len(b)} - {(j["context"] or "").split(" · ")[0]} ' + ' '.join((j['context'] or '').split(' · ')[1:])) if j['context'] else f'{k + 1} / {len(b)}' for k in range(len(b)))
            src, _, heads = src.partition('\x01'); cb = chars(tb); cb.subtract(chars(foot)); cs = chars(src); r['miss'] = sum(((cs - cb)).values()); ex = (+cb) - cs
            for _ in range(len(b)): ex -= chars(heads) # رأسُ الجدول المكرّر على كلّ صفحة
            r['extra'] = sum(ex.values())
            r['nmiss'] = list((nums(src) - nums(tb)).elements())[:6]
        r['ink'] = [[int(v) for v in ink(d[0])] for d in (a, b)]
        if VIS: 
            v = []
            for k in range(min(len(a), len(b))):
                x, y = img(a[k], 50).convert('L'), img(b[k], 50).convert('L'); y = y.resize(x.size); v.append(float((np.asarray(ImageChops.difference(x, y)) > 60).mean() * 100))
            r['vis'] = [round(x, 2) for x in v]
    except Exception as e: r['err'] = str(e)[:200]
    return r
if __name__ == '__main__':
    js = [json.loads(l) for l in open(f'{D}/jobs.jsonl')]; js = [j for j in js if ONLY.search(j['id'])]
    with Pool(4) as p: R = p.map(one, js, 4)
    json.dump(R, open(f'{D}/compare.json', 'w'), ensure_ascii=False, indent=0)
    bad = lambda f: [r['id'] for r in R if f(r)]
    say = lambda n, l: print(f"{n}: {len(R) - len(l)}/{len(R)}" + (f"  ✗ {' '.join(l[:14])}" if l else ''))
    say('يُفتح في قارئَين', bad(lambda r: 'err' in r or r['pypdf'] != r['pages'][1])); R = [r for r in R if 'err' not in r]
    pg = bad(lambda r: r['pages'][0] != r['pages'][1]); say('عدد الصفحات', pg); print('   ', ' '.join(f"{r['id']}:{r['pages'][0]}→{r['pages'][1]}" for r in R if r['id'] in pg)[:900])
    sh = [r for r in R if r['kind'] == 'sheet']; st = [r for r in R if r['kind'] == 'strip']
    print('مقاسُ الورق ±0.2:', sum(all(abs(x - y) <= .2 for x, y in zip(*r['size'])) for r in sh), '/', len(sh)); d = [r['size'][1][1] - r['size'][0][1] for r in st]
    print('عرضُ الشريط:', sum(abs(r['size'][0][0] - r['size'][1][0]) <= .2 for r in st), '/', len(st), '· فرقُ الطول مم: وسيط', round(float(np.median(d)), 1) if d else '-', 'مدى', (round(min(d), 1), round(max(d), 1)) if d else '-')
    say('بلا محرفٍ خاصّ', bad(lambda r: r['pua'])); q = [r for r in R if 'qr' in r]; print('رموز QR كلُّها تُفكّ:', sum(r['qr'][1] >= r['qrwant'] for r in q), '/', len(q), '· كما في mPDF:', sum(r['qr'][2] for r in q))
    say('نصٌّ بلا نقص', bad(lambda r: r.get('miss', 0) or r.get('nmiss'))); say('نصٌّ بلا زيادة', bad(lambda r: r.get('extra', 0)))
    if VIS: v = [x for r in R for x in r['vis']]; print('فرقُ البكسل %: وسيط', round(float(np.median(v)), 2), 'p95', round(float(np.percentile(v, 95)), 2), 'أعلى', sorted(((max(r['vis']), r['id']) for r in R), reverse=True)[:6])
    if '--gate' in sys.argv:
        # الحدُّ المعلن: فرقُ الصفحة ≤ 15% من بكسلاتها، والوسيطُ ≤ 5%. وما خالف في النصّ أو الحدّ مسمًّى بسببه في outliers.json وإلّا سقط.
        # وعددُ الصفحات تحكم فيه قاعدةُ المالك (rule.py، بعد هذا في run.sh): أيُّ ورقةٍ تخالف يتبدّل بعدد صفوف البذور، فتسميتُها باسمها لا تثبت
        known = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'outliers.json')))
        out = {r['id'] for r in R if r.get('miss', 0) or r.get('nmiss') or r.get('extra', 0) or r['pua'] or ('qr' in r and r['qr'][1] < r['qrwant']) or max(r.get('vis') or [0]) > 15 or abs(r['size'][0][0] - r['size'][1][0]) > .2}
        new, gone = sorted(out - set(known)), sorted(set(known) - out); med = float(np.median([x for r in R for x in r.get('vis', [0])]))
        if gone: print('سُمّي ولم يعد يخالف (يُحذف):', ' '.join(gone))
        print('C15-PDF', 'FAIL ' + ' '.join(new[:20]) if new or med > 5 or len(R) < len(js) else f'PASS — {len(js)} ورقة، {len(out)} مسمّاةٌ بسببها'); sys.exit(1 if new or med > 5 or len(R) < len(js) else 0)
