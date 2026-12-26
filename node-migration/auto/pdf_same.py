"""ورقتان اختلف عددُ صفحاتهما صفحةً واحدة: أهو كسرُ صفحةٍ وحده؟ (قاعدةُ المالك 12-24: موضعُ الكسر مقبولٌ إن اكتمل المحتوى وتساوت المبالغُ وأرقامُ المستندات)
  python auto/pdf_same.py <laravel.pdf> <node.pdf>    يخرج بـ0 ويطبع عددَ المبالغ إن تساويا، وبـ1 مع الفرق إن اختلفا"""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'c15'))
from collections import Counter
import digits, rule
# «‎Page 2 of 2 - INV-1‎» يتكرّر بعدد الصفحات: يُرفع قبل العدّ
def read(f):
    ps = [re.sub(r'Page\s*\d+\s*of\s*\d+[^\n]*', '', p) for p in digits.text(f)]
    return digits.money(ps), rule.numbers(digits.text(f)), Counter(re.findall(r'\d+', '\n'.join(ps)))
a, b = read(sys.argv[1]), read(sys.argv[2])
if a != b: print('money', dict(a[0] - b[0]), dict(b[0] - a[0]), 'numbers', a[1] ^ b[1], 'figures', dict(a[2] - b[2]), dict(b[2] - a[2])); sys.exit(1)
if not a[0]: print('no amount read'); sys.exit(1)
print(sum(a[0].values()))
