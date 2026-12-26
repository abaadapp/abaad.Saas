"""C15 — خطوطُ التصميم: كلُّ خطٍّ أفقيٍّ يمتدّ على نصف عرض الورقة فأكثر في mPDF له مقابلٌ في Chromium (العددُ في الصفحة الأولى).   python c15/rules.py <results/c15/pdf>"""
import json, sys
from collections import Counter
from multiprocessing import Pool
import numpy as np
import pymupdf
def lines(f):
    p = pymupdf.open(f)[0]; x = p.get_pixmap(dpi=144); a = np.frombuffer(x.samples, np.uint8).reshape(x.height, x.width, 3).min(2) < 246
    best = np.zeros(x.height, int); run = np.zeros(x.height, int)
    for c in range(x.width): run = (run + 1) * a[:, c]; best = np.maximum(best, run)
    on, out, y = best > x.width * .5, [], 0
    while y < x.height:
        if on[y]:
            z = y
            while z < x.height and on[z]: z += 1
            if z - y <= 6: out.append(round(y / 2)) # أرفعُ من 3 نقاط: خطٌّ لا خلفيّة
            y = z
        else: y += 1
    return out
def one(a): D, id = a; return id, lines(f'{D}/{id}.mpdf.pdf'), lines(f'{D}/{id}.chromium.pdf')
if __name__ == '__main__':
    D = sys.argv[1]; ids = [json.loads(l)['id'] for l in open(f'{D}/jobs.jsonl')]
    with Pool(4) as pool: R = pool.map(one, [(D, i) for i in ids], 4)
    d = Counter(len(b) - len(a) for _, a, b in R); print('فرقُ عدد الخطوط (Chromium − mPDF) ← عددُ الأوراق:', dict(sorted(d.items())))
    for id, a, b in sorted(R, key=lambda r: len(r[2]) - len(r[1]))[:14]:
        if len(b) < len(a): print('  أقلّ', id, a[:14], b[:14])
