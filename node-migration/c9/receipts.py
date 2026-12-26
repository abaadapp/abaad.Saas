"""C9 — إيصالُ الزبون من النظامين: العرضُ وعددُ الصفحات وكلُّ مبلغٍ وخانةٍ وحرفٍ لاتينيّ صارمة. وطولُ الشريط من قياس المحرّك (C15 يطبعه ولا يُسقط به): فرقُه ≤ 7 نقاط (≈ 2 مم)،
و‎17 حيث الشعارُ غائبٌ عن القرص (mPDF ترسم مكانه علامةَ صورةٍ مكسورة).   python c9/receipts.py <مجلّد>"""
import glob, json, os, re, sys
from collections import Counter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../c15'))
import pymupdf
from digits import digits, money, text
for f in sorted(glob.glob(f'{sys.argv[1]}/*.laravel.pdf')):
    name, g = os.path.basename(f)[:-12], f.replace('.laravel.', '.node.'); a, b = pymupdf.open(f), pymupdf.open(g); x, y = text(f), text(g)
    letters = lambda ps: Counter(re.findall(r'[A-Za-z]', ''.join(ps))); (w, h), (v, i) = a[0].rect[2:], b[0].rect[2:]
    d = {k: [str(s), str(t)] for k, s, t in [('صفحات', len(a), len(b)), ('عرض', round(w), round(v)), ('مبالغ', money(x), money(y)), ('خانات', digits(x), digits(y)), ('حروف', letters(x), letters(y))] if s != t}
    if abs(h - i) > (17 if name == 'شعارٌ غائب' else 7): d['طول'] = [str(round(h)), str(round(i))]
    if sum(digits(y).values()) < 10: d['فارغة'] = ['', '']
    print(f"{'FAIL' if d else 'PASS'}  {name} — {sum(money(y).values())} مبلغًا {json.dumps(d, ensure_ascii=False) if d else ''}")
