"""C15 — قاعدةُ المالك (12-24): اختلافُ مواضع كسر الصفحات بين mPDF وChromium مقبولٌ إن كان المحتوى كاملًا، والمبالغُ وأرقامُ المستندات واحدة، ولا صفَّ مقطوعٌ بين صفحتين.
تُفحص الشروطُ في كلّ ورقةٍ لا في المختلفة وحدها:   python c15/rule.py <results/c15/pdf> [--edge <مجلّد>]
  المبالغ · أرقامُ المستندات · لا صفحةَ فارغة · لا نصَّ خارج الصفحة · لا صفَّ مقطوع (من وسوم البنية في <id>.tagged.pdf: صفٌّ أجزاؤه في صفحتين). اكتمالُ النصّ يفحصه compare.py.
  والضابطُ العكسيّ: <id>.cut.pdf أُذن فيها بالقطع، ويجب أن يُرى."""
import glob, json, os, re, sys
from collections import Counter
from multiprocessing import Pool
import pymupdf, pypdf
from digits import money, text
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'c2'))
import pdf_rule as c2 # فاحصُ C2: مقاسُ كلّ صفحة، وحوافُّها، والصفُّ المقسوم في الملفّ النهائيّ بلا وسوم. والأرقامُ تُقرأ هنا بفكّ محارف mPDF (digits.py) فلا يلزم مرجعٌ إنجليزيّ
# INV-P-0002، C15-0006، CINV-000038، QT-000004، AB-202612-0005 … بحروفٍ وأرقامٍ وشرطات
NUMBER = r'(?<![A-Za-z0-9_-])[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-[A-Z]*\d+(?![A-Za-z0-9_-])'
def numbers(ps): return set(re.findall(NUMBER, '\n'.join(ps)))
def rows(f):
    """(صفوفٌ لا جدولَ داخلها، وما وقع منها في أكثر من صفحة). رأسُ الجدول يتكرّر على كلّ صفحةٍ فلا يُعدّ"""
    r = pypdf.PdfReader(f); root = r.trailer['/Root'].get('/StructTreeRoot'); n, cut, lone = 0, [], []
    if root is None: return 0, [], []
    page = {p.indirect_reference.idnum: i for i, p in enumerate(r.pages)}; glyphs = {}
    def drawn(i, m):
        if i not in glyphs:
            c = r.pages[i].get_contents().get_data().decode('latin1'); at = list(re.finditer(r'/MCID (\d+)', c)); glyphs[i] = {int(x[1]): Counter(re.findall(r'<([0-9A-Fa-f]+)> ?T[jJ]', c[x.end():y])) for x, y in zip(at, [z.start() for z in at[1:]] + [len(c)])}
        return glyphs[i].get(m, Counter())
    def split(got):
        """سطرٌ على حافّة الصفحة يكتبه Chromium كاملًا في الصفحتين، ونسخةُ الأولى خارج حدّها لا تُرى: مكتوبٌ مرّتين لا مقطوع"""
        by = {}
        for i, m in got: by[i] = by.get(i, Counter()) + drawn(i, m)
        last = by[max(by)]; return any(by[i] - last for i in by) # ما في صفحةٍ سابقة ولم يُعَد في الأخيرة
    def titled(e):
        cells = e['/K'] if isinstance(e.get('/K'), list) else [e['/K']] if '/K' in e else []
        return bool(cells) and all(hasattr(k.get_object(), 'get') and k.get_object().get('/S') == '/TH' for k in cells)
    def walk(e, pg, head):
        """يعيد (صفحاتُ ما تحته، أفيه جدول)"""
        nonlocal n
        e = e.get_object()
        if isinstance(e, int): return ({(pg, int(e))} if pg is not None else set()), False
        if isinstance(e, list):
            out, has = set(), False
            titles = None # صفُّ عناوينَ (كلُّه ‎th‎) انتهت صفحتُه قبل الصفّ الذي يليه: عنوانٌ في صفحةٍ وقيمتُه في أخرى
            for k in e:
                a, b = walk(k, pg, head); out |= a; has |= b; o = k.get_object()
                if not hasattr(o, 'get') or o.get('/S') != '/TR' or not a: continue
                on = {i for i, _ in a}
                if titles and not titles & on: lone.append(sorted(titles | on))
                titles = on if titled(o) else None
            return out, has
        if e.get('/Type') == '/OBJR': return set(), False
        if '/Pg' in e: pg = page.get(e.raw_get('/Pg').idnum, pg)
        if '/MCID' in e: return {(pg, e['/MCID'])}, False
        s = e.get('/S'); out, has = walk(e['/K'], pg, head or s == '/THead') if '/K' in e else (set(), False)
        head = head or titled(e)
        if s == '/TR' and not has and not head:
            n += 1
            if split(sorted(out)): cut.append(sorted({i for i, _ in out}))
        return out, has or s == '/Table'
    walk(root['/K'], None, False); return n, cut, lone
def empty(d): return [i + 1 for i, p in enumerate(d) if not re.sub(r'(?:Page\s*)?\d+\s*(?:/|of)\s*\d+.*', '', p.get_text()).strip() and not p.get_images() and len(p.get_drawings()) < 3]
def outside(d):
    bad = []
    for i, p in enumerate(d):
        for b in p.get_text('blocks'):
            if b[4].strip() and (b[0] < -1 or b[1] < -1 or b[2] > p.rect.width + 1 or b[3] > p.rect.height + 1): bad.append((i + 1, b[4].strip()[:30]))
    return bad
