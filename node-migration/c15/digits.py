"""C15 — أرقامُ ملفّ mPDF نفسِه أمام أرقام ملفّ Chromium: كلُّ خانةٍ وكلُّ مبلغٍ بثلاث خانات.   python c15/digits.py <results/c15/pdf>
mPDF يكتب أرقامَ السطر العربيّ بأشكالها في الخطّ (zero.loclARAB…)، وهي بلا رمز يونيكود فيعطيها محرفًا خاصًّا بترتيبها (TTFontFile::getCMAP4). فيُبنى الجدولُ نفسُه من ملفّ الخطّ.
وما يتكرّر على كلّ صفحة (رأسُ الجدول، رقمُ الصفحة) يُستثنى حين يختلف عددُ الصفحات."""
import json, os, re, sys, unicodedata
from collections import Counter
from multiprocessing import Pool
import pymupdf
from fontTools.ttLib import TTFont
NAMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
def table(w):
    f = TTFont(f'{os.path.dirname(os.path.abspath(__file__))}/../server/app/pdf/fonts/IBMPlexSansArabic-{w}.ttf'); cm, order, b, m = f.getBestCmap(), f.getGlyphOrder(), 0xE000, {}
    used = set(cm.values())
    for g in order[1:]:
        if g in used: continue
        while b in cm: b += 1
        if g.split('.')[0] in NAMES: m[chr(b)] = str(NAMES.index(g.split('.')[0]))
        b += 1
    return m
MAP = {'Bold': table('Bold'), 'Regular': table('Regular')}
def text(f):
    out = []
    for p in pymupdf.open(f):
        t = ''
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                for sp in l['spans']: m = MAP['Bold' if 'Bold' in sp['font'] else 'Regular']; t += ''.join(m.get(c, c) for c in sp['text'])
                t += '\n'
        out.append(unicodedata.normalize('NFKC', t))
    return out
def digits(ps): return Counter(c for p in ps for c in p if c in '0123456789')
def money(ps): return Counter(m for p in ps for m in re.findall(r'(?<![\d.,])\d[\d,]*\.\d{3}(?!\d)', p))
def look(a):
    D, id = a; m, c = text(f'{D}/{id}.mpdf.pdf'), text(f'{D}/{id}.chromium.pdf'); x, y = digits(m), digits(c); p, q = money(m), money(c)
    return id, len(m), len(c), {k: y[k] - x[k] for k in x | y if x[k] != y[k]}, list((p - q).elements())[:4], list((q - p).elements())[:4], sum(p.values()), sum(q.values())
if __name__ == '__main__':
    D = sys.argv[1]; ids = [json.loads(l)['id'] for l in open(f'{D}/jobs.jsonl')]
    with Pool(4) as pool: R = pool.map(look, [(D, i) for i in ids], 4)
    d = [r for r in R if r[3] and r[1] == r[2]]; a = [r for r in R if r[4] or r[5]]; n = [r for r in R if r[1] != r[2]]
    print(f'الخاناتُ متطابقة: {len(R) - len(d) - len(n)}/{len(R) - len(n)} (بعدد صفحاتٍ واحد) · المبالغ: {len(R) - len(a)}/{len(R)} ورقة، {sum(r[7] for r in R)} مبلغًا')
    for r in d[:12]: print('  خانات', r[0], r[3])
    for r in a[:12]: print('  مبالغ', r[0], f'في mPDF وحده {r[4]} · في Chromium وحده {r[5]} ({r[6]}/{r[7]})')
    print('C15-DIGITS', 'FAIL' if d or a else 'PASS'); sys.exit(1 if d or a else 0)
