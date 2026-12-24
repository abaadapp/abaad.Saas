#!/usr/bin/env python3
"""C2 — قاعدةُ المالك (2026-12-24) في اختلاف تقسيم صفحات PDF بين mPDF وChromium: يُقبل اختلافُ العدد متى اكتمل المحتوى والمبالغُ وأرقامُ المستندات ولم يُقتطع صفّ.

  python3 c2/pdf_rule.py <Laravel.pdf> <Node.pdf>      يخرج 0 متى تحقّقت الشروط كلُّها، و1 ويسمّي الشرط الساقط
  python3 c2/pdf_rule.py --self-test                   يصنع ملفّاتٍ سليمةً ومعيبة ويثبت أنّ كلّ عيبٍ يُمسك

مبالغُ mPDF العربيّ لا تُستخرج نصًّا (محارفُه بلا جدول معانٍ)؛ فيُعطى ملفُّ Laravel الإنجليزيّ مرجعًا، والمبالغُ وأرقامُ المستندات لا تتبدّل باللغة. وملفٌّ مرجعيٌّ لا مبلغَ فيه يُرفض ولا يُعدّ مطابقًا.
يحتاج pymupdf.
"""
import re
import sys
import unicodedata
from collections import Counter

import pymupdf

FOOT = 70  # شريطُ رقم الصفحة أسفلَ الورقة
MONEY = re.compile(r'(?<![\d.,])-?\d[\d,]*\.\d{3}(?!\d)')
PAPER = re.compile(r'\b(?:C?INV|RCPT|RCV|CN|DN|PO|GRN|QT|EXP|C15|WEB)-[\w-]*\d')


def split_rows(doc):
    """صفٌّ انقسم بين صفحتين: في جدول مستندات يحمل كلُّ صفٍّ رقمَه، فما وقع في صفحةٍ بلا رقمٍ قبل أوّل صفوفها أو بعد آخرها نصفُ صفّ."""
    pages = []
    for page in doc:
        lines = sorted({round(r['rect'].y0) for r in page.get_drawings() if r['rect'].width > 25 and r['rect'].height < 3})
        edges = [0] + [y for k, y in enumerate(lines) if not k or y - lines[k - 1] > 2] + [page.rect.height - FOOT]
        bands = []
        for top, end in zip(edges, edges[1:]):
            text = unicodedata.normalize('NFKC', ' '.join(w[4] for w in page.get_text('words') if top <= (w[1] + w[3]) / 2 < end))
            if text.strip():
                bands.append((bool(PAPER.search(text)), text))
        pages.append(bands)
    if sum(has for bands in pages for has, _ in bands) < 5:
        return []  # ليس جدولَ مستندات
    faults = []
    for n, bands in enumerate(pages, 1):
        marks = [k for k, (has, _) in enumerate(bands) if has]
        if not marks:
            if n < len(pages):
                faults.append(f'صفحة {n} بلا صفٍّ كامل')
            continue
        inside = [t for has, t in bands[marks[0]:marks[-1]] if not has]
        before = [t for _, t in bands[:marks[0]]] if n > 1 else []
        after = [t for _, t in bands[marks[-1] + 1:]] if n < len(pages) else []
        faults += [f'صفحة {n}: صفٌّ مقسوم «{t.strip()[:30]}»' for t in inside + before + after]
    return faults


def read(source):
    doc = pymupdf.open(source) if isinstance(source, str) else pymupdf.open(stream=source, filetype='pdf')
    out = {'pages': len(doc), 'sizes': set(), 'money': Counter(), 'papers': Counter(), 'faults': []}
    for n, page in enumerate(doc, 1):
        text = unicodedata.normalize('NFKC', page.get_text()).replace('\u200f', '').replace('\u200e', '')
        out['sizes'].add((round(page.rect.width), round(page.rect.height)))
        out['money'].update(MONEY.findall(text))
        out['papers'].update(PAPER.findall(text))
        if not text.strip():
            out['faults'].append(f'صفحة {n} فارغة')
        w, h = page.rect.width, page.rect.height
        words = page.get_text('words')
        for x0, y0, x1, y1, word, *_ in words:
            if x0 < -1 or y0 < -1 or x1 > w + 1 or y1 > h + 1:
                out['faults'].append(f'صفحة {n}: «{word[:20]}» خارج الورقة')
        for x0, y0, x1, y1, word, *_ in words:
            if y1 > h - 4 or y0 < 4:
                out['faults'].append(f'صفحة {n}: «{word[:20]}» على حافّة الورقة')
    out['faults'] += split_rows(doc)
    return out


