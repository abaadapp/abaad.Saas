"""C16 — ورقتان لدفعةٍ واحدة: ما رفعه Laravel (mPDF) وما رفعه Node (Chromium، محرّك C15). عددُ الصفحات ومقاسُها، وكلُّ خانةٍ وكلُّ مبلغ، وكلماتُ الورقة اللاتينيّة.   python c16/pdf.py <مجلّد>
قراءةُ أرقام mPDF (لا رمزَ يونيكود لها) من c15/digits.py."""
import glob, json, os, re, sys
from collections import Counter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../c15'))
import pymupdf
from digits import digits, money, text
bad = fewer = 0; D = sys.argv[1]
for f in sorted(glob.glob(f'{D}/*.laravel.pdf')):
    name, g = os.path.basename(f)[:-12], f.replace('.laravel.', '.node.')
    a, b = pymupdf.open(f), pymupdf.open(g); x, y = text(f), text(g)
    size = lambda d: [tuple(round(v) for v in p.rect[2:]) for p in d]
    # حروفٌ لا كلمات: mPDF يكسر «Quantity» في عمودها الضيّق سطرين
    letters = lambda ps: Counter(re.findall(r'[A-Za-z]', ''.join(ps)))
    # وسطرُه المكسورُ يدفع رمزَ التحقّق إلى صفحةٍ ثانية: صفحةٌ أقلُّ عند Node تُعدّ وتُطبع ولا تُسقط (كما في c15)؛ وصفحةٌ أكثرُ تُسقط
    short = len(a) - len(b) == 1; fewer += short
    diff = {k: v for k, v in {'صفحات': (0, 0) if short else (len(a), len(b)), 'مقاس': (size(a)[:1], size(b)[:1]), 'مبالغ': (dict(money(x) - money(y)), dict(money(y) - money(x))), 'خانات': (dict(digits(x) - digits(y)), dict(digits(y) - digits(x))) if len(a) == len(b) else (0, 0), 'حروف': (dict(letters(x) - letters(y)), dict(letters(y) - letters(x))) if len(a) == len(b) else (0, 0)}.items() if v[0] != v[1]}
    n = sum(money(y).values()); hidden = sum(len(p.strip()) for p in y) < 80
    ok = not diff and n > 0 and not hidden; bad += not ok
    print(f"{'PASS' if ok else 'FAIL'}  {name} — {len(b)} صفحة، {n} مبلغًا، {os.path.getsize(g)} بايت {json.dumps({k: [str(z) for z in v] for k, v in diff.items()}, ensure_ascii=False) if diff else ''}{f' (صفحةٌ أقلُّ من mPDF: {len(a)})' if short else ''}")
print(f'# أوراقٌ أقصرُ صفحةً من mPDF: {fewer}')
sys.exit(1 if bad else 0)
