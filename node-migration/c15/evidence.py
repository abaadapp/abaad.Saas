"""C15 — صورُ الفروق: mPDF أوّلًا وChromium بعده، لكلّ ورقةٍ مختارة.   python c15/evidence.py results/c15/pdf   (≤ 200 KB للصورة)"""
import os, sys
import fitz
from PIL import Image, ImageDraw
D, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), 'evidence')
# اسمُ الصورة، الورقة، الصفحات، الدقّة
PICK = [('1-invoice-same', 'customerInvoice-ar-1', [0], 75), ('2-empty-line-in-every-row-in-mpdf', 'quotation-كبير-en-1', [0], 75), ('3-report-bars-and-cards', 'financeReport-ar-1', [0], 75), ('4-delivery-two-pages-to-one', 'delivery-ar-3', [0, 1], 55), ('5-seventeen-columns', 'pdf-ReportDownload-transfers-en-1', [0], 75), ('6-thermal', 'orderThermal-ar-1', [0], 90), ('7-long-word-shrinks-items-in-mpdf', 'invoiceSheet-en-4', [0], 90)]
for name, id, pages, dpi in PICK:
    rows = []
    for k in ('mpdf', 'chromium'):
        f = f'{D}/{id}.{k}.pdf'
        if not os.path.exists(f): print('مفقود', id); break
        d = fitz.open(f)
        for i in pages:
            if i < len(d):
                x = d[i].get_pixmap(dpi=dpi); rows.append((k, i + 1, len(d), Image.frombytes('RGB', (x.width, x.height), x.samples)))
    else:
        W, H = sum(r[3].width + 10 for r in rows), max(r[3].height for r in rows) + 16
        o, x = Image.new('RGB', (W, H), '#8a8f98'), 0; g = ImageDraw.Draw(o)
        for k, p, n, im in rows: g.text((x + 4, 2), f'{k}  {p}/{n}', fill='white'); o.paste(im, (x, 16)); x += im.width + 10
        f = f'{OUT}/{name}.png'; colors = 64
        while True:
            o.quantize(colors).save(f, optimize=True)
            if os.path.getsize(f) <= 200_000 or colors <= 8: break
            colors //= 2
        print(name, o.size, os.path.getsize(f) // 1024, 'KB', colors)
