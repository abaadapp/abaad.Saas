"""C15 — الورقةُ المرسومة دفعاتٍ هي الكاملةُ نفسُها: عددُ الصفحات، وحروفُ كلّ صفحةٍ بمواضعها (≤ نقطةٍ واحدة) فمنها المبالغُ وترتيبُها والترقيم، ولا رابطَ زائد.
وتُعدّ الصفحاتُ التي أُزيحت بأقلَّ من نقطة (تقريبُ الارتفاع في أوّل الدفعة).   python c15/split.py <results/c15/split>"""
import glob, os, sys, unicodedata
from multiprocessing import Pool
import numpy as np, pymupdf
def chars(p):
    """حرفًا حرفًا بموضعه: القارئُ قد يضمّ علامةَ حرفٍ إلى كلمةٍ مجاورة، فلا تصلح الكلمات. والعلاماتُ نفسُها يقرؤها مرّةً ويتركها أخرى والرسمُ واحد"""
    at = {}
    for b in p.get_text('rawdict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                for c in s['chars']:
                    if c['c'].strip() and not unicodedata.combining(c['c']): at.setdefault(c['c'], []).append(c['origin'])
    return {k: np.array(v) for k, v in at.items()}
def one(f):
    name = os.path.basename(f)[:-10]; a, b = pymupdf.open(f), pymupdf.open(f[:-10] + '.parts.pdf'); bad, soft = [], 0
    if len(a) != len(b): return name, len(a), 0, [f'صفحات {len(a)} ≠ {len(b)}']
    for i, (p, q) in enumerate(zip(a, b), 1):
        if p.rect != q.rect: bad.append(f'ص{i} مقاس {p.rect} ≠ {q.rect}')
        if any('.invalid' in (l.get('uri') or '') for l in q.get_links()): bad.append(f'ص{i} رابطٌ باقٍ')
        x, y = chars(p), chars(q); gone = [k for k in {*x, *y} if len(x.get(k, ())) != len(y.get(k, ()))]
        if gone: bad.append(f'ص{i} حروفٌ تفرق {gone[:6]}'); continue
        far = max((abs(v[:, None] - y[k][None]).max(2).min(1).max() for k, v in x.items()), default=0)
        if far > 1: bad.append(f'ص{i} حرفٌ أُزيح {far:.2f} نقطة')
        m, n = (np.frombuffer(d.get_pixmap(dpi=72).samples, dtype=np.uint8).astype(int) for d in (p, q))
        if (abs(m - n) > 40).sum() > 200: soft += 1
    return name, len(a), soft, bad[:4]
if __name__ == '__main__':
    out = Pool(4).map(one, sorted(glob.glob(sys.argv[1] + '/*.whole.pdf'))); no = [r for r in out if r[3]]
    for r in no: print('✗', r[0], ' | '.join(r[3]))
    print(f"C15-SPLIT {'FAIL' if no or not out else 'PASS'} {len(out) - len(no)}/{len(out)} ورقة · {sum(r[1] for r in out)} صفحة · أُزيح فيها أقلُّ من نقطة {sum(r[2] for r in out)}"); sys.exit(1 if no or not out else 0)