def judge(laravel, node):
    a, b, why = read(laravel), read(node), []
    if not a['money'] and not a['papers']:
        why.append('المرجعُ بلا مبلغٍ ولا رقمِ مستند يُقرأ — أعطِ ملفَّه الإنجليزيّ')
    for key, label in (('money', 'المبالغ'), ('papers', 'أرقام المستندات')):
        lost, extra = a[key] - b[key], b[key] - a[key]
        if lost or extra:
            why.append(f'{label}: ناقصٌ {dict(list(lost.items())[:6])} زائدٌ {dict(list(extra.items())[:6])}')
    if a['sizes'] != b['sizes']:
        why.append(f"مقاسُ الورق {a['sizes']} ≠ {b['sizes']}")
    why += b['faults'][:10]
    return why, a, b


def self_test():
    def make(rows, per, tail=0, x=60, blank=False):
        doc = pymupdf.open()
        for i in range(0, len(rows), per):
            page = doc.new_page(width=595, height=842)
            for j, row in enumerate(rows[i:i + per]):
                page.insert_text((x, 60 + 20 * j), row)
        if tail:
            doc[-1].insert_text((60, tail), 'INV-000999 9.999')
        if blank:
            doc.new_page(width=595, height=842)
        return doc.tobytes()

    rows = [f'INV-{i:06d} {i}.125' for i in range(1, 41)]
    good = make(rows, 20)
    cases = [
        ('تقسيمٌ آخر والمحتوى تامّ', make(rows, 17), True),
        ('صفٌّ سقط', make(rows[:-1], 17), False),
        ('صفٌّ تكرّر', make(rows + rows[:1], 17), False),
        ('مبلغٌ تغيّر بيسة', make([r.replace('7.125', '7.126') for r in rows], 17), False),
        ('رقمُ مستندٍ تغيّر', make([r.replace('INV-000007', 'INV-000077') for r in rows], 17), False),
        ('صفٌّ مقتطعٌ بأسفل الورقة', make(rows[:-1], 17, tail=846), False),
        ('نصٌّ خارج العرض', make(rows, 17, x=560), False),
        ('صفحةٌ فارغة', make(rows, 17, blank=True), False),
    ]
    bad = 0
    for name, node, want in cases:
        why, *_ = judge(good, node)
        ok = (not why) == want
        bad += not ok
        print('ok ' if ok else 'BAD', name, '—', '؛ '.join(why)[:140] or 'مقبول')
    def table(cut):
        doc = pymupdf.open()
        for i in range(4):
            page = doc.new_page(width=595, height=842)
            y = 40
            if cut == 'أسفله' and i:
                page.insert_text((60, y + 14), 'rest of the cell')
                y += 24
            for j in range(10):
                page.draw_line((40, y), (550, y))
                page.insert_text((60, y + 16), f'INV-{i * 10 + j + 1:06d} {j}.125')
                y += 40
            page.draw_line((40, y), (550, y))
            if cut == 'أعلاه' and i < 3:
                page.insert_text((60, y + 14), 'start of the cell')
            page.insert_text((290, 815), f'{i + 1} / 4')
        return doc.tobytes()

    for name, cut in (('جدولٌ صفوفُه تامّة', None), ('صفٌّ انقسم وبقي أسفلُه للتالية', 'أسفله'), ('صفٌّ انقسم وأعلاه في السابقة', 'أعلاه')):
        why, *_ = judge(table(None), table(cut))
        ok = (not why) == (cut is None)
        bad += not ok
        print('ok ' if ok else 'BAD', name, '—', '؛ '.join(why)[:140] or 'مقبول')
    why, *_ = judge(make(['نصّ بلا أرقام'], 1), good)
    bad += not why
    print('ok ' if why else 'BAD', 'مرجعٌ لا يُقرأ لا يُعدّ مطابقًا')
    print('PASS  [pdf-rule] self-test' if not bad else f'FAIL  [pdf-rule] {bad}')
    return bad


if __name__ == '__main__':
    if '--self-test' in sys.argv:
        sys.exit(1 if self_test() else 0)
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    reasons, first, second = judge(sys.argv[1], sys.argv[2])
    size = f"صفحات {first['pages']}/{second['pages']}، مبالغ {sum(second['money'].values())}، مستندات {sum(second['papers'].values())}"
    print(('PASS  ' if not reasons else 'FAIL  ') + size + (' — ' + '؛ '.join(reasons) if reasons else ''))
    sys.exit(1 if reasons else 0)
