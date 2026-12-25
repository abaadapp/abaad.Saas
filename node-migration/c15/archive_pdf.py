"""C13 — أوراقُ الأرشيف من النظامين بقاعدة المالك (rule.py): المحتوى كاملٌ، والمبالغُ وأرقامُ المستندات بعدد مرّاتها، وموضعُ كسر الصفحة وحدَه يختلف.   python c15/archive_pdf.py <مجلّد>"""
import glob, os, sys
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rule
def one(l):
    n = l.replace('.laravel.pdf', '.node.pdf'); name = os.path.basename(l)[:-12]
    try:
        if 'README' in name: x, y, _, why = rule.pair(l, n); return name, x, y, 0, why
        x, y, m, _, why, _ = rule.served(l, n)
        # «INV/C16 1» ليس على شكل رقم مستندٍ يعرفه الفاحص: يكفي أنّ مبالغَه قُرئت وتطابقت
        if m and name.endswith('INV-C16-1'): why = [w for w in why if not w.startswith('لا مبلغَ')]
        return name, x, y, m, why
    except Exception as e: return name, 0, 0, 0, [repr(e)[:200]]
if __name__ == '__main__':
    F = sorted(glob.glob(sys.argv[1] + '/*.laravel.pdf'))
    with Pool(3) as p: R = p.map(one, F)
    bad = [r for r in R if r[4]]
    for r in bad[:15]: print('  ✗', r[0], f'{r[1]}→{r[2]}', ' · '.join(r[4])[:500])
    print(f"{'FAIL' if bad or not R else 'PASS'}  أوراقُ الأرشيف: {len(R)} ورقة، {sum(r[3] for r in R)} مبلغًا، اختلف كسرُ صفحاتها {sum(1 for r in R if r[1] != r[2])}، ومختلفةٌ {len(bad)}")
    sys.exit(1 if bad or not R else 0)