def pair(l, n):
    a, b, d = text(l), text(n), pymupdf.open(n); why = []; x, y = Counter(money(a)), Counter(money(b)); X, Y = numbers(a), numbers(b)
    if set(x) != set(y) or (len(a) == len(b) and x != y): why.append(f'مبالغ {list(((x - y) + (y - x)).elements())[:5]}')
    if X != Y: why.append(f'أرقامُ مستندات {sorted(X ^ Y)[:5]}')
    if empty(d): why.append(f'صفحةٌ فارغة {empty(d)}')
    if outside(d): why.append(f'خارج الصفحة {outside(d)[:3]}')
    return len(a), len(b), len(Y), why
def served(l, n):
    """ملفٌّ نزل من الخادمين واختلف عددُ صفحاته: شروطُ pair، وكلُّ مبلغٍ ورقمِ مستندٍ بعدد مرّاته لا بوجوده وحده، وما يزيده فاحصُ C2"""
    x, y, _, why = pair(l, n); a, b = text(l), text(n); d, e = c2.read(l), c2.read(n)
    for name, f in (('المبالغ', money), ('أرقامُ المستندات', lambda t: re.findall(NUMBER, '\n'.join(t)))):
        p, q = Counter(f(a)), Counter(f(b))
        if p != q: why.append(f'{name} بعدد مرّاتها: ناقصٌ {dict(p - q)} زائدٌ {dict(q - p)}'[:200])
    if not money(a) or not numbers(a): why.append('لا مبلغَ أو لا رقمَ مستندٍ يُقرأ في ملفّ Laravel')
    if d['sizes'] != e['sizes']: why.append(f"المقاس {d['sizes']} ≠ {e['sizes']}")
    cut = [f for f in e['faults'] if 'مقسوم' in f or 'بلا صفٍّ' in f]; why += [f for f in e['faults'] if f not in cut][:6]
    # فاحصُ الصفّ عند C2 يصلح لجدولٍ يحمل كلُّ صفٍّ فيه رقمَ مستند (قائمةُ الطلبات): رأى 17 قطعًا في ordersReport المأذون بقطعها وصفرًا في السليمة.
    # وفي غيرها ينذر كذبًا (65 في سجلّ النشاط السليم) أو لا يرى؛ فيُقال، ويبقى حكمُ نظيرها الموسوم أعلاه
    how = 'صفحةٌ واحدة' if y == 1 else 'صفوفُه سليمة' if 'orders_export-pdf' in l or 'ordersReport' in l else 'القطعُ من نظيره الموسوم'
    if how == 'صفوفُه سليمة' and cut: how = 'مقطوع'; why += cut[:4]
    return x, y, sum(money(b).values()), len(re.findall(NUMBER, '\n'.join(b))), why, how
def one(a):
    D, j = a; i, strip = j['id'], j['kind'] == 'strip'; l, n, ids, why = pair(f'{D}/{i}.mpdf.pdf', f'{D}/{i}.chromium.pdf'); t = f'{D}/{i}.tagged.pdf'; r, cut = 0, []
    if not strip:
        r, cut, lone = rows(t); src = j['html'].count('<tr')
        if len(pypdf.PdfReader(t).pages) != n: why.append('الموسومةُ بعددِ صفحاتٍ آخر')
        if src and not r: why.append(f'لا صفَّ موسومًا من {src}')
        if lone: why.append(f'عناوينُ في صفحةٍ وقيمُها في أخرى: {lone[:3]}')
        if cut: why.append(f'صفوفٌ مقطوعة {len(cut)}: صفحات {cut[:3]}')
    c = f'{D}/{i}.cut.pdf'; return i, l, n, ids, r, why, len(rows(c)[1]) if os.path.exists(c) else None
if __name__ == '__main__':
    D = sys.argv[1]; jobs = [json.loads(l) for l in open(f'{D}/jobs.jsonl')]
    with Pool(4) as p: R = p.map(one, [(D, j) for j in jobs], 4)
    bad = [r for r in R if r[5]]; diff = [r for r in R if r[1] != r[2]]; seen = [r for r in R if r[6] is not None]
    print(f'{len(R)} ورقة: صفوفٌ فُحصت {sum(r[4] for r in R)} · فيها أرقامُ مستندات {sum(1 for r in R if r[3])} · اختلف عددُ صفحاتها {len(diff)}: ' + ' '.join(f'{r[0]}:{r[1]}→{r[2]}' for r in diff))
    for r in bad[:20]: print('  ✗', r[0], f'{r[1]}→{r[2]}', ' · '.join(r[5]))
    if seen: print(f'الضابطُ العكسيّ: {sum(1 for r in seen if r[6])}/{len(seen)} ورقةً أُذن فيها بالقطع رُئي قطعُها')
    e = sys.argv[sys.argv.index('--edge') + 1] if '--edge' in sys.argv else None; E = sorted(glob.glob(f'{e}/*.L.pdf')) if e else []
    for f in E:
        l, n, m, k, why, how = served(f, f.replace('.L.pdf', '.N.pdf')); print('  ✗' if why else '  ✓', os.path.basename(f)[:-6], f'{l}→{n} مبالغ {m} مستندات {k} · {how}', ' · '.join(why)); bad += [f] if why else []
    if E: # الضابطُ على الملفّ النهائيّ: ورقةٌ أُذن فيها بقطع الصفوف
        neg = f'{D}/ordersReport-en-1'; hit = os.path.exists(neg + '.cut.pdf') and served(neg + '.mpdf.pdf', neg + '.cut.pdf')[5] == 'مقطوع'; print('ضابطُ القطع في الملفّ النهائيّ:', 'رُئي' if hit else 'لم يُرَ'); bad += [] if hit else ['ضابط']
    ok = not bad and sum(r[4] for r in R) > 1000 and (not seen or sum(1 for r in seen if r[6]) * 2 > len(seen))
    print('C15-RULE', 'PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
