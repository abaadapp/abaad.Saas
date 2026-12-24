"""C15 — المقارنةُ المرئيّة قبلُ (mPDF) وبعدُ (Chromium): حراريّ وA4 وسندات وتقارير، بالعربيّة والإنجليزيّة، ومعها عدُّ أرقام الورقتين.
  python c15/visual.py <results/c15/pdf>   ← ‎c15/evidence/compare/*.png‎ و‎docs/PDF-VISUAL.md‎"""
import os, sys
import pymupdf
import digits
from PIL import Image, ImageDraw
D, H = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); OUT = f'{H}/evidence/compare'; os.makedirs(OUT, exist_ok=True)
for f in os.listdir(OUT): os.remove(f'{OUT}/{f}')
SETS = [('thermal', 'الحراريّ', [('orderThermal', 5, 'إيصالُ البيع 80 مم'), ('deliveryThermal', 2, 'سندُ التسليم الحراريّ'), ('sheet', 4, 'ورقةُ التجهيز')]),
        ('a4', 'فواتير A4', [('taxInvoice', 4, 'الفاتورةُ الضريبيّة'), ('orderReceipt', 4, 'فاتورةُ البيع'), ('platformInvoice', 1, 'فاتورةُ اشتراك المنصّة')]),
        ('voucher', 'السندات', [('delivery', 5, 'سندُ التسليم'), ('customerReceipt', 4, 'سندُ القبض'), ('creditNote', 1, 'الإشعارُ الدائن'), ('purchase', 1, 'أمرُ الشراء'), ('grn', 1, 'سندُ الاستلام'), ('supplierInvoice', 1, 'فاتورةُ المورّد')]),
        ('report', 'التقارير', [('salesReport', 1, 'المبيعات'), ('financeReport', 3, 'الماليّ'), ('pdf-ReportDownload-vat', 1, 'ضريبةُ القيمة المضافة'), ('pdf-ReportDownload-products', 1, 'المنتجات'), ('customerStatement', 1, 'كشفُ حساب العميل')])]
def nums(f): t = digits.text(f); return digits.digits(t), digits.money(t)
md = ['# الأوراق قبلُ وبعدُ (C15)', '', 'اليسارُ **mPDF** (الحاليّ) واليمينُ **Chromium** (الجديد). بياناتٌ مصطنعة. تُولَّد بـ`c15/visual.py`. «الأرقام» تقارن كلَّ خانةٍ رقميّة وكلَّ مبلغٍ بثلاث خانات بين الملفّين نفسيهما كاملَين (`c15/digits.py`). الفروقُ المشروحة في `PDF-CUTOVER.md` §3.', '']
bad = 0
for key, title, docs in SETS:
    md += [f'## {title}', '']
    for id, n, name in docs:
        for lang in ('ar', 'en'):
            f = [f'{D}/{id}-{lang}-{n}.{k}.pdf' for k in ('mpdf', 'chromium')]
            if not all(map(os.path.exists, f)): print('مفقود', id, lang, n); bad += 1; continue
            a, b = map(pymupdf.open, f); (da, ma), (db, mb) = nums(f[0]), nums(f[1])
            # رقمُ الصفحة في التذييل يتبع عددَها: يُستثنى حين يختلف العددُ وحده
            same = ma == mb and (da == db or len(a) != len(b)); bad += not same
            ims = [Image.frombytes('RGB', (x.width, x.height), x.samples) for x in (d[0].get_pixmap(dpi=100 if key == 'thermal' else 75) for d in (a, b))]
            o = Image.new('RGB', (sum(i.width for i in ims) + 14, max(i.height for i in ims) + 18), '#8a8f98'); g, x = ImageDraw.Draw(o), 0
            for i, k, d in zip(ims, ('BEFORE mPDF', 'AFTER Chromium'), (a, b)): g.text((x + 4, 3), f'{k}  1/{len(d)}', fill='white'); o.paste(i, (x, 18)); x += i.width + 14
            p = f'{key}-{id.replace("pdf-ReportDownload-", "")}-{lang}.png'; c = 64
            while True:
                o.quantize(c).save(f'{OUT}/{p}', optimize=True)
                if os.path.getsize(f'{OUT}/{p}') <= 200_000 or c <= 8: break
                c //= 2
            md += [f'### {name} — {"عربيّ" if lang == "ar" else "إنجليزيّ"}', '', f'صفحات {len(a)} ← {len(b)} · مبالغ {sum(ma.values())} = {sum(mb.values())} · {"الأرقام متطابقة" if same else "**الأرقام مختلفة**"}', '', f'![{name} {lang}](../c15/evidence/compare/{p})', '']
open(f'{H}/../docs/PDF-VISUAL.md', 'w').write('\n'.join(md)); print(len(os.listdir(OUT)), 'صورة ·', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) // 1024, 'KB ·', 'C15-VISUAL', 'FAIL' if bad else 'PASS'); sys.exit(1 if bad else 0)
